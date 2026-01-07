import { db } from '../config/firebase';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';

const FEEDBACK_COLLECTION = 'feedback';

/**
 * Check if user has already submitted feedback
 * @param {string} userId - Firebase user ID
 * @returns {Promise<boolean>} - True if feedback exists, false otherwise
 */
export const hasUserSubmittedFeedback = async (userId) => {
  try {
    if (!userId) {
      return false;
    }

    const feedbackRef = doc(db, FEEDBACK_COLLECTION, userId);
    const feedbackSnap = await getDoc(feedbackRef);
    
    return feedbackSnap.exists();
  } catch (error) {
    console.error('[FEEDBACK] Error checking feedback:', error);
    return false; // Default to false on error to show modal
  }
};

/**
 * Submit user feedback using Firestore transaction
 * @param {string} userId - Firebase user ID
 * @param {string} source - Where user heard from us (TikTok, Instagram, Chrome Webstore, Twitter/X)
 * @param {string} email - User email
 * @param {string} displayName - User display name
 * @returns {Promise<Object>} - Result with success status and credits awarded
 */
export const submitFeedback = async (userId, source, email, displayName) => {
  try {
    if (!userId || !source) {
      throw new Error('User ID and source are required');
    }

    const feedbackRef = doc(db, FEEDBACK_COLLECTION, userId);
    const subscriptionRef = doc(db, 'Subscriptions', userId);
    
    // Use transaction to ensure atomic operation
    // IMPORTANT: All reads must be done before all writes in Firestore transactions
    const result = await runTransaction(db, async (transaction) => {
      // STEP 1: Do ALL reads first
      const feedbackDoc = await transaction.get(feedbackRef);
      const subscriptionDoc = await transaction.get(subscriptionRef);
      
      // Check if feedback already exists
      if (feedbackDoc.exists()) {
        throw new Error('Feedback already submitted');
      }

      // STEP 2: Now do ALL writes (after all reads are complete)
      // Create feedback document
      const feedbackData = {
        user_id: userId,
        email: email || null,
        display_name: displayName || null,
        source: source,
        credits_awarded: 10, // Free credits for completing feedback
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      };

      transaction.set(feedbackRef, feedbackData);

      // Update user's subscription credits (if subscription exists)
      if (subscriptionDoc.exists()) {
        const currentCredits = subscriptionDoc.data().credits || 0;
        transaction.update(subscriptionRef, {
          credits: currentCredits + 10,
          updated_at: serverTimestamp(),
        });
      } else {
        // Create subscription with free credits if it doesn't exist
        transaction.set(subscriptionRef, {
          userID: userId,
          credits: 60 + 10, // Base 60 + 10 bonus = 70 credits
          planId: 'free',
          status: 'active',
          product_id: null,
          subscription_id: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return {
        success: true,
        creditsAwarded: 10,
      };
    });

    return result;
  } catch (error) {
    console.error('[FEEDBACK] Error submitting feedback:', error);
    throw error;
  }
};

