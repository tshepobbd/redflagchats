const express = require("express");
// const { verifyFirebaseToken } = require("../middleware/auth"); // DISABLED FOR TESTING
const { upload } = require("../middleware/upload");
const { processJob } = require("../services/jobService");
// Removed DynamoDB imports - frontend queries Firestore directly
// const { getUserJobs, getJob } = require("../services/dynamodbService");
// const { getImageUrls } = require("../services/s3Service");

const router = express.Router();

/**
 * Job creation endpoint (Red Flags Analysis)
 * NOTE: Token verification and credit checks are disabled for testing
 */
router.post(
  "/create",
  // verifyFirebaseToken, // DISABLED FOR TESTING
  upload.array("images", 10), // Accept up to 10 images
  async (req, res) => {
    // Use test user ID or generate one for testing
    const userID = req.body.userId || req.headers["x-user-id"] || "test-user-" + Date.now();

    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: "No images provided" });
      }

      console.log(
        `[JOB] Creating analysis job for user ${userID} with ${req.files.length} image(s)`
      );

      const result = await processJob(userID, req.files);

      // Return results
      res.json({
        job_id: result.jobId,
        status: "completed",
        hasConversation: result.hasConversation !== false, // Default to true if not specified
        message: result.message || null, // Will be present if no conversation found
        ...result.redFlags,
      });
    } catch (error) {
      console.error("[JOB] Error processing job:", error);

      // Handle custom error objects from service
      if (error.status) {
        return res.status(error.status).json({
          error: error.error,
          message: error.message,
          requiredCredits: error.requiredCredits,
          availableCredits: error.availableCredits,
        });
      }

      res.status(500).json({
        error: "Failed to process images",
        details: error.message,
      });
    }
  }
);

/**
 * Get user's jobs - DISABLED: Frontend queries Firestore directly
 * GET /api/jobs
 */
router.get(
  "/",
  // verifyFirebaseToken, // DISABLED FOR TESTING
  async (req, res) => {
    res.status(410).json({
      error: "This endpoint is deprecated",
      message: "Frontend now queries Firestore directly. Use Firestore client SDK.",
    });
  }
);

/**
 * Get a single job by ID - DISABLED: Frontend queries Firestore directly
 * GET /api/jobs/:jobId
 */
router.get(
  "/:jobId",
  // verifyFirebaseToken, // DISABLED FOR TESTING
  async (req, res) => {
    res.status(410).json({
      error: "This endpoint is deprecated",
      message: "Frontend now queries Firestore directly. Use Firestore client SDK.",
    });
  }
);

module.exports = router;

