const multer = require("multer");

/**
 * Error handling middleware for multer errors and general errors
 */
const errorHandler = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        error: "File too large",
        message: "Each image must be less than 10MB",
      });
    }
    if (error.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({
        error: "Too many files",
        message: "Maximum 10 images allowed",
      });
    }
    return res.status(400).json({
      error: "Upload error",
      message: error.message,
    });
  }
  if (error.message === "Only image files are allowed") {
    return res.status(400).json({
      error: "Invalid file type",
      message: "Only image files are allowed",
    });
  }
  console.error("Unhandled error:", error);
  console.error("Error stack:", error.stack);
  console.error("Error details:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
  res.status(500).json({ 
    error: "Internal server error",
    message: error.message || "Unknown error",
    stack: process.env.NODE_ENV === "development" ? error.stack : undefined
  });
};

module.exports = {
  errorHandler,
};

