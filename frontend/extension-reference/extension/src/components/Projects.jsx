import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { getJobs } from "../lib/api";

const Projects = ({ onProjectClick }) => {
  const { user, getToken } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const fetchJobs = async () => {
      if (!user) return;

      try {
        setLoading(true);
        const jobsList = await getJobs(getToken);
        // Handle both array and object response formats
        const jobsArray = Array.isArray(jobsList) ? jobsList : jobsList.jobs || [];
        // Filter out jobs with visibility: false
        const visibleJobs = jobsArray.filter((job) => job.visibility !== false);
        setJobs(visibleJobs);
      } catch (error) {
        console.error("Error fetching jobs:", error);
        alert("Failed to load projects: " + (error.message || "Unknown error"));
      } finally {
        setLoading(false);
      }
    };

    fetchJobs();
  }, [user, getToken]);

  const filteredJobs = jobs.filter((job) => {
    if (filter === "completed") {
      return (
        job.status === "Completed" ||
        job.status === "Ready" ||
        job.status === "Complete"
      );
    }
    if (filter === "processing") {
      return (
        job.status !== "Completed" &&
        job.status !== "Ready" &&
        job.status !== "Complete"
      );
    }
    return true;
  });

  const formatDate = (date) => {
    if (!date) return "Unknown";
    try {
      if (typeof date.toDate === "function") {
        return date.toDate().toLocaleDateString();
      }
      if (date.seconds) {
        return new Date(date.seconds * 1000).toLocaleDateString();
      }
      if (date instanceof Date) {
        return date.toLocaleDateString();
      }
      return new Date(date).toLocaleDateString();
    } catch {
      return "Unknown";
    }
  };

  const containerStyle = {
    width: "100%",
    maxWidth: "1000px",
    margin: "0 auto",
    padding: "24px",
  };

  const cardStyle = {
    background: "white",
    borderRadius: "12px",
    padding: "24px",
    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.1)",
    marginBottom: "16px",
    cursor: "pointer",
    transition: "all 0.2s ease",
  };

  const titleStyle = {
    fontSize: "24px",
    fontWeight: "700",
    color: "#1a1a1a",
    marginBottom: "24px",
  };

  const filterButtonStyle = {
    padding: "8px 16px",
    borderRadius: "8px",
    border: "none",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    marginRight: "8px",
    marginBottom: "8px",
    transition: "all 0.2s ease",
  };

  const getStatusColor = (status) => {
    if (status === "Completed" || status === "Ready" || status === "Complete") {
      return { background: "#d1fae5", color: "#065f46" };
    }
    if (status === "Job Created") {
      return { background: "#dbeafe", color: "#1e40af" };
    }
    return { background: "#fef3c7", color: "#92400e" };
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: "center", padding: "48px" }}>
          <div
            style={{
              display: "inline-block",
              width: "40px",
              height: "40px",
              border: "4px solid #e9ecef",
              borderTop: "4px solid #667eea",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
            }}
          />
          <p style={{ marginTop: "16px", color: "#666" }}>Loading projects...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <h2 style={titleStyle}>My Projects</h2>

      <div style={{ marginBottom: "24px" }}>
        <button
          style={{
            ...filterButtonStyle,
            background: filter === "all" ? "#667eea" : "#f8f9fa",
            color: filter === "all" ? "white" : "#666",
          }}
          onClick={() => setFilter("all")}
        >
          All ({jobs.length})
        </button>
        <button
          style={{
            ...filterButtonStyle,
            background: filter === "completed" ? "#667eea" : "#f8f9fa",
            color: filter === "completed" ? "white" : "#666",
          }}
          onClick={() => setFilter("completed")}
        >
          Completed (
          {jobs.filter(
            (j) =>
              j.status === "Completed" ||
              j.status === "Ready" ||
              j.status === "Complete"
          ).length}
          )
        </button>
        <button
          style={{
            ...filterButtonStyle,
            background: filter === "processing" ? "#667eea" : "#f8f9fa",
            color: filter === "processing" ? "white" : "#666",
          }}
          onClick={() => setFilter("processing")}
        >
          Processing (
          {jobs.filter(
            (j) =>
              j.status !== "Completed" &&
              j.status !== "Ready" &&
              j.status !== "Complete"
          ).length}
          )
        </button>
      </div>

      {filteredJobs.length === 0 ? (
        <div
          style={{
            ...cardStyle,
            textAlign: "center",
            padding: "48px",
            cursor: "default",
          }}
        >
          <p style={{ color: "#666", fontSize: "16px" }}>
            {filter === "all"
              ? "No projects yet. Upload a video to get started!"
              : `No ${filter} projects.`}
          </p>
        </div>
      ) : (
        filteredJobs.map((job) => (
          <div
            key={job.jobID}
            style={cardStyle}
            onClick={() => {
              if (onProjectClick) {
                onProjectClick(job.jobID);
              }
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 16px rgba(0, 0, 0, 0.1)";
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <div style={{ flex: 1 }}>
                <h3
                  style={{
                    fontSize: "18px",
                    fontWeight: "600",
                    color: "#1a1a1a",
                    marginBottom: "8px",
                  }}
                >
                  {job.video_title || job.videoTitle || "Untitled Video"}
                </h3>
                <p style={{ color: "#666", fontSize: "14px", marginBottom: "12px" }}>
                  {job.status_description || job.status}
                </p>
                <div
                  style={{
                    display: "flex",
                    gap: "16px",
                    flexWrap: "wrap",
                    fontSize: "14px",
                    color: "#666",
                  }}
                >
                  <span>📅 {formatDate(job.createdAt)}</span>
                  {job.video_duration && (
                    <span>
                      ⏱️ {Math.floor(job.video_duration / 60)}m{" "}
                      {job.video_duration % 60}s
                    </span>
                  )}
                  <span
                    style={{
                      ...getStatusColor(job.status),
                      padding: "4px 12px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      fontWeight: "600",
                    }}
                  >
                    {job.status}
                  </span>
                </div>
              </div>
              {job.thumbnail_url && (
                <img
                  src={job.thumbnail_url}
                  alt="Thumbnail"
                  style={{
                    width: "120px",
                    height: "80px",
                    objectFit: "cover",
                    borderRadius: "8px",
                    marginLeft: "16px",
                  }}
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default Projects;

