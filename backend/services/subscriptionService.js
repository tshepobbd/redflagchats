const admin = require("../config/firebase");
const clients = require("../config/clients");
const { getMonthlyCredits } = require("../utils/helpers");

/**
 * Handle subscription webhook events
 */
const handleSubscriptionWebhook = async (payload, subscription) => {
  const db = admin.firestore();
  const userId = subscription.metadata.userID;

  switch (payload.type) {
    case "subscription.active":
      console.log("-------subscription.active START ---------");
      console.log(subscription);

      // DON'T save product_id here - only on payment.succeeded!
      // This prevents upgrade attempts from overwriting current plan before payment succeeds
      const { product_id: _ignoredProductId, ...subscriptionWithoutProductId } =
        subscription;

      await db
        .collection("Subscriptions")
        .doc(userId)
        .set(
          {
            ...subscriptionWithoutProductId,
            status: subscription.status,
            subscription_id: subscription.subscription_id,
            updated_at: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

      console.log("-------subscription.active END ---------");
      break;

    case "subscription.failed":
      console.log("-------subscription.failed START---------");
      console.log(payload);

      // DON'T overwrite product_id on failed payments!
      // Only update status-related fields, keep the existing successful plan
      await db
        .collection("Subscriptions")
        .doc(userId)
        .set(
          {
            status: "failed",
            last_failed_payment: {
              attempted_product_id: subscription.product_id,
              failed_at: new Date().toISOString(),
              subscription_id: subscription.subscription_id,
            },
            updated_at: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

      console.log("-------subscription.failed END ---------");
      break;

    case "subscription.cancelled":
    case "subscription.renewed":
    case "subscription.on_hold":
      console.log(`-------${payload.type} START ---------`);
      console.log(payload);
      await db
        .collection("Subscriptions")
        .doc(userId)
        .set(subscription, { merge: true });
      console.log(`-------${payload.type} END ---------`);
      break;

    default:
      break;
  }
};

/**
 * Handle payment webhook events
 */
const handlePaymentWebhook = async (payload) => {
  const db = admin.firestore();
  const paymentDataResp = await clients.dodoPaymentsClient.payments.retrieve(
    payload.data.payment_id
  );
  
  console.log("-------PAYMENT DATA START ---------");
  console.log(paymentDataResp);
  
  const subscription = await clients.dodoPaymentsClient.subscriptions.retrieve(
    paymentDataResp.subscription_id
  );

  console.log("subscription: ", subscription);
  console.log("paymentDataResp: ", paymentDataResp);

  // ONLY on payment.succeeded do we update product_id!
  // This is the ONLY place product_id should be saved
  await db
    .collection("Subscriptions")
    .doc(subscription.metadata.userID)
    .set(
      {
        ...paymentDataResp,
        product_id: subscription.product_id, // Explicitly save product_id from subscription
        status: "active", // Payment succeeded = active status
        credits: getMonthlyCredits(subscription.product_id),
      },
      { merge: true }
    );

  console.log("-------PAYMENT DATA END ---------");
};

/**
 * Create checkout session
 */
const createCheckout = async (email, uid, name, productId) => {
  const config = require("../config/config");
  
  console.log(`[CHECKOUT] Environment: ${config.dodoPayments.environment}`);
  console.log(`[CHECKOUT] Product ID: ${productId}`);
  console.log(`[CHECKOUT] Bearer Token (first 20 chars): ${config.dodoPayments.bearerToken.substring(0, 20)}...`);
  
  try {
    // First, try to retrieve the product to verify it exists and is accessible
    try {
      const product = await clients.dodoPaymentsClient.products.retrieve(productId);
      console.log(`[CHECKOUT] Product retrieved successfully:`, JSON.stringify(product, null, 2));
    } catch (productError) {
      console.error(`[CHECKOUT] Failed to retrieve product ${productId}:`, productError.response?.data || productError.message);
      // Continue anyway - maybe the API doesn't support product retrieval
    }
    
    const subscription = await clients.dodoPaymentsClient.subscriptions.create({
      billing: {
        city: "New York",
        country: "US",
        state: "New York",
        street: "350 5th Ave",
        zipcode: "10118",
      },
      customer: {
        email: email,
        name: name,
      },
      metadata: { userID: uid },
      payment_link: true,
      quantity: 1,
      product_id: productId,
    });

    return {
      checkout_url: subscription.payment_link,
      checkout_id: subscription.payment_id,
    };
  } catch (error) {
    console.error(`[CHECKOUT] DodoPayments API Error:`, error.response?.data || error.message);
    console.error(`[CHECKOUT] Full error:`, JSON.stringify(error.response?.data || error, null, 2));
    throw error;
  }
};

/**
 * Cancel subscription at next billing date
 */
const cancelSubscription = async (subscriptionId) => {
  const subscription = await clients.dodoPaymentsClient.subscriptions.update(
    subscriptionId,
    {
      cancel_at_next_billing_date: true,
    }
  );

  return subscription;
};

/**
 * Refresh credits for free plan users (reset to 100 if 30 days have passed)
 * @param {string} userId - Firebase user ID
 * @returns {Promise<Object>} - Result with credits info
 */
const refreshFreePlanCredits = async (userId) => {
  const db = admin.firestore();
  const subscriptionRef = db.collection("Subscriptions").doc(userId);

  // Use transaction to ensure atomicity
  const result = await db.runTransaction(async (transaction) => {
    const subscriptionDoc = await transaction.get(subscriptionRef);

    if (!subscriptionDoc.exists) {
      // Create default subscription if it doesn't exist
      const defaultSubscription = {
        userID: userId,
        credits: 100, // Start with 100 credits for free plan
        planId: "free",
        status: "active",
        product_id: null,
        subscription_id: null,
        lastCreditGrant: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      transaction.set(subscriptionRef, defaultSubscription);
      return {
        creditsReset: true,
        newCredits: 100,
        reason: "New subscription created",
      };
    }

    const subscriptionData = subscriptionDoc.data();
    const planId = subscriptionData.planId || "free";
    const productId = subscriptionData.product_id;

    // Only refresh credits for free plan users (no product_id or planId === 'free')
    if (productId || (planId !== "free" && planId !== null)) {
      return {
        creditsReset: false,
        currentCredits: subscriptionData.credits || 0,
        reason: "User is not on free plan",
      };
    }

    // Check if 30 days have passed since last credit grant
    const lastCreditGrant = subscriptionData.lastCreditGrant;
    const now = admin.firestore.Timestamp.now();
    const thirtyDaysInSeconds = 30 * 24 * 60 * 60; // 30 days in seconds

    let shouldReset = false;

    if (!lastCreditGrant) {
      // No lastCreditGrant timestamp - reset credits (first time or migration)
      shouldReset = true;
    } else {
      // Check if 30 days have passed
      const lastGrantSeconds = lastCreditGrant.seconds || lastCreditGrant._seconds;
      const nowSeconds = now.seconds || now._seconds;
      const daysSinceLastGrant = (nowSeconds - lastGrantSeconds) / (24 * 60 * 60);

      if (daysSinceLastGrant >= 30) {
        shouldReset = true;
      }
    }

    if (shouldReset) {
      // Reset credits to 100 and update lastCreditGrant
      transaction.update(subscriptionRef, {
        credits: 100,
        lastCreditGrant: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return {
        creditsReset: true,
        newCredits: 100,
        previousCredits: subscriptionData.credits || 0,
        reason: "30 days have passed since last credit grant",
      };
    }

    return {
      creditsReset: false,
      currentCredits: subscriptionData.credits || 0,
      reason: "Less than 30 days since last credit grant",
    };
  });

  return result;
};

module.exports = {
  handleSubscriptionWebhook,
  handlePaymentWebhook,
  createCheckout,
  cancelSubscription,
  refreshFreePlanCredits, // Export new function
};

