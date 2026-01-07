const express = require("express");
const bodyParser = require("body-parser");
const admin = require("../config/firebase");
const clients = require("../config/clients");
const { verifyFirebaseToken } = require("../middleware/auth");
const {
  handleSubscriptionWebhook,
  handlePaymentWebhook,
  createCheckout,
  cancelSubscription,
  refreshFreePlanCredits,
} = require("../services/subscriptionService");

const router = express.Router();

// We need the raw body for webhook signature verification
router.use("/webhook", bodyParser.text({ type: "*/*" }));

/**
 * Webhook endpoint for DodoPayments
 */
router.post("/webhook", async (req, res) => {
  try {
    const rawBody = req.body;
    const webhookHeaders = {
      "webhook-id": req.header("webhook-id") || "",
      "webhook-signature": req.header("webhook-signature") || "",
      "webhook-timestamp": req.header("webhook-timestamp") || "",
    };

    // Verify signature
    await clients.webhookVerifier.verify(rawBody, webhookHeaders);

    const payload = JSON.parse(rawBody);

    console.log("-------payload START ---------");
    console.log(payload);
    console.log("-------payload END ---------");

    if (payload.data.payload_type === "Subscription") {
      const clients = require("../config/clients");
      const subscription = await clients.dodoPaymentsClient.subscriptions.retrieve(
        payload.data.subscription_id
      );
      await handleSubscriptionWebhook(payload, subscription);
    } else if (payload.data.payload_type === "Payment") {
      if (payload.type === "payment.succeeded") {
        await handlePaymentWebhook(payload);
      }
    }

    res.status(200).json({ message: "Webhook processed successfully" });
  } catch (error) {
    console.log("----- webhook verification failed -----");
    console.error(error);
    res.status(200).json({ message: "Webhook processed successfully" });
  }
});

/**
 * Checkout endpoint
 */
router.post("/checkout", verifyFirebaseToken, async (req, res) => {
  console.log(
    "---------------------------------------------------------------🔍 Checkout endpoint called------------------------------------------------------------------------------------------"
  );
  try {
    const { email, uid, name, productId } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    if (!uid) {
      return res.status(400).json({ error: "User ID is required" });
    }

    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    if (!productId) {
      return res.status(400).json({ error: "Product ID is required" });
    }

    console.log(
      `[CHECKOUT] Creating checkout for user ${uid} (Product ID: ${productId})`
    );

    const checkout = await createCheckout(email, uid, name, productId);

    console.log(`[CHECKOUT] Checkout created successfully for ${email}`);

    // Set CORS headers
    res.header("Access-Control-Allow-Origin", "*");
    res.header(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    );
    res.header(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, x-signature"
    );
    res.header("Access-Control-Allow-Credentials", "true");

    res.json(checkout);
  } catch (error) {
    console.error(
      "❌ Checkout creation failed:",
      error.response?.data || error.message
    );

    // Set CORS headers for error response
    res.header("Access-Control-Allow-Origin", "*");
    res.header(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    );
    res.header(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, x-signature"
    );
    res.header("Access-Control-Allow-Credentials", "true");

    res.status(500).json({
      error: "Failed to create checkout",
      details: error.response?.data || error.message,
    });
  }
});

/**
 * Debug endpoint to list products (for troubleshooting)
 */
router.get("/products", verifyFirebaseToken, async (req, res) => {
  try {
    const products = await clients.dodoPaymentsClient.products.list();
    res.json({
      success: true,
      products: products,
    });
  } catch (error) {
    console.error("[PRODUCTS] Error listing products:", error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to list products",
      details: error.response?.data || error.message,
    });
  }
});

/**
 * Cancel subscription endpoint
 */
router.post("/cancel-subscription", verifyFirebaseToken, async (req, res) => {
  console.log("Cancel Subscription");

  try {
    const userID = req.user.uid;
    const db = admin.firestore();

    const subscriptionDoc = await db
      .collection("Subscriptions")
      .doc(userID)
      .get();

    if (!subscriptionDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "No subscription found for this user",
      });
    }

    const subscriptionData = subscriptionDoc.data();
    const subscriptionId =
      subscriptionData.subscription_id || subscriptionData.id;

    if (!subscriptionId) {
      return res.status(400).json({
        success: false,
        error: "No subscription ID found in user's subscription data",
      });
    }

    const subscription = await cancelSubscription(subscriptionId);

    await db
      .collection("Subscriptions")
      .doc(userID)
      .set(subscription, { merge: true });

    console.log("Subscription cancelled at next billing date:", subscription);

    res.json({
      success: true,
      message:
        "Subscription will be cancelled at the end of the current billing period",
      subscriptionId: subscriptionId,
      cancelledAtNextBilling: true,
      subscription: subscription,
    });
  } catch (error) {
    console.error("Error cancelling subscription:", error);
    res.status(500).json({
      success: false,
      error: "Failed to cancel subscription",
      details: error.message,
    });
  }
});

/**
 * Refresh credits endpoint for free plan users
 * POST /dodo/refresh-credits
 */
router.post("/refresh-credits", verifyFirebaseToken, async (req, res) => {
  try {
    const userId = req.user.uid;

    console.log(`[REFRESH-CREDITS] Checking credits for user ${userId}`);

    const result = await refreshFreePlanCredits(userId);

    console.log(`[REFRESH-CREDITS] Result for user ${userId}:`, result);

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("[REFRESH-CREDITS] Error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to refresh credits",
      details: error.message,
    });
  }
});

module.exports = router;

