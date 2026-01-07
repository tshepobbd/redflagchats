import React, { useState, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  getPresignedUploadUrl,
  confirmVideoUpload,
  uploadToS3,
  getVideoDurationFromFile,
  createJob,
} from "../lib/api";

const FREE_PLAN_FILE_SIZE_LIMIT = 300 * 1024 * 1024; // 300MB

const trimVideoTitle = (title) => {
  if (!title) return "";
  return title.length > 45 ? title.slice(0, 45) : title;
};

const Upload = ({ onJobCreated }) => {
  const { user, getToken } = useAuth();
  const [inputMode, setInputMode] = useState("upload");
  const [selectedFile, setSelectedFile] = useState(null);
  const [videoData, setVideoData] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isCreatingJob, setIsCreatingJob] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoTitle, setVideoTitle] = useState("");
  const [ratio, setRatio] = useState("9:16");
  const [backgroundStyle, setBackgroundStyle] = useState("blur");
  const [clipLength, setClipLength] = useState("Auto (0m-3m)");
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const fileInputRef = useRef(null);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > FREE_PLAN_FILE_SIZE_LIMIT) {
      const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
      const limitMB = (FREE_PLAN_FILE_SIZE_LIMIT / (1024 * 1024)).toFixed(0);
      alert(
        `File size limit exceeded!\n\n` +
          `Your file is ${fileSizeMB} MB, but the free plan allows files up to ${limitMB} MB.`
      );
      e.target.value = "";
      return;
    }

    setSelectedFile(file);
    setVideoTitle(trimVideoTitle(file.name.replace(/\.[^/.]+$/, "")));
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setIsUploading(true);
      setUploadProgress(0);

      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const clientDuration = await getVideoDurationFromFile(selectedFile);

      const presignedResponse = await getPresignedUploadUrl(
        {
          filename: selectedFile.name,
          contentType: selectedFile.type || "video/mp4",
          fileSize: selectedFile.size,
        },
        getToken
      );

      if (!presignedResponse.success) {
        throw new Error(presignedResponse.error || "Failed to get upload URL");
      }

      await uploadToS3(
        selectedFile,
        presignedResponse.data,
        (progress) => {
          setUploadProgress(progress.percentage);
        }
      );

      setUploadProgress(100);

      const LARGE_FILE_THRESHOLD = 100 * 1024 * 1024;
      let videoMetadata;

      if (selectedFile.size > LARGE_FILE_THRESHOLD) {
        videoMetadata = {
          success: true,
          data: {
            s3Key: presignedResponse.data.s3Key,
            duration: clientDuration,
            size: selectedFile.size,
            originalFilename: selectedFile.name,
          },
        };
      } else {
        const confirmResponse = await confirmVideoUpload(
          {
            uploadId: presignedResponse.data.uploadId,
            s3Key: presignedResponse.data.s3Key,
            filename: selectedFile.name,
            contentType: selectedFile.type || "video/mp4",
            fileSize: selectedFile.size,
            duration: clientDuration,
          },
          getToken
        );
        videoMetadata = confirmResponse;
      }

      if (videoMetadata.success) {
        setVideoData({
          s3Key: videoMetadata.data.s3Key,
          duration: videoMetadata.data.duration || clientDuration,
          size: videoMetadata.data.size || selectedFile.size,
          originalFilename: videoMetadata.data.originalFilename || selectedFile.name,
        });

        if (videoMetadata.data.duration) {
          setEndTime(videoMetadata.data.duration);
        }
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert(error.message || "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateJob = async () => {
    if (!videoData) return;

    try {
      setIsCreatingJob(true);

      const token = await getToken();
      if (!token) throw new Error("Not authenticated");

      const jobData = {
        uploadedVideoKey: videoData.s3Key,
        uploadedVideoDuration: videoData.duration,
        videoTitle: trimVideoTitle(videoTitle || "Untitled Video"),
        ratio: ratio,
        backgroundStyle: backgroundStyle,
        clipLength: clipLength,
        specificMoments: "Create engaging clips from this video",
        startTime,
        endTime: endTime || videoData.duration || 0,
      };

      const response = await createJob(jobData, getToken);
      
      if (onJobCreated) {
        onJobCreated(response.jobID);
      }
      
      // Reset form
      setVideoData(null);
      setSelectedFile(null);
      setVideoTitle("");
      setStartTime(0);
      setEndTime(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Job creation error:", error);
      alert(error.message || "Failed to create job");
    } finally {
      setIsCreatingJob(false);
    }
  };

  const containerStyle = {
    width: "100%",
    maxWidth: "800px",
    margin: "0 auto",
    padding: "24px",
  };

  const cardStyle = {
    background: "white",
    borderRadius: "12px",
    padding: "32px",
    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.1)",
    marginBottom: "24px",
  };

  const titleStyle = {
    fontSize: "24px",
    fontWeight: "700",
    color: "#1a1a1a",
    marginBottom: "24px",
  };

  const buttonStyle = {
    padding: "12px 24px",
    borderRadius: "8px",
    border: "none",
    fontSize: "16px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.2s ease",
    marginRight: "12px",
    marginTop: "12px",
  };

  const primaryButtonStyle = {
    ...buttonStyle,
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "white",
  };

  const secondaryButtonStyle = {
    ...buttonStyle,
    background: "#f8f9fa",
    color: "#666",
    border: "1px solid #e9ecef",
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <h2 style={titleStyle}>Upload Video</h2>

        {!videoData ? (
          <>
            <div style={{ marginBottom: "24px" }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                onChange={handleFileSelect}
                style={{ marginBottom: "16px" }}
              />
              {selectedFile && (
                <div style={{ marginBottom: "16px", color: "#666" }}>
                  Selected: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                </div>
              )}
            </div>

            {selectedFile && (
              <button
                style={primaryButtonStyle}
                onClick={handleUpload}
                disabled={isUploading}
              >
                {isUploading ? `Uploading... ${uploadProgress}%` : "Upload Video"}
              </button>
            )}

            {isUploading && (
              <div style={{ marginTop: "16px" }}>
                <div
                  style={{
                    width: "100%",
                    height: "8px",
                    background: "#e9ecef",
                    borderRadius: "4px",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${uploadProgress}%`,
                      height: "100%",
                      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div style={{ marginBottom: "24px" }}>
              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                  Video Title
                </label>
                <input
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e9ecef",
                    fontSize: "16px",
                  }}
                  maxLength={45}
                />
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                  Aspect Ratio
                </label>
                <select
                  value={ratio}
                  onChange={(e) => setRatio(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e9ecef",
                    fontSize: "16px",
                  }}
                >
                  <option value="9:16">9:16 (Vertical)</option>
                  <option value="16:9">16:9 (Horizontal)</option>
                  <option value="1:1">1:1 (Square)</option>
                </select>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                  Background Style
                </label>
                <select
                  value={backgroundStyle}
                  onChange={(e) => setBackgroundStyle(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e9ecef",
                    fontSize: "16px",
                  }}
                >
                  <option value="blur">Blur</option>
                  <option value="white">White</option>
                  <option value="black">Black</option>
                </select>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                  Clip Length
                </label>
                <select
                  value={clipLength}
                  onChange={(e) => setClipLength(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid #e9ecef",
                    fontSize: "16px",
                  }}
                >
                  <option value="Auto (0m-3m)">Auto (0m-3m)</option>
                  <option value="Short (0m-1m)">Short (0m-1m)</option>
                  <option value="Medium (1m-2m)">Medium (1m-2m)</option>
                  <option value="Long (2m-3m)">Long (2m-3m)</option>
                </select>
              </div>
            </div>

            <button
              style={primaryButtonStyle}
              onClick={handleCreateJob}
              disabled={isCreatingJob}
            >
              {isCreatingJob ? "Creating Project..." : "Create Project"}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default Upload;

