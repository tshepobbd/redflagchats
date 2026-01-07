const { v4: uuidv4 } = require("uuid");
const { analyzeRedFlags } = require("./openaiService");
const { uploadImages } = require("./s3Service");
const admin = require("../config/firebase");
const config = require("../config/config");

/**
 * Convert image files to base64 for OpenAI Vision API
 * Can use either buffer or S3 URL
 */
const convertImagesToBase64 = (files) => {
  return files.map((file) => {
    const base64 = file.buffer.toString("base64");
    return {
      type: "image_url",
      image_url: {
        url: `data:${file.mimetype};base64,${base64}`,
      },
    };
  });
};

/**
 * Convert S3 URLs to OpenAI Vision API format
 */
const convertS3UrlsToBase64 = async (s3Keys) => {
  // For now, we'll still use the buffer approach
  // In production, you might want to download from S3 and convert
  // or use S3 URLs directly if OpenAI supports them
  throw new Error("S3 URL conversion not implemented - use buffer approach");
};

/**
 * Check user subscription and credits
 */
const validateUserSubscription = async (userId) => {
  const db = admin.firestore();
  const subscriptionDoc = await db
    .collection("Subscriptions")
    .doc(userId)
    .get();

  if (!subscriptionDoc.exists) {
    throw {
      status: 403,
      error: "No active subscription found",
      message: "Please subscribe to use this feature",
    };
  }

  const subscriptionData = subscriptionDoc.data();
  if (subscriptionData.status !== "active") {
    throw {
      status: 403,
      error: "Subscription not active",
      message: "Please activate your subscription to use this feature",
    };
  }

  return subscriptionData;
};

/**
 * Check if user has sufficient credits
 */
const validateCredits = (subscriptionData, requiredCredits) => {
  const credits = subscriptionData.credits || 0;
  if (credits < requiredCredits) {
    throw {
      status: 403,
      error: "Insufficient credits",
      message: `Insufficient credits. You need ${requiredCredits} credits to analyze ${requiredCredits / 10} image(s), but you only have ${credits} credits. Please upgrade your plan or purchase more credits.`,
      requiredCredits,
      availableCredits: credits,
    };
  }
};

/**
 * Generate CloudFront URL from S3 key
 */
const getCloudFrontUrl = (s3Key) => {
  // Get CloudFront domain from config or environment variable
  const cloudfrontDomain = process.env.CLOUDFRONT_IMAGES_DOMAIN || config.cloudfront?.imagesDomain;
  if (!cloudfrontDomain) {
    console.warn("[JOB] CloudFront domain not configured, using S3 key as-is");
    return s3Key;
  }
  // Remove 'https://' if present and construct URL
  const domain = cloudfrontDomain.replace(/^https?:\/\//, '');
  return `https://${domain}/${s3Key}`;
};

/**
 * Create a new job in Firestore
 */
const createJob = async (userId, imageCount, imageKeys = []) => {
  const jobId = uuidv4();
  const db = admin.firestore();
  const timestamp = admin.firestore.FieldValue.serverTimestamp();
  
  // Convert S3 keys to CloudFront URLs
  const imageUrls = imageKeys.map(key => getCloudFrontUrl(key));
  
  try {
    const jobData = {
      job_id: jobId,
      user_id: userId,
      status: "processing",
      image_count: imageCount,
      image_keys: imageKeys, // Keep S3 keys for reference
      image_urls: imageUrls, // CloudFront URLs for frontend
      created_at: timestamp,
      updated_at: timestamp,
    };

    await db.collection("jobs").doc(jobId).set(jobData);
    console.log(`[FIRESTORE] Job created: ${jobId}`);
    return jobId;
  } catch (error) {
    console.error("[JOB] Failed to create job in Firestore:", error);
    throw error;
  }
};

/**
 * Update job status and results in Firestore
 */
const updateJob = async (jobId, userId, updates) => {
  const db = admin.firestore();
  
  try {
    const jobRef = db.collection("jobs").doc(jobId);
    const jobDoc = await jobRef.get();
    
    if (!jobDoc.exists) {
      throw new Error(`Job ${jobId} not found`);
    }
    
    const jobData = jobDoc.data();
    if (jobData.user_id !== userId) {
      throw new Error(`Unauthorized: Job ${jobId} does not belong to user ${userId}`);
    }

    // Convert any date strings to Firestore Timestamps
    const updateData = {
      ...updates,
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    };

    // Convert ISO date strings to Firestore Timestamps
    if (updates.completed_at && typeof updates.completed_at === 'string') {
      updateData.completed_at = admin.firestore.Timestamp.fromDate(new Date(updates.completed_at));
    }

    await jobRef.update(updateData);
    console.log(`[FIRESTORE] Job updated: ${jobId}`);
  } catch (error) {
    console.error("[JOB] Failed to update job in Firestore:", error);
    throw error;
  }
};

/**
 * Deduct credits from user subscription
 */
const deductCredits = async (userId, credits) => {
  const db = admin.firestore();
  await db
    .collection("Subscriptions")
    .doc(userId)
    .set(
      {
        credits: admin.firestore.FieldValue.increment(-credits),
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
};

/**
 * Get or create user subscription
 */
const getOrCreateSubscription = async (userId) => {
  const db = admin.firestore();
  const subscriptionRef = db.collection("Subscriptions").doc(userId);
  const subscriptionDoc = await subscriptionRef.get();

  if (subscriptionDoc.exists) {
    return subscriptionDoc.data();
  }

  // Create default subscription for new users
  const defaultSubscription = {
    userID: userId,
    credits: 100, // Default free credits (100 per month)
    planId: "free",
    status: "active",
    product_id: null,
    subscription_id: null,
    lastCreditGrant: admin.firestore.FieldValue.serverTimestamp(), // Track when credits were last granted
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  await subscriptionRef.set(defaultSubscription);
  console.log(`[JOB] Created default subscription for user ${userId}`);
  return defaultSubscription;
};

/**
 * Process job: upload images to S3, analyze with OpenAI, and store in Firestore
 */
const processJob = async (userId, files) => {
  const imageCount = files.length;
  const creditsRequired = imageCount * 10; // 10 credits per image
  
  let jobId;
  let imageKeys = [];
  let subscriptionData;

  try {
    // Step 0: Get or create user subscription
    subscriptionData = await getOrCreateSubscription(userId);
    
    // Step 1: Validate credits BEFORE processing
    validateCredits(subscriptionData, creditsRequired);
    console.log(`[JOB] User ${userId} has sufficient credits (${subscriptionData.credits} >= ${creditsRequired})`);

    // Step 2: Deduct credits BEFORE processing (to prevent double processing)
    await deductCredits(userId, creditsRequired);
    console.log(`[JOB] Deducted ${creditsRequired} credits from user ${userId}`);

    // Step 3: Upload images to S3
    console.log(`[JOB] Uploading ${imageCount} image(s) to S3 for user ${userId}`);
    imageKeys = await uploadImages(files, userId);
    console.log(`[JOB] Images uploaded to S3: ${imageKeys.join(", ")}`);

    // Step 4: Create job in Firestore with S3 keys and CloudFront URLs
    jobId = await createJob(userId, imageCount, imageKeys);
    console.log(`[JOB] Job created in Firestore: ${jobId}`);

    // Step 5: Convert images to base64 for OpenAI (using original buffers)
    const imageContents = convertImagesToBase64(files);

    // Step 6: Analyze with OpenAI
    console.log(`[JOB] Calling OpenAI Vision API for job ${jobId}`);
    const redFlags = await analyzeRedFlags(imageContents);

    // Step 6.5: Check if conversation was found
    const hasConversation = redFlags.hasConversation !== false; // Default to true if not specified

    // Step 7: Update job with results
    const updateData = {
      status: "completed",
      result: {
        ...redFlags,
        hasConversation,
        creditsDeducted: creditsRequired, // Always 10 credits per image
      },
      completed_at: admin.firestore.FieldValue.serverTimestamp(),
    };
    
    await updateJob(jobId, userId, updateData);

    console.log(`[JOB] Job ${jobId} completed successfully`);

    // Return response with hasConversation flag
    return {
      jobId,
      hasConversation,
      message: !hasConversation ? "No chat conversation detected in the image(s). No red flags to analyze." : null,
      redFlags: {
        totalFlags: redFlags.totalFlags || 0,
        severity: redFlags.severity || "Low",
        flags: redFlags.flags || [],
      },
      imageKeys, // Return S3 keys for reference
    };
  } catch (error) {
    // If credits were deducted but job failed, refund the credits
    if (jobId && subscriptionData) {
      try {
        const db = admin.firestore();
        await db
          .collection("Subscriptions")
          .doc(userId)
          .set(
            {
              credits: admin.firestore.FieldValue.increment(imageCount * 10),
              updated_at: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        console.log(`[JOB] Refunded ${imageCount * 10} credits to user ${userId} due to job failure`);
      } catch (refundError) {
        console.error("[JOB] Failed to refund credits:", refundError);
      }
    }

    // Update job status to failed in Firestore
    if (jobId) {
      try {
        await updateJob(jobId, userId, {
          status: "failed",
          error: error.message,
        });
      } catch (updateError) {
        console.error("[JOB] Failed to update job status in Firestore:", updateError.message);
      }
    }
    throw error;
  }
};

module.exports = {
  processJob,
  updateJob,
};

