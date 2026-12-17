import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { spotCheckService } from "../../../services/spotCheckService";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import { usePublicView } from "../../../context/PublicViewContext";
import { publicViewService } from "../../../services/publicViewService";
import { showSuccess, showError } from "../../../components/common/Toast/Toast";
import Swal from "sweetalert2";
import "./SCView.css";
import { useViewLocationMap } from "../../../utils/locationMapFallback";
import DraftPublishBanner from "../../../components/common/DraftPublishBanner/DraftPublishBanner";

export default function SCView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isPublicReadOnly, shareToken, prefetchedData } = usePublicView();
  const [spotCheck, setSpotCheck] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfDownloadLabel, setPdfDownloadLabel] = useState("Exporting...");
  const [selectedPreviewImage, setSelectedPreviewImage] = useState(null);
  const { mapUrl: locationMapSrc, onMapError: onLocationMapError } = useViewLocationMap(
    spotCheck,
    prefetchedData?.lookups?.buildings || []
  );

  const handleDownloadPdf = async () => {
    if (!spotCheck || isDownloadingPdf) return;

    const result = await Swal.fire({
      title: "Include Attached Files?",
      text: "Do you want to combine attached document files into the exported PDF? (Selecting 'No' will still display all attachment details on the form without appending the document files).",
      icon: "question",
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: "Yes, Combine Files",
      denyButtonText: "No, Form Only",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#F97316",
      denyButtonColor: "#64748b"
    });

    if (result.isDismissed && result.dismiss === Swal.DismissReason.cancel) {
      return;
    }

    const includeAttachments = result.isConfirmed;

    setIsDownloadingPdf(true);
    setPdfDownloadLabel("Generating...");
    try {
      const fileName = `${spotCheck.spotCheckRef || `SC-${spotCheck.id}`}_HSE_Spot_Check.pdf`;
      if (isPublicReadOnly) {
        await publicViewService.downloadPublicPdf("spot-checks", spotCheck.id, shareToken, fileName, { includeAttachments }, (progress) => {
          if (progress?.label) setPdfDownloadLabel(progress.label);
        });
      } else {
        await spotCheckService.downloadSpotCheckPdf(spotCheck.id, fileName, includeAttachments, (progress) => {
          if (progress?.label) setPdfDownloadLabel(progress.label);
        });
      }
      showSuccess("PDF export downloaded successfully");
    } catch (err) {
      console.error('Failed to download spot check PDF:', err);
      if (isPublicReadOnly) {
        showError("Failed to export PDF.");
      } else {
        showError("Failed to export PDF directly. Opening browser preview...");
        const pdfUrl = spotCheckService.getPdfUrl(spotCheck.id, includeAttachments);
        window.open(pdfUrl, '_blank');
      }
    } finally {
      setIsDownloadingPdf(false);
      setPdfDownloadLabel("Exporting...");
    }
  };

  useEffect(() => {
    if (isPublicReadOnly && prefetchedData?.data) {
      setSpotCheck(prefetchedData.data);
      setIsLoading(false);
      return;
    }

    const fetchDetails = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await spotCheckService.getSpotCheckById(id);
        setSpotCheck(data);
      } catch (err) {
        console.error("Failed to load spot check details", err);
        setError("Failed to load spot check record.");
        showError("Failed to load spot check details.");
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchDetails();
  }, [id, isPublicReadOnly, prefetchedData]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  const currentUser = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  }, []);

  const modCtx = React.useMemo(() => getModuleUserContext("spot-checks", currentUser), [currentUser]);
  const isContractor = !isPublicReadOnly && modCtx.isContractor;
  const isObserver = isPublicReadOnly || modCtx.isObserver;
  const isReadOnly = isPublicReadOnly || isContractor || isObserver;



  if (isLoading) {
    return (
      <div className="scview-page" style={{ textAlign: "center", padding: "80px 20px" }}>
        <i className="ti ti-loader ti-spin" style={{ fontSize: "30px", color: "#0284c7" }}></i>
        <p style={{ marginTop: "12px", color: "var(--text-muted, #64748b)", fontSize: "14px" }}>
          Loading Spot Check Report #{id}...
        </p>
      </div>
    );
  }

  if (error || !spotCheck) {
    return (
      <div className="scview-page" style={{ textAlign: "center", padding: "80px 20px" }}>
        <i className="ti ti-alert-triangle" style={{ fontSize: "36px", color: "#ef4444" }}></i>
        <h3 style={{ marginTop: "12px", color: "var(--text-main, #0f172a)" }}>Spot Check Not Found</h3>
        <p style={{ color: "var(--text-muted, #64748b)", fontSize: "13.5px" }}>{error || "Could not retrieve the requested record."}</p>
        {!isPublicReadOnly && (
          <button className="scview-btn-back" style={{ margin: "16px auto 0 auto" }} onClick={() => navigate('/spot-checks/list')}>
            <i className="ti ti-arrow-left"></i> Back to List
          </button>
        )}
      </div>
    );
  }

  const isCompliant = spotCheck.chk3_2 === "Yes";
  const displayId = spotCheck.spotCheckRef || `SC-${spotCheck.id}`;
  const isDraft = spotCheck.status === 'DRAFT';
  const isClosed = spotCheck.status === 'CLOSED' || spotCheck.status === 'COMPLETED';

  const highRiskList = Array.isArray(spotCheck.highRiskActivities)
    ? spotCheck.highRiskActivities
    : (typeof spotCheck.highRiskActivities === 'string'
      ? JSON.parse(spotCheck.highRiskActivities || '[]')
      : []);

  const keyTopicsList = Array.isArray(spotCheck.keyTopics)
    ? spotCheck.keyTopics
    : (typeof spotCheck.keyTopics === 'string'
      ? JSON.parse(spotCheck.keyTopics || '[]')
      : []);

  const attachmentsList = Array.isArray(spotCheck.attachments)
    ? spotCheck.attachments
    : (typeof spotCheck.attachments === 'string'
      ? JSON.parse(spotCheck.attachments || '[]')
      : []);

  const renderBadge = (val) => {
    if (!val) return <span className="sc-badge sc-badge-neutral">-</span>;
    if (val === "Yes") return <span className="sc-badge sc-badge-success"><i className="ti ti-check"></i> Yes</span>;
    if (val === "No") return <span className="sc-badge sc-badge-danger"><i className="ti ti-x"></i> No</span>;
    return <span className="sc-badge sc-badge-neutral">{val}</span>;
  };

  return (
    <div className="scview-page">
      {/* ── Top Navigation Bar ── */}
      {!isPublicReadOnly && (
        <div className="scview-top-nav">
          <button className="scview-btn-back-link" onClick={() => navigate('/spot-checks/list')}>
            <i className="ti ti-arrow-left"></i> Back to Spot Checks
          </button>
        </div>
      )}

      <DraftPublishBanner
        status={spotCheck?.status}
        ownerUserId={spotCheck?.createdByUserId}
        moduleLabel="Spot Check"
        targetStatusLabel="COMPLETED"
        onPublish={async () => {
          const fresh = await spotCheckService.publishDraft(spotCheck?.id || id);
          setSpotCheck(fresh);
        }}
      />

      {/* ── Compact Sleek Header ── */}
      <div className="scview-hero-card">
        <div className="scview-hero-content">
          <div className="scview-hero-icon">
            <i className="ti ti-clipboard-check"></i>
          </div>
          <div className="scview-hero-text">
            <div className="scview-title-row">
              <h1 className="scview-hero-title">
                Record <span className="record-id">{displayId}</span>
              </h1>
              <span className={`sc-badge ${isCompliant ? 'sc-badge-success' : (spotCheck.chk3_2 === 'No' ? 'sc-badge-danger' : 'sc-badge-warning')}`}>
                <i className={`ti ${isCompliant ? 'ti-check' : 'ti-alert-circle'}`}></i>
                {isCompliant ? 'Compliant' : (spotCheck.chk3_2 === 'No' ? 'Non-Compliant' : 'Pending')}
              </span>
            </div>

            <div className="scview-hero-meta-bar">
              <span className={`sc-badge ${isDraft ? 'sc-badge-warning' : (isClosed ? 'sc-badge-success' : 'sc-badge-info')}`}>
                <i className={`ti ${isDraft ? 'ti-file-pencil' : (isClosed ? 'ti-lock-check' : 'ti-clock')}`} style={{ marginRight: 3 }}></i>
                {isDraft ? 'Draft' : (isClosed ? 'Closed' : 'In Progress')}
              </span>
              {spotCheck.activityName && (
                <span className="scview-meta-chip">
                  <i className="ti ti-activity"></i>
                  <span>{spotCheck.activityName}</span>
                </span>
              )}
              {spotCheck.companyInvolved && (
                <span className="scview-meta-chip">
                  <i className="ti ti-building-community"></i>
                  <span>{spotCheck.companyInvolved}</span>
                </span>
              )}
              {spotCheck.subContractor && (
                <span className="scview-meta-chip">
                  <i className="ti ti-briefcase"></i>
                  <span>Sub: {spotCheck.subContractor}</span>
                </span>
              )}
              {(spotCheck.date || spotCheck.time) && (
                <span className="scview-meta-chip">
                  <i className="ti ti-calendar"></i>
                  <span>{formatDate(spotCheck.date)} {spotCheck.time || ""}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="scview-hero-actions">
          <button
            className="scview-btn-download"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
          >
            <i className={`ti ${isDownloadingPdf ? 'ti-loader ti-spin' : 'ti-download'}`}></i>
            {isDownloadingPdf ? pdfDownloadLabel : 'Export'}
          </button>
        </div>
      </div>

      <div className="scview-content">
        {/* ── Metadata Grid ── */}
        <div className="scview-metadata-grid">
          {/* Card 1: Location & Activity */}
          <div className="scview-card">
            <div className="sc-card-header">
              <div className="sc-card-header-left">
                <i className="ti ti-map-pin"></i>
                <span>General & Location Info</span>
              </div>
            </div>
            <div className="sc-card-body">
              <div className="sc-meta-item">
                <span className="sc-meta-label">Project Name:</span>
                <span className="sc-meta-value">{spotCheck.projectName || spotCheck.workPackage || ((import.meta.env.VITE_API_BASE_URL || '').toLowerCase().includes('north') ? 'M3NORTH' : (import.meta.env.VITE_API_BASE_URL || '').toLowerCase().includes('infra') ? 'M3INFRASTRUCTURE' : 'M3SOUTH')}</span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Building & Level:</span>
                <span className="sc-meta-value">{spotCheck.buildingName || "JS"} - {spotCheck.floorLevel || "Zone JS"}</span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Location / Room:</span>
                <span className="sc-meta-value" style={{ maxWidth: '60%', textAlign: 'right' }}>
                  {spotCheck.location || (Array.isArray(spotCheck.selectedRooms) ? spotCheck.selectedRooms.join(", ") : "-")}
                </span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Weather:</span>
                <span className="sc-meta-value">{spotCheck.weather || "-"}</span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Contractor Involved:</span>
                <span className="sc-meta-value" style={{ color: "#0284c7" }}>{spotCheck.companyInvolved || "-"}</span>
              </div>
              {spotCheck.subContractor && (
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Sub Contractor:</span>
                  <span className="sc-meta-value" style={{ fontWeight: 600 }}>{spotCheck.subContractor}</span>
                </div>
              )}
              <div className="sc-meta-item">
                <span className="sc-meta-label">Permit ID (PTW):</span>
                <span className="sc-meta-value">{spotCheck.permitId || "N/A"}</span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">RAMS ID:</span>
                <span className="sc-meta-value">{spotCheck.ramsId || "N/A"}</span>
              </div>
            </div>
          </div>

          {/* Card 2: Status & Compliance */}
          <div className="scview-card">
            <div className="sc-card-header">
              <div className="sc-card-header-left">
                <i className="ti ti-shield-check"></i>
                <span>Compliance & Audit Status</span>
              </div>
            </div>
            <div className="sc-card-body">
              <div className="sc-meta-item">
                <span className="sc-meta-label">Overall Compliance:</span>
                <span className="sc-meta-value">
                  <span className={`sc-badge ${isCompliant ? 'sc-badge-success' : (spotCheck.chk3_2 === 'No' ? 'sc-badge-danger' : 'sc-badge-warning')}`}>
                    <i className={`ti ${isCompliant ? 'ti-check' : 'ti-alert-circle'}`}></i>
                    {isCompliant ? 'Compliant' : (spotCheck.chk3_2 === 'No' ? 'Non-Compliant' : 'Pending')}
                  </span>
                </span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Audit Lifecycle:</span>
                <span className="sc-meta-value">
                  <span className={`sc-badge ${isClosed ? 'sc-badge-success' : 'sc-badge-info'}`}>
                    {spotCheck.status || "COMPLETED"}
                  </span>
                </span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Safety Issue Created:</span>
                <span className="sc-meta-value" style={{ display: "inline-flex", flexWrap: "wrap", gap: 4 }}>
                  {(() => {
                    const soRefs = String(spotCheck.safetyIssueRef || "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    if (spotCheck.safetyIssueCreated === 'Yes' || soRefs.length > 0) {
                      return soRefs.length > 0 ? (
                        soRefs.map((ref) => (
                          <span
                            key={ref}
                            className="sc-badge sc-badge-danger"
                            style={{
                              cursor: !isPublicReadOnly ? "pointer" : "default",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4
                            }}
                            title={!isPublicReadOnly ? `View Safety Observation ${ref}` : ""}
                            onClick={() => {
                              if (!isPublicReadOnly) {
                                navigate(`/safety-observations/details/${ref}`);
                              }
                            }}
                          >
                            Yes ({ref})
                            {!isPublicReadOnly && <i className="ti ti-external-link" style={{ fontSize: 10 }}></i>}
                          </span>
                        ))
                      ) : (
                        <span className="sc-badge sc-badge-danger">Yes (Logged)</span>
                      );
                    }
                    return <span className="sc-badge sc-badge-neutral">No</span>;
                  })()}
                </span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Audited By:</span>
                <span className="sc-meta-value">{spotCheck.inspectorName || spotCheck.createdByUserName || "Superadmin"} ({spotCheck.inspectorCompany || "NNE"})</span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Audit Date:</span>
                <span className="sc-meta-value">{formatDate(spotCheck.date || spotCheck.createdTime)}</span>
              </div>
              <div className="sc-meta-item">
                <span className="sc-meta-label">Created At:</span>
                <span className="sc-meta-value">{formatDate(spotCheck.createdTime)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Location Floor Map Snapshot (matching exportable PDF) */}
        {locationMapSrc && (
          <div className="scview-card" style={{ marginBottom: "20px", overflow: "hidden", padding: 0 }}>
            <div className="sc-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 18px", borderBottom: "1px solid var(--border-color, #e2e8f0)", background: "var(--bg-card, #ffffff)" }}>
              <div className="sc-card-header-left" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block" }}></span>
                <span style={{ fontWeight: 700, fontSize: "14px", color: "var(--text-main, #1e293b)" }}>
                  Location Floor Map &bull; {spotCheck.buildingName || "Building"} {spotCheck.floorLevel ? `(${spotCheck.floorLevel})` : ""}
                </span>
              </div>
              <span style={{ fontSize: "12px", color: "var(--text-muted, #64748b)", fontWeight: 600 }}>
                {spotCheck.location || (Array.isArray(spotCheck.selectedRooms) ? spotCheck.selectedRooms.join(", ") : "Work Area Layout")}
              </span>
            </div>
            <div className="sc-card-body" style={{ padding: "14px", background: "var(--bg-card-subtle, #f8fafc)" }}>
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid var(--border-color, #cbd5e1)",
                  borderRadius: "6px",
                  overflow: "hidden",
                  width: "100%",
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center"
                }}
                onClick={() => setSelectedPreviewImage(locationMapSrc)}
                title="Click to expand / view full size"
              >
                <img
                  src={locationMapSrc}
                  alt="Location Floor Map"
                  style={{ width: "100%", maxHeight: "520px", objectFit: "contain", display: "block" }}
                  onError={onLocationMapError}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── Section 1: Permit To Work (PTW) & Controls ── */}
        <div className="scview-card">
          <div className="sc-card-header">
            <div className="sc-card-header-left">
              <i className="ti ti-file-certificate"></i>
              <span>Permit to Work (PTW) & Risk Controls</span>
            </div>
          </div>
          <div className="sc-card-body">
            <div>
              <span className="sc-meta-label" style={{ display: "block", marginBottom: 6 }}>High Risk Activities:</span>
              <div>
                {highRiskList && highRiskList.length > 0 ? (
                  highRiskList.map((act, i) => (
                    <span key={i} className="sc-tag-pill" style={{ borderColor: act === 'Hot work' ? '#ef4444' : undefined, color: act === 'Hot work' ? '#dc2626' : undefined }}>
                      {act === 'Hot work' && <i className="ti ti-flame" style={{ marginRight: 4 }}></i>}
                      {act}
                    </span>
                  ))
                ) : (
                  <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>None listed</span>
                )}
              </div>
            </div>

            {highRiskList.some(act => String(act).toLowerCase().trim() === "hot work") && spotCheck.ifHotWork && (
              <div style={{ padding: "10px 14px", background: "rgba(239, 68, 68, 0.08)", borderRadius: "6px", border: "1px solid rgba(239, 68, 68, 0.2)" }}>
                <span style={{ fontWeight: 600, color: "#dc2626", fontSize: 12.5, display: "flex", alignItems: "center", gap: 6 }}>
                  <i className="ti ti-flame"></i> Hot Work Classification:
                </span>
                <div style={{ marginTop: 2, fontWeight: 700, fontSize: 13.5, color: "#991b1b" }}>
                  {spotCheck.ifHotWork}
                </div>
              </div>
            )}

            <div className="sc-table-container">
              <table className="sc-table">
                <thead>
                  <tr>

                    <th></th>
                    <th style={{ width: "100px", textAlign: "center" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>

                    <td><b>a.</b> Work stopped if RAMS / PTW requirements are not valid or not followed?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_2)}</td>
                  </tr>
                  <tr>

                    <td><b>b.</b> Controls specified on the Permit to Work implemented effectively?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_3)}</td>
                  </tr>
                  <tr>

                    <td><b>c.</b> Work area is clean and free of combustible materials?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_4)}</td>
                  </tr>
                  <tr>

                    <td><b>d.</b> Combustible materials properly shielded / fire blanket used?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_5)}</td>
                  </tr>
                  <tr>

                    <td><b>e.</b> Continuous fire watch required and present at all times?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_6)}</td>
                  </tr>
                  <tr>

                    <td><b>f.</b> Appropriate fire extinguisher available immediately at the work point?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_7)}</td>
                  </tr>
                  <tr>

                    <td><b>g.</b> 60-minute post-work fire check arranged and documented?</td>
                    <td style={{ textAlign: "center" }}>{renderBadge(spotCheck.chk1_8)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Section 2: Communication / Toolbox Talk ── */}
        <div className="scview-card">
          <div className="sc-card-header">
            <div className="sc-card-header-left">
              <i className="ti ti-messages"></i>
              <span>Communication / Toolbox Talk / Pre-Start Briefing</span>
            </div>
            <div>
              {renderBadge(spotCheck.chk2_1)}
            </div>
          </div>
          <div className="sc-card-body">
            <div className="sc-meta-item">
              <span className="sc-meta-label"><b>a.</b> Daily pre-start briefing / toolbox talk conducted?</span>
              <span className="sc-meta-value">{renderBadge(spotCheck.chk2_1)}</span>
            </div>

            {spotCheck.chk2_1 === 'Yes' ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="grid-2-col">
                  <div className="sc-meta-item">
                    <span className="sc-meta-label"><b>b.</b> Briefing Date & Time:</span>
                    <span className="sc-meta-value">{formatDate(spotCheck.briefingDate)} {spotCheck.briefingTime || ""}</span>
                  </div>
                  <div className="sc-meta-item">
                    <span className="sc-meta-label"><b>c.</b> Conducted By:</span>
                    <span className="sc-meta-value">{spotCheck.conductedBy || "-"}</span>
                  </div>
                  <div className="sc-meta-item">
                    <span className="sc-meta-label"><b>d.</b> Total Participants:</span>
                    <span className="sc-meta-value">{spotCheck.participants || "0"}</span>
                  </div>
                  <div className="sc-meta-item">
                    <span className="sc-meta-label"><b>f.</b> Workers understand hazards:</span>
                    <span className="sc-meta-value">{renderBadge(spotCheck.chk2_1_5)}</span>
                  </div>
                </div>

                <div>
                  <span className="sc-meta-label" style={{ display: "block", marginBottom: 6 }}><b>e.</b> Key Topics Discussed:</span>
                  <div>
                    {keyTopicsList && keyTopicsList.length > 0 ? (
                      keyTopicsList.map((t, i) => (
                        <span key={i} className="sc-tag-pill">{t}</span>
                      ))
                    ) : (
                      <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>None selected</span>
                    )}
                    {spotCheck.otherTopic && (
                      <div style={{ marginTop: 8, fontSize: 12.5, color: "var(--text-main)", background: "var(--bg-card-hover)", padding: "8px 12px", borderRadius: 6, border: "1px solid var(--border-color)" }}>
                        <b>Note:</b> {spotCheck.otherTopic}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ padding: "12px 14px", background: "rgba(245, 158, 11, 0.08)", borderRadius: "6px", border: "1px solid rgba(245, 158, 11, 0.2)" }}>
                <span style={{ fontWeight: 600, color: "#b45309", fontSize: 12.5, display: "flex", alignItems: "center", gap: 6 }}>
                  <i className="ti ti-info-circle"></i> g. Reason / Explanation why no briefing conducted:
                </span>
                <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "var(--text-main)" }}>
                  {spotCheck.explainNoBriefing || "No explanation recorded."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ── Section 3: Summary & Findings ── */}
        <div className="scview-card">
          <div className="sc-card-header">
            <div className="sc-card-header-left">
              <i className="ti ti-notes"></i>
              <span>Findings</span>
            </div>
          </div>
          <div className="sc-card-body">
            <div style={{ padding: "12px 14px", background: isCompliant ? "rgba(16, 185, 129, 0.08)" : "rgba(239, 68, 68, 0.08)", borderRadius: "6px", border: `1px solid ${isCompliant ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}` }}>
              <span style={{ fontWeight: 600, color: isCompliant ? '#059669' : '#b91c1c', fontSize: 12.5 }}>
                <b>a.</b> Was the activity in compliance?
              </span>
              <div style={{ marginTop: 2, fontWeight: 700, fontSize: 14, color: isCompliant ? '#047857' : '#991b1b', display: "flex", alignItems: "center", gap: 6 }}>
                <i className={`ti ${isCompliant ? 'ti-check' : 'ti-x'}`}></i>
                {isCompliant ? 'YES - COMPLIANT' : 'NO - NON-COMPLIANT'}
              </div>
            </div>

            {spotCheck.chk3_2 === 'No' && (
              <div style={{ padding: "12px 14px", background: "var(--bg-card-hover, #f8fafc)", borderRadius: "6px", border: "1px solid var(--border-color, #e2e8f0)" }}>
                <span className="sc-meta-label" style={{ display: "block", marginBottom: 8, fontWeight: 600, color: "#b91c1c" }}>
                  Attached Safety Observation (Non-compliant activity):
                </span>
                <div className="grid-2-col">
                  <div className="sc-meta-item" style={{ gridColumn: "span 2" }}>
                    <span className="sc-meta-label">Safety issue / SPOT ref:</span>
                    <span className="sc-meta-value">
                      {(() => {
                        const soRefs = String(spotCheck.safetyIssueRef || "")
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (soRefs.length === 0) return "N/A";
                        return (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            {soRefs.map((ref) => {
                              const isSo = ref.toUpperCase().startsWith("SO");
                              return (
                                <span
                                  key={ref}
                                  className="sc-badge sc-badge-danger"
                                  style={{
                                    fontWeight: 600,
                                    cursor: !isPublicReadOnly && isSo ? "pointer" : "default",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4
                                  }}
                                  title={!isPublicReadOnly && isSo ? `View Safety Observation ${ref}` : ""}
                                  onClick={() => {
                                    if (!isPublicReadOnly && isSo) {
                                      navigate(`/safety-observations/details/${ref}`);
                                    }
                                  }}
                                >
                                  {ref}
                                  {!isPublicReadOnly && isSo && (
                                    <i className="ti ti-external-link" style={{ fontSize: 11 }}></i>
                                  )}
                                </span>
                              );
                            })}
                            <span style={{ fontSize: 11, color: "#b91c1c", fontWeight: 600, background: "rgba(239, 68, 68, 0.08)", padding: "2px 6px", borderRadius: "4px" }}>
                              Needs Attention
                            </span>
                          </span>
                        );
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <span className="sc-meta-label" style={{ display: "block", marginBottom: 6, fontWeight: 600 }}>Findings & Observations:</span>
              <div style={{ padding: "10px 14px", background: "var(--bg-card-hover, #f8fafc)", borderRadius: "6px", border: "1px solid var(--border-color, #e2e8f0)", fontSize: 13, minHeight: 48, whiteSpace: "pre-wrap" }}>
                {spotCheck.findings || "No findings or comments entered."}
              </div>
            </div>
          </div>
        </div>

        {/* ── Section 4: Photographs & Attachments ── */}
        <div className="scview-card">
          <div className="sc-card-header">
            <div className="sc-card-header-left">
              <i className="ti ti-photo"></i>
              <span>4 | Photographs & Evidence Attachments</span>
            </div>
          </div>
          <div className="sc-card-body">
            {attachmentsList && attachmentsList.length > 0 ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
                {attachmentsList.map((att, idx) => {
                  const isImg = att.fileType?.startsWith("image/") || att.previewUrl?.startsWith("data:image");
                  const isPdf = att.fileType === "application/pdf" || att.previewUrl?.startsWith("data:application/pdf") || att.fileName?.toLowerCase().endsWith(".pdf");

                  return (
                    <div key={idx} className="sc-attachment-card">
                      <div
                        className="sc-attachment-preview"
                        style={{ cursor: isImg ? "pointer" : "default" }}
                        onClick={() => isImg && setSelectedPreviewImage(att.previewUrl)}
                      >
                        {isImg && att.previewUrl ? (
                          <img src={att.previewUrl} alt={att.desc || "Attachment"} />
                        ) : isPdf ? (
                          <i className="ti ti-file-type-pdf" style={{ fontSize: 26, color: "#ef4444" }}></i>
                        ) : (
                          <i className="ti ti-file-description" style={{ fontSize: 24, color: "#0284c7" }}></i>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 12.5, color: "var(--text-main)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={att.fileName || att.desc}>
                          {att.fileName || `Attachment ${idx + 1}`}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 1 }}>
                          {att.desc || "Spot Check Evidence"}
                        </div>
                        {att.fileSize && (
                          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                            {att.fileSize}
                          </div>
                        )}
                        {att.previewUrl && (
                          <div style={{ marginTop: 4 }}>
                            <a
                              href={att.previewUrl}
                              download={att.fileName || `spot_check_evidence_${idx + 1}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{ fontSize: 11.5, color: "#0284c7", textDecoration: "none", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}
                            >
                              <i className="ti ti-download"></i> Download
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ color: "var(--text-muted)", fontSize: 12.5, fontStyle: "italic" }}>
                No photographs or file attachments recorded.
              </div>
            )}
          </div>
        </div>

        {/* ── Section 5: Sign-Off & Verification ── */}
        <div className="scview-card">
          <div className="sc-card-header">
            <div className="sc-card-header-left">
              <i className="ti ti-circle-check"></i>
              <span>5 | Sign-Off &amp; Verification</span>
            </div>
          </div>
          <div className="sc-card-body">
            <div className="grid-2-col">
              {/* Foreman Details */}
              <div className="sc-sig-card">
                <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-main)", display: "flex", alignItems: "center", gap: 6 }}>
                  <i className="ti ti-user" style={{ color: "#0284c7" }}></i> Foreman / Contractor Lead
                </div>
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Name:</span>
                  <span className="sc-meta-value">{spotCheck.foremanName || "-"}</span>
                </div>
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Company:</span>
                  <span className="sc-meta-value">{spotCheck.foremanCompany || "-"}</span>
                </div>
                {spotCheck.foremanSubContractor && (
                  <div className="sc-meta-item">
                    <span className="sc-meta-label">Sub Contractor:</span>
                    <span className="sc-meta-value" style={{ fontWeight: 600 }}>{spotCheck.foremanSubContractor}</span>
                  </div>
                )}
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Date:</span>
                  <span className="sc-meta-value">{formatDate(spotCheck.foremanDate)}</span>
                </div>
                <div className="sc-meta-item" style={{ marginTop: 4 }}>
                  <span className="sc-meta-label">Status:</span>
                  <span className="sc-meta-value" style={{ color: "#16a34a", fontWeight: 600 }}>Acknowledged &amp; Signed Off</span>
                </div>
              </div>

              {/* Inspector Details */}
              <div className="sc-sig-card">
                <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-main)", display: "flex", alignItems: "center", gap: 6 }}>
                  <i className="ti ti-shield-check" style={{ color: "#059669" }}></i> Safety Inspector
                </div>
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Name:</span>
                  <span className="sc-meta-value">{spotCheck.inspectorName || spotCheck.createdByUserName || "-"}</span>
                </div>
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Company:</span>
                  <span className="sc-meta-value">{spotCheck.inspectorCompany || "NNE"}</span>
                </div>
                <div className="sc-meta-item">
                  <span className="sc-meta-label">Date:</span>
                  <span className="sc-meta-value">{formatDate(spotCheck.inspectorDate || spotCheck.createdTime)}</span>
                </div>
                <div className="sc-meta-item" style={{ marginTop: 4 }}>
                  <span className="sc-meta-label">Status:</span>
                  <span className="sc-meta-value" style={{ color: "#16a34a", fontWeight: 600 }}>Verified &amp; Signed Off</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Audit Trail & Workflow History ── */}
      {(() => {
        const rawLogs = Array.isArray(spotCheck.auditLogs)
          ? spotCheck.auditLogs
          : (typeof spotCheck.auditLogs === "string"
            ? (() => { try { return JSON.parse(spotCheck.auditLogs || "[]"); } catch { return []; } })()
            : []);
        const logsToRender = rawLogs.length > 0
          ? rawLogs
          : (spotCheck.syncedFromOffline
            ? [{
                actionType: "OFFLINE_DRAFT_SYNCED",
                status: spotCheck.status,
                performedByUserName: spotCheck.createdByUserName || spotCheck.inspectorName || "User",
                performedByUserRole: spotCheck.createdByRole || "DEPARTMENT",
                remarks: `Added by ${spotCheck.createdByUserName || spotCheck.inspectorName || "User"} when network was unavailable (offline LocalDB) and synced to database in DRAFT status.`,
                timestamp: spotCheck.syncedAt || spotCheck.createdTime,
              }]
            : []);

        return (
          <div className="scview-card" style={{ marginTop: 20 }}>
            <div className="scview-card-header">
              <div className="scview-card-title">
                <i className="ti ti-history"></i> Audit Trail &amp; Sync Log
              </div>
            </div>
            <div className="scview-card-body" style={{ padding: "20px 24px" }}>
              {logsToRender.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-muted, #64748b)", fontStyle: "italic" }}>
                  No audit trail entries recorded yet.
                </div>
              ) : (
                logsToRender.map((log, idx) => {
                  const dotColor =
                    log.actionType === "OFFLINE_DRAFT_SYNCED" || log.actionType === "DRAFT_SAVED"
                      ? "#d97706"
                      : log.actionType === "DRAFT_PUBLISHED"
                        ? "#059669"
                        : "#2563eb";
                  const isLast = idx === logsToRender.length - 1;
                  return (
                    <div
                      key={idx}
                      style={{
                        position: "relative",
                        paddingLeft: 22,
                        borderLeft: isLast ? "2px solid transparent" : "2px solid var(--border-color, #e2e8f0)",
                        paddingBottom: isLast ? 0 : 18,
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          left: -6,
                          top: 4,
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: dotColor,
                          border: "2px solid var(--bg-card, #ffffff)",
                          boxShadow: `0 0 0 1px ${dotColor}`,
                        }}
                      />
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 13, color: "var(--text-main, #0f172a)" }}>
                          {log.actionType === "OFFLINE_DRAFT_SYNCED"
                            ? "Offline Draft Synced"
                            : log.actionType === "DRAFT_SAVED"
                              ? "Draft Saved"
                              : log.actionType === "DRAFT_PUBLISHED"
                                ? "Draft Published"
                                : log.actionType || "Created"}
                        </strong>
                        {log.status && (
                          <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 12, background: `${dotColor}18`, color: dotColor }}>
                            {log.status}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted, #64748b)", marginTop: 3 }}>
                        By <strong>{log.performedByUserName || "User"}</strong> ({log.performedByUserRole || "DEPARTMENT"})
                      </div>
                      {log.remarks && (
                        <div style={{ fontSize: 12, color: "var(--text-muted, #475569)", marginTop: 3, fontStyle: "italic" }}>
                          "{log.remarks}"
                        </div>
                      )}
                      {log.timestamp && (
                        <div style={{ fontSize: 11, color: "var(--text-muted, #94a3b8)", marginTop: 3 }}>
                          {formatDate(log.timestamp)}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* ── Image Modal Preview ── */}
      {selectedPreviewImage && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 99999,
            padding: 20
          }}
          onClick={() => setSelectedPreviewImage(null)}
        >
          <div style={{ position: "relative", maxWidth: "90%", maxHeight: "90%" }} onClick={e => e.stopPropagation()}>
            <img
              src={selectedPreviewImage}
              alt="Preview"
              style={{ maxWidth: "100%", maxHeight: "80vh", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }}
            />
            <button
              style={{
                position: "absolute",
                top: -10,
                right: -10,
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: "50%",
                width: 28,
                height: 28,
                cursor: "pointer",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
              onClick={() => setSelectedPreviewImage(null)}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
