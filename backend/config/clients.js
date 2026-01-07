const { Webhook } = require("standardwebhooks");
const OpenAI = require("openai");
const config = require("./config");

// Lazy-load DodoPayments to avoid initialization errors if package is incomplete
let dodoPaymentsClient = null;
let dodoPaymentsError = null;

function getDodoPaymentsClient() {
  if (dodoPaymentsClient) {
    return dodoPaymentsClient;
  }
  if (dodoPaymentsError) {
    throw dodoPaymentsError;
  }
  
  try {
    const DodoPayments = require("dodopayments");
    dodoPaymentsClient = new DodoPayments({
      bearerToken: config.dodoPayments.bearerToken,
      environment: config.dodoPayments.environment,
    });
    return dodoPaymentsClient;
  } catch (error) {
    dodoPaymentsError = error;
    console.error("[CLIENTS] Failed to initialize DodoPayments:", error.message);
    throw error;
  }
}

// Lazy-load webhook verifier to avoid initialization errors if webhook key is invalid/missing
let webhookVerifier = null;
let webhookVerifierError = null;

function getWebhookVerifier() {
  if (webhookVerifier) {
    return webhookVerifier;
  }
  if (webhookVerifierError) {
    throw webhookVerifierError;
  }
  
  try {
    webhookVerifier = new Webhook(config.dodoPayments.webhookKey);
    return webhookVerifier;
  } catch (error) {
    webhookVerifierError = error;
    console.error("[CLIENTS] Failed to initialize Webhook verifier:", error.message);
    throw error;
  }
}

// Initialize OpenAI client (only if API key is provided)
const openaiClient = config.openai.apiKey
  ? new OpenAI({
      apiKey: config.openai.apiKey,
    })
  : null;

module.exports = {
  get dodoPaymentsClient() {
    return getDodoPaymentsClient();
  },
  get webhookVerifier() {
    return getWebhookVerifier();
  },
  openaiClient,
};

