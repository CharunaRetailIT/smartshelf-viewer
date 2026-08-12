import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import * as signalR from "@microsoft/signalr";
import "./DisplayScreen.css";
import { FullScreen, useFullScreenHandle } from "react-full-screen";

const API_BASE_URL = "https://localhost:44321/api/public/device-assignments";
const SIGNALR_URL = "https://localhost:44321/deviceHub";

const ContentType = {
  GENERAL_MESSAGE: 1,
  IMAGE: 2,
  VIDEO: 3,
  CUSTOM: 4,
};

const DisplayScreen = () => {
  const navigate = useNavigate();
  const connectionRef = useRef(null);
  const fullscreenHandle = useFullScreenHandle();

  const [currentAssignment, setCurrentAssignment] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [contentLoadError, setContentLoadError] = useState("");
  const [showExitPrompt, setShowExitPrompt] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [showFullscreenHint, setShowFullscreenHint] = useState(false);

  useEffect(() => {
    // Check if configuration exists
    const storeId = localStorage.getItem("selectedStoreId");
    const deviceId = localStorage.getItem("selectedDeviceId");
    const assignmentId = localStorage.getItem("selectedAssignmentId");

    if (!storeId || !deviceId || !assignmentId) {
      navigate("/setup");
      return;
    }

    loadCurrentAssignment();
    setupSignalRConnection();

    // Auto-refresh every 30 seconds
    const refreshInterval = setInterval(loadCurrentAssignment, 30000);

    // Handle keyboard shortcuts
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (fullscreenHandle.active) {
          e.preventDefault();
          setShowExitPrompt(true);
        }
      } else if (e.key === "f" || e.key === "F") {
        if (!fullscreenHandle.active) {
          e.preventDefault();
          fullscreenHandle.enter();
          setShowFullscreenHint(false);
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    // Show fullscreen hint after 2 seconds
    const hintTimer = setTimeout(() => {
      if (!fullscreenHandle.active) {
        setShowFullscreenHint(true);
      }
    }, 2000);

    return () => {
      clearInterval(refreshInterval);
      clearTimeout(hintTimer);
      if (connectionRef.current) {
        connectionRef.current.stop();
      }
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [navigate]);

  const loadCurrentAssignment = async () => {
    try {
      const deviceId = localStorage.getItem("selectedDeviceId");
      const storeId = localStorage.getItem("selectedStoreId");
      const assignmentId = localStorage.getItem("selectedAssignmentId");

      const response = await axios.get(
        `${API_BASE_URL}/device/${deviceId}?storeId=${storeId}`,
      );

      if (response.data.success) {
        const assignments = response.data.data.assignments;
        const current = assignments.find((a) => a.id == assignmentId);

        if (current) {
          setCurrentAssignment(current);
          setError("");
          setContentLoadError("");

          joinSignalRGroup(current);
        } else {
          setError("Selected assignment not found. Please reconfigure.");
        }
      }
    } catch (err) {
      console.error("Error loading assignment:", err);
      setError("Failed to load current content");
    } finally {
      setIsLoading(false);
    }
  };

  const setupSignalRConnection = () => {
    connectionRef.current = new signalR.HubConnectionBuilder()
      .withUrl(SIGNALR_URL, {
        skipNegotiation: true,
        transport: signalR.HttpTransportType.WebSockets,
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Information)
      .build();

    connectionRef.current.on("AssignmentChanged", (data) => {
      console.log("Assignment changed received:", data);

      const currentAssignmentId = localStorage.getItem("selectedAssignmentId");

      if (data.Data && data.Data.Id == currentAssignmentId) {
        loadCurrentAssignment();
        showNotification("Content updated");
      }
    });

    connectionRef.current.onreconnecting(() => {
      setConnectionStatus("reconnecting");
    });

    connectionRef.current.onreconnected(() => {
      setConnectionStatus("connected");
      if (currentAssignment) {
        joinSignalRGroup(currentAssignment);
      }
    });

    connectionRef.current.onclose(() => {
      setConnectionStatus("disconnected");
    });

    connectionRef.current
      .start()
      .then(() => {
        setConnectionStatus("connected");
        console.log("SignalR Connected");
      })
      .catch((err) => {
        console.error("SignalR Connection Error:", err);
        setConnectionStatus("error");
      });
  };

  const joinSignalRGroup = (assignment) => {
    if (connectionRef.current && connectionStatus === "connected") {
      const deviceType =
        assignment.deviceType ||
        localStorage.getItem("deviceType") ||
        "unknown";
      const storeId = localStorage.getItem("selectedStoreId");

      connectionRef.current
        .invoke("JoinDeviceGroup", deviceType, storeId)
        .then(() => console.log(`Joined group for ${deviceType}-${storeId}`))
        .catch((err) => console.error("Error joining group:", err));
    }
  };

  const getFileUrl = (fileUrl) => {
    if (!fileUrl) return null;
    if (fileUrl.startsWith("http")) return fileUrl;
    const cleanUrl = fileUrl.startsWith("/") ? fileUrl.substring(1) : fileUrl;
    return `https://localhost:44321/${cleanUrl}`;
  };

  const showNotification = (message) => {
    const notification = document.createElement("div");
    notification.className = `notification`;
    notification.innerHTML = `
      <div class="notification-content">
        <i class="fas fa-info-circle"></i>
        <span>${message}</span>
      </div>
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.classList.add("fade-out");
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  };

  const handleReconfigure = () => {
    if (connectionRef.current) {
      connectionRef.current.stop();
    }

    if (fullscreenHandle.active) {
      fullscreenHandle.exit();
    }
    setShowExitPrompt(false);

    localStorage.removeItem("selectedStoreId");
    localStorage.removeItem("selectedStore");
    localStorage.removeItem("selectedDeviceId");
    localStorage.removeItem("selectedDevice");
    localStorage.removeItem("selectedAssignmentId");
    localStorage.removeItem("selectedAssignment");
    localStorage.removeItem("isConfigured");
    localStorage.removeItem("deviceType");
    localStorage.removeItem("assignmentUpdatedDate");

    navigate("/setup");
  };

  const handleRefresh = () => {
    setIsLoading(true);
    loadCurrentAssignment();
    showNotification("Content refreshed");
  };

  const handleContinueFullscreen = () => {
    setShowExitPrompt(false);
    fullscreenHandle.enter();
  };

  const handleHideExitPrompt = () => {
    setShowExitPrompt(false);
  };

  const renderContent = () => {
    if (!currentAssignment) return null;

    const { contentType, contentData, fileUrl, messageTitle } =
      currentAssignment;
    const fullFileUrl = getFileUrl(fileUrl);

    const renderDeviceContent = () => {
      switch (contentType) {
        case ContentType.GENERAL_MESSAGE:
          return (
            <div className="device-text-content">
              <div className="device-message-title">{messageTitle}</div>
              <div
                className="device-message-content"
                dangerouslySetInnerHTML={{ __html: contentData || "" }}
              />
            </div>
          );

        case ContentType.VIDEO:
          return (
            <div className="device-video-content">
              <video
                key={fullFileUrl}
                autoPlay
                loop
                muted
                playsInline
                className="device-video"
                onError={(e) => {
                  console.error("Video load error:", e);
                  setContentLoadError(`Failed to load video`);
                }}
                onLoadedData={() => setContentLoadError("")}
              >
                {fullFileUrl && <source src={fullFileUrl} type="video/mp4" />}
                Your browser does not support the video tag.
              </video>
              {messageTitle && (
                <div className="device-video-overlay">
                  <div className="device-video-title">{messageTitle}</div>
                </div>
              )}
            </div>
          );

        case ContentType.IMAGE:
          return (
            <div className="device-image-content">
              {fullFileUrl && (
                <img
                  key={fullFileUrl}
                  src={fullFileUrl}
                  alt={messageTitle}
                  className="device-image"
                  onError={(e) => {
                    console.error("Image load error:", e);
                    setContentLoadError(`Failed to load image`);
                  }}
                  onLoad={() => setContentLoadError("")}
                />
              )}
              {messageTitle && (
                <div className="device-image-overlay">
                  <div className="device-image-title">{messageTitle}</div>
                </div>
              )}
            </div>
          );

        default:
          return (
            <div className="device-unsupported-content">
              <div className="device-error-title">{messageTitle}</div>
              <div className="device-error-message">
                Content type not supported
              </div>
            </div>
          );
      }
    };

    return <div className="content-container">{renderDeviceContent()}</div>;
  };

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="spinner-border">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p>Loading display...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-screen">
        <div className="error-content">
          <i className="fas fa-exclamation-triangle"></i>
          <h2>Error Loading Display</h2>
          <p>{error}</p>
          <div className="mt-4">
            <button
              onClick={handleRefresh}
              className="btn btn-outline-primary me-2"
            >
              <i className="fas fa-sync"></i> Retry
            </button>
            <button onClick={handleReconfigure} className="btn btn-primary">
              <i className="fas fa-cog"></i> Reconfigure
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="display-screen">
      {/* Connection Status Indicator (only when not in fullscreen) */}
      {!fullscreenHandle.active && (
        <div className="status-indicator">
          <div className="connection-status">
            <i
              className={`fas fa-circle ${
                connectionStatus === "connected"
                  ? "connected"
                  : connectionStatus === "reconnecting"
                    ? "reconnecting"
                    : "disconnected"
              }`}
            ></i>
            <span>
              {connectionStatus === "connected"
                ? "Live"
                : connectionStatus === "reconnecting"
                  ? "Reconnecting..."
                  : "Offline"}
            </span>
          </div>
          <button
            onClick={fullscreenHandle.enter}
            className="enter-fullscreen-btn"
            title="Enter Fullscreen (F)"
          >
            <i className="fas fa-expand"></i>
            Fullscreen
          </button>
        </div>
      )}

      {/* Fullscreen Content */}
      <FullScreen handle={fullscreenHandle}>
        <div className="display-content">{renderContent()}</div>
      </FullScreen>

      {/* Fullscreen Hint */}
      {showFullscreenHint && !fullscreenHandle.active && (
        <div className="fullscreen-hint">
          <div className="hint-content">
            <i className="fas fa-expand"></i>
            <p>
              Click the Fullscreen button or press F to enter fullscreen mode
            </p>
            <button
              onClick={() => setShowFullscreenHint(false)}
              className="hint-close"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Exit Prompt Overlay */}
      {showExitPrompt && (
        <div className="exit-prompt-overlay">
          <div className="exit-prompt">
            <h3>Exit Fullscreen?</h3>
            <p>You're about to exit fullscreen mode</p>
            <div className="exit-prompt-buttons">
              <button
                onClick={handleContinueFullscreen}
                className="btn-continue"
              >
                <i className="fas fa-expand"></i>
                Stay in Fullscreen
              </button>
              <button onClick={handleReconfigure} className="btn-exit">
                <i className="fas fa-cog"></i>
                Exit to Settings
              </button>
            </div>
            <p className="exit-hint">Press F to enter fullscreen again</p>
            <button
              onClick={handleHideExitPrompt}
              className="btn-close-prompt"
              title="Close (Esc)"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Content Load Error */}
      {contentLoadError && (
        <div className="content-error-alert">
          <div className="alert">
            <i className="fas fa-exclamation-triangle"></i>
            {contentLoadError}
            <button
              onClick={() => setContentLoadError("")}
              className="btn-close"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DisplayScreen;
