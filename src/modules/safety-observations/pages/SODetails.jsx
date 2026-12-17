import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import { observationService } from "../../../services/observationService";
import { getContractors, getUserContactDetails, fetchCurrentUserContact } from "../../../services/authService";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import { API_BASE_URL } from "../../../services/api";
import { formatToDenmark24Hour } from "../../../utils/dateUtils";
import { showError } from "../../../components/common/Toast/Toast";
import { validateUploadFiles, extractApiErrorMessage } from "../../../utils/fileUploadValidation";
import { usePublicView } from "../../../context/PublicViewContext";
import { publicViewService } from "../../../services/publicViewService";
import "../../../styles/module-shared.css";
import { openLocationMapInNewTab } from "../../../utils/locationMapUrl";
import { useViewLocationMap } from "../../../utils/locationMapFallback";
import DraftPublishBanner from "../../../components/common/DraftPublishBanner/DraftPublishBanner";

const getFileAttachmentInfo = (p) => {
  if (!p) return { isDoc: false, type: "FILE", name: "File", color: "#64748b", bg: "#f1f5f9" };
  const rawUrl = typeof p === "object" ? (p.name || p.data || p.url || "") : String(p);
  const lower = rawUrl.toLowerCase();
  const name = (typeof p === "object" && p.name) ? p.name : (rawUrl.split("/").pop().split("\\").pop() || rawUrl);

  if (lower.includes(".pdf") || lower.includes("application/pdf")) {
    return { isDoc: true, type: "PDF", name, color: "#dc2626", bg: "#fef2f2", border: "#fecaca" };
  }
  if (lower.includes(".pptx") || lower.includes(".ppt") || lower.includes("presentationml") || lower.includes("powerpoint")) {
    return { isDoc: true, type: "PPT", name, color: "#ea580c", bg: "#fff7ed", border: "#fed7aa" };
  }
  if (lower.includes(".docx") || lower.includes(".doc") || lower.includes("wordprocessingml") || lower.includes("msword")) {
    return { isDoc: true, type: "DOC", name, color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" };
  }
  if (lower.includes(".xlsx") || lower.includes(".xls") || lower.includes("spreadsheetml") || lower.includes("excel") || lower.includes(".csv")) {
    return { isDoc: true, type: "EXCEL", name, color: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" };
  }
  if (lower.includes(".txt") || lower.includes("text/plain")) {
    return { isDoc: true, type: "TXT", name, color: "#475569", bg: "#f8fafc", border: "#e2e8f0" };
  }
  return { isDoc: false, type: "IMG", name, color: "#3b82f6", bg: "#f8fafc", border: "#e2e8f0" };
};


function SODetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { observation, history }
  const [loading, setLoading] = useState(true);
  const [contractorsList, setContractorsList] = useState([]);
  const [failedImages, setFailedImages] = useState({});

  // Modals state
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewAction, setReviewAction] = useState("ACCEPT"); // ACCEPT or REJECT
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [reviewPhotoFiles, setReviewPhotoFiles] = useState([]);
  const [reviewPhotoPreviews, setReviewPhotoPreviews] = useState([]);

  const [showReassignModal, setShowReassignModal] = useState(false);
  const [newContractorId, setNewContractorId] = useState("");
  const [reassignRemarks, setReassignRemarks] = useState("");

  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [resolvePhotoFiles, setResolvePhotoFiles] = useState([]);
  const [resolvePhotoPreviews, setResolvePhotoPreviews] = useState([]);

  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closureComments, setClosureComments] = useState("");
  const [closePhotoFiles, setClosePhotoFiles] = useState([]);
  const [closePhotoPreviews, setClosePhotoPreviews] = useState([]);

  const [showEscalate, setShowEscalate] = useState(false);
  const [escForm, setEscForm] = useState({ actual: 1, potential: 4, reason: "" });
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfDownloadLabel, setPdfDownloadLabel] = useState("Downloading...");

  const { isPublicReadOnly, shareToken, prefetchedData } = usePublicView();
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const [userContact, setUserContact] = useState(getUserContactDetails);

  useEffect(() => {
    if (isPublicReadOnly) return;
    fetchCurrentUserContact().then(c => {
      if (c) setUserContact(c);
    });
  }, [isPublicReadOnly]);
  const modCtx = useMemo(() => getModuleUserContext("safety-observations", currentUser), [currentUser]);
  const { mapUrl: locationMapSrc, onMapError: onLocationMapError } = useViewLocationMap(
    data?.observation || null,
    prefetchedData?.lookups?.buildings || [],
    API_BASE_URL
  );
  const isContractor = !isPublicReadOnly && modCtx.isContractor;
  const isDepartment = !isPublicReadOnly && modCtx.isDepartment;
  const isAdmin = !isPublicReadOnly && modCtx.isAdmin;
  const isObserver = isPublicReadOnly || modCtx.isObserver;
  const isDeptOrAdmin = !isPublicReadOnly && (isAdmin || isDepartment) && !isContractor && !isObserver;
  const isReadOnly = isPublicReadOnly || isObserver;
  const contractorId = modCtx.contractorId;
  const rawRole = (localStorage.getItem("UserType") || currentUser?.role || currentUser?.userType || currentUser?.user_type || "").toUpperCase();

  const myContractor = useMemo(() => {
    if (!isContractor) return null;
    return (
      contractorsList.find(c =>
        (contractorId && (String(c.id) === String(contractorId) || String(c.subcontractor_id) === String(contractorId))) ||
        (currentUser?.subContractorName && (c.subContractorName === currentUser.subContractorName || c.company_name === currentUser.subContractorName)) ||
        (currentUser?.contractorName && (c.subContractorName === currentUser.contractorName || c.company_name === currentUser.contractorName)) ||
        (currentUser?.username && (c.username === currentUser.username || String(c.subContractorName || c.company_name || c.name || '').toLowerCase() === String(currentUser.username).toLowerCase()))
      ) || (contractorsList.length === 1 ? contractorsList[0] : null)
    );
  }, [isContractor, contractorsList, contractorId, currentUser?.subContractorName, currentUser?.contractorName, currentUser?.username]);

  const myContractorName =
    myContractor?.subContractorName ||
    myContractor?.company_name ||
    myContractor?.name ||
    currentUser?.subContractorName ||
    currentUser?.contractorName ||
    (contractorsList.some(c => c.subContractorName === currentUser?.companyName || c.company_name === currentUser?.companyName) ? (currentUser?.companyName || currentUser?.company_name) : "") ||
    "";

  const handleDeleteObservation = async () => {
    try {
      setIsDeleting(true);
      const targetId = data?.observation?.id || id;
      await observationService.deleteObservation(targetId, {
        userId: currentUser?.id,
        userRole: rawRole,
      });
      navigate("/safety-observations/list");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete observation.");
      setIsDeleting(false);
    }
  };

  const fetchDetails = async () => {
    try {
      setLoading(true);
      const res = await observationService.getObservationDetails(id);
      setData(res);
      if (res?.observation?.id && String(res.observation.id) !== String(id)) {
        navigate(`/safety-observations/details/${res.observation.id}`, { replace: true });
      }
    } catch (err) {
      console.error("Error loading observation details:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isPublicReadOnly && prefetchedData?.data) {
      setData(prefetchedData.data);
      const prefContractors = prefetchedData?.lookups?.contractors;
      if (Array.isArray(prefContractors)) {
        setContractorsList(prefContractors);
      }
      setLoading(false);
      return;
    }

    fetchDetails();
    async function loadContractors() {
      try {
        const res = await getContractors();
        if (res && Array.isArray(res.data)) {
          setContractorsList(res.data);
        } else if (Array.isArray(res)) {
          setContractorsList(res);
        }
      } catch (err) {
        console.error("Error loading contractors:", err);
      }
    }
    loadContractors();
  }, [id, isPublicReadOnly, prefetchedData]);

  if (loading) {
    return (
      <div className="mod-page" style={{ padding: "80px 20px", textAlign: "center" }}>
        <i className="ti ti-loader ti-spin" style={{ fontSize: "32px", color: "var(--accent-primary, #3b82f6)" }}></i>
        <p style={{ marginTop: "12px", color: "var(--text-muted, #64748b)", fontSize: "14px" }}>Loading observation details...</p>
      </div>
    );
  }

  if (!data || !data.observation) {
    return <div className="mod-page" style={{ padding: 40, textAlign: "center" }}>Observation not found.</div>;
  }

  const obs = data.observation;
  const history = data.history || [];
  const isPositive = obs.observationType === "POSITIVE";

  // Check if current user is the actively assigned contractor on this observation
  const isCurrentAssignedContractor = Boolean(
    isContractor && (
      (obs?.assignedContractorId && (
        String(obs.assignedContractorId) === String(contractorId) ||
        (myContractor?.id && String(obs.assignedContractorId) === String(myContractor.id)) ||
        (myContractor?.subcontractor_id && String(obs.assignedContractorId) === String(myContractor.subcontractor_id))
      )) ||
      (obs?.assignedContractorName && myContractorName && (
        String(obs.assignedContractorName).trim().toLowerCase() === String(myContractorName).trim().toLowerCase() ||
        String(obs.assignedContractorName).trim().toLowerCase().includes(String(myContractorName).trim().toLowerCase()) ||
        String(myContractorName).trim().toLowerCase().includes(String(obs.assignedContractorName).trim().toLowerCase())
      ))
    )
  );

  // Action Handlers
  const handleContractorReview = async () => {
    if (!reviewRemarks) {
      alert("Please provide remarks for your action.");
      return;
    }
    try {
      setActionSubmitting(true);

      const formData = new FormData();
      formData.append("action", reviewAction);
      formData.append("remarks", reviewRemarks);
      formData.append("actionByUserName", currentUser.username || currentUser.name || "Contractor User");
      if (currentUser.id) formData.append("actionByUserId", currentUser.id);
      if (currentUser.subcontractor_id || currentUser.contractorId) {
        formData.append("contractorId", currentUser.subcontractor_id || currentUser.contractorId);
      }

      reviewPhotoFiles.forEach((file) => {
        formData.append("photos", file);
      });

      const targetId = data?.observation?.id || id;
      await observationService.contractorReview(targetId, formData);
      setShowReviewModal(false);
      setReviewRemarks("");
      setReviewPhotoFiles([]);
      setReviewPhotoPreviews([]);
      fetchDetails();
    } catch (err) {
      showError(extractApiErrorMessage(err, "Failed to submit contractor review."));
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleReassign = async () => {
    if (!isDeptOrAdmin) {
      alert("Only Department and Admin users can reassign contractors.");
      return;
    }
    if (!newContractorId || !reassignRemarks) {
      alert("Please select a contractor and provide reassignment remarks.");
      return;
    }
    const selectedContractor = contractorsList.find((c) => String(c.id) === String(newContractorId));
    const contractorName = selectedContractor ? selectedContractor.subContractorName || selectedContractor.company_name || selectedContractor.contractor_name || selectedContractor.name : "Contractor";

    try {
      setActionSubmitting(true);
      const targetId = data?.observation?.id || id;
      await observationService.reassignContractor(targetId, {
        newContractorId: parseInt(newContractorId, 10),
        newContractorName: contractorName,
        remarks: reassignRemarks,
        reassignedByUserName: currentUser.username || currentUser.name || "Department User",
        reassignedByUserId: currentUser.id,
      });
      setShowReassignModal(false);
      setReassignRemarks("");
      fetchDetails();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to reassign contractor.");
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleResolve = async () => {
    if (!resolutionNotes) {
      alert("Please provide resolution notes.");
      return;
    }
    try {
      setActionSubmitting(true);
      const formData = new FormData();
      formData.append("resolutionNotes", resolutionNotes);
      formData.append("resolvedByUserName", currentUser.username || currentUser.name || "Contractor User");
      if (currentUser.id) formData.append("resolvedByUserId", currentUser.id);
      resolvePhotoFiles.forEach((file) => {
        formData.append("resolutionPhotos", file);
      });

      const targetId = data?.observation?.id || id;
      await observationService.resolveObservation(targetId, formData);
      setShowResolveModal(false);
      setResolutionNotes("");
      setResolvePhotoFiles([]);
      setResolvePhotoPreviews([]);
      fetchDetails();
    } catch (err) {
      showError(extractApiErrorMessage(err, "Failed to resolve observation."));
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleClose = async () => {
    if (!isDeptOrAdmin) {
      alert("Only Department and Admin users can close observations.");
      return;
    }
    try {
      setActionSubmitting(true);
      const targetId = data?.observation?.id || id;
      const formData = new FormData();
      formData.append("closedBy", currentUser.username || currentUser.name || "Department Lead");
      if (currentUser.id) formData.append("closedByUserId", currentUser.id);
      formData.append("closedByUserRole", rawRole || (isAdmin ? "ADMIN" : "DEPARTMENT"));
      formData.append("userRole", rawRole || (isAdmin ? "ADMIN" : "DEPARTMENT"));
      formData.append("closureComments", closureComments || "Observation verified and closed on site.");
      closePhotoFiles.forEach((file) => {
        formData.append("closurePhotos", file);
      });

      await observationService.closeObservation(targetId, formData);
      setShowCloseModal(false);
      setClosureComments("");
      setClosePhotoFiles([]);
      setClosePhotoPreviews([]);
      fetchDetails();
    } catch (err) {
      showError(extractApiErrorMessage(err, "Failed to close observation."));
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleEscalate = async () => {
    if (!isDeptOrAdmin) {
      alert("Only Department and Admin users have permission to escalate an observation to an incident.");
      return;
    }
    if (!escForm.reason) {
      alert("Please provide a reason for escalation.");
      return;
    }
    try {
      setActionSubmitting(true);
      const targetId = data?.observation?.id || id;
      const res = await observationService.escalateToIncident(targetId, {
        escalatedBy: currentUser.username || currentUser.name || "HSE Lead",
        escalatedByUserId: currentUser.id,
        actualSeverity: escForm.actual,
        potentialSeverity: escForm.potential,
        remarks: escForm.reason,
      });
      alert(`Observation escalated to Incident ${res.incident?.incident?.caseNumber || ""}`);
      setShowEscalate(false);
      fetchDetails();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to escalate observation to incident.");
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!obs || isDownloadingPdf) return;
    try {
      setIsDownloadingPdf(true);
      setPdfDownloadLabel("Generating...");
      const fileName = `${obs.observationNumber || `SO-${obs.id}`}_Safety_Observation.pdf`;
      if (isPublicReadOnly) {
        await publicViewService.downloadPublicPdf("safety-observations", obs.id, shareToken, fileName, {}, (progress) => {
          if (progress?.label) setPdfDownloadLabel(progress.label);
        });
      } else {
        await observationService.downloadObservationPdf(obs.id, fileName, data, (progress) => {
          if (progress?.label) setPdfDownloadLabel(progress.label);
        });
      }
    } catch (err) {
      console.error("Download observation PDF failed:", err);
      alert(err?.message || "Failed to download Observation PDF.");
    } finally {
      setIsDownloadingPdf(false);
      setPdfDownloadLabel("Downloading...");
    }
  };

  return (
    <div className="mod-page">
      {!isPublicReadOnly && (
        <div className="hide-on-print" style={{ marginBottom: "16px", display: "flex", justifyContent: "flex-end" }}>
          <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/safety-observations/dashboard"))} style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: "6px", padding: "8px 16px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--text-main)", fontWeight: 600, fontSize: "13px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            Back to Observations
          </button>
        </div>
      )}

      <DraftPublishBanner
        status={obs.status}
        ownerUserId={obs.createdByUserId}
        moduleLabel="Safety Observation"
        targetStatusLabel={
          obs.observationType === "POSITIVE"
            ? "CLOSED"
            : (obs.assignedContractorName || obs.assignedContractorId ? "ASSIGNED" : "OPEN")
        }
        onEdit={!isPublicReadOnly ? () => navigate(`/safety-observations/edit/${obs.id}`) : undefined}
        onPublish={async () => {
          const updated = await observationService.publishDraft(obs.id);
          setData(updated);
        }}
      />

      <div className="mod-page-header-row" style={{ background: "var(--bg-card, #fff)", padding: "24px", borderRadius: "12px", border: "1px solid var(--border-color)", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)", marginTop: "16px" }}>
        <div style={{ flex: "1 1 min-content" }}>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
            <span style={{ fontSize: 16, fontWeight: 700, fontFamily: "monospace", color: "var(--nne-brand-blue)", letterSpacing: "0.5px", whiteSpace: "nowrap", background: "var(--bg-body)", padding: "4px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
              {obs.observationNumber}
            </span>
            <span
              className={`badge ${obs.status === "REJECTED"
                ? "badge-red"
                : obs.status === "ACCEPTED" || obs.status === "RESOLVED"
                  ? "badge-orange"
                  : obs.status === "CLOSED"
                    ? "badge-green"
                    : "badge-blue"
                }`}
              style={{ fontSize: 12, padding: "4px 10px", fontWeight: 700 }}
            >
              {obs.status}
            </span>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, color: "var(--text-main)", lineHeight: "1.3", wordBreak: "break-word" }}>{obs.subject}</h1>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="mod-action-toolbar">
          {/* Download Observation Official PDF Report (Available for all statuses and users) */}
          <button
            type="button"
            className="mod-btn-outline"
            style={{
              background: "rgba(2, 132, 199, 0.08)",
              borderColor: "#0284c7",
              color: "#0284c7",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontWeight: 600,
            }}
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            title="Download Safety Observation Official PDF Report"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {isDownloadingPdf ? pdfDownloadLabel : "Download PDF"}
          </button>


          {/* Department & Admin Edit Observation Option (or creator contractor if currently assigned, disabled when CLOSED or ESCALATED) */}
          {String(obs.status || "").toUpperCase() !== "CLOSED" && String(obs.status || "").toUpperCase() !== "ESCALATED" && !isReadOnly && (
            isDeptOrAdmin ||
            (!isContractor && obs.createdByUserId && String(obs.createdByUserId) === String(currentUser?.id)) ||
            (isContractor && isCurrentAssignedContractor && obs.createdByUserId && String(obs.createdByUserId) === String(currentUser?.id))
          ) && (
              <button
                type="button"
                className="mod-btn-outline"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontWeight: 600,
                }}
                onClick={() => navigate(`/safety-observations/edit/${obs.id}`)}
                title="Edit Observation Record Details"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit Observation
              </button>
            )}

          {/* Department & Admin Assign / Reassign Contractor */}
          {obs.status !== "CLOSED" && obs.status !== "ESCALATED" && obs.status !== "RESOLVED" && isDeptOrAdmin && !isReadOnly && (
            <button className="mod-btn-primary" style={{ background: "#131E40", borderColor: "#131E40", color: "#fff" }} onClick={() => setShowReassignModal(true)}>
              {obs.assignedContractorId || obs.assignedContractorName ? "Reassign Contractor" : "Assign Contractor"}
            </button>
          )}

          {/* Contractor Accept / Reject (ONLY for currently assigned contractor, or Admin) */}
          {(obs.status === "ASSIGNED" || obs.status === "OPEN" || obs.status === "REJECTED") && !isReadOnly && ((isContractor && isCurrentAssignedContractor) || isAdmin) && (
            <>
              <button
                className="mod-btn-primary"
                style={{ background: "#2D7A4F", borderColor: "#2D7A4F", color: "#fff" }}
                onClick={() => {
                  setReviewAction("ACCEPT");
                  setShowReviewModal(true);
                }}
              >
                Accept Assignment
              </button>
              <button
                className="mod-btn-primary"
                style={{ background: "#E32B50", borderColor: "#E32B50", color: "#fff" }}
                onClick={() => {
                  setReviewAction("REJECT");
                  setShowReviewModal(true);
                }}
              >
                Reject Assignment
              </button>
            </>
          )}

          {/* Contractor Submit Resolution (ONLY for currently assigned contractor, or Admin) */}
          {(obs.status === "ACCEPTED" || obs.status === "IN_PROGRESS") && !isReadOnly && ((isContractor && isCurrentAssignedContractor) || isAdmin) && (
            <button className="mod-btn-primary" style={{ background: "#2D7A4F", borderColor: "#2D7A4F", color: "#fff" }} onClick={() => setShowResolveModal(true)}>
              Submit Resolution
            </button>
          )}

          {/* Department & Admin Close Observation (Can close in any active status) */}
          {obs.status !== "CLOSED" && isDeptOrAdmin && !isReadOnly && (
            <button
              className="mod-btn-primary"
              style={{ background: "#131E40", borderColor: "#131E40", color: "#fff" }}
              onClick={() => setShowCloseModal(true)}
              title="Close observation (Admin & Department only)"
            >
              Sign-Off & Close
            </button>
          )}

          {/* Escalate to Incident (Department & Admin only) */}
          {!isPositive && obs.status !== "ESCALATED" && obs.status !== "CLOSED" && obs.status !== "RESOLVED" && isDeptOrAdmin && !isReadOnly && (
            <button className="mod-btn-primary" style={{ background: "#E32B50", borderColor: "#E32B50", color: "#fff" }} onClick={() => setShowEscalate(true)}>
              Escalate to Incident
            </button>
          )}

          {/* Admin & SuperAdmin Delete Observation */}
          {isAdmin && !isReadOnly && (
            <button
              className="mod-btn-outline"
              style={{
                borderColor: "#E32B50",
                color: "#E32B50",
                background: "rgba(227,43,80,0.06)",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              onClick={() => setShowDeleteModal(true)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
              Delete Observation
            </button>
          )}
        </div>
      </div>

      {/* Informative Status Banner for Previously Involved / Reassigned Contractors */}
      {isContractor && !isCurrentAssignedContractor && (
        <div
          style={{
            background: "linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(217, 119, 6, 0.12) 100%)",
            border: "1px solid rgba(245, 158, 11, 0.35)",
            borderRadius: "10px",
            padding: "16px 20px",
            marginTop: "16px",
            marginBottom: "10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            flexWrap: "wrap",
            boxShadow: "0 2px 4px rgba(245, 158, 11, 0.06)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: "1 1 320px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: "rgba(217, 119, 6, 0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div style={{ fontSize: "13.5px", color: "#92400E", lineHeight: 1.5 }}>
              <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "2px" }}>
                View-Only Observation Access
              </div>
              Currently assigned to <strong>{obs.assignedContractorName || "another contractor"}</strong>. As you were previously involved in creating, rejecting, or action logs of this observation, you have full view-only access to track its current status, review timeline history, and download PDF reports. Action buttons are disabled.
            </div>
          </div>
          <button
            type="button"
            className="mod-btn-outline"
            style={{
              borderColor: "#D97706",
              color: "#92400E",
              background: "#ffffff",
              padding: "8px 16px",
              fontSize: "13px",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {isDownloadingPdf ? pdfDownloadLabel : "Download PDF"}
          </button>
        </div>
      )}

      <div className="mod-two-col-layout">
        <div>
          {/* Observation Main Card */}
          <div className="mod-card mb-4">
            <div className="mod-card-header">
              <span className="mod-card-title">Observation Details</span>
            </div>
            <div className="mod-card-body obs-detail-grid">
              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Tracking Number</div>
              <div style={{ fontWeight: 700, fontFamily: "monospace" }}>{obs.observationNumber}</div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Observation Type</div>
              <div>{isPositive ? <span className="badge badge-green">Positive</span> : <span className="badge badge-red">Needs Attention</span>}</div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Nature of Finding</div>
              <div>{obs.natureOfFinding}</div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Risk Level</div>
              <div>
                <span
                  style={{
                    fontWeight: 700,
                    color: obs.riskLevel === "HIGH" || obs.riskLevel === "CRITICAL" ? "#E32B50" : obs.riskLevel === "MEDIUM" ? "#C07D10" : "#2D7A4F",
                  }}
                >
                  {obs.riskLevel}
                </span>
              </div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Safety Category</div>
              <div>{obs.safetyCategory}</div>

              {!isPositive && obs.subcategory && (
                <>
                  <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Subcategory</div>
                  <div style={{ fontWeight: 600, color: "var(--text-main)" }}>{obs.subcategory}</div>
                </>
              )}

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Assigned Contractor</div>
              <div style={{ fontWeight: 600, color: "var(--nne-brand-blue)" }}>{obs.assignedContractorName || "Not Assigned"}</div>

              {obs.subContractor && (
                <>
                  <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Sub Contractor</div>
                  <div style={{ fontWeight: 600, color: "var(--text-main)" }}>{obs.subContractor}</div>
                </>
              )}

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Reporter</div>
              <div>{obs.createdByUserName || obs.createdByRole}</div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Reporter Email</div>
              <div>{obs.createdByEmail || "—"}</div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Reporter Contact</div>
              <div>{obs.createdByPhone || "—"}</div>

              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Observation Date & Time</div>
              <div>
                {obs.observationDate ? (
                  <span>
                    {obs.observationDate}
                    {obs.observationTime && <span style={{ marginLeft: 6, color: "var(--text-muted)" }}>at {obs.observationTime}</span>}
                  </span>
                ) : obs.createdTime ? (
                  new Date(obs.createdTime).toLocaleString()
                ) : (
                  "-"
                )}
              </div>
            </div>
          </div>

          <div className="mod-card mb-4">
            <div className="mod-card-header">
              <span className="mod-card-title">Location</span>
            </div>
            <div className="mod-card-body obs-detail-grid">
              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Project</div>
              <div>{obs.projectName || "M3SOUTH"}</div>
              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Building</div>
              <div>{obs.buildingName || "-"}</div>
              {obs.floorLevel && (
                <>
                  <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Floor / Level</div>
                  <div>{obs.floorLevel}</div>
                </>
              )}
              <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>Location Detail</div>
              <div>{obs.specificLocation || "-"}</div>
            </div>
          </div>

          {/* Location Floor Map (matching exportable PDF) */}
          {locationMapSrc && (
            <div className="mod-card mb-4" style={{ overflow: "hidden" }}>
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="mod-card-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block" }}></span>
                  Location Floor Map &bull; {obs.buildingName || "Building"} {obs.floorLevel ? `(${obs.floorLevel})` : ""}
                </span>
                <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
                  {obs.specificLocation || "Zone / Specific Work Area"}
                </span>
              </div>
              <div className="mod-card-body" style={{ padding: "12px", background: "var(--bg-card-subtle, #f8fafc)" }}>
                <a
                  href={locationMapSrc}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => openLocationMapInNewTab(e, locationMapSrc)}
                  style={{ display: "block", textDecoration: "none" }}
                  title="Click to view full image in new tab"
                >
                  <div style={{ background: "#ffffff", border: "1px solid var(--border-color, #cbd5e1)", borderRadius: "6px", overflow: "hidden", width: "100%", display: "flex", justifyContent: "center" }}>
                    <img
                      src={locationMapSrc}
                      alt="Location Floor Map"
                      style={{ width: "100%", maxHeight: "500px", objectFit: "contain", display: "block" }}
                      onError={onLocationMapError}
                    />
                  </div>
                </a>
              </div>
            </div>
          )}

          <div className="mod-card mb-4">
            <div className="mod-card-header">
              <span className="mod-card-title">Description</span>
            </div>
            <div className="mod-card-body" style={{ fontSize: 14, lineHeight: 1.7, color: "var(--text-main)" }}>
              {obs.description}
            </div>
          </div>

          {/* Observation Photos Gallery */}
          {Array.isArray(obs.photos) && obs.photos.length > 0 && (
            <div className="mod-card mb-4">
              <div className="mod-card-header">
                <span className="mod-card-title">Observation Photos & Attachments ({obs.photos.length})</span>
              </div>
              <div className="mod-card-body" style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                {obs.photos.map((photo, idx) => {
                  const filename = String(photo).split("/").pop().split("\\").pop();
                  const baseUrl = API_BASE_URL.endsWith("/") ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
                  const src = photo.startsWith("http") ? photo : `${baseUrl}/observations/${filename}`;
                  const docInfo = getFileAttachmentInfo(filename || photo);
                  const isFailed = failedImages[`obs_${idx}`];
                  const showAsDoc = docInfo.isDoc || isFailed;

                  return (
                    <a
                      key={idx}
                      href={src}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: "none", color: "inherit" }}
                      title="Click to view / download"
                    >
                      <div
                        style={{
                          position: "relative",
                          width: 130,
                          height: 130,
                          borderRadius: 8,
                          overflow: "hidden",
                          border: "1px solid var(--border-color)",
                          background: showAsDoc ? (docInfo.bg || "#f8fafc") : "#f8fafc",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                          padding: showAsDoc ? 8 : 0,
                          boxSizing: "border-box"
                        }}
                      >
                        {showAsDoc ? (
                          <div style={{ textAlign: "center", width: "100%", padding: 4 }}>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                padding: "3px 8px",
                                borderRadius: 4,
                                background: docInfo.color || "#ef4444",
                                color: "#fff",
                                display: "inline-block"
                              }}
                            >
                              {docInfo.type || "PDF / DOC"}
                            </span>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 500,
                                color: "#334155",
                                marginTop: 8,
                                maxWidth: 114,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                margin: "8px auto 0"
                              }}
                              title={docInfo.name}
                            >
                              {docInfo.name || `Attachment ${idx + 1}`}
                            </div>
                            <span
                              style={{
                                fontSize: 10,
                                color: "var(--accent-primary, #2563eb)",
                                marginTop: 6,
                                display: "block",
                                textDecoration: "underline",
                                fontWeight: 600
                              }}
                            >
                              Click to open
                            </span>
                          </div>
                        ) : (
                          <img
                            src={src}
                            alt={`Attachment ${idx + 1}`}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError={() => {
                              setFailedImages((prev) => ({ ...prev, [`obs_${idx}`]: true }));
                            }}
                          />
                        )}
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {obs.resolutionNotes && (
            <div className="mod-card mb-4" style={{ border: "1px solid #7BBE97" }}>
              <div className="mod-card-header" style={{ background: "rgba(123,190,151,0.12)" }}>
                <span className="mod-card-title" style={{ color: "#2D7A4F" }}>Contractor Resolution Notes</span>
              </div>
              <div className="mod-card-body" style={{ fontSize: 14, lineHeight: 1.7 }}>
                {obs.resolutionNotes}
              </div>
            </div>
          )}
        </div>

        {/* Audit Trail Timeline */}
        <div>
          <div className="mod-card mb-4">
            <div className="mod-card-header">
              <span className="mod-card-title">Audit Trail & Workflow History</span>
            </div>
            <div className="mod-card-body" style={{ fontSize: 12, paddingLeft: 24, paddingRight: 20 }}>
              {history.length === 0 ? (
                <div style={{ color: "var(--text-muted)" }}>No history records logged.</div>
              ) : (
                history.map((log, idx) => {
                  const dotColor =
                    log.actionType === "CONTRACTOR_REJECTED"
                      ? "#E32B50"
                      : log.actionType === "CONTRACTOR_ACCEPTED"
                        ? "#10B981"
                        : log.actionType === "RESOLVED"
                          ? "#059669"
                          : log.actionType === "CLOSED"
                            ? "#16A34A"
                            : log.actionType === "REASSIGNED"
                              ? "#8B5CF6"
                              : log.actionType === "ASSIGNED"
                                ? "#0EA5E9"
                                : log.actionType === "ESCALATED"
                          ? "#F59E0B"
                          : (log.actionType === "OFFLINE_DRAFT_SYNCED" || log.actionType === "DRAFT_SAVED")
                            ? "#D97706"
                            : log.actionType === "DRAFT_PUBLISHED"
                              ? "#059669"
                              : "#2563EB"; // CREATED or default

                  const isLast = idx === history.length - 1;

                  return (
                    <div
                      key={log.id}
                      style={{
                        position: "relative",
                        paddingLeft: 20,
                        borderLeft: isLast ? "2px solid transparent" : "2px solid var(--border-color)",
                        paddingBottom: isLast ? 0 : 20,
                      }}
                    >
                      {/* Colored Dot centered directly on the vertical line */}
                      <div
                        style={{
                          position: "absolute",
                          left: -6,
                          top: 2,
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: dotColor,
                          border: "2px solid var(--bg-card)",
                          boxShadow: `0 0 0 1px ${dotColor}`,
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 700, color: "var(--text-main)", fontSize: 13 }}>{log.actionType}</div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                          By {log.performedByUserName} ({log.performedByUserRole})
                        </div>
                        {log.previousContractor && log.newContractor && (
                          <div style={{ fontSize: 11, color: "#8B5CF6", marginTop: 2, fontWeight: 500 }}>
                            Contractor: {log.previousContractor} → {log.newContractor}
                          </div>
                        )}
                        {log.remarks && <div style={{ fontSize: 12, marginTop: 4, fontStyle: "italic", color: "var(--text-muted)" }}>"{log.remarks}"</div>}

                        {/* Log Photo Attachments */}
                        {Array.isArray(log.photos) && log.photos.length > 0 && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                            {log.photos.map((photo, pIdx) => {
                              const filename = String(photo).split("/").pop().split("\\").pop();
                              const baseUrl = API_BASE_URL.endsWith("/") ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
                              const src = photo.startsWith("http") ? photo : `${baseUrl}/observations/${filename}`;
                              const docInfo = getFileAttachmentInfo(filename || photo);
                              const isFailed = failedImages[`log_${log.id}_${pIdx}`];
                              const showAsDoc = docInfo.isDoc || isFailed;

                              return (
                                <a key={pIdx} href={src} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", color: "inherit" }} title="Click to view / download">
                                  <div
                                    style={{
                                      width: 58,
                                      height: 58,
                                      borderRadius: 6,
                                      overflow: "hidden",
                                      border: "1px solid var(--border-color)",
                                      background: showAsDoc ? (docInfo.bg || "#f8fafc") : "#f8fafc",
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      padding: showAsDoc ? 3 : 0,
                                      boxSizing: "border-box"
                                    }}
                                  >
                                    {showAsDoc ? (
                                      <div style={{ textAlign: "center", width: "100%" }}>
                                        <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 4px", borderRadius: 3, background: docInfo.color || "#ef4444", color: "#fff", display: "inline-block" }}>
                                          {docInfo.type}
                                        </span>
                                        <span style={{ fontSize: 8, color: "var(--accent-primary, #2563eb)", marginTop: 2, display: "block", textDecoration: "underline" }}>
                                          Open
                                        </span>
                                      </div>
                                    ) : (
                                      <img
                                        src={src}
                                        alt={`Log photo ${pIdx + 1}`}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                        onError={() => setFailedImages((prev) => ({ ...prev, [`log_${log.id}_${pIdx}`]: true }))}
                                      />
                                    )}
                                  </div>
                                </a>
                              );
                            })}
                          </div>
                        )}

                        <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>
                          {formatToDenmark24Hour(log.timestamp)} (Denmark Time)
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Contractor Accept / Reject Modal */}
      {showReviewModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15,23,42,0.6)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", width: 480, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 16px", color: reviewAction === "ACCEPT" ? "#2D7A4F" : "#E32B50" }}>
              {reviewAction === "ACCEPT" ? "Accept Observation Assignment" : "Reject Observation Assignment"}
            </h3>
            <div className="mod-form-group">
              <label className="mod-form-label">
                Remarks / Justification <span style={{ color: "#E32B50" }}>*</span>
              </label>
              <textarea
                className="mod-form-textarea"
                rows="3"
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder={reviewAction === "ACCEPT" ? "e.g. Work team dispatched to fix issue." : "e.g. Scope belongs to another contractor."}
              ></textarea>
            </div>

            {/* Photo Attachments for Review */}
            <div className="mod-form-group" style={{ marginTop: 14 }}>
              <label className="mod-form-label">Attach Photos / Supporting Proof (Optional — Max 10 files, up to 20 MB per file)</label>
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
                style={{ fontSize: 13 }}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  const { valid, errorMessage } = validateUploadFiles(files, {
                    existingCount: reviewPhotoFiles.length,
                    maxFiles: 10,
                    maxFileSizeMB: 20,
                    label: "Safety Observation review attachments",
                  });
                  if (!valid) {
                    showError(errorMessage);
                    e.target.value = "";
                    return;
                  }
                  setReviewPhotoFiles((prev) => [...prev, ...files]);
                  const newPreviews = files.map((f) => URL.createObjectURL(f));
                  setReviewPhotoPreviews((prev) => [...prev, ...newPreviews]);
                  e.target.value = "";
                }}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                {reviewPhotoPreviews.map((src, idx) => (
                  <div key={idx} style={{ position: "relative", width: 54, height: 54, borderRadius: 6, overflow: "hidden", border: "1px solid var(--border-color)" }}>
                    <img src={src} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <button
                      type="button"
                      onClick={() => {
                        setReviewPhotoFiles((prev) => prev.filter((_, i) => i !== idx));
                        setReviewPhotoPreviews((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      style={{
                        position: "absolute",
                        top: 2,
                        right: 2,
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        border: "none",
                        background: "rgba(0,0,0,0.6)",
                        color: "#fff",
                        fontSize: 10,
                        lineHeight: 1,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button
                className="mod-btn-outline"
                onClick={() => {
                  setShowReviewModal(false);
                  setReviewPhotoFiles([]);
                  setReviewPhotoPreviews([]);
                }}
              >
                Cancel
              </button>
              <button className="mod-btn-primary" disabled={actionSubmitting} onClick={handleContractorReview}>
                {actionSubmitting ? "Submitting..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Department Reassign Modal */}
      {showReassignModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15,23,42,0.6)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", width: 480, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 16px", color: "var(--nne-brand-blue)" }}>Reassign Contractor</h3>
            <div className="mod-form-group">
              <label className="mod-form-label">
                Select Contractor <span style={{ color: "#E32B50" }}>*</span>
              </label>
              <select className="mod-form-select" value={newContractorId} onChange={(e) => setNewContractorId(e.target.value)}>
                <option value="">-- Select contractor --</option>
                {contractorsList.map((c) => {
                  const contractorName = c.subContractorName || c.company_name || c.contractor_name || c.subcontractor_name || c.name || `Contractor #${c.id}`;
                  return (
                    <option key={c.id} value={c.id}>
                      {contractorName}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="mod-form-group" style={{ marginTop: 12 }}>
              <label className="mod-form-label">
                Reassignment Remarks <span style={{ color: "#E32B50" }}>*</span>
              </label>
              <textarea
                className="mod-form-textarea"
                rows="3"
                value={reassignRemarks}
                onChange={(e) => setReassignRemarks(e.target.value)}
                placeholder="Reason for reassigning..."
              ></textarea>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button className="mod-btn-outline" onClick={() => setShowReassignModal(false)}>
                Cancel
              </button>
              <button className="mod-btn-primary" disabled={actionSubmitting} onClick={handleReassign}>
                {actionSubmitting ? "Submitting..." : "Reassign"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contractor Resolve Modal */}
      {showResolveModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15,23,42,0.6)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", width: 480, maxWidth: "94vw", borderRadius: 12, padding: 24, maxHeight: "90vh", overflowY: "auto" }}>
            <h3 style={{ margin: "0 0 16px", color: "#2D7A4F" }}>Submit Observation Resolution</h3>
            <div className="mod-form-group">
              <label className="mod-form-label">
                Resolution Notes <span style={{ color: "#E32B50" }}>*</span>
              </label>
              <textarea
                className="mod-form-textarea"
                rows="3"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Detail what action was taken to resolve the observation..."
              ></textarea>
            </div>
            <div className="mod-form-group" style={{ marginTop: 14 }}>
              <label className="mod-form-label">Attach Resolution Photos (Optional — Max 10 files, up to 20 MB per file)</label>
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
                style={{ fontSize: 13 }}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  const { valid, errorMessage } = validateUploadFiles(files, {
                    existingCount: resolvePhotoFiles.length,
                    maxFiles: 10,
                    maxFileSizeMB: 20,
                    label: "Safety Observation resolution attachments",
                  });
                  if (!valid) {
                    showError(errorMessage);
                    e.target.value = "";
                    return;
                  }
                  setResolvePhotoFiles((prev) => [...prev, ...files]);
                  setResolvePhotoPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
                  e.target.value = "";
                }}
              />
              {resolvePhotoPreviews.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                  {resolvePhotoPreviews.map((src, idx) => (
                    <div key={idx} style={{ position: "relative", width: 54, height: 54, borderRadius: 6, overflow: "hidden", border: "1px solid var(--border-color)" }}>
                      <img src={src} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      <button
                        type="button"
                        onClick={() => {
                          setResolvePhotoFiles((prev) => prev.filter((_, i) => i !== idx));
                          setResolvePhotoPreviews((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        style={{ position: "absolute", top: 2, right: 2, width: 16, height: 16, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 10, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button className="mod-btn-outline" onClick={() => setShowResolveModal(false)}>
                Cancel
              </button>
              <button className="mod-btn-primary" disabled={actionSubmitting} onClick={handleResolve}>
                {actionSubmitting ? "Submitting..." : "Submit Resolution"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Department & Admin Close Modal */}
      {showCloseModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15,23,42,0.6)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", width: 480, maxWidth: "94vw", borderRadius: 12, padding: 24, maxHeight: "90vh", overflowY: "auto" }}>
            <h3 style={{ margin: "0 0 16px", color: "var(--nne-brand-blue)" }}>Observation Closeout & Sign-Off</h3>
            <div className="mod-form-group">
              <label className="mod-form-label">Closure Comments</label>
              <textarea
                className="mod-form-textarea"
                rows="3"
                value={closureComments}
                onChange={(e) => setClosureComments(e.target.value)}
                placeholder="Verified corrective action on site..."
              ></textarea>
            </div>
            <div className="mod-form-group" style={{ marginTop: 14 }}>
              <label className="mod-form-label">Attach Closure Photos (Optional — Max 10 files, up to 20 MB per file)</label>
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
                style={{ fontSize: 13 }}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  const { valid, errorMessage } = validateUploadFiles(files, {
                    existingCount: closePhotoFiles.length,
                    maxFiles: 10,
                    maxFileSizeMB: 20,
                    label: "Safety Observation closure attachments",
                  });
                  if (!valid) {
                    showError(errorMessage);
                    e.target.value = "";
                    return;
                  }
                  setClosePhotoFiles((prev) => [...prev, ...files]);
                  setClosePhotoPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
                  e.target.value = "";
                }}
              />
              {closePhotoPreviews.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                  {closePhotoPreviews.map((src, idx) => (
                    <div key={idx} style={{ position: "relative", width: 54, height: 54, borderRadius: 6, overflow: "hidden", border: "1px solid var(--border-color)" }}>
                      <img src={src} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      <button
                        type="button"
                        onClick={() => {
                          setClosePhotoFiles((prev) => prev.filter((_, i) => i !== idx));
                          setClosePhotoPreviews((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        style={{ position: "absolute", top: 2, right: 2, width: 16, height: 16, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: 10, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button className="mod-btn-outline" onClick={() => setShowCloseModal(false)}>
                Cancel
              </button>
              <button className="mod-btn-primary" disabled={actionSubmitting} onClick={handleClose}>
                {actionSubmitting ? "Closing..." : "Close Observation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Escalate Modal */}
      {showEscalate && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(15,23,42,0.6)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", width: 480, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 16px", color: "#E32B50" }}>Escalate Observation to Incident</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div className="mod-form-group">
                <label className="mod-form-label">Actual Severity</label>
                <select className="mod-form-select" value={escForm.actual} onChange={(e) => setEscForm({ ...escForm, actual: parseInt(e.target.value) })}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mod-form-group">
                <label className="mod-form-label">Potential Severity</label>
                <select className="mod-form-select" value={escForm.potential} onChange={(e) => setEscForm({ ...escForm, potential: parseInt(e.target.value) })}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mod-form-group">
              <label className="mod-form-label">
                Escalation Reason <span style={{ color: "#E32B50" }}>*</span>
              </label>
              <textarea className="mod-form-textarea" rows="3" value={escForm.reason} onChange={(e) => setEscForm({ ...escForm, reason: e.target.value })} placeholder="Reason for raising incident..."></textarea>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button className="mod-btn-outline" onClick={() => setShowEscalate(false)}>
                Cancel
              </button>
              <button className="mod-btn-primary" style={{ background: "#E32B50" }} disabled={actionSubmitting} onClick={handleEscalate}>
                {actionSubmitting ? "Escalating..." : "Confirm Escalation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
          onClick={() => !isDeleting && setShowDeleteModal(false)}
        >
          <div
            className="mod-card"
            style={{ maxWidth: 460, width: "100%", padding: 24, boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: "rgba(227,43,80,0.12)",
                  color: "#E32B50",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 17, color: "var(--text-main)" }}>Delete Safety Observation</h3>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                  Ref: <strong style={{ fontFamily: "monospace" }}>{obs.observationNumber}</strong>
                </p>
              </div>
            </div>

            <p style={{ fontSize: 14, lineHeight: 1.5, color: "var(--text-main)", marginBottom: 20 }}>
              Are you sure you want to permanently delete this observation record? This will remove all associated timeline history and photos. This action cannot be undone.
            </p>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="mod-btn-outline"
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mod-btn-primary"
                disabled={isDeleting}
                style={{ background: "#E32B50", borderColor: "#E32B50", color: "#fff" }}
                onClick={handleDeleteObservation}
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SODetails;
