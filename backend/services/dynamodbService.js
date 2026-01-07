const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  QueryCommand,
} = require("@aws-sdk/lib-dynamodb");
const config = require("../config/config");

// Initialize DynamoDB client
const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "us-east-1",
});

const dynamoDB = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || "redflagchats-dev-jobs";

/**
 * Create a new job in DynamoDB
 */
const createJob = async (jobId, userId, imageCount, imageKeys = []) => {
  const timestamp = new Date().toISOString();
  
  const jobData = {
    job_id: jobId,
    user_id: userId,
    status: "processing",
    image_count: imageCount,
    image_keys: imageKeys, // S3 keys for uploaded images
    created_at: timestamp,
    updated_at: timestamp,
  };

  try {
    await dynamoDB.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: jobData,
      })
    );
    console.log(`[DYNAMODB] Job created: ${jobId}`);
    return jobData;
  } catch (error) {
    console.error(`[DYNAMODB] Failed to create job ${jobId}:`, error);
    throw error;
  }
};

/**
 * Update job in DynamoDB
 */
const updateJob = async (jobId, userId, updates) => {
  const timestamp = new Date().toISOString();
  
  // Build update expression
  const updateExpressions = [];
  const expressionAttributeNames = {};
  const expressionAttributeValues = {};

  Object.keys(updates).forEach((key, index) => {
    const nameKey = `#key${index}`;
    const valueKey = `:val${index}`;
    updateExpressions.push(`${nameKey} = ${valueKey}`);
    expressionAttributeNames[nameKey] = key;
    expressionAttributeValues[valueKey] = updates[key];
  });

  // Always update updated_at
  updateExpressions.push(`#updated_at = :updated_at`);
  expressionAttributeNames["#updated_at"] = "updated_at";
  expressionAttributeValues[":updated_at"] = timestamp;

  try {
    await dynamoDB.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: {
          job_id: jobId,
          user_id: userId,
        },
        UpdateExpression: `SET ${updateExpressions.join(", ")}`,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
      })
    );
    console.log(`[DYNAMODB] Job updated: ${jobId}`);
  } catch (error) {
    console.error(`[DYNAMODB] Failed to update job ${jobId}:`, error);
    throw error;
  }
};

/**
 * Get a single job by ID
 */
const getJob = async (jobId, userId) => {
  try {
    const result = await dynamoDB.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          job_id: jobId,
          user_id: userId,
        },
      })
    );
    return result.Item || null;
  } catch (error) {
    console.error(`[DYNAMODB] Failed to get job ${jobId}:`, error);
    throw error;
  }
};

/**
 * Get jobs for a user with pagination
 */
const getUserJobs = async (userId, limit = 10, lastEvaluatedKey = null) => {
  try {
    const queryParams = {
      TableName: TABLE_NAME,
      IndexName: "user_id-index", // GSI for querying by user_id
      KeyConditionExpression: "user_id = :userId",
      ExpressionAttributeValues: {
        ":userId": userId,
      },
      ScanIndexForward: false, // Sort descending (newest first)
      Limit: limit,
    };

    if (lastEvaluatedKey) {
      queryParams.ExclusiveStartKey = lastEvaluatedKey;
    }

    const result = await dynamoDB.send(new QueryCommand(queryParams));

    return {
      jobs: result.Items || [],
      lastEvaluatedKey: result.LastEvaluatedKey || null,
      count: result.Count || 0,
    };
  } catch (error) {
    console.error(`[DYNAMODB] Failed to get jobs for user ${userId}:`, error);
    throw error;
  }
};

module.exports = {
  createJob,
  updateJob,
  getJob,
  getUserJobs,
};

