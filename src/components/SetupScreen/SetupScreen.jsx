import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./SetupScreen.css";

const API_BASE_URL = "https://localhost:44321/api/public/device-assignments";

const SetupScreen = () => {
  const navigate = useNavigate();
  const scrollRef = useRef(null);

  const [step, setStep] = useState(1);
  const [stores, setStores] = useState([]);
  const [devices, setDevices] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [selectedStore, setSelectedStore] = useState(null);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [selectedAssignment, setSelectedAssignment] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expandedPreviews, setExpandedPreviews] = useState({});
  const [showSpecs, setShowSpecs] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    loadStores();

    const savedStore = localStorage.getItem("selectedStore");
    const savedDevice = localStorage.getItem("selectedDevice");
    const savedAssignment = localStorage.getItem("selectedAssignment");

    if (savedStore) setSelectedStore(JSON.parse(savedStore));
    if (savedDevice) setSelectedDevice(JSON.parse(savedDevice));
    if (savedAssignment) setSelectedAssignment(JSON.parse(savedAssignment));
  }, []);

  useEffect(() => {
    const updateScrollButtons = () => {
      if (scrollRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
        setCanScrollLeft(scrollLeft > 0);
        setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
      }
    };

    const scrollElement = scrollRef.current;
    if (scrollElement) {
      updateScrollButtons();
      scrollElement.addEventListener("scroll", updateScrollButtons);
      window.addEventListener("resize", updateScrollButtons);

      return () => {
        scrollElement.removeEventListener("scroll", updateScrollButtons);
        window.removeEventListener("resize", updateScrollButtons);
      };
    }
  }, [stores, devices, assignments, step]);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = 320;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const loadStores = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/stores`);
      if (response.data.success) {
        setStores(response.data.data.stores);
      }
    } catch (err) {
      console.error("Error loading stores:", err);
      setError("Failed to load stores. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const loadDevices = async (storeId) => {
    setLoading(true);
    try {
      const deviceType = "Standard";
      const response = await axios.get(
        `${API_BASE_URL}/devices/store/${storeId}`,
        {
          params: {
            deviceType: deviceType,
          },
        },
      );
      if (response.data.success) {
        setDevices(response.data.data.devices);
        console.log(response);
        setStep(2);
      }
    } catch (err) {
      console.error("Error loading devices:", err);
      setError("Failed to load devices. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const loadAssignments = async (deviceId) => {
    setLoading(true);
    try {
      const response = await axios.get(
        `${API_BASE_URL}/device/${deviceId}?storeId=${selectedStore.id}`,
      );
      if (response.data.success) {
        setAssignments(response.data.data.assignments);
        setStep(3);
      }
    } catch (err) {
      console.error("Error loading assignments:", err);
      setError("Failed to load content. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleStoreSelect = (store) => {
    setSelectedStore(store);
    localStorage.setItem("selectedStore", JSON.stringify(store));
    localStorage.setItem("selectedStoreId", store.id);
    loadDevices(store.id);
  };

  const handleDeviceSelect = (device) => {
    setSelectedDevice(device);
    localStorage.setItem("selectedDevice", JSON.stringify(device));
    localStorage.setItem("selectedDeviceId", device.id);
    localStorage.setItem("deviceType", device.deviceType);
    loadAssignments(device.id);
  };

  const handleAssignmentSelect = (assignment) => {
    setSelectedAssignment(assignment);
    localStorage.setItem("selectedAssignment", JSON.stringify(assignment));
    localStorage.setItem("selectedAssignmentId", assignment.id);
    localStorage.setItem("assignmentUpdatedDate", new Date().toISOString());
    localStorage.setItem("isConfigured", "true");
    navigate("/display");
  };

  const togglePreview = (assignmentId, e) => {
    e.stopPropagation();
    setExpandedPreviews((prev) => ({
      ...prev,
      [assignmentId]: !prev[assignmentId],
    }));
  };

  const getContentTypeLabel = (contentType) => {
    switch (contentType) {
      case 1:
        return "Text Message";
      case 2:
        return "Image";
      case 3:
        return "Video";
      case 4:
        return "Custom";
      default:
        return "Unknown";
    }
  };

  const getContentTypeIcon = (contentType) => {
    switch (contentType) {
      case 1:
        return "fa-align-left";
      case 2:
        return "fa-image";
      case 3:
        return "fa-video";
      case 4:
        return "fa-puzzle-piece";
      default:
        return "fa-file";
    }
  };

  const getContentTypeBadgeClass = (contentType) => {
    switch (contentType) {
      case 1:
        return "text-badge";
      case 2:
        return "image-badge";
      case 3:
        return "video-badge";
      default:
        return "badge-value";
    }
  };

  const getFileUrl = (url) => {
    if (!url) return null;
    if (url.startsWith("http")) return url;
    const cleanUrl = url.startsWith("/") ? url.substring(1) : url;
    return `https://localhost:44321/${cleanUrl}`;
  };

  const renderPreviewContent = (assignment) => {
    const fullFileUrl = getFileUrl(assignment.fileUrl);

    if (fullFileUrl) {
      if (assignment.contentType === 2) {
        return (
          <img
            src={fullFileUrl}
            alt="Preview"
            className="content-preview"
            onError={(e) => {
              e.target.style.display = "none";
              e.target.parentElement.innerHTML =
                '<div class="text-preview">Image preview unavailable</div>';
            }}
          />
        );
      } else if (assignment.contentType === 3) {
        return (
          <video className="content-preview" muted controls>
            <source src={fullFileUrl} type="video/mp4" />
          </video>
        );
      }
    } else if (assignment.contentData) {
      return (
        <div
          className="text-preview"
          dangerouslySetInnerHTML={{ __html: assignment.contentData }}
        />
      );
    }
    return <div className="text-preview">No preview available</div>;
  };

  return (
    <div className="setup-container">
      <div className="setup-header">
        <h1>📱 Digital Signage Setup</h1>
        <div className="setup-steps">
          <div className={`step ${step >= 1 ? "active" : ""}`}>
            <span className="step-number">1</span>
            <span className="step-label">Select Store</span>
          </div>
          <div className={`step ${step >= 2 ? "active" : ""}`}>
            <span className="step-number">2</span>
            <span className="step-label">Select Device</span>
          </div>
          <div className={`step ${step >= 3 ? "active" : ""}`}>
            <span className="step-number">3</span>
            <span className="step-label">Select Content</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          <i className="fas fa-exclamation-circle"></i>
          {error}
          <button className="btn-close" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}

      <div className="setup-content">
        {step === 1 && (
          <div className="store-selection">
            <h3>Select Your Store</h3>
            <div className="scroll-container">
              {canScrollLeft && (
                <div className="scroll-nav left" onClick={() => scroll("left")}>
                  <i className="fas fa-chevron-left"></i>
                </div>
              )}
              {canScrollRight && (
                <div
                  className="scroll-nav right"
                  onClick={() => scroll("right")}
                >
                  <i className="fas fa-chevron-right"></i>
                </div>
              )}
              <div className="scroll-wrapper" ref={scrollRef}>
                {stores.map((store) => (
                  <div
                    key={store.id}
                    className={`store-card ${selectedStore?.id === store.id ? "selected" : ""}`}
                    onClick={() => handleStoreSelect(store)}
                  >
                    <div className="store-icon">
                      <i className="fas fa-store"></i>
                    </div>
                    <h4>{store.storeName}</h4>
                    <p className="store-code">{store.storeCode}</p>
                    <span
                      className={`status-badge ${store.isActive ? "active" : "inactive"}`}
                    >
                      {store.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="device-selection">
            <h3>Select Your Device</h3>
            <div className="navigation-buttons">
              <button
                className="btn btn-outline-secondary"
                onClick={() => setStep(1)}
              >
                <i className="fas fa-arrow-left"></i> Back to Stores
              </button>
            </div>
            <div className="scroll-container">
              {canScrollLeft && (
                <div className="scroll-nav left" onClick={() => scroll("left")}>
                  <i className="fas fa-chevron-left"></i>
                </div>
              )}
              {canScrollRight && (
                <div
                  className="scroll-nav right"
                  onClick={() => scroll("right")}
                >
                  <i className="fas fa-chevron-right"></i>
                </div>
              )}
              <div className="scroll-wrapper" ref={scrollRef}>
                {devices.map((device) => (
                  <div
                    key={device.id}
                    className={`device-card ${selectedDevice?.id === device.id ? "selected" : ""}`}
                    onClick={() => handleDeviceSelect(device)}
                  >
                    <div className="device-icon">
                      <i className="fas fa-tablet-alt"></i>
                    </div>
                    <h5>{device.deviceName}</h5>
                    <p className="device-mac">{device.deviceMac}</p>
                    <div className="device-info">
                      <span className="device-type">
                        <i className="fas fa-microchip"></i>
                        {device.deviceType}
                      </span>
                      {device.ipAddress && (
                        <span className="device-ip">
                          <i className="fas fa-network-wired"></i>
                          {device.ipAddress}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="assignment-selection">
            <h3>Select Your Content</h3>
            <div className="navigation-buttons">
              <button
                className="btn btn-outline-secondary"
                onClick={() => setStep(1)}
              >
                <i className="fas fa-store"></i> Change Store
              </button>
              <button
                className="btn btn-outline-secondary"
                onClick={() => setStep(2)}
              >
                <i className="fas fa-tablet-alt"></i> Change Device
              </button>
            </div>
            <div className="scroll-container">
              {canScrollLeft && (
                <div className="scroll-nav left" onClick={() => scroll("left")}>
                  <i className="fas fa-chevron-left"></i>
                </div>
              )}
              {canScrollRight && (
                <div
                  className="scroll-nav right"
                  onClick={() => scroll("right")}
                >
                  <i className="fas fa-chevron-right"></i>
                </div>
              )}
              <div className="scroll-wrapper" ref={scrollRef}>
                {assignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className={`assignment-card ${selectedAssignment?.id === assignment.id ? "selected" : ""} ${expandedPreviews[assignment.id] ? "preview-expanded" : ""}`}
                    onClick={() => handleAssignmentSelect(assignment)}
                  >
                    {/* Card Header */}
                    <div className="assignment-card-header">
                      <div className="assignment-icon-combo">
                        <i className="fas fa-tablet-alt"></i>
                        <i className="fas fa-arrow-right arrow"></i>
                        <i
                          className={`fas ${getContentTypeIcon(assignment.contentType)}`}
                        ></i>
                      </div>
                      <div className="assignment-card-title">
                        Device & Message
                      </div>
                      <div className="assignment-card-subtitle">
                        Content Assignment
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="assignment-card-body">
                      <div className="assignment-info-row">
                        <span className="assignment-info-label">Device:</span>
                        <span className="assignment-info-value">
                          {selectedDevice?.deviceName}
                        </span>
                      </div>

                      <div className="assignment-info-row">
                        <span className="assignment-info-label">Message:</span>
                        <span className="assignment-info-value">
                          {assignment.messageTitle}
                        </span>
                      </div>

                      <div className="assignment-info-row">
                        <span className="assignment-info-label">Type:</span>
                        <span
                          className={`assignment-info-value badge-value ${getContentTypeBadgeClass(assignment.contentType)}`}
                        >
                          {getContentTypeLabel(assignment.contentType)}
                        </span>
                      </div>

                      <div className="assignment-info-row">
                        <span className="assignment-info-label">Duration:</span>
                        <span className="assignment-info-value">
                          <i className="fas fa-clock"></i> {assignment.duration}
                          s
                        </span>
                      </div>

                      <div className="assignment-info-row">
                        <span className="assignment-info-label">Order:</span>
                        <span className="assignment-info-value">
                          {assignment.displayOrder}
                        </span>
                      </div>

                      <div className="assignment-info-row">
                        <span className="assignment-info-label">Status:</span>
                        <span
                          className={`assignment-info-value ${assignment.isActive ? "active-status" : "inactive-status"}`}
                        >
                          <i className="fas fa-circle"></i>
                          {assignment.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>

                      {/* Preview Section */}
                      <div className="assignment-preview-section">
                        <button
                          className="preview-toggle-btn"
                          onClick={(e) => togglePreview(assignment.id, e)}
                        >
                          <i className="fas fa-eye"></i>
                          {expandedPreviews[assignment.id]
                            ? "Hide Preview"
                            : "Show Preview"}
                          <i className="fas fa-chevron-down"></i>
                        </button>

                        <div className="assignment-preview-container">
                          <div className="assignment-preview-content">
                            {renderPreviewContent(assignment)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Device Specifications Panel */}
      {selectedDevice && (
        <div className={`device-specs-panel ${showSpecs ? "visible" : ""}`}>
          <div className="device-specs-header">
            <h4>Device Specifications</h4>
            <button
              className="close-specs-btn"
              onClick={() => setShowSpecs(false)}
            >
              ×
            </button>
          </div>
          <div className="device-specs-body">
            <div className="spec-item">
              <span className="spec-label">Device Name</span>
              <span className="spec-value">{selectedDevice.deviceName}</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">MAC Address</span>
              <span className="spec-value">{selectedDevice.deviceMac}</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Device Type</span>
              <span className="spec-value">{selectedDevice.deviceType}</span>
            </div>
            {selectedDevice.ipAddress && (
              <div className="spec-item">
                <span className="spec-label">IP Address</span>
                <span className="spec-value">{selectedDevice.ipAddress}</span>
              </div>
            )}
            {selectedDevice.deviceScreenWidth &&
              selectedDevice.deviceScreenHeight && (
                <>
                  <div className="spec-item">
                    <span className="spec-label">Resolution</span>
                    <span className="spec-value">
                      {selectedDevice.deviceScreenWidth} ×{" "}
                      {selectedDevice.deviceScreenHeight}
                    </span>
                  </div>
                  <div className="spec-item">
                    <span className="spec-label">Orientation</span>
                    <span className="spec-value">
                      {selectedDevice.deviceScreenWidth >=
                      selectedDevice.deviceScreenHeight
                        ? "Landscape"
                        : "Portrait"}
                    </span>
                  </div>
                </>
              )}
          </div>
        </div>
      )}

      {loading && (
        <div className="loading-overlay">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default SetupScreen;
