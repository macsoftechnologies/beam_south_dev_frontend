import React, { useState, useRef, useEffect } from "react";
import { validateUploadFiles } from "../../../utils/fileUploadValidation";
import { getPreferredCameraStream } from "../../../utils/cameraUtils";
import { resolveIncidentAttachmentUrl, classifyIncidentAttachment } from "../utils/incidentAttachmentUtils";

/**
 * Shared optional/editable incident photo & attachment uploader with live camera and file validation.
 */
export default function IncidentPhotoUploader({
  photos = [],
  onChange,
  onError,
  readOnly = false,
  maxFiles = 10,
  maxFileSizeMB = 20,
  label = "Heads-Up Notification photos & attachments",
  noteText = "Optional — up to 10 files (max 20 MB per file). Supported: JPG, PNG, WEBP, GIF, HEIC, PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, CSV.",
  emptyText = "No photos or attachments added.",
}) {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState("environment");
  const [localError, setLocalError] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const reportError = (msg) => {
    setLocalError(msg);
    if (typeof onError === "function") onError(msg);
  };

  const startCamera = async () => {
    setCameraFacing("environment");
    setIsCameraActive(true);
    setLocalError(null);
    try {
      const stream = await getPreferredCameraStream("environment");
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      reportError("Could not access camera: " + (err?.message || "Permission denied"));
      setIsCameraActive(false);
    }
  };

  const turnCamera = async () => {
    const nextFacing = cameraFacing === "environment" ? "user" : "environment";
    setCameraFacing(nextFacing);
    try {
      const stream = await getPreferredCameraStream(nextFacing, streamRef.current);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      reportError("Failed to switch camera: " + (err?.message || "Unavailable"));
    }
  };

  const capturePhoto = () => {
    if (photos.length >= maxFiles) {
      reportError(`Maximum ${maxFiles} files are allowed for ${label}.`);
      return;
    }
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");
      onChange([...photos, dataUrl]);
      setLocalError(null);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const { valid, errorMessage } = validateUploadFiles(files, {
        existingCount: photos.length,
        maxFiles,
        maxFileSizeMB,
        label,
      });
      if (!valid) {
        reportError(errorMessage);
        e.target.value = null;
        return;
      }
      Promise.all(
        files.map(
          (file) =>
            new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () =>
                resolve({
                  data: reader.result,
                  name: file.name,
                  type: file.type || "",
                });
              reader.readAsDataURL(file);
            })
        )
      ).then((results) => {
        onChange([...photos, ...results]);
        setLocalError(null);
      });
    }
    e.target.value = null;
  };

  const removePhoto = (idx) => {
    onChange(photos.filter((_, i) => i !== idx));
    setLocalError(null);
  };

  return (
    <div>
      {noteText && !readOnly && (
        <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "10px", lineHeight: "1.45" }}>
          {noteText}
        </div>
      )}

      {localError && (
        <div style={{ fontSize: "0.82rem", color: "#DC2626", marginBottom: "8px", fontWeight: 600 }}>
          {localError}
        </div>
      )}

      {!readOnly && (
        <>
          <input
            type="file"
            accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
            multiple
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={handleFileUpload}
          />
          {!isCameraActive && (
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="mod-btn-outline"
                onClick={startCamera}
                style={{ padding: "5px 12px", fontSize: "12px" }}
              >
                Take Photo
              </button>
              <button
                type="button"
                className="mod-btn-outline"
                onClick={() => fileInputRef.current?.click()}
                style={{ padding: "5px 12px", fontSize: "12px" }}
              >
                Upload Photo / Document
              </button>
              <span
                style={{
                  fontSize: "12px",
                  color: photos.length > maxFiles ? "#DC2626" : "var(--text-muted)",
                  fontWeight: photos.length > maxFiles ? 700 : 500,
                }}
              >
                {photos.length}/{maxFiles} files (max {maxFileSizeMB} MB each)
              </span>
            </div>
          )}

          {isCameraActive && (
            <div style={{ marginTop: 10 }}>
              <div
                style={{
                  width: "100%",
                  maxWidth: 480,
                  height: 300,
                  background: "#ccc",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <video ref={videoRef} autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <canvas ref={canvasRef} style={{ display: "none" }} />
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={capturePhoto}
                  style={{
                    background: "var(--accent-primary, #2563eb)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "6px 16px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Capture
                </button>
                <button type="button" className="mod-btn-outline" onClick={turnCamera} style={{ padding: "6px 14px" }}>
                  Turn Camera
                </button>
                <button type="button" className="mod-btn-outline" onClick={stopCamera} style={{ padding: "6px 14px" }}>
                  Stop Camera
                </button>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {photos.length}/{maxFiles} files
                </span>
              </div>
            </div>
          )}
        </>
      )}

      <div className="photo-grid" style={{ marginTop: readOnly ? 0 : 14, display: "flex", flexWrap: "wrap", gap: 12 }}>
        {photos.length === 0 && !isCameraActive && (
          <div
            style={{
              fontSize: "13px",
              color: "var(--text-muted)",
              fontStyle: "italic",
              padding: "10px 14px",
              background: "var(--bg-dark, #f8fafc)",
              borderRadius: "6px",
              border: "1px dashed var(--border-color, #cbd5e1)",
            }}
          >
            {emptyText}
          </div>
        )}
        {photos.map((p, idx) => {
          const docInfo = classifyIncidentAttachment(p);
          const fileSrc = resolveIncidentAttachmentUrl(p);
          const isFailed = failedImages[`hu_${idx}_${docInfo.name}`];
          const showAsDoc = docInfo.isDoc || isFailed;
          return (
            <div
              key={`${idx}_${docInfo.name}`}
              style={{
                position: "relative",
                width: 120,
                height: 120,
                borderRadius: 8,
                overflow: "hidden",
                border: `1px solid ${docInfo.border || "var(--border-color, #cbd5e1)"}`,
                background: showAsDoc ? docInfo.bg || "#f8fafc" : "#f8fafc",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onClick={() => {
                if (typeof fileSrc === "string" && fileSrc && fileSrc !== "#") {
                  window.open(fileSrc, "_blank");
                }
              }}
              title="Click to view / download"
            >
              {showAsDoc ? (
                <div style={{ textAlign: "center", padding: 8, width: "100%" }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "3px 6px",
                      borderRadius: 4,
                      background: docInfo.color || "#ef4444",
                      color: "#fff",
                      display: "inline-block",
                    }}
                  >
                    {docInfo.type || "DOC / PDF"}
                  </span>
                  <div
                    style={{
                      fontSize: 10,
                      color: "#334155",
                      maxWidth: 104,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      margin: "6px auto 0",
                    }}
                  >
                    {docInfo.name || `Attachment ${idx + 1}`}
                  </div>
                  <span style={{ fontSize: 9, color: "var(--accent-primary, #2563eb)", marginTop: 4, display: "block", textDecoration: "underline" }}>
                    Click to open
                  </span>
                </div>
              ) : (
                <img
                  src={fileSrc}
                  alt={`Heads-Up Attachment ${idx + 1}`}
                  onError={() => setFailedImages((prev) => ({ ...prev, [`hu_${idx}_${docInfo.name}`]: true }))}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              )}
              {!readOnly && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removePhoto(idx);
                  }}
                  style={{
                    position: "absolute",
                    top: 4,
                    right: 4,
                    background: "var(--color-risk, #dc2626)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "50%",
                    width: 20,
                    height: 20,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: 14,
                    fontWeight: "bold",
                    zIndex: 10,
                  }}
                  title="Remove attachment"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
