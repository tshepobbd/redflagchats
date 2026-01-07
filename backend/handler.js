// Lambda handler wrapper for Express.js app
const serverless = require('serverless-http');

console.log("[HANDLER] Initializing Lambda handler...");

let app;
try {
  app = require('./index');
  console.log("[HANDLER] Express app loaded successfully");
} catch (error) {
  console.error("[HANDLER] Error loading Express app:", error);
  console.error("[HANDLER] Error stack:", error.stack);
  throw error;
}

// Wrap Express app for Lambda
const handler = serverless(app, {
  binary: ['image/*', 'application/octet-stream'],
});

console.log("[HANDLER] Lambda handler initialized");

module.exports.handler = async (event, context) => {
  const method = event.requestContext?.http?.method || event.httpMethod || "Unknown";
  const rawPath = event.requestContext?.http?.path || event.path || "Unknown";
  const stage = event.requestContext?.stage || event.requestContext?.http?.stage || "Unknown";
  
  console.log("[HANDLER] Lambda invoked");
  console.log("[HANDLER] Method:", method);
  console.log("[HANDLER] Raw Path:", rawPath);
  console.log("[HANDLER] Stage:", stage);
  console.log("[HANDLER] Full event path info:", JSON.stringify({
    requestContext: event.requestContext,
    path: event.path,
    pathParameters: event.pathParameters
  }));
  
  try {
    const result = await handler(event, context);
    console.log("[HANDLER] Lambda response status:", result?.statusCode || "Unknown");
    return result;
  } catch (error) {
    console.error("[HANDLER] Lambda handler error:", error);
    console.error("[HANDLER] Error stack:", error.stack);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        error: 'Internal server error',
        message: error.message,
      }),
    };
  }
};

