import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider, useAuth } from "../contexts/AuthContext";
import Upload from "../components/Upload";
import Projects from "../components/Projects";

const AppContent = () => {
  const { user, loading, signInWithGoogle, signOut } = useAuth();
  const [currentView, setCurrentView] = useState("upload"); // "upload" or "projects"

  const handleJobCreated = (jobId) => {
    // Switch to projects view after job creation
    setCurrentView("projects");
    // Optionally refresh projects list
    window.location.reload();
  };

  const handleProjectClick = (jobId) => {
    // Open project in webapp
    window.open(`https://clippr.site/projects/${jobId}`, "_blank");
  };

  const containerStyle = {
    width: "100%",
    minHeight: "100vh",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
  };

  const navStyle = {
    background: "white",
    padding: "16px 24px",
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "24px",
  };

  const navButtonStyle = {
    padding: "8px 16px",
    borderRadius: "8px",
    border: "none",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    marginRight: "8px",
    background: "transparent",
    color: "#666",
    transition: "all 0.2s ease",
  };

  const activeNavButtonStyle = {
    ...navButtonStyle,
    background: "#667eea",
    color: "white",
  };

  const signOutButtonStyle = {
    padding: "8px 16px",
    borderRadius: "8px",
    border: "1px solid #e9ecef",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    background: "#f8f9fa",
    color: "#666",
  };

  const authCardStyle = {
    background: "white",
    borderRadius: "16px",
    padding: "48px",
    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)",
    textAlign: "center",
    maxWidth: "600px",
    width: "100%",
    margin: "40px auto",
  };

  const titleStyle = {
    fontSize: "32px",
    fontWeight: "700",
    color: "#1a1a1a",
    marginBottom: "16px",
  };

  const subtitleStyle = {
    fontSize: "18px",
    color: "#666",
    marginBottom: "32px",
    lineHeight: "1.6",
  };

  const primaryButtonStyle = {
    width: "100%",
    padding: "14px 28px",
    borderRadius: "8px",
    border: "none",
    fontSize: "16px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.2s ease",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "white",
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{ ...authCardStyle, margin: "100px auto" }}>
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
          <p style={{ marginTop: "16px", color: "#666" }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={containerStyle}>
        <div style={authCardStyle}>
          <h1 style={titleStyle}>ClipForge Extension</h1>
          <p style={subtitleStyle}>
            Welcome to ClipForge! Sign in with Google to get started.
          </p>
          <button
            style={primaryButtonStyle}
            onClick={signInWithGoogle}
            onMouseOver={(e) => {
              e.target.style.transform = "translateY(-2px)";
              e.target.style.boxShadow = "0 4px 16px rgba(102, 126, 234, 0.4)";
            }}
            onMouseOut={(e) => {
              e.target.style.transform = "translateY(0)";
              e.target.style.boxShadow = "none";
            }}
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <nav style={navStyle}>
        <div>
          <button
            style={
              currentView === "upload" ? activeNavButtonStyle : navButtonStyle
            }
            onClick={() => setCurrentView("upload")}
          >
            Upload
          </button>
          <button
            style={
              currentView === "projects" ? activeNavButtonStyle : navButtonStyle
            }
            onClick={() => setCurrentView("projects")}
          >
            Projects
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {user.photoURL && (
            <img
              src={user.photoURL}
              alt={user.displayName || user.email}
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "50%",
              }}
            />
          )}
          <span style={{ color: "#666", fontSize: "14px" }}>
            {user.displayName || user.email}
          </span>
          <button style={signOutButtonStyle} onClick={signOut}>
            Sign Out
          </button>
        </div>
      </nav>

      {currentView === "upload" ? (
        <Upload onJobCreated={handleJobCreated} />
      ) : (
        <Projects onProjectClick={handleProjectClick} />
      )}
    </div>
  );
};

const Tab = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

// Initialize React app
console.log("[TAB] Initializing React app...");
const container = document.getElementById("root");
const root = createRoot(container);
root.render(<Tab />);
