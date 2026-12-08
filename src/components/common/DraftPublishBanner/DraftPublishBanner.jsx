import React, { useState } from "react";
import Swal from "sweetalert2";
import { getCurrentSessionUser } from "../../../utils/offlineSyncManager";
import "./DraftPublishBanner.css";

function DraftPublishBanner({
  status,
  ownerUserId,
  moduleLabel = "Record",
  targetStatusLabel = "Active Status",
  onPublish,
  onEdit,
}) {
  const [publishing, setPublishing] = useState(false);

  if (String(status || "").toUpperCase() !== "DRAFT") {
    return null;
  }

  const currentUser = getCurrentSessionUser();
  const hasOwner = ownerUserId !== null && ownerUserId !== undefined && ownerUserId !== "";
  const hasCurrent = currentUser.id !== null && currentUser.id !== undefined && currentUser.id !== "";
  const isOwner = !hasOwner || !hasCurrent || Number(ownerUserId) === Number(currentUser.id);

  const handlePublishClick = async () => {
    const confirmRes = await Swal.fire({
      title: `Publish ${moduleLabel}?`,
      text: `This will change the status from DRAFT to ${targetStatusLabel} so other authorized users can view and act on it.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#059669",
      confirmButtonText: `Yes, Publish to ${targetStatusLabel}`,
    });
    if (!confirmRes.isConfirmed) return;

    setPublishing(true);
    try {
      await onPublish();
      Swal.fire({
        icon: "success",
        title: "Published",
        text: `${moduleLabel} is now live (${targetStatusLabel}) and visible to other users.`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Publish Failed",
        text: err?.response?.data?.message || err?.message || "Could not publish draft.",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="beam-draft-banner">
      <div>
        <div className="beam-draft-banner-title">
          <span>DRAFT RECORD — PRIVATE TO YOU</span>
        </div>
        <p className="beam-draft-banner-desc">
          Synced offline submissions start in Draft status. Only you can view this record until you publish it to{" "}
          <strong>{targetStatusLabel}</strong>.
        </p>
      </div>
      {isOwner && (
        <div className="beam-draft-banner-actions">
          {typeof onEdit === "function" && (
            <button type="button" className="mod-btn-outline" onClick={onEdit} disabled={publishing}>
              Edit Draft
            </button>
          )}
          <button
            type="button"
            className="beam-draft-publish-btn"
            onClick={handlePublishClick}
            disabled={publishing}
          >
            {publishing ? "Publishing..." : `Publish to ${targetStatusLabel}`}
          </button>
        </div>
      )}
    </div>
  );
}

export default DraftPublishBanner;
