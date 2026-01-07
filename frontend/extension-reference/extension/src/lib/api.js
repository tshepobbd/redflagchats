// API helper functions for Chrome extension
// Uses Firebase Auth for authentication (similar to webapp)

const API_BASE_URL = "https://xm1yhth057.execute-api.us-east-1.amazonaws.com";

// Make authenticated API request using Firebase token
// getToken should be a function that returns a Firebase ID token
export const apiRequest = async (endpoint, options = {}, getToken) => {
  if (!getToken) {
    throw new Error("getToken function is required");
  }

  try {
    const token = await getToken();
    if (!token) {
      throw new Error("Not authenticated");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { error: errorText };
      }
      throw new Error(errorData.error || errorData.message || `API error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("API request error:", error);
    throw error;
  }
};

// Get presigned upload URL
export const getPresignedUploadUrl = async (fileInfo, getToken) => {
  return apiRequest(
    "/video/presigned-upload",
    {
      method: "POST",
      body: JSON.stringify(fileInfo),
    },
    getToken
  );
};

// Confirm video upload
export const confirmVideoUpload = async (uploadData, getToken) => {
  return apiRequest(
    "/video/confirm-upload",
    {
      method: "POST",
      body: JSON.stringify(uploadData),
    },
    getToken
  );
};

// Create job
export const createJob = async (jobData, getToken) => {
  return apiRequest(
    "/jobs/create",
    {
      method: "POST",
      body: JSON.stringify(jobData),
    },
    getToken
  );
};

// Get all jobs
export const getJobs = async (getToken) => {
  return apiRequest("/jobs", {}, getToken);
};

// Get job by ID
export const getJobById = async (jobId, getToken) => {
  return apiRequest(`/jobs/${jobId}`, {}, getToken);
};

// Upload file to S3 with progress
export const uploadToS3 = (file, presignedData, onProgress) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress({
          loaded: event.loaded,
          total: event.total,
          percentage: Math.round((event.loaded / event.total) * 100),
        });
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          s3Key: presignedData.s3Key,
          bucket: presignedData.bucket,
          location: `s3://${presignedData.bucket}/${presignedData.s3Key}`,
        });
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener("error", () => reject(new Error("Network error")));
    xhr.addEventListener("abort", () => reject(new Error("Upload was cancelled")));

    xhr.open("PUT", presignedData.presignedUrl);
    xhr.send(file);
  });
};

// Get video duration from file
export const getVideoDurationFromFile = (file) => {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      resolve(video.duration);
    };
    video.onerror = () => reject(new Error("Failed to load video metadata"));
    video.src = URL.createObjectURL(file);
  });
};

