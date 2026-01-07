const { S3Client, PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { v4: uuidv4 } = require("uuid");
const config = require("../config/config");

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME || "redflagchats-dev-images";

/**
 * Upload image to S3
 */
const uploadImage = async (buffer, mimetype, userId) => {
  const timestamp = Date.now();
  const fileExtension = mimetype.split("/")[1] || "jpg";
  const s3Key = `images/${userId}/${timestamp}-${uuidv4()}.${fileExtension}`;

  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
        Body: buffer,
        ContentType: mimetype,
        Metadata: {
          userId: userId,
          uploadedAt: new Date().toISOString(),
        },
      })
    );

    console.log(`[S3] Image uploaded: ${s3Key}`);
    return s3Key;
  } catch (error) {
    console.error(`[S3] Failed to upload image:`, error);
    throw error;
  }
};

/**
 * Upload multiple images to S3
 */
const uploadImages = async (files, userId) => {
  const uploadPromises = files.map((file) =>
    uploadImage(file.buffer, file.mimetype, userId)
  );
  
  const s3Keys = await Promise.all(uploadPromises);
  return s3Keys;
};

/**
 * Get presigned URL for image (for frontend to display)
 */
const getImageUrl = async (s3Key, expiresIn = 3600) => {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn });
    return url;
  } catch (error) {
    console.error(`[S3] Failed to get presigned URL for ${s3Key}:`, error);
    throw error;
  }
};

/**
 * Get presigned URLs for multiple images
 */
const getImageUrls = async (s3Keys, expiresIn = 3600) => {
  const urlPromises = s3Keys.map((key) => getImageUrl(key, expiresIn));
  return Promise.all(urlPromises);
};

module.exports = {
  uploadImage,
  uploadImages,
  getImageUrl,
  getImageUrls,
};

