const express = require("express");
const config = require("./config/config");
const { corsMiddleware, optionsHandler } = require("./middleware/cors");
const { errorHandler } = require("./middleware/errorHandler");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const jobRoutes = require("./routes/jobRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();

// CORS configuration
app.use(corsMiddleware);

// Explicit OPTIONS handler for all routes
app.options("*", optionsHandler);

// Apply JSON parsing to main app
app.use(express.json());

// Routes - load with error handling
console.log("[APP] Registering routes...");

// Register subscription routes conditionally (may fail if dodopayments package is incomplete)
try {
  // Register routes without /dev prefix (for serverless-http which may strip it)
  app.use("/dodo", subscriptionRoutes);
  
  // Also register with /dev prefix for API Gateway HTTP API v2 (stage included in path)
  app.use("/dev/dodo", subscriptionRoutes);
  
  console.log("[APP] Subscription routes registered");
} catch (error) {
  console.warn("[APP] Subscription routes failed to load (dodopayments may be incomplete):", error.message);
  // Don't throw - allow app to continue without subscription routes
}

// Register other routes (these should always work)
try {
  // Register routes without /dev prefix (for serverless-http which may strip it)
  app.use("/api/jobs", jobRoutes);
  app.use("/api/auth", authRoutes);
  
  // Also register with /dev prefix for API Gateway HTTP API v2 (stage included in path)
  app.use("/dev/api/jobs", jobRoutes);
  app.use("/dev/api/auth", authRoutes);
  
  console.log("[APP] Core routes registered successfully");
} catch (error) {
  console.error("[APP] Error registering core routes:", error);
  console.error("[APP] Error stack:", error.stack);
  throw error; // Core routes must work
}

// Health check - handle multiple path formats
// API Gateway HTTP API v2 may strip the stage prefix, so we handle both
app.get("/health", (req, res) => {
  console.log("[HEALTH] Health check requested - path:", req.path, "originalUrl:", req.originalUrl);
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

app.get("/dev/health", (req, res) => {
  console.log("[HEALTH] Health check requested (with /dev) - path:", req.path, "originalUrl:", req.originalUrl);
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Also handle any path ending in /health as a fallback
app.get("*/health", (req, res) => {
  console.log("[HEALTH] Health check requested (wildcard) - path:", req.path, "originalUrl:", req.originalUrl);
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

// Error handling middleware
app.use(errorHandler);

// Start server (if not running in Lambda)
if (
  !process.env.LAMBDA_TASK_ROOT &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME
) {
  app.listen(config.port, () => {
    console.log(`🚀 Server started on port ${config.port}`);
    const admin = require("./config/firebase");
    console.log(
      `🔥 Firebase: ${admin.apps.length ? "Initialized" : "Not initialized"}`
    );
  });
}

module.exports = app;
