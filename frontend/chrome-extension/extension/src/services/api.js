import { API_ENDPOINTS } from '../config/api';
import { auth } from '../config/firebase';

/**
 * Create a job to analyze images for red flags
 * @param {File[]} images - Array of image files to analyze
 * @param {string} userId - Optional user ID (for testing)
 * @returns {Promise<Object>} - Job result with red flags
 */
export const createJob = async (images, userId = null) => {
  if (!images || images.length === 0) {
    throw new Error('No images provided');
  }

  // Create FormData for multipart/form-data upload
  const formData = new FormData();
  
  // Append all images
  images.forEach((image, index) => {
    formData.append('images', image);
  });

  // Add optional userId for testing
  if (userId) {
    formData.append('userId', userId);
  }

  try {
    const response = await fetch(API_ENDPOINTS.CREATE_JOB, {
      method: 'POST',
      body: formData,
      // Don't set Content-Type header - browser will set it with boundary
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error creating job:', error);
    throw error;
  }
};

/**
 * Get user's jobs with pagination
 * @param {string} userId - User ID
 * @param {number} limit - Number of jobs to fetch (default: 10)
 * @param {string} lastKey - Base64 encoded last evaluated key for pagination
 * @returns {Promise<Object>} - Jobs data with pagination info
 */
export const getJobs = async (userId, limit = 10, lastKey = null) => {
  try {
    const params = new URLSearchParams({
      userId,
      limit: limit.toString(),
    });

    if (lastKey) {
      params.append('lastKey', lastKey);
    }

    const response = await fetch(`${API_ENDPOINTS.GET_JOBS}?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching jobs:', error);
    throw error;
  }
};

/**
 * Get a single job by ID
 * @param {string} jobId - Job ID
 * @param {string} userId - User ID
 * @returns {Promise<Object>} - Job data
 */
export const getJob = async (jobId, userId) => {
  try {
    const response = await fetch(`${API_ENDPOINTS.GET_JOB(jobId)}?userId=${userId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching job:', error);
    throw error;
  }
};

/**
 * Refresh credits for free plan users (check if 30 days have passed and reset to 100)
 * @returns {Promise<Object>} - Result with credits info
 */
export const refreshCredits = async () => {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('User not authenticated');
    }

    const idToken = await currentUser.getIdToken();
    if (!idToken) {
      throw new Error('Failed to get ID token');
    }

    const response = await fetch(API_ENDPOINTS.REFRESH_CREDITS, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.error || errorData.details || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('[API] Error refreshing credits:', error);
    throw error;
  }
};

