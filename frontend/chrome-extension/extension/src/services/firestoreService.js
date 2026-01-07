import { 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  getDocs, 
  getDoc, 
  doc,
  startAfter,
  Timestamp
} from 'firebase/firestore';
import { db } from '../config/firebase';

const JOBS_COLLECTION = 'jobs';

/**
 * Query jobs for a user from Firestore
 * @param {string} userId - Firebase user ID
 * @param {number} pageLimit - Number of items to return per page
 * @param {object} lastDoc - Last document snapshot for pagination
 * @returns {Promise<{jobs: Array, lastDoc: object|null, hasMore: boolean}>}
 */
export const queryUserJobs = async (userId, pageLimit = 10, lastDoc = null) => {
  try {
    if (!userId) {
      throw new Error('User ID is required');
    }

    const jobsRef = collection(db, JOBS_COLLECTION);
    
    // Build query: filter by user_id, order by created_at desc, limit results
    let q = query(
      jobsRef,
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(pageLimit)
    );

    // If paginating, start after the last document
    if (lastDoc) {
      q = query(
        jobsRef,
        where('user_id', '==', userId),
        orderBy('created_at', 'desc'),
        startAfter(lastDoc),
        limit(pageLimit)
      );
    }

    const querySnapshot = await getDocs(q);
    
    const jobs = [];
    let lastDocument = null;

    querySnapshot.forEach((docSnapshot) => {
      const jobData = docSnapshot.data();
      jobs.push({
        job_id: jobData.job_id || docSnapshot.id, // Use job_id from data or fallback to doc ID
        id: docSnapshot.id, // Keep document ID for reference
        ...jobData,
        // Convert Firestore Timestamps to ISO strings
        created_at: jobData.created_at?.toDate?.()?.toISOString() || jobData.created_at,
        updated_at: jobData.updated_at?.toDate?.()?.toISOString() || jobData.updated_at,
        completed_at: jobData.completed_at?.toDate?.()?.toISOString() || jobData.completed_at,
      });
      lastDocument = docSnapshot;
    });

    return {
      jobs,
      lastDoc: lastDocument,
      hasMore: querySnapshot.docs.length === pageLimit
    };
  } catch (error) {
    console.error('[FIRESTORE] Error querying user jobs:', error);
    throw error;
  }
};

/**
 * Get a single job by ID
 * @param {string} jobId - Job ID
 * @param {string} userId - User ID (for security - ensures user can only access their own jobs)
 * @returns {Promise<object|null>}
 */
export const getJobById = async (jobId, userId) => {
  try {
    if (!jobId || !userId) {
      throw new Error('Job ID and User ID are required');
    }

    const jobRef = doc(db, JOBS_COLLECTION, jobId);
    const jobSnap = await getDoc(jobRef);

    if (!jobSnap.exists()) {
      return null;
    }

    const jobData = jobSnap.data();

    // Security check: ensure the job belongs to the user
    if (jobData.user_id !== userId) {
      throw new Error('Unauthorized: Job does not belong to this user');
    }

    // Convert Firestore Timestamps to ISO strings
    return {
      job_id: jobData.job_id || jobSnap.id, // Use job_id from data or fallback to doc ID
      id: jobSnap.id, // Keep document ID for reference
      ...jobData,
      created_at: jobData.created_at?.toDate?.()?.toISOString() || jobData.created_at,
      updated_at: jobData.updated_at?.toDate?.()?.toISOString() || jobData.updated_at,
      completed_at: jobData.completed_at?.toDate?.()?.toISOString() || jobData.completed_at,
    };
  } catch (error) {
    console.error('[FIRESTORE] Error getting job:', error);
    throw error;
  }
};

/**
 * Convert Firestore document snapshot to job object with proper date formatting
 * @param {DocumentSnapshot} docSnapshot - Firestore document snapshot
 * @returns {object} Job object with formatted dates
 */
const formatJobDocument = (docSnapshot) => {
  const data = docSnapshot.data();
  return {
    id: docSnapshot.id,
    ...data,
    created_at: data.created_at?.toDate?.()?.toISOString() || data.created_at,
    updated_at: data.updated_at?.toDate?.()?.toISOString() || data.updated_at,
    completed_at: data.completed_at?.toDate?.()?.toISOString() || data.completed_at,
  };
};

