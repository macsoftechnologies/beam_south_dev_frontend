import React, { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import { getIncidentById, publishHeadsUpDraft, updateHeadsUp, approveHeadsUp, submitInitialReport, approveInitialReport, getActionItems, addActionItem, updateActionItem, deleteActionItem, deleteIncident, saveInvestigation, reviewInvestigation, closeIncident, reopenIncident, exportIncidentPdf, uploadIncidentAttachment, returnForRevision } from "../../../services/incidentService";
import { getBuildings, getFloors, getContractors, getRooms, getUserContactDetails, fetchCurrentUserContact } from "../../../services/authService";
import { showSuccess, showError } from "../../../components/common/Toast/Toast";
import Loader from "../../../components/common/Loader/Loader";
import FloorDrawing from "../../../pages/Request/FloorDrawing/FloorDrawing";
import { FLOOR_PDFS } from "../../../data/pdfMapping";
import { ZONE_MAPPING } from "../../../data/zones";
import { BUILDINGS } from "../../../data/buildings";
import nneLogo from "../../../assets/images/nne_logo.png";
import novoLogo from "../../../assets/images/Logo.jpeg";
import { IncidentPdfExporter } from "../components/IncidentPdfExporter";
import IncidentCategoryDropdown from "../components/IncidentCategoryDropdown";
import IncidentCategoryReferenceTable, { INCIDENT_CATEGORY_MAP } from "../components/IncidentCategoryReferenceTable";
import SeverityDropdown, { getCategorySeverityConfig } from "../components/SeverityDropdown";
import { getDenmarkDateString, parseUTCToDate, parseCopenhagenDateTime, formatToDenmark24Hour, formatToDenmark24HourObj } from "../../../utils/dateUtils";
import { triggerBlobDownload } from "../../../utils/pdfDownload";
import { validateUploadFiles, extractApiErrorMessage } from "../../../utils/fileUploadValidation";
import { getPreferredCameraStream } from "../../../utils/cameraUtils";
import { usePublicView } from "../../../context/PublicViewContext";
import { publicViewService } from "../../../services/publicViewService";
import "../../../styles/module-shared.css";
import "./IMDetails.css";
import { AnalogTimePicker } from "./IMCreate";
import { openLocationMapInNewTab } from "../../../utils/locationMapUrl";
import { useViewLocationMap } from "../../../utils/locationMapFallback";
import IncidentPhotoUploader from "../components/IncidentPhotoUploader";
import {
  SAFETY_CATEGORIES,
  getSafetySubcategories,
  formatSafetySubcategoryForSubmit,
  parseSafetySubcategory,
} from "../../../data/safetyCategories";
import DraftPublishBanner from "../../../components/common/DraftPublishBanner/DraftPublishBanner";

const getAttachmentUrl = (url) => {
  if (!url) return "#";
  if (url.startsWith("data:")) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url.replace(/\/uploads\/incidents\//, "/incidents/");
  }
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
  let clean = url.replace(/^\/+/, "");
  if (clean.startsWith("uploads/")) {
    clean = clean.replace(/^uploads\//, "");
  }
  return `${baseUrl}/${clean}`;
};


const getFileAttachmentInfo = (p) => {
  if (!p) return { isDoc: false, type: "FILE", name: "File", color: "#64748b", bg: "#f1f5f9" };
  const rawUrl = typeof p === "object" ? (p.name || p.data || "") : String(p);
  const lower = rawUrl.toLowerCase();
  const name = (typeof p === "object" && p.name) ? p.name : (rawUrl.split("/").pop() || rawUrl);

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

const getExtensionFromMime = (mime, defaultExt = ".jpg") => {
  const m = (mime || "").toLowerCase();
  if (m.includes("pdf")) return ".pdf";
  if (m.includes("presentationml")) return ".pptx";
  if (m.includes("powerpoint")) return ".ppt";
  if (m.includes("wordprocessingml")) return ".docx";
  if (m.includes("msword")) return ".doc";
  if (m.includes("spreadsheetml")) return ".xlsx";
  if (m.includes("excel")) return ".xls";
  if (m.includes("jpeg") || m.includes("jpg")) return ".jpg";
  if (m.includes("png")) return ".png";
  if (m.includes("webp")) return ".webp";
  if (m.includes("plain")) return ".txt";
  if (m.includes("csv")) return ".csv";
  return defaultExt;
};

const INCIDENT_CATEGORIES = [
  "Near Miss",
  "No Treatment Injury",
  "First Aid Injury",
  "Medical Treatment Injury",
  "Restricted Work Injury",
  "Lost Time Injury",
  "Permanent Disability",
  "Fatality",
  "Occupational Illness",
  "Environmental Incident",
  "Property Damage",
  "Other"
];

const normalizeToStandardCategory = (c) => {
  if (!c) return c;
  if (typeof c === "string" && (c.toLowerCase() === "other" || c.toLowerCase() === "others" || c.toLowerCase().startsWith("other:") || c.toLowerCase().startsWith("others:"))) return "Other";
  const norm = String(c).toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const std of INCIDENT_CATEGORIES) {
    const stdNorm = std.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (stdNorm === norm) return std;
    if (stdNorm === "notreatmentinjury" && (norm.includes("notreatment") || norm === "notreatmentinjury")) return std;
    if (stdNorm === "medicaltreatmentinjury" && (norm.includes("medicaltreatment") || norm === "medical")) return std;
    if (stdNorm === "firstaidinjury" && (norm.includes("firstaid") || norm === "firstaidtreatment")) return std;
    if (stdNorm === "restrictedworkinjury" && (norm.includes("restrictedwork") || norm === "rwi")) return std;
    if (stdNorm === "losttimeinjury" && (norm.includes("losttime") || norm.includes("losstime") || norm === "lti")) return std;
    if (stdNorm === "permanentdisability" && (norm.includes("permanentdisability") || norm.includes("disability"))) return std;
    if (stdNorm === "fatality" && (norm.includes("fatality") || norm.includes("fatal"))) return std;
    if (stdNorm === "occupationalillness" && (norm.includes("occupationalillness") || norm.includes("illness"))) return std;
    if (stdNorm === "nearmiss" && norm.includes("nearmiss")) return std;
    if (stdNorm === "propertydamage" && norm.includes("property")) return std;
    if (stdNorm === "environmentalincident" && norm.includes("environ")) return std;
    if (stdNorm === "personalinjury" && (norm.includes("personalinjury") || norm === "injury")) return std;
  }
  return c;
};

const severityMeta = (level) => {
  const meta = {
    1: { level: 1, label: "Insignificant", bg: "#C0C0C0", color: "#000000", border: "#A6A6A6" },
    2: { level: 2, label: "Minor", bg: "#92D050", color: "#000000", border: "#7BB33B" },
    3: { level: 3, label: "Moderate", bg: "#FFFF00", color: "#000000", border: "#D6D600" },
    4: { level: 4, label: "Critical", bg: "#FF0000", color: "#FFFFFF", border: "#CC0000" },
    5: { level: 5, label: "Catastrophic", bg: "#C00000", color: "#FFFFFF", border: "#8B0000" }
  };
  return meta[level] || { level: level || 1, label: "", bg: "#E2E8F0", color: "#475569", border: "#CBD5E1" };
};

const SevPill = ({ level }) => {
  if (!level || String(level).toUpperCase() === "N/A") {
    return (
      <span className="badge" style={{ background: "#F1F5F9", color: "#64748B", border: "1px solid #CBD5E1", fontWeight: 600, padding: "2px 8px", borderRadius: "4px" }}>
        N/A
      </span>
    );
  }
  const m = severityMeta(level);
  return (
    <span className="badge" style={{ background: m.bg, color: m.color, border: `1px solid ${m.border}`, fontWeight: 700, padding: "2px 8px", borderRadius: "4px" }}>
      {m.level} {m.label ? `· ${m.label}` : ""}
    </span>
  );
};

/**
 * Automatically determines which default tab to open when viewing an incident based on its stage/status:
 * 1. Closed -> "overview"
 * 2. Pending Closure -> "actions" (Corrective Actions)
 * 3. Step 3 (Investigation) in progress / in review / not filled yet -> "investigation"
 * 4. Step 2 (Initial Report) in progress / in review / not filled yet -> "initialReport"
 * 5. Step 1 (Heads-Up) in review / revision / pending -> "headsUp"
 */
export const determineIncidentDefaultTab = (resData) => {
  if (!resData) return "headsUp";

  const incObj = resData?.incident || resData || {};
  const stage = String(incObj?.stage || resData?.stage || "").toUpperCase();

  // 1. Closed -> Overview tab
  const isClosedInc = Boolean(
    incObj?.closedBy ||
    incObj?.status === 2 ||
    stage === "CLOSED" ||
    resData?.closedBy ||
    resData?.status === 2
  );
  if (isClosedInc) {
    return "overview";
  }

  // Check if incident is currently reopened
  const reopenLogs = Array.isArray(incObj?.reopenLogs)
    ? incObj.reopenLogs
    : Array.isArray(resData?.incident?.reopenLogs)
      ? resData.incident.reopenLogs
      : Array.isArray(resData?.reopenLogs)
        ? resData.reopenLogs
        : [];
  const isReopenedInc = reopenLogs.length > 0 && !isClosedInc;
  if (isReopenedInc) {
    const lastReopenLog = reopenLogs[reopenLogs.length - 1];
    const stageReopenedTo = String(lastReopenLog?.stageReopenedTo || "").toUpperCase();
    if (stageReopenedTo === "HEADS_UP") return "headsUp";
    if (stageReopenedTo === "INITIAL_REPORT") return "initialReport";
    if (stageReopenedTo === "INVESTIGATION") return "investigation";
  }

  const isNoFurther = Boolean(
    incObj?.noFurtherInvestigation ||
    resData?.headsUp?.noFurtherInvestigation ||
    resData?.initialReport?.noFurtherInvestigation ||
    resData?.noFurtherInvestigation
  );

  // Heads-Up status
  const huData = resData?.headsUp || resData?.headsup || {};
  const isHuApproved = Boolean(huData?.approvedBy);

  // Initial Report status
  const irData = resData?.initialReport || resData?.initial_report || {};
  const hasIrData = Boolean(
    (irData.submittedBy && irData.submittedBy !== "User") ||
    irData.signature ||
    irData.submittedTime ||
    irData.injuredPersonName ||
    irData.approvedBy ||
    irData.description
  );
  const isIrApproved = Boolean(irData.approvedBy);
  const isIrWaived = Boolean(isNoFurther && !hasIrData);

  // Investigation status
  const invData = resData?.investigation || {};
  const hasInvData = Boolean(
    (invData.signatures && Array.isArray(invData.signatures) && invData.signatures.length > 0) ||
    (invData.problemStatement && invData.problemStatement.trim().length > 0) ||
    (invData.investigationDetails && invData.investigationDetails.trim().length > 0) ||
    (invData.submittedBy && invData.submittedBy !== "User" && invData.submittedBy !== "Investigator") ||
    invData.reviewedBy ||
    invData.approvedBy
  );
  const isInvApproved = Boolean(invData.reviewedBy || invData.approvedBy);
  const isInvWaived = Boolean(isNoFurther && !hasInvData);

  // 2. Pending Closure -> Corrective Actions tab ("actions")
  // Occurs when all required investigation steps are completed/approved/waived and awaiting final closure
  const isPendingClosure = Boolean(
    stage === "PENDING_CLOSURE" ||
    (isHuApproved && (isIrApproved || isIrWaived) && isInvApproved) ||
    (isHuApproved && isIrApproved && isInvWaived)
  );

  if (isPendingClosure) {
    return "actions";
  }

  // 3. Step 1: Heads-Up in review / pending approval -> Step 1 tab ("headsUp")
  if (!isHuApproved) {
    return "headsUp";
  }

  // 4. Step 2: Heads-Up completed, but Step 2 not filled yet OR filled and in review -> Step 2 tab ("initialReport")
  if (!isIrWaived && !isIrApproved) {
    return "initialReport";
  }

  // 5. Step 3: Step 2 completed/waived, but Step 3 not filled yet OR filled and in review -> Step 3 tab ("investigation")
  if (!isInvWaived && !isInvApproved) {
    return "investigation";
  }

  // Fallback for pending closure / actions
  return "actions";
};

export const FISHBONE_SCORE_CONFIG = {
  1: { level: 1, label: "Very low risk", bg: "#C0C0C0", color: "#000000", border: "#A6A6A6" },
  2: { level: 2, label: "Low risk", bg: "#92D050", color: "#000000", border: "#7BB33B" },
  3: { level: 3, label: "Moderate risk", bg: "#FFFF00", color: "#000000", border: "#D6D600" },
  4: { level: 4, label: "High risk", bg: "#FF0000", color: "#FFFFFF", border: "#CC0000" },
  5: { level: 5, label: "Very high risk", bg: "#C00000", color: "#FFFFFF", border: "#8B0000" }
};

const getLogoUrl = (logoVal) => {
  if (!logoVal) return null;
  if (logoVal.startsWith("data:") || logoVal.startsWith("http://") || logoVal.startsWith("https://")) return logoVal;
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
  return `${baseUrl}/subcontractors/${logoVal}`;
};

const findContractorLogo = (contractorName, contractorsList = []) => {
  if (!contractorName || contractorName === 'Unassigned' || contractorName === '—') return null;
  const match = (contractorsList || []).find(c => {
    const cName = c.company_name || c.companyName || c.subContractorName || c.subcontractor_name || c.name || '';
    return cName.toLowerCase().trim() === String(contractorName).toLowerCase().trim() ||
      cName.toLowerCase().includes(String(contractorName).toLowerCase().trim()) ||
      String(contractorName).toLowerCase().includes(cName.toLowerCase().trim());
  });
  return match?.logo || match?.logo_url || match?.company_logo || match?.logoFile || null;
};

const ContractorLogo = ({ logoVal, name, size = 22 }) => {
  const [hasError, setHasError] = useState(false);

  const getInitials = (n) => {
    if (!n) return "??";
    let cleanName = String(n).replace(/&\w+;/g, "").replace(/#\s*\w+;/g, "");
    cleanName = cleanName.replace(/[^a-zA-Z0-9\s]/g, "").trim();
    const words = cleanName.split(/\s+/).filter(w => w.length > 0);
    if (words.length === 0) return "??";
    if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
    return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase();
  };

  const getColor = (n) => {
    if (!n) return "#3B82F6";
    const colors = ["#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#6366F1", "#06B6D4", "#14B8A6"];
    let hash = 0;
    for (let i = 0; i < n.length; i++) {
      hash = n.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const logoUrl = getLogoUrl(logoVal);

  if (logoUrl && !hasError) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          objectFit: "contain",
          borderRadius: "50%",
          flexShrink: 0,
          background: "#ffffff",
          border: "1px solid var(--border-color, #E5E7EB)",
          padding: "1px"
        }}
        onError={() => setHasError(true)}
      />
    );
  }

  const bgCol = getColor(name);
  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        backgroundColor: bgCol,
        color: "#FFFFFF",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: "700",
        fontSize: `${Math.max(9, Math.floor(size * 0.42))}px`,
        flexShrink: 0,
        letterSpacing: "0.5px"
      }}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
};

const DetailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 13 4 4L19 7" />
  </svg>
);

const SignaturePad = ({ value, onChange, onClear, height = 280 }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f172a';
    }
  }, []);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    }
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e) => {
    // e.preventDefault(); // Don't prevent default on start to allow scrolling if needed, unless we are drawing
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault(); // Prevent scrolling while actively drawing
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = (e) => {
    if (isDrawing) {
      setIsDrawing(false);
      if (onChange && canvasRef.current) {
        onChange(canvasRef.current.toDataURL("image/png"));
      }
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (onClear) onClear();
    if (onChange) onChange(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          position: "relative",
          border: "1px dashed var(--border-color)",
          borderRadius: 6,
          height: height,
          background: "#f8fafc",
          touchAction: "none",
          overflow: "hidden"
        }}
      >
        {!value && <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", color: "var(--text-muted)", pointerEvents: "none", fontSize: 14 }}>Draw your signature here</div>}
        <canvas
          ref={canvasRef}
          width={800}
          height={height}
          style={{ width: "100%", height: "100%", cursor: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='black'%3E%3Cpath d='M7.127 22.562l-7.127 1.438 1.438-7.128 5.689 5.69zm1.414-1.414l11.228-11.225-5.69-5.692-11.227 11.227 5.689 5.69zm9.768-21.148l-2.816 2.817 5.691 5.691 2.816-2.819-5.691-5.689z'/%3E%3C/svg%3E\") 0 20, pointer", display: "block" }}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseOut={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          onTouchCancel={stopDrawing}
        />
      </div>
      <button
        type="button"
        style={{ alignSelf: "flex-start", color: "#e11d48", background: "transparent", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500, padding: 0 }}
        onClick={handleClear}
      >
        Clear signature
      </button>
    </div>
  );
};

const getLoggedInUser = () => {
  try {
    const u = localStorage.getItem("user");
    if (!u) return "";
    const parsed = JSON.parse(u);
    return parsed.name || parsed.username || parsed.email || parsed.userName || parsed.firstName || u;
  } catch (e) {
    return localStorage.getItem("user") || "";
  }
};

const getLoggedInUserObj = () => {
  try {
    const u = localStorage.getItem("user");
    return u ? JSON.parse(u) : {};
  } catch (e) {
    return {};
  }
};

const checkObserverUser = () => {
  try {
    const u = localStorage.getItem("user");
    const userType = localStorage.getItem("UserType") || "";
    if (!u && !userType) return false;
    const parsed = typeof u === "string" && u.startsWith("{") ? JSON.parse(u) : {};
    const role = String(userType || parsed.role || parsed.userType || parsed.user_type || "").toLowerCase();
    const userTypes = Array.isArray(parsed.userTypes) ? parsed.userTypes.map(t => String(t).toLowerCase()) : [];
    const username = String(parsed.username || parsed.name || "").toLowerCase();
    return (
      role.includes("observer") ||
      userTypes.some(t => t.includes("observer")) ||
      username.includes("observer")
    );
  } catch (e) {
    return false;
  }
};

const checkContractorUser = () => {
  try {
    const u = localStorage.getItem("user");
    const userType = localStorage.getItem("UserType") || "";
    if (!u && !userType) return false;
    const parsed = typeof u === "string" && u.startsWith("{") ? JSON.parse(u) : {};
    const role = String(userType || parsed.role || parsed.userType || parsed.user_type || "").toLowerCase();
    const username = String(parsed.username || parsed.name || "").toLowerCase();
    return role.includes("contractor") || role.includes("subcontractor") || Boolean(parsed.subcontractor_id) || Boolean(parsed.contractorId) || Boolean(parsed.typeId && role.includes("subcontractor")) || username.includes("contractor");
  } catch (e) {
    return false;
  }
};

const checkNneUser = () => {
  if (checkObserverUser()) return false;
  if (checkContractorUser()) return false;
  try {
    const u = localStorage.getItem("user");
    if (!u) return true;
    const parsed = typeof u === "string" && u.startsWith("{") ? JSON.parse(u) : {};
    const role = String(parsed.role || parsed.userType || parsed.user_type || "").toLowerCase();
    const dept = String(parsed.department || parsed.departmentName || parsed.dept || "").toLowerCase();
    const company = String(parsed.company || parsed.companyName || "").toLowerCase();
    const username = String(parsed.username || parsed.name || u).toLowerCase();

    if (
      role.includes("superadmin") ||
      role.includes("admin") ||
      role.includes("department") ||
      role.includes("department1") ||
      role.includes("dept") ||
      role.includes("nne") ||
      role.includes("hse") ||
      role.includes("manager") ||
      role.includes("safety") ||
      role.includes("employee")
    ) return true;

    if (
      dept.includes("nne") ||
      dept.includes("hse") ||
      dept.includes("safety") ||
      dept.includes("department") ||
      dept.includes("department1") ||
      dept.includes("dept")
    ) return true;

    if (company.includes("nne") || company.includes("client")) return true;
    if (
      username.includes("superadmin") ||
      username.includes("admin") ||
      username.includes("department") ||
      username.includes("department1") ||
      username.includes("nne")
    ) return true;

    return !checkContractorUser();
  } catch (e) {
    return true;
  }
};

const checkAdminUser = () => {
  if (checkObserverUser()) return false;
  try {
    const u = localStorage.getItem("user");
    const userType = localStorage.getItem("UserType") || "";
    if (!u && !userType) return false;
    const parsed = typeof u === "string" && u.startsWith("{") ? JSON.parse(u) : {};
    const role = String(userType || parsed.role || parsed.userType || parsed.user_type || "").toLowerCase();
    const userTypes = Array.isArray(parsed.userTypes) ? parsed.userTypes.map(t => String(t).toLowerCase()) : [];
    return (
      role.includes("admin") ||
      role.includes("superadmin") ||
      Boolean(parsed.isSuperAdmin) ||
      userTypes.some(t => t.includes("admin"))
    );
  } catch (e) {
    return false;
  }
};

const dataURLtoBlob = (dataurl) => {
  if (!dataurl || typeof dataurl !== "string" || !dataurl.startsWith("data:")) return null;
  try {
    const arr = dataurl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  } catch (e) {
    return null;
  }
};

const extractSevNum = (val) => {
  if (val === undefined || val === null || val === "") return "";
  const m = String(val).trim().match(/^[1-5]/);
  return m ? m[0] : String(val);
};

const parseEnvOptions = (val) => {
  if (!val) return { arr: [], other: "" };
  let arr = [];
  let other = "";
  const rawList = Array.isArray(val) ? val : typeof val === "string" ? val.split(",").map(s => s.trim()).filter(Boolean) : [];
  rawList.forEach(item => {
    if (typeof item === "string" && (item.startsWith("Other: ") || item.startsWith("Other:"))) {
      arr.push("Other");
      other = item.replace(/^Other:\s*/, "");
    } else if (item === "Other") {
      arr.push("Other");
    } else if (item) {
      arr.push(item);
    }
  });
  return { arr, other };
};

export default function IMDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isPublicReadOnly, shareToken, prefetchedData } = usePublicView();

  const isObserverUser = () => isPublicReadOnly || checkObserverUser();
  const isContractorUser = () => !isPublicReadOnly && checkContractorUser();
  const isNneUser = () => !isPublicReadOnly && checkNneUser();
  const isAdminUser = () => !isPublicReadOnly && checkAdminUser();

  const [rawIncident, setRawIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [contractorsList, setContractorsList] = useState([]);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfDownloadLabel, setPdfDownloadLabel] = useState("Downloading...");
  const [downloadingForm, setDownloadingForm] = useState(null);
  const [formDownloadLabel, setFormDownloadLabel] = useState("Downloading...");
  const [showPdfExport, setShowPdfExport] = useState(false);
  const [pdfTargetForm, setPdfTargetForm] = useState("all");

  const [isEditingHeadsUp, setIsEditingHeadsUp] = useState(false);
  const [isEditingInitialReport, setIsEditingInitialReport] = useState(false);
  const [isEditingInvestigation, setIsEditingInvestigation] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeletingIncident, setIsDeletingIncident] = useState(false);

  const handleDeleteIncident = async () => {
    try {
      setIsDeletingIncident(true);
      const incObj = rawIncident?.incident || rawIncident || {};
      const incId = incObj?.id || id;
      await deleteIncident(incId);
      showSuccess("Incident deleted successfully");
      navigate("/incident-management/list");
    } catch (err) {
      console.error("Failed to delete incident:", err);
      showError(err.response?.data?.message || "Failed to delete incident");
      setIsDeletingIncident(false);
    }
  };

  const scrollToReviewSection = (stageKey) => {
    const reviewCardId = `${stageKey}-review-section`;
    setTimeout(() => {
      const el = document.getElementById(reviewCardId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
  };

  const handleExportPdf = async () => {
    const incObj = rawIncident?.incident || rawIncident || {};
    const incId = incObj?.id || id;
    if (!incId) return;

    const { value: formValues, isConfirmed } = await Swal.fire({
      title: "Export Incident PDF",
      html: `
        <div style="text-align: left; padding: 4px 6px; font-size: 13.5px; color: #1e293b;">
          <p style="margin-bottom: 14px; color: #64748b; font-size: 13px;">
            Configure what to include in the exported official PDF report:
          </p>
          <div style="margin-bottom: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
            <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; user-select: none;">
              <input type="checkbox" id="swal-include-attachments" style="margin-top: 3px; accent-color: #0f172a; width: 17px; height: 17px; cursor: pointer;" />
              <div>
                <span style="font-weight: 700; color: #0f172a; font-size: 13.5px;">Combine Attached Files (Appendices & Documents)</span>
                <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                  Merge uploaded documents and appendix images into the PDF. (Unchecked: exports form records only without appending attached files).
                </div>
              </div>
            </label>
          </div>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
            <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; user-select: none;">
              <input type="checkbox" id="swal-include-witnesses" style="margin-top: 3px; accent-color: #0f172a; width: 17px; height: 17px; cursor: pointer;" />
              <div>
                <span style="font-weight: 700; color: #0f172a; font-size: 13.5px;">Include Witness Statements Section</span>
                <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                  Include witness statements and testimonies in the investigation report.
                </div>
              </div>
            </label>
          </div>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Export PDF",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#0f172a",
      cancelButtonColor: "#64748b",
      focusConfirm: false,
      preConfirm: () => {
        return {
          includeAttachments: !!document.getElementById("swal-include-attachments")?.checked,
          includeWitnesses: !!document.getElementById("swal-include-witnesses")?.checked,
        };
      }
    });

    if (!isConfirmed || !formValues) {
      return;
    }

    const { includeAttachments, includeWitnesses } = formValues;

    try {
      setDownloadingPdf(true);
      setPdfDownloadLabel("Generating...");
      showSuccess("Downloading incident PDF report from backend...");
      const blobData = isPublicReadOnly
        ? await publicViewService.exportPublicPdfBlob(
          "incident-management",
          incId,
          shareToken,
          { form: "all", includeWitnesses, includeAttachments },
          (progress) => {
            if (progress?.label) setPdfDownloadLabel(progress.label);
          }
        )
        : await exportIncidentPdf(incId, "all", includeWitnesses, includeAttachments, (progress) => {
          if (progress?.label) setPdfDownloadLabel(progress.label);
        });

      const caseNo = incObj?.caseNumber || incObj?.id || id;
      triggerBlobDownload(blobData, `Incident_Report_${caseNo}_All_Forms.pdf`);
    } catch (err) {
      console.error("Failed to download PDF from backend:", err);
      showError("Could not download PDF from backend API directly. Opening exporter preview...");
      setPdfTargetForm("all");
      setShowPdfExport(true);
    } finally {
      setDownloadingPdf(false);
      setPdfDownloadLabel("Downloading...");
    }
  };

  const handleExportSingleForm = async (formKey, formTitle) => {
    const incObj = rawIncident?.incident || rawIncident || {};
    const incId = incObj?.id || id;
    if (!incId) return;

    let includeWitnesses = false;
    let includeAttachments = true;
    if (formKey === "investigation") {
      const { value: formValues, isConfirmed } = await Swal.fire({
        title: "Export Investigation Report PDF",
        html: `
          <div style="text-align: left; padding: 4px 6px; font-size: 13.5px; color: #1e293b;">
            <p style="margin-bottom: 14px; color: #64748b; font-size: 13px;">
              Configure what to include in the Investigation Report PDF:
            </p>
            <div style="margin-bottom: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
              <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; user-select: none;">
                <input type="checkbox" id="swal-single-attachments" style="margin-top: 3px; accent-color: #0f172a; width: 17px; height: 17px; cursor: pointer;" />
                <div>
                  <span style="font-weight: 700; color: #0f172a; font-size: 13.5px;">Combine Attached Files (Appendices & Documents)</span>
                  <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                    Merge uploaded documents and appendix images into the PDF. (Unchecked: exports form records only without appending attached files).
                  </div>
                </div>
              </label>
            </div>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px;">
              <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; user-select: none;">
                <input type="checkbox" id="swal-single-witnesses" style="margin-top: 3px; accent-color: #0f172a; width: 17px; height: 17px; cursor: pointer;" />
                <div>
                  <span style="font-weight: 700; color: #0f172a; font-size: 13.5px;">Include Witness Statements Section</span>
                  <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                    Include witness statements and testimonies in the investigation report.
                  </div>
                </div>
              </label>
            </div>
          </div>
        `,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Export PDF",
        cancelButtonText: "Cancel",
        confirmButtonColor: "#0f172a",
        cancelButtonColor: "#64748b",
        focusConfirm: false,
        preConfirm: () => {
          return {
            includeAttachments: !!document.getElementById("swal-single-attachments")?.checked,
            includeWitnesses: !!document.getElementById("swal-single-witnesses")?.checked,
          };
        }
      });

      if (!isConfirmed || !formValues) {
        return;
      }

      includeAttachments = formValues.includeAttachments;
      includeWitnesses = formValues.includeWitnesses;
    }

    try {
      setDownloadingForm(formKey);
      setFormDownloadLabel("Generating...");
      showSuccess(`Downloading ${formTitle} PDF...`);
      const blobData = isPublicReadOnly
        ? await publicViewService.exportPublicPdfBlob(
          "incident-management",
          incId,
          shareToken,
          { form: formKey, includeWitnesses, includeAttachments },
          (progress) => {
            if (progress?.label) setFormDownloadLabel(progress.label);
          }
        )
        : await exportIncidentPdf(incId, formKey, includeWitnesses, includeAttachments, (progress) => {
          if (progress?.label) setFormDownloadLabel(progress.label);
        });

      const caseNo = incObj?.caseNumber || incObj?.id || id;
      const suffix = formKey === "headsUp" ? "Form1_HeadsUp" : formKey === "initialReport" ? "Form2_InitialReport" : "Form3_Investigation";
      triggerBlobDownload(blobData, `Incident_Report_${caseNo}_${suffix}.pdf`);
    } catch (err) {
      console.error(`Failed to download ${formKey} PDF from backend:`, err);
      setPdfTargetForm(formKey);
      setShowPdfExport(true);
    } finally {
      setDownloadingForm(null);
      setFormDownloadLabel("Downloading...");
    }
  };

  const [activeTab, setActiveTab] = useState("headsUp");
  const [headsUpApproved, setHeadsUpApproved] = useState(false);
  const [signature, setSignature] = useState(false);
  const [markedOk, setMarkedOk] = useState(false);
  const [reviewerName, setReviewerName] = useState(() => getLoggedInUser());
  const [reviewerRole, setReviewerRole] = useState("");
  const [reviewerRoleError, setReviewerRoleError] = useState("");

  // Selectors
  const [buildingsList, setBuildingsList] = useState([]);
  const [floorsList, setFloorsList] = useState([]);
  const [roomsList, setRoomsList] = useState([]);

  // Location Selection States
  const [selectedRooms, setSelectedRooms] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [roomStatusMap, setRoomStatusMap] = useState({});

  // Heads-Up Form Specific States
  const [huProject, setHuProject] = useState("M3 South");
  const [huTitle, setHuTitle] = useState("");
  const [huDate, setHuDate] = useState("");
  const [huTime, setHuTime] = useState("");
  const [huBuildingId, setHuBuildingId] = useState("");
  const [huBuildingName, setHuBuildingName] = useState("");
  const [huFloorLevel, setHuFloorLevel] = useState("");
  const [huSpecificLocation, setHuSpecificLocation] = useState("");
  const [huContractor, setHuContractor] = useState("");
  const [huSubContractor, setHuSubContractor] = useState("");
  const [huCategories, setHuCategories] = useState([]);
  const [huSafetyCategory, setHuSafetyCategory] = useState("");
  const [huSubcategory, setHuSubcategory] = useState("");
  const [huCustomSubcategory, setHuCustomSubcategory] = useState("");
  const [huActualSeverity, setHuActualSeverity] = useState("");
  const [huPotentialSeverity, setHuPotentialSeverity] = useState("");
  const [huDescription, setHuDescription] = useState("");
  const [huConsequence, setHuConsequence] = useState("");
  const [huEnvSpillType, setHuEnvSpillType] = useState([]);
  const [huEnvSpillOther, setHuEnvSpillOther] = useState("");
  const [huEnvSpilledWhat, setHuEnvSpilledWhat] = useState("");
  const [huEnvCause, setHuEnvCause] = useState("");
  const [huEnvQuantity, setHuEnvQuantity] = useState("");
  const [huEnvSpecify, setHuEnvSpecify] = useState([]);
  const [huEnvSpecifyOther, setHuEnvSpecifyOther] = useState("");
  const [huImmActions, setHuImmActions] = useState([]);
  const [huGatekeeperInformed, setHuGatekeeperInformed] = useState(null);
  const [huGatekeeperName, setHuGatekeeperName] = useState("");
  const [huSubmitterName, setHuSubmitterName] = useState(() => getLoggedInUser());
  const initialUserContact = getUserContactDetails();
  const [userContact, setUserContact] = useState(initialUserContact);
  const [irSubmittedByEmail, setIrSubmittedByEmail] = useState(() => initialUserContact.email || "");
  const [irSubmittedByPhone, setIrSubmittedByPhone] = useState(() => initialUserContact.phone || "");
  const [invSubmittedByEmail, setInvSubmittedByEmail] = useState(() => initialUserContact.email || "");
  const [invSubmittedByPhone, setInvSubmittedByPhone] = useState(() => initialUserContact.phone || "");
  const irContactEditedRef = useRef({ email: false, phone: false });
  const invContactEditedRef = useRef({ email: false, phone: false });

  useEffect(() => {
    if (isPublicReadOnly) return;
    fetchCurrentUserContact().then(c => {
      if (c) {
        setUserContact(c);
        if (!irContactEditedRef.current.email) setIrSubmittedByEmail(c.email || "");
        if (!irContactEditedRef.current.phone) setIrSubmittedByPhone(c.phone || "");
        if (!invContactEditedRef.current.email) setInvSubmittedByEmail(c.email || "");
        if (!invContactEditedRef.current.phone) setInvSubmittedByPhone(c.phone || "");
      }
    });
  }, [isPublicReadOnly]);
  const [huSignature, setHuSignature] = useState(false);
  const [huSubmittedTime, setHuSubmittedTime] = useState("");

  // Edit Revision for Heads-Up
  const [huEditorName, setHuEditorName] = useState(() => getLoggedInUser());
  const [huEditorRole, setHuEditorRole] = useState("HSE Editor");
  const [huEditReason, setHuEditReason] = useState("");
  const [huEditorSignature, setHuEditorSignature] = useState(false);
  const [huLocationMapImage, setHuLocationMapImage] = useState(null);
  const [huPhotos, setHuPhotos] = useState([]);
  const imMapRecord = React.useMemo(() => {
    const inc = rawIncident?.incident || rawIncident;
    if (!inc) return null;
    return {
      ...inc,
      locationMapImage: huLocationMapImage || inc.locationMapImage || "",
    };
  }, [rawIncident, huLocationMapImage]);
  const { mapUrl: locationMapSrc, onMapError: onLocationMapError } = useViewLocationMap(
    imMapRecord,
    buildingsList
  );
  const [showHuDateHelp, setShowHuDateHelp] = useState(false);
  const [showHuTimeHelp, setShowHuTimeHelp] = useState(false);
  const [showHuConsequenceHelp, setShowHuConsequenceHelp] = useState(false);
  const [showHuImmActionsHelp, setShowHuImmActionsHelp] = useState(false);
  const [showHuCategoryReferenceTable, setShowHuCategoryReferenceTable] = useState(false);
  const [showIrCategoryReferenceTable, setShowIrCategoryReferenceTable] = useState(false);
  const [showIrRootCauseHelp, setShowIrRootCauseHelp] = useState(false);

  const [showHuTimePicker, setShowHuTimePicker] = useState(false);
  const [tempHuTime, setTempHuTime] = useState("");
  const [showHuActionTimePicker, setShowHuActionTimePicker] = useState(null);
  const [tempHuActionTime, setTempHuActionTime] = useState("");

  const [initialReportSubmitted, setInitialReportSubmitted] = useState(false);
  const [initialReportApproved, setInitialReportApproved] = useState(false);
  const [irSignature, setIrSignature] = useState(false);
  const [irMarkedOk, setIrMarkedOk] = useState(false);
  const [irReviewerName, setIrReviewerName] = useState(() => getLoggedInUser());

  // Step 2 Initial Report States
  const [irErrors, setIrErrors] = useState({});
  const [irTitle, setIrTitle] = useState("");
  const [irInjuredName, setIrInjuredName] = useState("");
  const [irInjuredCompany, setIrInjuredCompany] = useState("");
  const [irInjuredSupervisor, setIrInjuredSupervisor] = useState("");
  const [irInjuredJobTitle, setIrInjuredJobTitle] = useState("");
  const [irLengthOfService, setIrLengthOfService] = useState("");
  const [irExperienceInRole, setIrExperienceInRole] = useState("");
  const [irWorkerActivity, setIrWorkerActivity] = useState("");

  const [irCategories, setIrCategories] = useState([]);
  const [irCategoriesOther, setIrCategoriesOther] = useState("");
  const [irSafetyCategory, setIrSafetyCategory] = useState("");
  const [irSubcategory, setIrSubcategory] = useState("");
  const [irCustomSubcategory, setIrCustomSubcategory] = useState("");
  const [irActualSeverity, setIrActualSeverity] = useState("");
  const [irPotentialSeverity, setIrPotentialSeverity] = useState("");
  const [irDescription, setIrDescription] = useState("");

  // Environmental States
  const [irEnvSpillType, setIrEnvSpillType] = useState([]);
  const [irEnvSpillOther, setIrEnvSpillOther] = useState("");
  const [irEnvSpillSubstance, setIrEnvSpillSubstance] = useState("");
  const [irEnvSpillCause, setIrEnvSpillCause] = useState("");
  const [irEnvSpillQuantity, setIrEnvSpillQuantity] = useState("");
  const [irEnvSystemEntered, setIrEnvSystemEntered] = useState([]);
  const [irEnvSystemOther, setIrEnvSystemOther] = useState("");
  const [irEnvContainment, setIrEnvContainment] = useState("");

  // Property Damage States
  const [irPropDamaged, setIrPropDamaged] = useState("");
  const [irPropEquipmentInvolved, setIrPropEquipmentInvolved] = useState("");
  const [irPropEstimatedCost, setIrPropEstimatedCost] = useState("");
  const [irPropDamageDesc, setIrPropDamageDesc] = useState("");
  const [irPropImmediateAction, setIrPropImmediateAction] = useState("");

  const [irInjuryNotApplicable, setIrInjuryNotApplicable] = useState(false);
  const [irNatureOfInjury, setIrNatureOfInjury] = useState("");
  const [irTreatmentProvided, setIrTreatmentProvided] = useState("");
  const [irAnticipatedAbsence, setIrAnticipatedAbsence] = useState("");
  const [irEasyCode, setIrEasyCode] = useState("");
  const [irMedicalTreatmentClass, setIrMedicalTreatmentClass] = useState("");

  const isTreatmentLostTime = (val) => {
    if (!val) return false;
    if (Array.isArray(val)) return val.some(v => typeof v === "string" && v.toLowerCase().includes("lost time"));
    if (typeof val === "string") {
      if (val.trim().startsWith("[")) {
        try {
          const p = JSON.parse(val);
          if (Array.isArray(p)) return p.some(v => typeof v === "string" && v.toLowerCase().includes("lost time"));
        } catch { }
      }
      return val.toLowerCase().includes("lost time");
    }
    return false;
  };

  const isCategoryLostTime = (cats) => {
    if (!cats) return false;
    const arr = Array.isArray(cats) ? cats : [cats];
    return arr.some(c => typeof c === "string" && c.toLowerCase().includes("lost time"));
  };

  const [irAccidentCategories, setIrAccidentCategories] = useState([]);
  const [irInjuryTypes, setIrInjuryTypes] = useState([]);
  const [irInjuryOtherText, setIrInjuryOtherText] = useState("");

  const [irInitialRootCause, setIrInitialRootCause] = useState("");
  const [irEnvironmentalConditions, setIrEnvironmentalConditions] = useState("");
  const [irEquipmentInvolved, setIrEquipmentInvolved] = useState("");
  const [irEquipmentInvolvedOther, setIrEquipmentInvolvedOther] = useState("");

  const [irSubmittedBy, setIrSubmittedBy] = useState(() => getLoggedInUser());
  const [irSubSignature, setIrSubSignature] = useState(false);
  const [initialReportStarted, setInitialReportStarted] = useState(false);

  // Edit / Revision state for Initial Report
  const [irEditorName, setIrEditorName] = useState(() => getLoggedInUser());
  const [irEditorRole, setIrEditorRole] = useState("Contractor / HSE Editor");
  const [irEditReason, setIrEditReason] = useState("");
  const [irEditorSignature, setIrEditorSignature] = useState(false);

  // Body parts & Immediate Actions
  const [bodyParts, setBodyParts] = useState([]);
  const [manualBodyPart, setManualBodyPart] = useState("");
  const [immActions, setImmActions] = useState([]);
  const [showActionTimePicker, setShowActionTimePicker] = useState(null);
  const [tempActionTime, setTempActionTime] = useState("");

  // Camera & Photos for Step 2
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState("environment");
  const [photos, setPhotos] = useState([]);
  const [failedImages, setFailedImages] = useState({});
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);

  // --- Step 3: Investigation State ---
  const [investigationStarted, setInvestigationStarted] = useState(false);
  const [investigationSubmitted, setInvestigationSubmitted] = useState(false);
  const [investigationApproved, setInvestigationApproved] = useState(false);

  // Edit / Revision state for Investigation Report
  const [invEditorName, setInvEditorName] = useState(() => getLoggedInUser());
  const [invEditorRole, setInvEditorRole] = useState("HSE Investigator / Editor");
  const [invEditReason, setInvEditReason] = useState("");
  const [invEditorSignature, setInvEditorSignature] = useState(false);

  const [invTeam, setInvTeam] = useState([{ name: "", role: "", company: "" }]);
  const [invDetails, setInvDetails] = useState("");
  const [invWitnesses, setInvWitnesses] = useState([]);

  const FISHBONE_CATS = [
    { key: "people", label: "People", color: "#131E40", hint: "e.g. complacency, behaviour, training, etc." },
    { key: "machine", label: "Machine / Equipment", color: "#594274", hint: "" },
    { key: "method", label: "Method / Procedure", color: "#B88E1B", hint: "e.g. RAMS / PTW / SPA, etc" },
    { key: "materials", label: "Materials", color: "#64748B", hint: "e.g. debris, timber, steel etc..." },
    { key: "environment", label: "Environmental Conditions", color: "#4F866A", hint: "e.g. weather conditions, space, density of workforce" },
    { key: "measurement", label: "Measurement", color: "#8F1B32", hint: "e.g. monitoring / site supervision" }
  ];

  const [fishbone, setFishbone] = useState({
    people: [], machine: [], method: [], materials: [], environment: [], measurement: []
  });
  const [fbTooltip, setFbTooltip] = useState(null);
  const [showFishboneFiveWhysHelp, setShowFishboneFiveWhysHelp] = useState(false);

  const [invEffect, setInvEffect] = useState("");
  const [invProblem, setInvProblem] = useState("");
  const [fiveWhys, setFiveWhys] = useState({});
  const [invRootCauses, setInvRootCauses] = useState([]);
  const [invFactors, setInvFactors] = useState([]);
  const [invErrors, setInvErrors] = useState({});
  const [invTitle, setInvTitle] = useState("");
  const [invSafetyCategory, setInvSafetyCategory] = useState("");
  const [invSubcategory, setInvSubcategory] = useState("");
  const [invCustomSubcategory, setInvCustomSubcategory] = useState("");

  const [invPreSev, setInvPreSev] = useState(null);
  const [invPostSev, setInvPostSev] = useState(null);

  // Late Submission Reason states
  const [huLateReason, setHuLateReason] = useState("");
  const [irLateReason, setIrLateReason] = useState("");
  const [invLateReason, setInvLateReason] = useState("");

  // --- Return for Revision Inline State & Handler ---
  const [huReviewComments, setHuReviewComments] = useState("");
  const [irReviewComments, setIrReviewComments] = useState("");
  const [irReviewerRole, setIrReviewerRole] = useState("");
  const [irReviewerRoleError, setIrReviewerRoleError] = useState("");
  const [invReviewComments, setInvReviewComments] = useState("");
  const [isReturningRevision, setIsReturningRevision] = useState(false);
  const [isApprovingHu, setIsApprovingHu] = useState(false);
  const [isApprovingIr, setIsApprovingIr] = useState(false);
  const [isApprovingInv, setIsApprovingInv] = useState(false);

  // --- Reopen Incident States ---
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenRole, setReopenRole] = useState("Department HSE User");
  const [reopenSignature, setReopenSignature] = useState(false);
  const [isReopeningIncident, setIsReopeningIncident] = useState(false);
  const [reopenError, setReopenError] = useState("");

  const handleReopenIncident = async () => {
    if (!reopenReason || !reopenReason.trim()) {
      setReopenError("Reason for reopening is mandatory. Please provide a clear explanation.");
      return;
    }
    setReopenError("");
    setIsReopeningIncident(true);
    try {
      const user = getLoggedInUser() || "Department User";
      const incObj = rawIncident?.incident || rawIncident || {};
      const huObj = rawIncident?.headsUp || rawIncident?.headsup || {};
      const irObj = rawIncident?.initialReport || rawIncident?.initial_report || {};
      const invObj = rawIncident?.investigation || {};

      const isWaived = Boolean(
        incObj?.noFurtherInvestigation ||
        huObj?.noFurtherInvestigation ||
        irObj?.noFurtherInvestigation ||
        huNoFurtherInvestigation ||
        irNoFurtherInvestigation
      );
      const hasIr = Boolean(
        initialReportSubmitted ||
        initialReportApproved ||
        (irObj && (
          (irObj.submittedBy && irObj.submittedBy !== "User") ||
          irObj.signature ||
          irObj.submittedTime ||
          irObj.injuredPersonName ||
          irObj.approvedBy ||
          irObj.description ||
          (Array.isArray(irObj.immediateActions) && irObj.immediateActions.length > 0)
        ))
      );
      const hasInv = Boolean(
        investigationSubmitted ||
        investigationApproved ||
        (invObj?.signatures && Array.isArray(invObj.signatures) && invObj.signatures.length > 0) ||
        (invObj?.problemStatement && invObj.problemStatement.trim().length > 0) ||
        (invObj?.investigationDetails && invObj.investigationDetails.trim().length > 0) ||
        (invObj?.submittedBy && invObj.submittedBy !== "User" && invObj.submittedBy !== "Investigator") ||
        invObj?.reviewedBy ||
        invObj?.approvedBy
      );

      let targetStep = 3;
      let targetStage = "INVESTIGATION";
      let stepLabel = "Step 3 (Investigation) & Corrective Actions";

      if (isWaived && !hasIr) {
        targetStep = 1;
        targetStage = "HEADS_UP";
        stepLabel = "Step 1: Heads-Up Notification (1hr)";
      } else if (isWaived && !hasInv) {
        targetStep = 2;
        targetStage = "INITIAL_REPORT";
        stepLabel = "Step 2: Initial Incident Report (24hr)";
      }

      await reopenIncident(id, {
        reopenedBy: user,
        role: reopenRole || "Department User / HSE",
        reason: reopenReason.trim(),
        signature: reopenSignature || undefined,
        stageReopenedTo: targetStage,
      });

      showSuccess(`Incident Reopened Successfully! ${stepLabel} is now accessible for Department and Admin editing.`);
      setShowReopenModal(false);
      setReopenReason("");
      setReopenSignature(false);

      // Refresh incident
      const data = await getIncidentById(id);
      const incData = data?.data || data;
      setRawIncident(incData);

      // Switch to target tab so department/admin users can immediately view/edit
      if (targetStep === 1) {
        setActiveTab("headsUp");
        setIsEditingHeadsUp(true);
        if (!huEditorName) setHuEditorName(user);
      } else if (targetStep === 2) {
        setActiveTab("initialReport");
        setInitialReportStarted(true);
        setIsEditingInitialReport(true);
        if (!irEditorName) setIrEditorName(user);
      } else {
        setActiveTab("investigation");
        setIsEditingInvestigation(true);
        setInvestigationStarted(true);
      }
      window.scrollTo(0, 0);
    } catch (err) {
      console.error("Failed to reopen incident:", err);
      const msg = err.response?.data?.message || err.message || "Failed to reopen incident";
      setReopenError(Array.isArray(msg) ? msg[0] : msg);
      showError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setIsReopeningIncident(false);
    }
  };

  const handleReturnForRevision = async (stage) => {
    let reviewer = "";
    let role = "";
    let reason = "";
    let sig = false;

    if (stage === "HEADS_UP") {
      reviewer = reviewerName || getLoggedInUser();
      role = reviewerRole;
      reason = huReviewComments;
      sig = signature;
    } else if (stage === "INITIAL_REPORT") {
      reviewer = irReviewerName || getLoggedInUser();
      role = irReviewerRole;
      reason = irReviewComments;
      sig = irSignature;
    } else if (stage === "INVESTIGATION") {
      reviewer = invReviewerName || getLoggedInUser();
      role = invReviewerRole;
      reason = invReviewComments;
      sig = invRevSignature;
    }

    if (!reviewer || !reviewer.trim()) {
      showError("Please enter reviewer name in the review section.");
      return;
    }
    if (!reason || !reason.trim()) {
      showError("Please enter review comments / reason for revision in the review section.");
      return;
    }
    if (!role || !role.trim()) {
      if (stage === "HEADS_UP") setReviewerRoleError("Approver Initials are required");
      else if (stage === "INITIAL_REPORT") setIrReviewerRoleError("Approver Initials are required");
      else if (stage === "INVESTIGATION") setInvReviewerRoleError("Approver Initials are required");
      showError("Approver Initials are required");
      return;
    }

    try {
      setIsReturningRevision(true);
      await returnForRevision(id, {
        stage,
        returnedBy: reviewer.trim(),
        role: role.trim(),
        reason: reason.trim(),
        signature: sig || undefined
      });

      const stageLabel = stage === "HEADS_UP" ? "Heads-Up Notification" : stage === "INITIAL_REPORT" ? "Initial Incident Report" : "Investigation Report";
      showSuccess(`${stageLabel} Returned for Revision!`);
      navigate("/incident-management/list");
    } catch (err) {
      console.error("Failed to return for revision", err);
      const msg = err.response?.data?.message || err.message || "Failed to return for revision";
      showError(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setIsReturningRevision(false);
    }
  };
  const SEVERITY_SCALE = [
    { level: 1, label: "Insignificant", riskLabel: "Very low risk", bg: "#C0C0C0", color: "#000000", border: "#A6A6A6" },
    { level: 2, label: "Minor", riskLabel: "Low risk", bg: "#92D050", color: "#000000", border: "#7BB33B" },
    { level: 3, label: "Moderate", riskLabel: "Moderate risk", bg: "#FFFF00", color: "#000000", border: "#D6D600" },
    { level: 4, label: "Critical", riskLabel: "High risk", bg: "#FF0000", color: "#FFFFFF", border: "#CC0000" },
    { level: 5, label: "Catastrophic", riskLabel: "Very high risk", bg: "#C00000", color: "#FFFFFF", border: "#8B0000" }
  ];

  const incidentCategories = [
    "Near Miss", "No Treatment Injury", "First Aid Injury", "Medical Treatment Injury",
    "Restricted Work Injury", "Lost Time Injury", "Permanent Disability", "Fatality",
    "Occupational Illness", "Environmental Incident", "Property Damage"
  ];

  const severityOptions = [
    { level: 1, label: "1 - Insignificant", desc: "Small injury/bruises or no local damage" },
    { level: 2, label: "2 - Minor", desc: "Minor injury or small spill cleaned up immediately" },
    { level: 3, label: "3 - Moderate", desc: "Serious injury (no absence) or serious damage/major spills" },
    { level: 4, label: "4 - Critical", desc: "One or more injuries (permanent) or damage hard to reverse" },
    { level: 5, label: "5 - Catastrophic", desc: "One or more deaths or irreversible damage" }
  ];

  const [invCorrective, setInvCorrective] = useState([]);
  const [invLessons, setInvLessons] = useState("");
  const [invPrevention, setInvPrevention] = useState("");
  const [invEasyCode, setInvEasyCode] = useState("");

  const [huNoFurtherInvestigation, setHuNoFurtherInvestigation] = useState(false);
  const [irNoFurtherInvestigation, setIrNoFurtherInvestigation] = useState(false);

  const [invPhotos, setInvPhotos] = useState([]);

  // Helper to strictly deduplicate photos based on filename or data URL content
  const deduplicatePhotoList = (list) => {
    const seen = new Set();
    const result = [];
    (list || []).forEach(p => {
      if (!p) return;
      if (typeof p === "object" && p.data) {
        const key = p.name ? p.name.toLowerCase() : `obj_${p.data.length}_${p.data.substring(0, 100)}`;
        if (!seen.has(key)) {
          seen.add(key);
          result.push(p);
        }
        return;
      }
      if (typeof p !== "string") return;
      const trimmed = p.trim();
      if (!trimmed) return;
      let key = trimmed;
      if (trimmed.startsWith("data:")) {
        key = `data_${trimmed.length}_${trimmed.substring(0, 100)}`;
      } else {
        const clean = trimmed.split("?")[0].replace(/\\/g, "/");
        const filename = clean.split("/").filter(Boolean).pop() || clean;
        key = filename.toLowerCase();
      }
      if (!seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    });
    return result;
  };

  // Automatically inherit photos from Initial Incident Report into Final Investigation Form
  useEffect(() => {
    if (photos && photos.length > 0) {
      setInvPhotos(prev => deduplicatePhotoList([...photos, ...prev]));
    }
  }, [photos]);
  const [isInvCameraActive, setIsInvCameraActive] = useState(false);
  const [invCameraFacing, setInvCameraFacing] = useState("environment");
  const invVideoRef = useRef(null);
  const invCanvasRef = useRef(null);
  const invFileInputRef = useRef(null);
  const invStreamRef = useRef(null);

  const INV_MANDATORY_ATTACHMENTS = [
    { key: "contractorsIncidentReport", label: "Contractor's Incident Report" },
    { key: "rams", label: "Risk Assessment & Method Statement (RAMS)" },
    { key: "trainingRecords", label: "Training Records" },
    { key: "permitsToWork", label: "Permit to Work (PTW)" },
    { key: "safePlanOfAction", label: "Safe Plan of Action (SPA)" },
    { key: "evidenceForActionsTaken", label: "Evidence for Actions Taken" },
    { key: "equipmentDataSheets", label: "Equipment data sheets" },
    { key: "easyDocument", label: "EASY code numbering", isEasy: true },
    { key: "otherRelevantDocumentation", label: "Other relevant documentation" },
    { key: "wasteDisposalInvoice", label: "Waste Disposal Invoice (if applicable)", isEnvironmental: true },
    { key: "safetyDataSheet", label: "Safety Data Sheet (SDS)", isEnvironmental: true },
    { key: "soilAnalysisReports", label: "Soil analysis reports (if applicable)", isEnvironmental: true },
    { key: "waterAnalysisReports", label: "Water analysis reports (if applicable)", isEnvironmental: true }
  ];
  const [invAttachments, setInvAttachments] = useState(() =>
    INV_MANDATORY_ATTACHMENTS.map(item => ({
      key: item.key,
      label: item.label,
      checked: false,
      fileName: "",
      fileUrl: "",
      fileType: "",
      fileSize: 0,
      uploading: false,
      isPhotos: item.isPhotos || false
    }))
  );
  const [invMissingExplain, setInvMissingExplain] = useState("");

  const [invInvName, setInvInvName] = useState(() => getLoggedInUser());
  const [invInvRole, setInvInvRole] = useState("");
  const [invInvDate, setInvInvDate] = useState(() => getDenmarkDateString());
  const [invInvSignature, setInvInvSignature] = useState(false);
  const [invInvMarkedOk, setInvInvMarkedOk] = useState(false);
  const [invRevSignature, setInvRevSignature] = useState(false);
  const [invReviewerName, setInvReviewerName] = useState(() => getLoggedInUser());
  const [invReviewerRole, setInvReviewerRole] = useState("");
  const [invReviewerRoleError, setInvReviewerRoleError] = useState("");
  const [invRevMarkedOk, setInvRevMarkedOk] = useState(false);

  // Investigation Additional States
  const [invEnvRemediation, setInvEnvRemediation] = useState("");
  const [invEnvWasteDisposal, setInvEnvWasteDisposal] = useState("");
  const [invEnvRegNotification, setInvEnvRegNotification] = useState("");
  const [invPropLossAssessment, setInvPropLossAssessment] = useState("");
  const [invPropInsuranceClaim, setInvPropInsuranceClaim] = useState("");
  const [invPropPreventiveSafeguards, setInvPropPreventiveSafeguards] = useState("");
  const [fishboneInput, setFishboneInput] = useState({ people: "", machine: "", method: "", materials: "", environment: "", measurement: "" });

  // Corrective Actions Info Popover / Note States
  const [showCorrectiveInfo, setShowCorrectiveInfo] = useState(false);
  const [hoverCorrectiveInfo, setHoverCorrectiveInfo] = useState(false);
  const [showActionsTabInfo, setShowActionsTabInfo] = useState(false);
  const [hoverActionsTabInfo, setHoverActionsTabInfo] = useState(false);

  // Corrective Actions Tab State
  const [actionsList, setActionsList] = useState([]);
  const [showAddAction, setShowAddAction] = useState(false);
  const [editingActionId, setEditingActionId] = useState(null);
  const [newAction, setNewAction] = useState({
    action: "",
    responsible: "",
    targetDate: "",
    status: "PENDING",
    attachmentUrl: "",
    attachmentName: "",
    fileSize: null,
    fileType: ""
  });
  const [actionFileUploading, setActionFileUploading] = useState(false);
  const [expandedActionIds, setExpandedActionIds] = useState({});
  const [loadingActions, setLoadingActions] = useState(false);
  const [actionPage, setActionPage] = useState(1);
  const actionsPerPage = 5;

  const handleHuCategoryToggle = (cat) => {
    setHuCategories(cat ? [cat] : []);
    const config = getCategorySeverityConfig(cat, huActualSeverity);
    let nextActual = config.isActualFixed ? config.actualValue : (huActualSeverity === "N/A" ? "" : huActualSeverity);
    let nextPotential = config.isPotentialFixed ? "N/A" : (huPotentialSeverity === "N/A" ? "" : huPotentialSeverity);
    if (nextPotential && nextPotential !== "N/A" && !config.allowedPotentialLevels.includes(Number(nextPotential))) {
      nextPotential = "";
    }
    setHuActualSeverity(nextActual);
    setHuPotentialSeverity(nextPotential);
  };

  const handleIrCategoryToggle = (cat) => {
    const newCatList = cat ? [cat] : [];
    setIrCategories(newCatList);
    if (irErrors?.irCategories) {
      setIrErrors(prev => ({ ...prev, irCategories: null }));
    }
    if (cat) {
      const config = getCategorySeverityConfig(cat, irActualSeverity);
      let nextActual = config.isActualFixed ? config.actualValue : (irActualSeverity === "N/A" ? "" : irActualSeverity);
      let nextPotential = config.isPotentialFixed ? "N/A" : (irPotentialSeverity === "N/A" ? "" : irPotentialSeverity);
      if (nextPotential && nextPotential !== "N/A" && !config.allowedPotentialLevels.includes(Number(nextPotential))) {
        nextPotential = "";
      }
      setIrActualSeverity(nextActual);
      setIrPotentialSeverity(nextPotential);
      if (irErrors?.irActualSeverity) {
        setIrErrors(prev => ({ ...prev, irActualSeverity: null }));
      }
      if (irErrors?.irPotentialSeverity) {
        setIrErrors(prev => ({ ...prev, irPotentialSeverity: null }));
      }

      const lower = String(cat).toLowerCase();
      if (lower.includes("lost time")) {
        setIrTreatmentProvided("Lost Time");
        if (irErrors?.irTreatmentProvided) {
          setIrErrors(prev => ({ ...prev, irTreatmentProvided: null }));
        }
      } else if (isTreatmentLostTime(irTreatmentProvided)) {
        if (lower.includes("first aid")) setIrTreatmentProvided("First Aid");
        else if (lower.includes("medical treatment")) setIrTreatmentProvided("Medical Treatment");
        else if (lower.includes("restricted work")) setIrTreatmentProvided("Restricted Work");
        else if (lower.includes("no treatment")) setIrTreatmentProvided("No Treatment");
      }
    }
  };

  const handleHuEnvToggle = (field, val) => {
    if (field === "envSpillType") {
      setHuEnvSpillType(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
    } else if (field === "envSpecify") {
      setHuEnvSpecify(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
    }
  };

  const addHuAction = () => {
    setHuImmActions(prev => [...prev, { action: "", responsible: "", date: huDate || "", time: "", implemented: false }]);
  };

  const updateHuAction = (idx, field, val) => {
    setHuImmActions(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  const removeHuAction = (idx) => {
    setHuImmActions(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveHeadsUp = async () => {
    if (!huTitle || !huTitle.trim()) {
      showError("Incident Title is required");
      return;
    }
    if (!huContractor) {
      showError("Contractor(s) Involved is required");
      return;
    }
    if (!huSafetyCategory) {
      showError("Safety Category is required");
      return;
    }
    if (!huSubcategory) {
      showError("Subcategory is required");
      return;
    }
    if ((huSafetyCategory === "Other" || huSubcategory === "Please Fill") && !huCustomSubcategory?.trim()) {
      showError("Please specify other safety category detail");
      return;
    }
    const currentHuCat = huCategories[0] || "";
    const huConfig = getCategorySeverityConfig(currentHuCat, huActualSeverity);
    const finalActual = huConfig.isActualFixed ? huConfig.actualValue : huActualSeverity;
    const finalPotential = huConfig.isPotentialFixed ? "N/A" : huPotentialSeverity;

    if (!huConfig.isActualNA && (!finalActual || finalActual === "N/A")) {
      showError("Actual severity is required");
      return;
    }
    if (!huConfig.isPotentialFixed && (!finalPotential || finalPotential === "N/A")) {
      showError("Potential severity is required");
      return;
    }

    try {
      const selectedB = buildingsList.find(b => String(b.build_id || b.id) === String(huBuildingId));
      const payload = {
        title: huTitle,
        projectName: huProject,
        incidentDate: huDate,
        incidentTime: huTime,
        buildingId: huBuildingId ? Number(huBuildingId) : undefined,
        buildingName: selectedB?.building_name || huBuildingName || "",
        floorLevel: huFloorLevel,
        specificLocation: huSpecificLocation,
        contractorsInvolved: huContractor,
        subContractor: huSubContractor ? huSubContractor.trim() : undefined,
        categories: huCategories,
        safetyCategory: huSafetyCategory ? huSafetyCategory.trim() : "",
        subcategory: huSafetyCategory ? formatSafetySubcategoryForSubmit(huSafetyCategory, huSubcategory, huCustomSubcategory) : "",
        actualSeverity: finalActual && finalActual !== "N/A" ? Number(finalActual) : undefined,
        potentialSeverity: finalPotential && finalPotential !== "N/A" ? Number(finalPotential) : undefined,
        isHipo: Number(finalActual) >= 4 || Number(finalPotential) >= 4,
        descriptionWhatHappened: huDescription,
        descriptionConsequence: huConsequence,
        isEnvironmental: huCategories.some(c => c && c.toLowerCase().includes("environment")),
        spillType: huEnvSpillType.includes("Other") && huEnvSpillOther ? [...huEnvSpillType.filter(t => t !== "Other"), `Other: ${huEnvSpillOther}`] : huEnvSpillType,
        spillSubstance: huEnvSpilledWhat,
        spillCause: huEnvCause,
        spillQuantity: huEnvQuantity,
        spillSystemEntered: huEnvSpecify.includes("Other") && huEnvSpecifyOther ? [...huEnvSpecify.filter(s => s !== "Other"), `Other: ${huEnvSpecifyOther}`] : huEnvSpecify,
        immediateActions: huImmActions.map(a => ({
          action: a.action,
          responsible: a.responsible,
          timeImplemented: a.timeImplemented || a.time,
          targetDate: a.targetDate || a.date || huDate
        })),
        gatekeeperInformed: huGatekeeperInformed,
        gatekeeperName: huGatekeeperName,
        editedBy: huEditorName || getLoggedInUser(),
        editorRole: huEditorRole || "HSE Editor",
        editReason: huEditReason || "Updated Heads-Up Notification",
        editorSignature: huEditorSignature,
        noFurtherInvestigation: huNoFurtherInvestigation,
        locationMapImage: huLocationMapImage || undefined,
        photos: huPhotos.map(p => (typeof p === "object" && p?.data ? p.data : p))
      };

      await updateHeadsUp(id, payload);
      showSuccess("Heads-Up Notification Updated Successfully!");
      navigate("/incident-management/list");
    } catch (err) {
      console.error("Failed to update Heads-Up notification", err);
      const msg = err.response?.data?.message || err.message || "Failed to update Heads-Up Notification";
      showError(Array.isArray(msg) ? msg[0] : msg);
    }
  };

  useEffect(() => {
    if (isPublicReadOnly && prefetchedData?.lookups) {
      const { contractors, buildings, floors, rooms } = prefetchedData.lookups;
      setContractorsList(Array.isArray(contractors) ? contractors : []);
      const sortedB = Array.isArray(buildings)
        ? [...buildings].sort((a, b) => (a.building_name || a.name || "").localeCompare(b.building_name || b.name || "", undefined, { numeric: true, sensitivity: 'base' }))
        : [];
      setBuildingsList(sortedB);
      setFloorsList(Array.isArray(floors) ? floors : []);
      setRoomsList(Array.isArray(rooms) ? rooms : []);
      return;
    }
    const fetchSelectors = async () => {
      try {
        const [cRes, bRes, fRes, rRes] = await Promise.all([
          getContractors(1, 1000),
          getBuildings(1, 1000),
          getFloors(1, 1000),
          getRooms(1, 20000)
        ]);
        const rawC = cRes?.data?.rows || cRes?.data || cRes?.subContractors || cRes || [];
        setContractorsList(Array.isArray(rawC) ? rawC : []);
        const rawB = bRes?.data?.rows || bRes?.data || bRes || [];
        const sortedB = Array.isArray(rawB)
          ? [...rawB].sort((a, b) => (a.building_name || a.name || "").localeCompare(b.building_name || b.name || "", undefined, { numeric: true, sensitivity: 'base' }))
          : [];
        setBuildingsList(sortedB);
        setFloorsList(fRes?.data || []);
        setRoomsList(rRes?.data?.rows || rRes?.data || rRes || []);
      } catch (err) {
        console.error("Failed to load selectors for IM Details:", err);
      }
    };
    fetchSelectors();
  }, [isPublicReadOnly, prefetchedData]);

  const selectedPdf = React.useMemo(() => {
    if (!huBuildingId || !huFloorLevel) return "";
    const dbBuilding = buildingsList.find(b => String(b.build_id || b.id) === String(huBuildingId));
    const bName = dbBuilding ? dbBuilding.building_name : "";
    if (!bName) return "";
    const staticB = BUILDINGS.find(item => item.name.toLowerCase().trim() === bName.toLowerCase().trim());
    const staticBuildingId = staticB ? staticB.id : "";
    if (!staticBuildingId) return "";
    const pdfsForBuilding = FLOOR_PDFS[staticBuildingId];
    if (!pdfsForBuilding) return "";
    if (pdfsForBuilding[huFloorLevel]) return pdfsForBuilding[huFloorLevel];
    const levelLower = huFloorLevel.toLowerCase().trim();
    const foundKey = Object.keys(pdfsForBuilding).find(k =>
      k.toLowerCase().trim().includes(levelLower) || levelLower.includes(k.toLowerCase().trim())
    );
    return foundKey ? pdfsForBuilding[foundKey] : "";
  }, [huBuildingId, huFloorLevel, buildingsList]);

  const selectedZones = React.useMemo(() => {
    if (!huFloorLevel) return [];
    let zonesForLevel = ZONE_MAPPING[huFloorLevel] || [];
    if (zonesForLevel.length === 0) {
      const levelLower = huFloorLevel.toLowerCase().trim();
      const foundKey = Object.keys(ZONE_MAPPING).find(k =>
        k.toLowerCase().trim().includes(levelLower) || levelLower.includes(k.toLowerCase().trim())
      );
      if (foundKey) zonesForLevel = ZONE_MAPPING[foundKey];
    }
    return zonesForLevel;
  }, [huFloorLevel]);

  const handleRoomsSelected = (rooms) => {
    setSelectedRooms(rooms);
    const formattedRooms = (rooms || []).map((rStr) => {
      const roomClean = String(rStr).trim();
      if (!roomClean) return "";
      const matchedDbRoom = roomsList.find(
        (dbR) =>
          String(dbR.room_name || dbR.room || dbR.name || dbR.id).toLowerCase().trim() === roomClean.toLowerCase() ||
          roomClean.toLowerCase().includes(String(dbR.room_name || dbR.room || "").toLowerCase().trim())
      );
      let zoneName = matchedDbRoom?.zone_name || matchedDbRoom?.zone || "";
      if (!zoneName && selectedZones && selectedZones.length > 0) {
        const foundZoneObj = selectedZones.find((zObj) => {
          const roomListInZone = zObj.rooms || zObj.roomList || [];
          return roomListInZone.some(
            (zr) => String(zr).toLowerCase().trim() === roomClean.toLowerCase()
          );
        });
        if (foundZoneObj) {
          zoneName = foundZoneObj.zone || foundZoneObj.zone_name || foundZoneObj.name || "";
        }
      }
      return zoneName ? `${zoneName}:${roomClean}` : roomClean;
    }).filter(Boolean).join(", ");

    setHuSpecificLocation(formattedRooms);
  };

  React.useEffect(() => {
    const fetchIncident = async () => {
      try {
        const data = (isPublicReadOnly && prefetchedData?.data)
          ? prefetchedData.data
          : await getIncidentById(id);
        const resData = data?.data || data;
        setRawIncident(resData);

        const incObj = resData?.incident || resData || {};
        const stage = String(incObj?.stage || resData?.stage || "").toUpperCase();
        const isClosedInc = Boolean(
          incObj?.closedBy ||
          incObj?.status === 2 ||
          stage === "CLOSED" ||
          resData?.closedBy ||
          resData?.status === 2
        );

        const isNoFurther = Boolean(
          incObj?.noFurtherInvestigation ||
          resData?.headsUp?.noFurtherInvestigation ||
          resData?.initialReport?.noFurtherInvestigation ||
          resData?.noFurtherInvestigation
        );

        // Sync Heads-Up states
        const isHuApproved = Boolean(resData?.headsUp?.approvedBy || resData?.headsup?.approvedBy || isClosedInc);
        setHeadsUpApproved(isHuApproved);

        // Sync Initial Report states (ONLY true if actual data exists)
        const hasIrData = Boolean(
          resData?.initialReport && (
            (resData.initialReport.submittedBy && resData.initialReport.submittedBy !== "User") ||
            resData.initialReport.signature ||
            resData.initialReport.submittedTime ||
            resData.initialReport.injuredPersonName ||
            resData.initialReport.approvedBy ||
            resData.initialReport.description ||
            (Array.isArray(resData.initialReport.immediateActions) && resData.initialReport.immediateActions.length > 0)
          )
        );
        const isIrSubmitted = Boolean(hasIrData);
        setInitialReportSubmitted(isIrSubmitted);

        const isIrApproved = Boolean(resData?.initialReport?.approvedBy || resData?.initialReport?.approverRole || (hasIrData && isClosedInc));
        setInitialReportApproved(isIrApproved);
        setInitialReportStarted(Boolean(hasIrData));

        // Sync Investigation states (ONLY true if actual data exists)
        const hasInvData = Boolean(
          (resData?.investigation?.signatures && Array.isArray(resData.investigation.signatures) && resData.investigation.signatures.length > 0) ||
          (resData?.investigation?.problemStatement && resData.investigation.problemStatement.trim().length > 0) ||
          (resData?.investigation?.investigationDetails && resData.investigation.investigationDetails.trim().length > 0) ||
          (resData?.investigation?.submittedBy && resData.investigation.submittedBy !== "User" && resData.investigation.submittedBy !== "Investigator") ||
          resData?.investigation?.reviewedBy ||
          resData?.investigation?.approvedBy
        );
        const isInvStarted = Boolean(hasInvData);
        setInvestigationStarted(isInvStarted);

        const isInvSubmitted = Boolean(hasInvData);
        setInvestigationSubmitted(isInvSubmitted);

        const isInvApproved = Boolean(resData?.investigation?.reviewedBy || resData?.investigation?.approvedBy || (hasInvData && isClosedInc));
        setInvestigationApproved(isInvApproved);

        // Auto-select default tab according to incident status
        const defaultTab = determineIncidentDefaultTab(resData);
        setActiveTab(defaultTab);
      } catch (err) {
        console.error("Failed to load incident details:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchIncident();
  }, [id, isPublicReadOnly, prefetchedData]);

  React.useEffect(() => {
    if (rawIncident) {
      const inc = rawIncident.incident || rawIncident;
      const hu = rawIncident.headsUp || rawIncident.headsup || {};
      const ir = rawIncident.initialReport || rawIncident.initial_report || {};
      const stage = String(inc?.stage || rawIncident?.stage || "").toUpperCase();
      const isClosedInc = Boolean(inc?.closedBy || inc?.status === 2 || stage === "CLOSED" || rawIncident?.closedBy || rawIncident?.status === 2);
      const reopenLogs = Array.isArray(inc?.reopenLogs) ? inc.reopenLogs : (Array.isArray(rawIncident?.reopenLogs) ? rawIncident.reopenLogs : []);
      const isReopenedInc = reopenLogs.length > 0 && !isClosedInc;

      // Hydrate Heads-Up specific states
      setHuTitle(hu.title || inc.title || "");
      setIrTitle(inc.title || hu.title || "");
      setInvTitle(inc.title || hu.title || "");
      setHuProject(hu.projectName || inc.projectName || "M3 South");
      setHuDate(inc.incidentDate || inc.date || "");
      setHuTime(inc.incidentTime || inc.time || "");
      setHuBuildingId(inc.buildingId || "");
      setHuBuildingName(inc.buildingName || inc.building || "");
      setHuFloorLevel(inc.floorLevel || "");
      const specLoc = inc.specificLocation || "";
      setHuSpecificLocation(specLoc);
      if (specLoc) {
        const roomsArr = specLoc.split(",").map(r => r.includes(":") ? r.split(":")[1].trim() : r.trim()).filter(Boolean);
        setSelectedRooms(roomsArr);
      }
      setHuContractor(inc.contractorsInvolved || hu.contractorsInvolved || "");
      setHuSubContractor(inc.subContractor || hu.subContractor || "");
      setHuLocationMapImage(inc.locationMapImage || hu.locationMapImage || null);
      let huPhotoList = [];
      if (Array.isArray(hu.photos)) {
        huPhotoList = hu.photos.filter(Boolean);
      } else if (typeof hu.photos === "string" && hu.photos.trim()) {
        try {
          const parsed = JSON.parse(hu.photos);
          huPhotoList = (Array.isArray(parsed) ? parsed : [parsed]).filter(Boolean);
        } catch {
          huPhotoList = [hu.photos];
        }
      }
      const cleanHuPhotos = deduplicatePhotoList(huPhotoList);
      setHuPhotos(cleanHuPhotos);
      if (cleanHuPhotos.length > 0 && !(Array.isArray(ir?.photos) && ir.photos.length > 0) && !rawIncident?.photos) {
        setPhotos(cleanHuPhotos);
      }
      let huCatList = [];
      if (Array.isArray(hu.categories) && hu.categories.length > 0) {
        huCatList = hu.categories;
      } else if (typeof hu.categories === "string" && hu.categories.trim()) {
        try {
          const parsed = JSON.parse(hu.categories);
          huCatList = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          huCatList = [hu.categories];
        }
      } else if (hu.category) {
        huCatList = [hu.category];
      } else if (!ir?.submittedBy && !ir?.submittedTime && (!ir?.categories || ir.categories.length === 0)) {
        huCatList = Array.isArray(inc.categories) ? inc.categories : (inc.category ? [inc.category] : []);
      }
      setHuCategories(huCatList);
      const huSafCat = hu.safetyCategory || inc.safetyCategory || "";
      const huRawSub = hu.safetyCategory ? (hu.subcategory || "") : (hu.subcategory || inc.subcategory || "");
      const huParsedSub = parseSafetySubcategory(huSafCat, huRawSub);
      setHuSafetyCategory(huSafCat);
      setHuSubcategory(huParsedSub.subcategory);
      setHuCustomSubcategory(huParsedSub.customSubcategory);
      const loadedAct = extractSevNum(hu.actualSeverity || inc.actualSeverity || "");
      const config = getCategorySeverityConfig(huCatList[0] || "", loadedAct);
      const finalAct = config.isActualFixed ? config.actualValue : (loadedAct || "");
      setHuActualSeverity(finalAct);
      const loadedPot = extractSevNum(hu.potentialSeverity || inc.potentialSeverity || "");
      const finalPot = config.isPotentialFixed ? "N/A" : (loadedPot || "");
      setHuPotentialSeverity(finalPot);
      setHuDescription(hu.descriptionWhatHappened || hu.whatHappened || inc.description || "");
      setHuConsequence(hu.descriptionConsequence || "");

      if (hu.spillType || hu.envSpillType) {
        const { arr, other } = parseEnvOptions(hu.spillType || hu.envSpillType);
        setHuEnvSpillType(arr);
        if (other || hu.envSpillOther) setHuEnvSpillOther(other || hu.envSpillOther || "");
      }
      if (hu.spillSubstance || hu.envSpilledWhat) setHuEnvSpilledWhat(hu.spillSubstance || hu.envSpilledWhat);
      if (hu.spillCause || hu.envCause) setHuEnvCause(hu.spillCause || hu.envCause);
      if (hu.spillQuantity || hu.envQuantity) setHuEnvQuantity(hu.spillQuantity || hu.envQuantity);
      if (hu.spillSystemEntered || hu.envSpecify) {
        const { arr, other } = parseEnvOptions(hu.spillSystemEntered || hu.envSpecify);
        setHuEnvSpecify(arr);
        if (other || hu.envSpecifyOther) setHuEnvSpecifyOther(other || hu.envSpecifyOther || "");
      }
      let huActs = hu.immediateActions;
      if (typeof huActs === "string") {
        try { huActs = JSON.parse(huActs); } catch (e) { }
      }
      if (huActs && Array.isArray(huActs)) {
        setHuImmActions(huActs.map(a => ({
          action: a.action || a.description || "",
          responsible: a.responsible || a.assignedTo || "",
          date: a.targetDate || a.date || "",
          time: a.timeImplemented || a.time || ""
        })));
      }
      setHuGatekeeperInformed(hu.gatekeeperInformed !== undefined ? hu.gatekeeperInformed : inc.gatekeeperInformed);
      setHuGatekeeperName(hu.gatekeeperName || inc.gatekeeperName || "");
      setHuSubmitterName(hu.submittedBy || inc.reportedBy || "");
      setHuSignature(hu.signature || false);
      setHuSubmittedTime(hu.submittedTime || inc.createdTime || "");
      if (hu.lateSubmissionReason) setHuLateReason(hu.lateSubmissionReason);
      const noFurther = Boolean(rawIncident?.incident?.noFurtherInvestigation || rawIncident?.noFurtherInvestigation || inc?.noFurtherInvestigation || hu?.noFurtherInvestigation || ir?.noFurtherInvestigation);
      const hasIrDataLoaded = Boolean(
        (ir && typeof ir === "object" && (
          (ir.submittedBy && ir.submittedBy !== "User") ||
          ir.signature ||
          ir.submittedTime ||
          ir.injuredPersonName ||
          ir.description ||
          ir.approvedBy ||
          (Array.isArray(ir.immediateActions) && ir.immediateActions.length > 0)
        )) ||
        rawIncident?.initialReport?.submittedBy ||
        rawIncident?.initialReport?.signature ||
        rawIncident?.initialReport?.approvedBy ||
        rawIncident?.initialReport?.description
      );

      // If Initial Report has data, Heads-Up did not waive Step 2 (or Step 2 was filled/completed)
      const huWaived = Boolean(hu?.noFurtherInvestigation) || (noFurther && !hasIrDataLoaded);
      const irWaived = Boolean(ir?.noFurtherInvestigation) || (noFurther && hasIrDataLoaded);

      setHuNoFurtherInvestigation(Boolean(huWaived && !hasIrDataLoaded));
      setIrNoFurtherInvestigation(Boolean(irWaived));

      // 1. Prefill Contractor / Company
      const contractor = hu.contractorsInvolved || hu.contractor || inc.contractorsInvolved || inc.contractor;
      if (contractor) {
        if (contractor === "c01") setIrInjuredCompany("Alpha Construction");
        else if (contractor === "c02") setIrInjuredCompany("Zeta Builders");
        else setIrInjuredCompany(contractor);
      }

      // 2. Prefill Actual & Potential Severity Assessment
      const rawActSev = hu.actualSeverity || hu.severity || inc.actualSeverity || inc.severity;
      if (rawActSev) {
        setIrActualSeverity(extractSevNum(rawActSev));
      }

      const rawPotSev = hu.potentialSeverity || inc.potentialSeverity;
      if (rawPotSev) {
        setIrPotentialSeverity(extractSevNum(rawPotSev));
      }

      // 3. Prefill Incident Categories
      let initialCats = [];
      if (hu.categories && Array.isArray(hu.categories) && hu.categories.length > 0) {
        initialCats = [...hu.categories];
      } else if (inc.categories && Array.isArray(inc.categories) && inc.categories.length > 0) {
        initialCats = [...inc.categories];
      } else if (inc.category) {
        initialCats = [inc.category];
      } else if (hu.category) {
        initialCats = [hu.category];
      }

      if (ir && typeof ir === "object") {
        if (ir.categories && Array.isArray(ir.categories) && ir.categories.length > 0) {
          initialCats = [...ir.categories];
        } else if (ir.treatmentProvided && Array.isArray(ir.treatmentProvided) && ir.treatmentProvided.length > 0) {
          ir.treatmentProvided.forEach(t => {
            if (t === "No Treatment" && !initialCats.includes("No Treatment Injury")) initialCats.push("No Treatment Injury");
            if (t === "Medical Treatment" && !initialCats.includes("Medical Treatment Injury")) initialCats.push("Medical Treatment Injury");
            if (t === "First Aid" && !initialCats.includes("First Aid Injury")) initialCats.push("First Aid Injury");
            if (t === "Hospitalization" && !initialCats.includes("Lost Time Injury")) initialCats.push("Lost Time Injury");
          });
        }
      }

      const mappedCats = initialCats.map(normalizeToStandardCategory).filter(Boolean);
      setIrCategories([...new Set(mappedCats)]);
      const otherCat = initialCats.find(c => typeof c === "string" && c.startsWith("Other: "));
      if (otherCat) {
        setIrCategoriesOther(otherCat.replace("Other: ", ""));
      }

      // Hydrate Initial Report Safety Category & Subcategory (IR -> Heads-Up -> Incident)
      const irSafCat = (ir && ir.safetyCategory) || hu.safetyCategory || inc.safetyCategory || "";
      const irRawSub = (ir && ir.safetyCategory)
        ? (ir.subcategory || "")
        : ((ir && ir.subcategory) || hu.subcategory || inc.subcategory || "");
      const irParsedSub = parseSafetySubcategory(irSafCat, irRawSub);
      setIrSafetyCategory(irSafCat);
      setIrSubcategory(irParsedSub.subcategory);
      setIrCustomSubcategory(irParsedSub.customSubcategory);

      // 4. Prefill Incident Description (only description of what happened)
      const primaryDesc = hu.descriptionWhatHappened || hu.whatHappened || inc.description || inc.details || "";
      if (primaryDesc) {
        setIrDescription(primaryDesc);
      }

      // 5. Prefill Immediate Actions from Heads-Up
      if (huActs && Array.isArray(huActs) && huActs.length > 0) {
        setImmActions(huActs.map(a => ({
          action: a.action || a.description || "",
          responsible: a.responsible || a.assignedTo || "",
          date: a.targetDate || a.date || "",
          time: a.timeImplemented || a.time || ""
        })));
      }

      // 6. Prefill Environmental Details from Heads-Up (only for environmental incidents)
      const isEnvHu = (hu.categories || []).concat(inc.categories || []).concat(inc.category || []).some(c => c && String(c).toLowerCase().includes("environment")) || hu.isEnvironmental;
      if (isEnvHu) {
        const huSpillType = hu.spillType || hu.envSpillType;
        if (huSpillType) {
          const { arr, other } = parseEnvOptions(huSpillType);
          setIrEnvSpillType(arr);
          if (other || hu.envSpillOther) setIrEnvSpillOther(other || hu.envSpillOther || "");
        }
        const huSubstance = hu.spillSubstance || hu.envSpilledWhat;
        if (huSubstance) {
          setIrEnvSpillSubstance(huSubstance);
        }
        const huQuantity = hu.spillQuantity || hu.envQuantity;
        if (huQuantity) {
          setIrEnvSpillQuantity(huQuantity);
        }
        const huCause = hu.spillCause || hu.envCause;
        if (huCause) {
          setIrEnvSpillCause(huCause);
          setIrInitialRootCause(`Environmental spill cause: ${huCause}`);
        }
        const huSystemEntered = hu.spillSystemEntered || hu.envSpecify;
        if (huSystemEntered) {
          const { arr, other } = parseEnvOptions(huSystemEntered);
          setIrEnvSystemEntered(arr);
          if (other || hu.envSpecifyOther) setIrEnvSystemOther(other || hu.envSpecifyOther || "");
        }
        if (hu.immediateActions && Array.isArray(hu.immediateActions) && hu.immediateActions.length > 0) {
          const actionDescs = hu.immediateActions.map(a => a.action || a.description).filter(Boolean).join("; ");
          if (actionDescs) setIrEnvContainment(actionDescs);
        } else if (hu.immediateActionTaken || hu.containmentCleanup) {
          setIrEnvContainment(hu.immediateActionTaken || hu.containmentCleanup);
        }
      }

      // Prefill Property Damage Details from Heads-Up (only for property damage incidents)
      const isPropHu = (hu.categories || []).concat(inc.categories || []).concat(inc.category || []).some(c => c && String(c).toLowerCase().includes("property")) || hu.isPropertyDamage;
      if (isPropHu) {
        if (hu.propertyDamaged || hu.damagedProperty || inc.propertyDamaged) {
          setIrPropDamaged(hu.propertyDamaged || hu.damagedProperty || inc.propertyDamaged);
        }
        if (hu.equipmentInvolved || hu.plantInvolved || inc.equipmentInvolved) {
          setIrPropEquipmentInvolved(hu.equipmentInvolved || hu.plantInvolved || inc.equipmentInvolved);
        }
        if (hu.estimatedCost || hu.repairCost || inc.estimatedCost) {
          setIrPropEstimatedCost(hu.estimatedCost || hu.repairCost || inc.estimatedCost);
        }
        if (hu.damageDescription || hu.damageDesc || inc.damageDescription) {
          setIrPropDamageDesc(hu.damageDescription || hu.damageDesc || inc.damageDescription);
        }
        if (hu.immediateActionTaken || inc.immediateActionTaken) {
          setIrPropImmediateAction(hu.immediateActionTaken || inc.immediateActionTaken);
        }
      }

      // 7. Override with saved Initial Report data if present
      if (ir && typeof ir === "object" && Object.keys(ir).length > 0) {
        if (ir.environmentalDetails) {
          if (ir.environmentalDetails.spillType) {
            const { arr, other } = parseEnvOptions(ir.environmentalDetails.spillType);
            setIrEnvSpillType(arr);
            if (other) setIrEnvSpillOther(other);
          }
          if (ir.environmentalDetails.spillSubstance) setIrEnvSpillSubstance(ir.environmentalDetails.spillSubstance);
          if (ir.environmentalDetails.spillQuantity) setIrEnvSpillQuantity(ir.environmentalDetails.spillQuantity);
          if (ir.environmentalDetails.spillCause) setIrEnvSpillCause(ir.environmentalDetails.spillCause);
          if (ir.environmentalDetails.spillSystemEntered) {
            const { arr, other } = parseEnvOptions(ir.environmentalDetails.spillSystemEntered);
            setIrEnvSystemEntered(arr);
            if (other) setIrEnvSystemOther(other);
          }
          if (ir.environmentalDetails.containmentCleanup) setIrEnvContainment(ir.environmentalDetails.containmentCleanup);
        }

        if (ir.propertyDamageDetails) {
          if (ir.propertyDamageDetails.propertyDamaged) setIrPropDamaged(ir.propertyDamageDetails.propertyDamaged);
          if (ir.propertyDamageDetails.damageDescription) setIrPropDamageDesc(ir.propertyDamageDetails.damageDescription);
          if (ir.propertyDamageDetails.equipmentInvolved) setIrPropEquipmentInvolved(ir.propertyDamageDetails.equipmentInvolved);
          if (ir.propertyDamageDetails.estimatedCost) setIrPropEstimatedCost(ir.propertyDamageDetails.estimatedCost);
          if (ir.propertyDamageDetails.immediateActionTaken) setIrPropImmediateAction(ir.propertyDamageDetails.immediateActionTaken);
        }

        if (ir.injuredPersonName) setIrInjuredName(ir.injuredPersonName);
        if (ir.injuredPersonCompany) setIrInjuredCompany(ir.injuredPersonCompany);
        if (ir.injuredPersonSupervisor) setIrInjuredSupervisor(ir.injuredPersonSupervisor);
        if (ir.injuredPersonJobTitle) setIrInjuredJobTitle(ir.injuredPersonJobTitle);
        if (ir.lengthOfService) setIrLengthOfService(ir.lengthOfService);
        if (ir.experienceInRole) setIrExperienceInRole(ir.experienceInRole);
        if (ir.workerActivity) setIrWorkerActivity(ir.workerActivity);
        if (ir.natureOfInjury) setIrNatureOfInjury(ir.natureOfInjury);
        let loadedTreatment = "";
        if (ir.treatmentProvided) {
          let val = ir.treatmentProvided;
          if (Array.isArray(val) && val.length > 0) val = val[0];
          if (typeof val === "string") {
            try {
              const p = JSON.parse(val);
              if (Array.isArray(p) && p.length > 0) val = p[0];
            } catch { }
          }
          loadedTreatment = val || "";
        } else if (ir.treatmentPrescribed) {
          loadedTreatment = ir.treatmentPrescribed;
        }
        if (mappedCats.some(c => String(c).toLowerCase().includes("lost time"))) {
          loadedTreatment = "Lost Time";
        }
        if (loadedTreatment) setIrTreatmentProvided(loadedTreatment);
        const loadedAbsence = ir.anticipatedAbsence || inc.anticipatedAbsence || rawIncident?.anticipatedAbsence || "";
        if (loadedAbsence) setIrAnticipatedAbsence(loadedAbsence);
        const loadedEasy = ir.easyCode || inc.easyCode || rawIncident?.investigation?.easyCode || "";
        if (loadedEasy) {
          setIrEasyCode(loadedEasy);
          setInvEasyCode(prev => prev || loadedEasy);
        }
        if (ir.medicalTreatmentClass) setIrMedicalTreatmentClass(ir.medicalTreatmentClass);
        if (ir.initialRootCause) setIrInitialRootCause(ir.initialRootCause);
        if (ir.environmentalConditions) setIrEnvironmentalConditions(ir.environmentalConditions);
        if (ir.equipmentInvolved) {
          if (ir.equipmentInvolved.startsWith("Other: ")) {
            setIrEquipmentInvolved("Other");
            setIrEquipmentInvolvedOther(ir.equipmentInvolved.replace("Other: ", ""));
          } else {
            setIrEquipmentInvolved(ir.equipmentInvolved);
          }
        }
        if (ir.injuryNotApplicable !== undefined) setIrInjuryNotApplicable(Boolean(ir.injuryNotApplicable));
        if (ir.bodyPartsInjured) {
          let bArr = [];
          if (ir.bodyPartsInjured.selections && Array.isArray(ir.bodyPartsInjured.selections)) {
            bArr = ir.bodyPartsInjured.selections.map(s => s.side ? `${s.part} (${s.side})` : s.part);
          } else if (Array.isArray(ir.bodyPartsInjured)) {
            bArr = ir.bodyPartsInjured;
          }
          if (bArr.length > 0) setBodyParts(bArr);
        } else if (ir.bodyParts && Array.isArray(ir.bodyParts) && ir.bodyParts.length > 0) {
          setBodyParts(ir.bodyParts);
        }
        let irActs = ir.immediateActions;
        if (typeof irActs === "string") {
          try { irActs = JSON.parse(irActs); } catch (e) { }
        }
        if (irActs && Array.isArray(irActs) && irActs.length > 0) {
          setImmActions(irActs.map(a => ({
            action: a.action || a.description || "",
            responsible: a.responsible || a.assignedTo || "",
            date: a.targetDate || a.date || "",
            time: a.timeImplemented || a.time || ""
          })));
        }
        if (ir.categories && Array.isArray(ir.categories) && ir.categories.length > 0) {
          const parsedCats = ir.categories.map(c => {
            if (typeof c === "string" && c.startsWith("Other: ")) {
              setIrCategoriesOther(c.replace("Other: ", ""));
              return "Other";
            }
            return normalizeToStandardCategory(c);
          }).filter(Boolean);
          setIrCategories([...new Set(parsedCats)]);
        }
        if (ir.accidentCategories && Array.isArray(ir.accidentCategories)) setIrAccidentCategories(ir.accidentCategories);
        if (ir.injuryTypes && Array.isArray(ir.injuryTypes)) setIrInjuryTypes(ir.injuryTypes);
        if (ir.injuryOtherText) setIrInjuryOtherText(ir.injuryOtherText);
        if (ir.actualSeverity) setIrActualSeverity(extractSevNum(ir.actualSeverity));
        if (ir.potentialSeverity) setIrPotentialSeverity(extractSevNum(ir.potentialSeverity));
        if (ir.description) setIrDescription(ir.description);
        if (ir.submittedBy) setIrSubmittedBy(ir.submittedBy);
        if (ir.submittedByEmail) {
          setIrSubmittedByEmail(ir.submittedByEmail);
          irContactEditedRef.current.email = true;
        }
        if (ir.submittedByPhone) {
          setIrSubmittedByPhone(ir.submittedByPhone);
          irContactEditedRef.current.phone = true;
        }
        if (ir.signature) setIrSubSignature(ir.signature);
        if (ir.lateSubmissionReason) setIrLateReason(ir.lateSubmissionReason);
        if (ir.photos) {
          let pArr = [];
          if (Array.isArray(ir.photos)) pArr = ir.photos;
          else if (typeof ir.photos === "string") {
            try {
              const parsed = JSON.parse(ir.photos);
              pArr = Array.isArray(parsed) ? parsed : [parsed];
            } catch {
              pArr = [ir.photos];
            }
          }
          setPhotos(deduplicatePhotoList(pArr));
        } else if (rawIncident.photos) {
          let pArr = [];
          if (Array.isArray(rawIncident.photos)) pArr = rawIncident.photos;
          else if (typeof rawIncident.photos === "string") {
            try {
              const parsed = JSON.parse(rawIncident.photos);
              pArr = Array.isArray(parsed) ? parsed : [parsed];
            } catch {
              pArr = [rawIncident.photos];
            }
          }
          setPhotos(deduplicatePhotoList(pArr));
        }
      }

      // 8. Load saved Investigation data if present
      const inv = rawIncident.investigation || rawIncident.incident_investigation || {};
      const invSafCat = (inv && inv.safetyCategory) || (ir && ir.safetyCategory) || hu.safetyCategory || inc.safetyCategory || "";
      const invRawSub = (inv && inv.safetyCategory)
        ? (inv.subcategory || "")
        : ((inv && inv.subcategory) || ((ir && ir.safetyCategory) ? (ir.subcategory || "") : (hu.subcategory || inc.subcategory || "")));
      const invParsedSub = parseSafetySubcategory(invSafCat, invRawSub);
      setInvSafetyCategory(invSafCat);
      setInvSubcategory(invParsedSub.subcategory);
      setInvCustomSubcategory(invParsedSub.customSubcategory);
      const fallbackDesc = (ir && ir.description) || primaryDesc || (hu && (hu.descriptionWhatHappened || hu.whatHappened)) || "";
      if (inv && typeof inv === "object" && Object.keys(inv).length > 0) {
        if (inv.submittedByEmail) {
          setInvSubmittedByEmail(inv.submittedByEmail);
          invContactEditedRef.current.email = true;
        }
        if (inv.submittedByPhone) {
          setInvSubmittedByPhone(inv.submittedByPhone);
          invContactEditedRef.current.phone = true;
        }
        if (inv.investigationDetails) setInvDetails(inv.investigationDetails);
        else if (inv.details) setInvDetails(inv.details);
        else if (fallbackDesc) setInvDetails(fallbackDesc);

        if (inv.problemStatement) setInvProblem(inv.problemStatement);
        else if (inv.problem) setInvProblem(inv.problem);

        if (inv.effectDescription) setInvEffect(inv.effectDescription);
        else if (inv.effect) setInvEffect(inv.effect);

        if (inv.lessonsLearned) setInvLessons(inv.lessonsLearned);
        if (inv.preventativeMeasures) setInvPrevention(inv.preventativeMeasures);
        if (inv.lateSubmissionReason) setInvLateReason(inv.lateSubmissionReason);

        if (inv.preSeverity || inv.pre_severity || inv.severityBefore || inv.severity_before) {
          setInvPreSev(Number(inv.preSeverity || inv.pre_severity || inv.severityBefore || inv.severity_before));
        } else if (inc.actualSeverity) {
          setInvPreSev(Number(inc.actualSeverity));
        }

        if (inv.postSeverity || inv.post_severity || inv.severityAfter || inv.severity_after) {
          setInvPostSev(Number(inv.postSeverity || inv.post_severity || inv.severityAfter || inv.severity_after));
        }

        if (inv.team && Array.isArray(inv.team) && inv.team.length > 0) {
          setInvTeam(inv.team);
        } else if (inv.investigationTeam && Array.isArray(inv.investigationTeam) && inv.investigationTeam.length > 0) {
          setInvTeam(inv.investigationTeam);
        } else if (investigationSubmitted) {
          setInvTeam([]);
        } else {
          setInvTeam([{ name: "", role: "", company: "" }]);
        }

        if (inv.witnesses && Array.isArray(inv.witnesses) && inv.witnesses.length > 0) {
          setInvWitnesses(inv.witnesses);
        }

        if (inv.fishboneData && typeof inv.fishboneData === "object") {
          let fbObj = { people: [], machine: [], method: [], materials: [], environment: [], measurement: [] };
          if (Array.isArray(inv.fishboneData)) {
            inv.fishboneData.forEach(item => {
              if (item.category && fbObj[item.category]) {
                fbObj[item.category] = (item.causes || []).map(c => ({
                  text: c.causeText || c.text || "",
                  score: c.score || null,
                  probable: Boolean(c.isSelectedForFiveWhys || c.probable)
                }));
              }
            });
          } else {
            fbObj = { ...fbObj, ...inv.fishboneData };
          }
          setFishbone(fbObj);

          if (inv.fiveWhysData) {
            const fwObj = {};
            const rawWhys = Array.isArray(inv.fiveWhysData) ? inv.fiveWhysData : [];

            const probList = [];
            FISHBONE_CATS.forEach(cat => {
              (fbObj[cat.key] || []).forEach((c, i) => {
                if (c.probable) probList.push({ id: `${cat.key}-${i}`, cat: cat.key, text: c.text });
              });
            });

            probList.forEach((pc, pIdx) => {
              const match = rawWhys.find(w => w.fishboneCauseText && w.fishboneCauseText.trim().toLowerCase() === (pc.text || '').trim().toLowerCase()) || rawWhys[pIdx];
              if (match) {
                const whysArr = [match.why1 || "", match.why2 || "", match.why3 || "", match.why4 || "", match.why5 || ""];
                fwObj[pc.id] = whysArr;
                if (pc.text) fwObj[pc.text] = whysArr;
              }
            });

            rawWhys.forEach((item, idx) => {
              const whysArr = [item.why1 || "", item.why2 || "", item.why3 || "", item.why4 || "", item.why5 || ""];
              fwObj[`cause-${idx}`] = whysArr;
              if (item.fishboneCauseText) fwObj[item.fishboneCauseText] = whysArr;
            });

            setFiveWhys(fwObj);
          }
        } else if (inv.fishbone && typeof inv.fishbone === "object") {
          setFishbone(inv.fishbone);
          if (inv.fiveWhys && typeof inv.fiveWhys === "object") {
            setFiveWhys(inv.fiveWhys);
          }
        }

        if (inv.rootCauses && Array.isArray(inv.rootCauses) && inv.rootCauses.length > 0) {
          setInvRootCauses(inv.rootCauses);
        }
        if (inv.contributingFactors && Array.isArray(inv.contributingFactors) && inv.contributingFactors.length > 0) {
          setInvFactors(inv.contributingFactors);
        }

        // Robust extraction of initial report photos and investigation photos
        const extractPhotoList = (src) => {
          if (!src) return [];
          if (Array.isArray(src)) return src.filter(Boolean);
          if (typeof src === "string") {
            try {
              const parsed = JSON.parse(src);
              return (Array.isArray(parsed) ? parsed : [parsed]).filter(Boolean);
            } catch {
              return [src].filter(Boolean);
            }
          }
          return [];
        };

        const initialReportPhotos = [
          ...extractPhotoList(ir?.photos),
          ...extractPhotoList(rawIncident?.photos),
          ...extractPhotoList(inc?.photos),
          ...extractPhotoList(hu?.photos),
          ...extractPhotoList(photos)
        ];
        const uniqueInitialPhotos = deduplicatePhotoList(initialReportPhotos);
        const invPhotoArr = extractPhotoList(inv?.photos);

        // Always show initial report photos plus any additional investigation photos without duplication
        const combinedInvPhotos = deduplicatePhotoList([...uniqueInitialPhotos, ...invPhotoArr]);
        if (combinedInvPhotos.length > 0) {
          setInvPhotos(combinedInvPhotos);
        }

        if (inv.environmentalDetails) {
          if (inv.environmentalDetails.remediationPlan) setInvEnvRemediation(inv.environmentalDetails.remediationPlan);
          if (inv.environmentalDetails.wasteDisposal) setInvEnvWasteDisposal(inv.environmentalDetails.wasteDisposal);
          if (inv.environmentalDetails.regulatoryNotification) setInvEnvRegNotification(inv.environmentalDetails.regulatoryNotification);
        }
        if (inv.propertyDamageDetails) {
          if (inv.propertyDamageDetails.lossAssessment) setInvPropLossAssessment(inv.propertyDamageDetails.lossAssessment);
          if (inv.propertyDamageDetails.insuranceClaim) setInvPropInsuranceClaim(inv.propertyDamageDetails.insuranceClaim);
          if (inv.propertyDamageDetails.preventiveSafeguards) setInvPropPreventiveSafeguards(inv.propertyDamageDetails.preventiveSafeguards);
        }
        if (inv.signatures && Array.isArray(inv.signatures) && inv.signatures.length > 0) {
          const firstSig = inv.signatures[0];
          if (firstSig.name) setInvInvName(firstSig.name);
          if (firstSig.role) setInvInvRole(firstSig.role);
          if (firstSig.date) setInvInvDate(firstSig.date);
          else setInvInvDate(getDenmarkDateString());
          if (firstSig.signature) setInvInvSignature(firstSig.signature);
        } else {
          setInvInvDate(getDenmarkDateString());
        }
        if (inv.easyCode) {
          setInvEasyCode(inv.easyCode);
        }
        if (inv.mandatoryAttachments) {
          const mAtt = typeof inv.mandatoryAttachments === "string" ? JSON.parse(inv.mandatoryAttachments) : inv.mandatoryAttachments;
          const itemsFromDb = Array.isArray(mAtt.items) ? mAtt.items : [];
          if (mAtt.easyCode && !inv.easyCode) {
            setInvEasyCode(mAtt.easyCode);
          }

          setInvAttachments(INV_MANDATORY_ATTACHMENTS.map((defItem) => {
            const aliasMap = {
              contractorsIncidentReport: ["contractorsIncidentReport", "contractorReport", "contractorIncidentReport"],
              witnessStatement: ["witnessStatement", "witnessStatements", "witnessStatementForm"],
              rams: ["rams", "methodStatementRAMS", "riskAssessment"],
              trainingRecords: ["trainingRecords", "training", "competencyRecords"],
              permitsToWork: ["permitsToWork", "permitToWork", "ptw", "permit"],
              safePlanOfAction: ["safePlanOfAction", "spa", "tsti", "preTaskBriefing"],
              photos: ["photos", "incidentPhotos", "locationPhotos"],
              evidenceForActionsTaken: ["evidenceForActionsTaken", "evidenceActions"],
              equipmentDataSheets: ["equipmentDataSheets", "equipmentSheets", "equipmentData"],
              easyDocument: ["easyDocument", "easyCodeDocument", "easyReport", "easyCodeNumbering"],
              otherRelevantDocumentation: ["otherRelevantDocumentation", "otherDocumentation", "otherDocuments"],
              wasteDisposalInvoice: ["wasteDisposalInvoice", "wasteDisposal", "wasteInvoice"],
              safetyDataSheet: ["safetyDataSheet", "sds", "safetyDataSheets"],
              soilAnalysisReports: ["soilAnalysisReports", "soilAnalysis", "soilReports"],
              waterAnalysisReports: ["waterAnalysisReports", "waterAnalysis", "waterReports"]
            };
            const aliases = aliasMap[defItem.key] || [defItem.key];

            let dbMatch = itemsFromDb.find(it =>
              aliases.includes(it.key) ||
              (it.label && defItem.label && it.label.toLowerCase().includes(defItem.key.toLowerCase()))
            );

            if (!dbMatch) {
              for (const a of aliases) {
                if (mAtt[a] && typeof mAtt[a] === "object") {
                  dbMatch = mAtt[a];
                  break;
                }
              }
            }

            let isCheckedBool = false;
            for (const a of aliases) {
              if (typeof mAtt[a] === "boolean" && mAtt[a]) {
                isCheckedBool = true;
                break;
              }
            }

            if (dbMatch) {
              return {
                key: defItem.key,
                label: defItem.label,
                checked: dbMatch.checked !== undefined ? Boolean(dbMatch.checked) : Boolean(dbMatch.fileUrl || isCheckedBool),
                fileName: dbMatch.fileName || (dbMatch.fileUrl ? dbMatch.fileUrl.split("/").pop() : ""),
                fileUrl: dbMatch.fileUrl || "",
                fileType: dbMatch.fileType || "",
                fileSize: dbMatch.fileSize || 0,
                uploading: false,
                isPhotos: defItem.isPhotos || false
              };
            }
            return {
              key: defItem.key,
              label: defItem.label,
              checked: isCheckedBool,
              fileName: "",
              fileUrl: "",
              fileType: "",
              fileSize: 0,
              uploading: false,
              isPhotos: defItem.isPhotos || false
            };
          }));

          if (mAtt.missingExplanation || mAtt.missingAttachmentsExplanation) {
            setInvMissingExplain(mAtt.missingExplanation || mAtt.missingAttachmentsExplanation || "");
          }
        }

        // Hydrate Corrective Actions from action items or investigation record
        const savedCorrective = (rawIncident.actionItems || []).filter(a => a.actionType === 'CORRECTIVE');
        if (savedCorrective.length > 0) {
          setInvCorrective(savedCorrective.map(c => ({
            desc: c.action || c.description || "",
            resp: c.responsible || c.owner || "",
            deadline: c.targetDate || c.date || "",
            priority: c.priority || "Medium",
            status: c.status || "PENDING"
          })));
        } else if (inv.correctiveActions && Array.isArray(inv.correctiveActions) && inv.correctiveActions.length > 0) {
          setInvCorrective(inv.correctiveActions.map(c => ({
            desc: c.action || c.desc || c.description || "",
            resp: c.responsible || c.resp || "",
            deadline: c.targetDate || c.deadline || c.date || "",
            priority: c.priority || "Medium",
            status: c.status || "PENDING"
          })));
        }
      } else {
        if (fallbackDesc) setInvDetails(fallbackDesc);

        const extractPhotoList = (src) => {
          if (!src) return [];
          if (Array.isArray(src)) return src.filter(Boolean);
          if (typeof src === "string") {
            try {
              const parsed = JSON.parse(src);
              return (Array.isArray(parsed) ? parsed : [parsed]).filter(Boolean);
            } catch {
              return [src].filter(Boolean);
            }
          }
          return [];
        };

        const initialReportPhotos = [
          ...extractPhotoList(ir?.photos),
          ...extractPhotoList(rawIncident?.photos),
          ...extractPhotoList(inc?.photos),
          ...extractPhotoList(hu?.photos),
          ...extractPhotoList(photos)
        ];
        const uniqueInitialPhotos = deduplicatePhotoList(initialReportPhotos);
        if (uniqueInitialPhotos.length > 0) {
          setInvPhotos(uniqueInitialPhotos);
        }
      }
    }
  }, [rawIncident]);

  const handleEnvToggle = (field, opt) => {
    if (irErrors && irErrors[field]) setIrErrors(prev => ({ ...prev, [field]: null }));
    if (field === "irEnvSpillType") {
      setIrEnvSpillType(prev => {
        const arr = Array.isArray(prev) ? prev : prev ? [prev] : [];
        return arr.includes(opt) ? arr.filter(x => x !== opt) : [...arr, opt];
      });
    } else if (field === "irEnvSystemEntered") {
      setIrEnvSystemEntered(prev => {
        const arr = Array.isArray(prev) ? prev : prev ? [prev] : [];
        return arr.includes(opt) ? arr.filter(x => x !== opt) : [...arr, opt];
      });
    }
  };

  const startCamera = async () => {
    setCameraFacing("environment");
    setIsCameraActive(true);
    try {
      const stream = await getPreferredCameraStream("environment");
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera.");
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
      console.error("Error switching camera:", err);
      alert("Could not switch camera.");
      streamRef.current = null;
      setIsCameraActive(false);
      setCameraFacing("environment");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
    setCameraFacing("environment");
  };

  const capturePhoto = () => {
    if (photos.length >= 10) {
      const msg = "Maximum 10 files are allowed for Incident Initial Report photos & attachments.";
      setIrErrors(prev => ({ ...prev, photos: msg }));
      showError(msg);
      return;
    }
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');
      setPhotos([...photos, dataUrl]);
      if (irErrors.photos) setIrErrors(prev => ({ ...prev, photos: null }));
    }
  };

  const startInvCamera = async () => {
    setInvCameraFacing("environment");
    setIsInvCameraActive(true);
    try {
      const stream = await getPreferredCameraStream("environment");
      invStreamRef.current = stream;
      if (invVideoRef.current) {
        invVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera.");
      setIsInvCameraActive(false);
    }
  };

  const turnInvCamera = async () => {
    const nextFacing = invCameraFacing === "environment" ? "user" : "environment";
    setInvCameraFacing(nextFacing);
    try {
      const stream = await getPreferredCameraStream(nextFacing, invStreamRef.current);
      invStreamRef.current = stream;
      if (invVideoRef.current) {
        invVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error switching camera:", err);
      alert("Could not switch camera.");
      invStreamRef.current = null;
      setIsInvCameraActive(false);
      setInvCameraFacing("environment");
    }
  };

  const stopInvCamera = () => {
    if (invStreamRef.current) {
      invStreamRef.current.getTracks().forEach(track => track.stop());
      invStreamRef.current = null;
    }
    setIsInvCameraActive(false);
    setInvCameraFacing("environment");
  };

  const captureInvPhoto = () => {
    if (invPhotos.length >= 20) {
      showError("Maximum 20 photos are allowed for Incident Investigation.");
      return;
    }
    if (invVideoRef.current && invCanvasRef.current) {
      const video = invVideoRef.current;
      const canvas = invCanvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');
      setInvPhotos([...invPhotos, dataUrl]);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const { valid, errorMessage } = validateUploadFiles(files, {
        existingCount: photos.length,
        maxFiles: 10,
        maxFileSizeMB: 20,
        label: "Incident Initial Report photos & attachments",
      });
      if (!valid) {
        setIrErrors(prev => ({ ...prev, photos: errorMessage }));
        showError(errorMessage);
        e.target.value = null;
        return;
      }
      Promise.all(files.map(file => {
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve({
            data: reader.result,
            name: file.name,
            type: file.type || ''
          });
          reader.readAsDataURL(file);
        });
      })).then(results => {
        setPhotos(prev => [...prev, ...results]);
        if (irErrors.photos) setIrErrors(prev => ({ ...prev, photos: null }));
      });
    }
    e.target.value = null;
  };

  const removePhoto = (idx) => {
    setPhotos(photos.filter((_, i) => i !== idx));
  };

  const loadActions = async () => {
    if (!id) return;
    if (isPublicReadOnly) {
      const all = prefetchedData?.actionItems || prefetchedData?.data?.actionItems || [];
      const correctiveOnly = all.filter(a => a.actionType === 'CORRECTIVE' || a.actionType === 'INVESTIGATION' || (!a.actionType && !a.timeImplemented));
      setActionsList(correctiveOnly);
      setLoadingActions(false);
      return;
    }
    setLoadingActions(true);
    try {
      const res = await getActionItems(id);
      const all = Array.isArray(res) ? res : (res.data || []);
      // Only show investigation corrective actions in Corrective & Preventive Actions tab
      const correctiveOnly = all.filter(a => a.actionType === 'CORRECTIVE' || a.actionType === 'INVESTIGATION' || (!a.actionType && !a.timeImplemented));
      setActionsList(correctiveOnly);
    } catch (err) {
      console.error("Failed to fetch actions", err);
    } finally {
      setLoadingActions(false);
    }
  };

  useEffect(() => {
    if (id) {
      loadActions();
    }
  }, [id, isPublicReadOnly, prefetchedData]);

  useEffect(() => {
    if (activeTab === "investigation" && !invDetails) {
      const existingDesc = irDescription || huDescription || rawIncident?.initialReport?.description || rawIncident?.incident?.description || "";
      if (existingDesc) {
        setInvDetails(existingDesc);
      }
    }
  }, [activeTab, irDescription, huDescription, rawIncident, invDetails]);

  const toggleActionExpand = (actionId) => {
    setExpandedActionIds(prev => ({
      ...prev,
      [actionId]: !prev[actionId]
    }));
  };

  const handleActionFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { valid, errorMessage } = validateUploadFiles([file], {
      maxFiles: 1,
      maxFileSizeMB: 20,
      label: "Incident Action Item attachment",
    });
    if (!valid) {
      showError(errorMessage);
      e.target.value = null;
      return;
    }
    setActionFileUploading(true);
    try {
      const res = await uploadIncidentAttachment(file);
      const uploadedUrl = res.url || res.fileUrl || res.path || (res.data && (res.data.url || res.data.fileUrl));
      const uploadedName = res.fileName || file.name;
      const uploadedSize = res.fileSize || file.size;
      const uploadedType = res.mimeType || file.type;

      setNewAction(prev => ({
        ...prev,
        attachmentUrl: uploadedUrl,
        attachmentName: uploadedName,
        fileSize: uploadedSize,
        fileType: uploadedType
      }));
      showSuccess("File attached successfully!");
    } catch (err) {
      console.error("Failed to upload action attachment", err);
      showError(extractApiErrorMessage(err, "Failed to upload file attachment."));
    } finally {
      setActionFileUploading(false);
      e.target.value = null;
    }
  };

  const removeActionFile = () => {
    setNewAction(prev => ({
      ...prev,
      attachmentUrl: "",
      attachmentName: "",
      fileSize: null,
      fileType: ""
    }));
  };

  const addActionToList = async () => {
    if (isClosed) {
      showError("Cannot add or edit action items because the incident is closed.");
      return;
    }
    const isCompletedStatus = String(newAction.status || "").toUpperCase() === "COMPLETED";
    if (!newAction.action || !newAction.responsible || (isCompletedStatus && !newAction.attachmentUrl)) {
      if (isCompletedStatus && !newAction.attachmentUrl) {
        showError("An attachment is required for Completed Corrective Actions.");
      } else {
        showError("Action Description and Owner are required.");
      }
      return;
    }
    try {
      const payload = {
        action: newAction.action,
        responsible: newAction.responsible,
        targetDate: newAction.targetDate,
        status: newAction.status,
        actionType: "CORRECTIVE",
        attachmentUrl: newAction.attachmentUrl || null,
        attachmentName: newAction.attachmentName || null,
        fileSize: newAction.fileSize || null,
        fileType: newAction.fileType || null,
        attachments: newAction.attachmentUrl ? [{
          url: newAction.attachmentUrl,
          name: newAction.attachmentName,
          size: newAction.fileSize,
          type: newAction.fileType
        }] : null
      };
      if (editingActionId) {
        await updateActionItem(id, editingActionId, payload);
        showSuccess("Action Item Updated Successfully!");
      } else {
        await addActionItem(id, payload);
        showSuccess("Action Item Added Successfully!");
      }
      setShowAddAction(false);
      setEditingActionId(null);
      setNewAction({
        action: "",
        responsible: "",
        targetDate: "",
        status: "PENDING",
        attachmentUrl: "",
        attachmentName: "",
        fileSize: null,
        fileType: ""
      });
      loadActions();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to save action";
      showError(Array.isArray(msg) ? msg[0] : msg);
    }
  };

  const deleteAction = async (itemId) => {
    if (isClosed) {
      showError("Cannot delete action item because the incident is closed.");
      return;
    }
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "This action item will be deleted permanently!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#8f1e1e",
      cancelButtonColor: "#6c757d",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteActionItem(id, itemId);
      showSuccess("Action Item Deleted Successfully!");
      loadActions();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to delete action";
      showError(Array.isArray(msg) ? msg[0] : msg);
    }
  };

  const handleDownloadFile = async (fileUrl, fileName) => {
    if (!fileUrl) return;
    try {
      const fullUrl = getAttachmentUrl(fileUrl);
      const res = await fetch(fullUrl);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = fileName || fileUrl.split("/").pop() || "download";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (e) {
      const a = document.createElement("a");
      a.href = getAttachmentUrl(fileUrl);
      a.download = fileName || fileUrl.split("/").pop() || "download";
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const editAction = (action) => {
    if (isClosed) {
      showError("Cannot edit action item because the incident is closed.");
      return;
    }
    const att = (action.attachments && action.attachments[0]) || {};
    const statusUpper = String(action.status || '').toUpperCase();
    const normalizedStatus = statusUpper === 'IN_PROGRESS' || statusUpper === 'IN PROGRESS' ? 'IN_PROGRESS' : statusUpper === 'COMPLETED' ? 'COMPLETED' : 'PENDING';

    setNewAction({
      action: action.action || "",
      responsible: action.responsible || "",
      targetDate: action.targetDate ? action.targetDate.substring(0, 10) : "",
      status: normalizedStatus,
      attachmentUrl: action.attachmentUrl || action.fileUrl || att.url || att.fileUrl || "",
      attachmentName: action.attachmentName || action.fileName || att.name || att.fileName || "",
      fileSize: action.fileSize || att.size || null,
      fileType: action.fileType || att.type || ""
    });
    setEditingActionId(action.id);
    setShowAddAction(true);
    setTimeout(() => {
      document.getElementById('action-item-form')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const toggleBodyPart = (part) => {
    if (bodyParts.includes(part)) setBodyParts(bodyParts.filter(p => p !== part));
    else setBodyParts([...bodyParts, part]);
  };
  const fillFor = (svgPart) => {
    if (bodyParts.includes(svgPart)) return "var(--color-risk)";
    const mapping = {
      "Head": ["Head", "Cranium", "Facial area", "Eye", "Eye (L)", "Eye (R)", "Ear", "Ear (L)", "Ear (R)", "Teeth", "Entire body", "Multiple locations"],
      "Neck": ["Neck", "Entire body", "Multiple locations"],
      "Torso": ["Chest", "Ribcage and Ribs", "Pelvis or abdomen", "Hip", "Hip (L)", "Hip (R)", "Shoulder", "Entire body", "Multiple locations"],
      "Back": ["Back incl. spine", "Entire body", "Multiple locations"],
      "Arm (L)": ["Shoulder (L)", "Arm, Elbow (L)", "Hand (L)", "Finger(s) (L)", "Wrist (L)", "Arm, Elbow", "Hand", "Entire body", "Multiple locations"],
      "Arm (R)": ["Shoulder (R)", "Arm, Elbow (R)", "Hand (R)", "Finger(s) (R)", "Wrist (R)", "Entire body", "Multiple locations"],
      "Leg (L)": ["Legs, Knee (L)", "Foot (L)", "Toe(s) (L)", "Ankle (L)", "Legs, Knee", "Foot", "Entire body", "Multiple locations"],
      "Leg (R)": ["Legs, Knee (R)", "Foot (R)", "Toe(s) (R)", "Ankle (R)", "Entire body", "Multiple locations"]
    };
    const relevantOptions = mapping[svgPart] || [];
    if (bodyParts.some(bp => relevantOptions.includes(bp))) return "var(--color-risk)";
    return "#e2e8f0";
  };

  // Helper functions for Investigation arrays
  const addInvTeamMember = () => {
    setInvTeam([...invTeam, { name: "", role: "", company: "" }]);
    if (invErrors.invTeam) setInvErrors(prev => ({ ...prev, invTeam: null }));
    setTimeout(() => document.getElementById(`invTeam-name-${invTeam.length}`)?.focus(), 10);
  };
  const updateInvTeamMember = (idx, field, val) => {
    const newTeam = [...invTeam];
    newTeam[idx][field] = val;
    setInvTeam(newTeam);
  };
  const removeInvTeamMember = (idx) => {
    setInvTeam(invTeam.filter((_, i) => i !== idx));
    setInvErrors(prev => {
      const updated = { ...prev };
      delete updated[`inv_team_${idx}_name`];
      delete updated[`inv_team_${idx}_role`];
      delete updated[`inv_team_${idx}_company`];
      return updated;
    });
  };

  const addInvWitness = () => {
    setInvWitnesses([...invWitnesses, { name: "", badge: "", employer: "", occupation: "", desc: "" }]);
    setTimeout(() => document.getElementById(`invWitness-name-${invWitnesses.length}`)?.focus(), 10);
  };
  const updateInvWitness = (idx, field, val) => {
    const newW = [...invWitnesses];
    newW[idx][field] = val;
    setInvWitnesses(newW);
  };
  const removeInvWitness = (idx) => setInvWitnesses(invWitnesses.filter((_, i) => i !== idx));

  const addFishboneCause = (cat) => {
    const text = fishboneInput[cat];
    if (!text) return;
    setFishbone({ ...fishbone, [cat]: [...fishbone[cat], { text, score: null, probable: false }] });
    setFishboneInput({ ...fishboneInput, [cat]: "" });
  };
  const removeFishboneCause = (cat, idx) => {
    const newFb = { ...fishbone };
    newFb[cat] = newFb[cat].filter((_, i) => i !== idx);
    setFishbone(newFb);
  };
  const toggleFishboneProbable = (cat, idx) => {
    const newFb = { ...fishbone };
    newFb[cat][idx].probable = !newFb[cat][idx].probable;
    setFishbone(newFb);
  };
  const setFishboneScore = (cat, idx, score) => {
    const newFb = { ...fishbone };
    newFb[cat][idx].score = newFb[cat][idx].score === score ? null : score;
    setFishbone(newFb);
  };

  const addInvRootCause = () => {
    setInvRootCauses([...invRootCauses, ""]);
    setTimeout(() => document.getElementById(`invRootCause-${invRootCauses.length}`)?.focus(), 10);
  };
  const updateInvRootCause = (idx, val) => {
    const newRC = [...invRootCauses];
    newRC[idx] = val;
    setInvRootCauses(newRC);
  };
  const removeInvRootCause = (idx) => setInvRootCauses(invRootCauses.filter((_, i) => i !== idx));

  const addInvFactor = () => {
    setInvFactors([...invFactors, ""]);
    setTimeout(() => document.getElementById(`invFactor-${invFactors.length}`)?.focus(), 10);
  };
  const updateInvFactor = (idx, val) => {
    const newF = [...invFactors];
    newF[idx] = val;
    setInvFactors(newF);
  };
  const removeInvFactor = (idx) => setInvFactors(invFactors.filter((_, i) => i !== idx));

  const addInvCorrective = () => {
    setInvCorrective([...invCorrective, { desc: "", resp: "", deadline: "", priority: "" }]);
    setTimeout(() => document.getElementById(`invCorrective-desc-${invCorrective.length}`)?.focus(), 10);
  };
  const updateInvCorrective = (idx, field, val) => {
    const newC = [...invCorrective];
    newC[idx][field] = val;
    setInvCorrective(newC);
  };
  const removeInvCorrective = (idx) => setInvCorrective(invCorrective.filter((_, i) => i !== idx));

  // Form arrays from the mockup
  const SEVERITY_RATINGS = ["1 - Insignificant", "2 - Minor", "3 - Moderate", "4 - Critical", "5 - Catastrophic"];
  const TREATMENT_PROVIDED = ["No Treatment", "First Aid", "Medical Treatment", "Restricted Work", "Lost Time"];
  const INCIDENT_CATEGORIES = [
    "Near Miss",
    "No Treatment Injury",
    "First Aid Injury",
    "Medical Treatment Injury",
    "Restricted Work Injury",
    "Lost Time Injury",
    "Permanent Disability",
    "Fatality",
    "Occupational Illness",
    "Environmental Incident",
    "Property Damage",
    "Other"
  ];
  const ACCIDENT_TYPE_CATEGORIES = [
    "Contact with an object or equipment", "Electrocution – electrical injury", "Malfunctioning/Defective tools and equipment",
    "Tool accidents", "Scaffolding accidents", "Asphyxiation – Confined space",
    "Cuts", "Accidents involving cranes and other equipment/Machinery", "Biological",
    "Slip, Trip and fall accidents", "Fire and explosions", "Psychological",
    "Falls from heights", "Exposure to hazardous materials and chemicals", "Extreme Temperature",
    "Falling objects from height", "Noise", "Radiation",
    "Push and pull", "Vibration", "",
    "Transportation accidents", "Ergonomic", ""
  ];
  const INJURY_TYPES = [
    "Abrasion, Laceration", "Drowning or Suffocation", "Acute infection", "Wound",
    "Dislocation of body part", "Animal bite", "Electrical Injury", "Acute exposure",
    "Bruising or Contusion", "Concussion/Compression", "Psychological shock", "Poisoning",
    "Burn or Scald", "Amputation and Crush Injury", "Paralysis", "Hearing loss",
    "Fracture", "Frost bite", "Sprain", "Irradiation",
    "Other"
  ];
  const BODY_PARTS_SSW = [
    "Shoulder", "Shoulder (L)", "Shoulder (R)",
    "Arm, Elbow", "Arm, Elbow (L)", "Arm, Elbow (R)",
    "Hand", "Hand (L)", "Hand (R)",
    "Finger(s)", "Finger(s) (L)", "Finger(s) (R)",
    "Wrist", "Wrist (L)", "Wrist (R)",
    "Eye", "Eye (L)", "Eye (R)",
    "Chest",
    "Hip", "Hip (L)", "Hip (R)",
    "Legs, Knee", "Legs, Knee (L)", "Legs, Knee (R)",
    "Foot", "Foot (L)", "Foot (R)",
    "Toe(s)", "Toe(s) (L)", "Toe(s) (R)",
    "Ankle", "Ankle (L)", "Ankle (R)",
    "Ear", "Ear (L)", "Ear (R)",
    "Ribcage and Ribs",
    "Cranium",
    "Neck",
    "Facial area",
    "Head",
    "Pelvis or abdomen",
    "Back incl. spine",
    "Psychological",
    "Entire body",
    "Multiple locations",
    "Teeth",
    "Other"
  ];

  // In a real application, these stages would be part of the incident object from API.
  const [stages] = useState({
    headsUp: { label: "Heads-Up Notification (1hr)", priority: "CRITICAL", dueLabel: "23/06/2026 15:58" },
    initialReport: { label: "Initial Incident Report (24hr)", priority: "HIGH", dueLabel: "24/06/2026 14:58" },
    investigation: { label: "Incident Investigation Report (7 days)", priority: "STANDARD", dueLabel: "30/06/2026 14:58" }
  });

  if (loading) {
    return (
      <div className="mod-page">
        <div style={{ padding: "60px 32px", textAlign: "center", color: "var(--text-muted)" }}>
          Loading incident details...
        </div>
      </div>
    );
  }

  const incident = rawIncident?.incident || rawIncident;
  const headsUpData = rawIncident?.headsUp || {};
  const initialReportData = rawIncident?.initialReport || {};
  const investigationData = rawIncident?.investigation || {};

  const isNoFurtherInvestigation = Boolean(
    incident?.noFurtherInvestigation ||
    huNoFurtherInvestigation ||
    irNoFurtherInvestigation ||
    headsUpData?.noFurtherInvestigation ||
    initialReportData?.noFurtherInvestigation ||
    rawIncident?.incident?.noFurtherInvestigation ||
    rawIncident?.noFurtherInvestigation
  );

  const incObj = incident || rawIncident?.incident || rawIncident || {};
  const currentStage = String(incObj?.stage || "").toUpperCase();
  const isClosed = currentStage === "CLOSED" || ((incObj?.status === 2 || rawIncident?.status === 2) && Boolean(incObj?.closedBy || rawIncident?.closedBy));

  const reopenHistoryList = Array.isArray(incObj?.reopenLogs)
    ? incObj.reopenLogs
    : Array.isArray(rawIncident?.incident?.reopenLogs)
      ? rawIncident.incident.reopenLogs
      : Array.isArray(rawIncident?.reopenLogs)
        ? rawIncident.reopenLogs
        : [];

  const closureHistoryList = Array.isArray(incObj?.closureHistory)
    ? incObj.closureHistory
    : Array.isArray(rawIncident?.incident?.closureHistory)
      ? rawIncident.incident.closureHistory
      : Array.isArray(rawIncident?.closureHistory)
        ? rawIncident.closureHistory
        : [];

  const isReopened = reopenHistoryList.length > 0;
  const isCurrentlyReopened = isReopened && !isClosed;
  const lastReopenLog = reopenHistoryList.length > 0 ? reopenHistoryList[reopenHistoryList.length - 1] : null;

  const hasInitialReportData = Boolean(
    initialReportSubmitted ||
    initialReportApproved ||
    (initialReportData && (
      (initialReportData.submittedBy && initialReportData.submittedBy !== "User") ||
      initialReportData.signature ||
      initialReportData.submittedTime ||
      initialReportData.injuredPersonName ||
      initialReportData.approvedBy ||
      initialReportData.description ||
      (Array.isArray(initialReportData.immediateActions) && initialReportData.immediateActions.length > 0)
    ))
  );

  const hasInvestigationData = Boolean(
    investigationSubmitted ||
    investigationApproved ||
    (investigationData && (
      (investigationData?.signatures && Array.isArray(investigationData.signatures) && investigationData.signatures.length > 0) ||
      (investigationData?.problemStatement && investigationData.problemStatement.trim().length > 0) ||
      (investigationData?.investigationDetails && investigationData.investigationDetails.trim().length > 0) ||
      (investigationData?.submittedBy && investigationData.submittedBy !== "User" && investigationData.submittedBy !== "Investigator") ||
      investigationData?.reviewedBy ||
      investigationData?.approvedBy
    ))
  );

  // Identify which step was waived (if any)
  const waivedAtStep = (isNoFurtherInvestigation && !hasInitialReportData)
    ? 1
    : (isNoFurtherInvestigation && !hasInvestigationData)
      ? 2
      : null;

  // Identify target step for reopen when closed:
  const targetReopenStep = waivedAtStep === 1 ? 1 : waivedAtStep === 2 ? 2 : 3;

  // When currently reopened, determine which step was reopened:
  const reopenedStep = lastReopenLog?.stageReopenedTo === 'HEADS_UP'
    ? 1
    : lastReopenLog?.stageReopenedTo === 'INITIAL_REPORT'
      ? 2
      : lastReopenLog?.stageReopenedTo === 'INVESTIGATION'
        ? 3
        : targetReopenStep;

  const isReopenedToStep1 = isCurrentlyReopened && reopenedStep === 1;
  const isReopenedToStep2 = isCurrentlyReopened && reopenedStep === 2;
  const isReopenedToStep3 = isCurrentlyReopened && reopenedStep === 3;

  const reopenTs = lastReopenLog?.reopenedTime || lastReopenLog?.timestamp;
  const isHuReapproved = Boolean(headsUpData?.approvedTime && reopenTs && new Date(headsUpData.approvedTime) > new Date(reopenTs));
  const isIrReapproved = Boolean(initialReportData?.approvedTime && reopenTs && new Date(initialReportData.approvedTime) > new Date(reopenTs));
  const isInvReapproved = Boolean(investigationData?.reviewedTime && reopenTs && new Date(investigationData.reviewedTime) > new Date(reopenTs));

  const isHuPendingReview = !headsUpApproved || (isReopenedToStep1 && !isHuReapproved);
  const isIrPendingReview = (!initialReportApproved && initialReportSubmitted) || (isReopenedToStep2 && !isIrReapproved);
  const isInvPendingReview = (!investigationApproved && investigationSubmitted) || (isReopenedToStep3 && !isInvReapproved);

  if (!rawIncident) {
    return (
      <div className="mod-page">
        <div className="mod-card" style={{ padding: "60px 32px", textAlign: "center" }}>
          <p style={{ color: "var(--text-muted)" }}>Incident <strong>{id}</strong> not found.</p>
          {!isPublicReadOnly && (
            <button className="mod-btn-primary im-btn-primary" style={{ marginTop: 16 }} onClick={() => navigate("/incident-management/list")}>← Back to List</button>
          )}
        </div>
      </div>
    );
  }

  const areAllStepsCompleted = Boolean(
    (headsUpApproved && (!isReopenedToStep1 || isHuReapproved)) &&
    ((initialReportApproved && (!isReopenedToStep2 || isIrReapproved)) || (isNoFurtherInvestigation && !hasInitialReportData)) &&
    ((investigationApproved && (!isReopenedToStep3 || isInvReapproved)) || (isNoFurtherInvestigation && !hasInvestigationData))
  );

  const isStep3PendingClosure = !isClosed && (
    (investigationApproved && areAllStepsCompleted) ||
    (isNoFurtherInvestigation && hasInitialReportData && initialReportApproved && (!isReopenedToStep2 || isIrReapproved))
  );

  // Single source of truth for step statuses shared between tabs and timeline
  const getStepStatusInfo = (stepKey) => {
    if (stepKey === "headsUp" || stepKey === 1) {
      if (isReopenedToStep1) {
        if (isHuReapproved) {
          return { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
        }
        return { label: "REOPENED", state: "current", chipClass: "chip-inprogress" };
      }
      const hist = headsUpData?.editHistory || [];
      const lastHist = hist.length > 0 ? hist[hist.length - 1] : null;
      if (lastHist && (lastHist.status === "RETURNED_FOR_REVISION" || String(lastHist.action).toLowerCase().includes("return")) && !headsUpApproved) {
        return { label: "REVISION REQUIRED", state: "revision_required", chipClass: "chip-inprogress" };
      }
      if (headsUpApproved) {
        return { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
      }
      const isSubmitted = Boolean(headsUpData?.submittedBy || headsUpData?.signature || headsUpData?.submittedTime || incident?.id || incident?.caseNumber);
      return isSubmitted
        ? { label: "IN REVIEW", state: "current", chipClass: "chip-inprogress" }
        : { label: "PENDING", state: "pending", chipClass: "chip-upcoming" };
    }

    if (stepKey === "initialReport" || stepKey === 2) {
      if (isReopenedToStep2) {
        if (isIrReapproved) {
          return { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
        }
        return { label: "REOPENED", state: "current", chipClass: "chip-inprogress" };
      }
      const hist = initialReportData?.editHistory || [];
      const lastHist = hist.length > 0 ? hist[hist.length - 1] : null;
      if (lastHist && (lastHist.status === "RETURNED_FOR_REVISION" || String(lastHist.action).toLowerCase().includes("return")) && !initialReportApproved) {
        return { label: "REVISION REQUIRED", state: "revision_required", chipClass: "chip-inprogress" };
      }
      if (isNoFurtherInvestigation && !hasInitialReportData && !isReopenedToStep2) {
        return { label: "WAIVED", state: "waived", chipClass: "chip-waived" };
      }
      if (initialReportApproved || (isClosed && hasInitialReportData)) {
        return { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
      }
      if (hasInitialReportData || initialReportSubmitted) {
        return { label: "IN REVIEW", state: "current", chipClass: "chip-inprogress" };
      }
      return { label: "PENDING", state: "pending", chipClass: "chip-upcoming" };
    }

    if (stepKey === "investigation" || stepKey === 3) {
      if (isReopenedToStep3) {
        if (isInvReapproved) {
          return !isClosed
            ? { label: "PENDING CLOSURE", state: "pending_closure", chipClass: "chip-inprogress" }
            : { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
        }
        return { label: "REOPENED", state: "current", chipClass: "chip-inprogress" };
      }
      const hist = investigationData?.editHistory || [];
      const lastHist = hist.length > 0 ? hist[hist.length - 1] : null;
      if (lastHist && (lastHist.status === "RETURNED_FOR_REVISION" || String(lastHist.action).toLowerCase().includes("return")) && !investigationApproved) {
        return { label: "REVISION REQUIRED", state: "revision_required", chipClass: "chip-inprogress" };
      }
      if (isNoFurtherInvestigation && !hasInvestigationData && !isReopenedToStep3) {
        return { label: "WAIVED", state: "waived", chipClass: "chip-waived" };
      }
      if (isClosed) {
        return { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
      }
      if (investigationApproved) {
        return !isClosed
          ? { label: "PENDING CLOSURE", state: "pending_closure", chipClass: "chip-inprogress" }
          : { label: "COMPLETED", state: "done", chipClass: "chip-approved" };
      }
      if (hasInvestigationData || investigationSubmitted) {
        return { label: "IN REVIEW", state: "current", chipClass: "chip-inprogress" };
      }
      return { label: "PENDING", state: "pending", chipClass: "chip-upcoming" };
    }

    return { label: "PENDING", state: "pending", chipClass: "chip-upcoming" };
  };

  const renderFishboneSvg = () => {
    const W = 1000, H = 450, spineY = 225, spineX1 = 120, spineX2 = 780;
    const topXs = [260, 480, 700];
    const botXs = [260, 480, 700];
    const effectStr = invEffect || "Incident Event";
    const effectLabel = "INCIDENT / EFFECT";

    const wrapSvgLines = (text, maxChars = 20, maxLines = 6) => {
      if (!text) return [];
      const words = String(text).trim().split(/\s+/);
      const lines = [];
      let currentLine = '';

      for (const word of words) {
        if (word.length > maxChars) {
          if (currentLine) {
            lines.push(currentLine);
            currentLine = '';
          }
          let remaining = word;
          while (remaining.length > maxChars) {
            lines.push(remaining.slice(0, maxChars));
            remaining = remaining.slice(maxChars);
          }
          currentLine = remaining;
        } else {
          const testLine = currentLine ? `${currentLine} ${word}` : word;
          if (testLine.length <= maxChars) {
            currentLine = testLine;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        }
      }
      if (currentLine) {
        lines.push(currentLine);
      }

      if (lines.length > maxLines) {
        const kept = lines.slice(0, maxLines);
        if (kept[maxLines - 1].length <= maxChars - 3) {
          kept[maxLines - 1] += '...';
        } else {
          kept[maxLines - 1] = kept[maxLines - 1].slice(0, maxChars - 3) + '...';
        }
        return kept;
      }

      return lines;
    };

    const effectLines = wrapSvgLines(effectStr, 20, 6);
    const lineCount = Math.max(1, effectLines.length);
    const boxW = 190;
    const boxH = Math.max(90, 48 + lineCount * 17);
    const boxX = spineX2 + 25;
    const boxY = spineY - boxH / 2;
    const centerX = boxX + boxW / 2;
    const headerY = boxY + 22;
    const separatorY = boxY + 30;
    const lineHeight = 16;
    const effectFontSize = lineCount > 2 ? 11 : 12;

    const availableTop = separatorY + 14;
    const availableBottom = boxY + boxH - 10;
    const availableHeight = availableBottom - availableTop;
    const totalTextHeight = (lineCount - 1) * lineHeight;
    const startY = availableTop + (availableHeight - totalTextHeight) / 2;

    return (
      <div className="fishbone-wrap" style={{ border: "1px solid var(--border-color)", borderRadius: 12, background: "#f8fafc", padding: "20px", overflowX: "auto", marginTop: 12, position: "relative" }}>
        <svg viewBox={`-150 0 1180 ${H}`} style={{ display: "block", minWidth: 800, width: "100%", height: "auto" }} onMouseLeave={() => setFbTooltip(null)}>
          <defs>
            <marker id="fbArrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#0f172a" />
            </marker>
          </defs>

          {/* Fish Tail */}
          <path d={`M ${spineX1},${spineY} C ${spineX1 - 90},${spineY - 90} ${spineX1 - 110},${spineY - 70} ${spineX1 - 100},${spineY} C ${spineX1 - 110},${spineY + 70} ${spineX1 - 90},${spineY + 90} ${spineX1},${spineY} Z`} fill="#0f172a" />

          {/* Spine */}
          <line x1={spineX1} y1={spineY} x2={spineX2} y2={spineY} stroke="#0f172a" strokeWidth="8" />

          {/* Fish Head */}
          <path d={`M ${spineX2},${spineY} C ${spineX2 + 20},${spineY - 100} ${spineX2 + 120},${spineY - 80} ${spineX2 + 160},${spineY} C ${spineX2 + 120},${spineY + 80} ${spineX2 + 20},${spineY + 100} ${spineX2},${spineY} Z`} fill="#0f172a" />

          {/* Fish Eye */}
          <circle cx={spineX2 + 100} cy={spineY - 30} r="8" fill="#fff" />
          <circle cx={spineX2 + 102} cy={spineY - 30} r="4" fill="#0f172a" />

          {/* Fish Mouth */}
          <path d={`M ${spineX2 + 160},${spineY} Q ${spineX2 + 140},${spineY + 10} ${spineX2 + 150},${spineY + 30} Z`} fill="#f8fafc" />

          {/* Effect Box inside/near Head */}
          <rect
            x={boxX}
            y={boxY}
            width={boxW}
            height={boxH}
            rx="8"
            fill="#fff"
            stroke="#dc2626"
            strokeWidth="4"
            style={{ cursor: "pointer" }}
            onMouseEnter={(e) => setFbTooltip({ text: effectStr, x: e.clientX, y: e.clientY })}
            onMouseMove={(e) => setFbTooltip({ text: effectStr, x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setFbTooltip(null)}
          />
          <text
            x={centerX}
            y={headerY}
            fill="#dc2626"
            fontSize="14"
            fontWeight="800"
            textAnchor="middle"
            style={{ cursor: "pointer" }}
            onMouseEnter={(e) => setFbTooltip({ text: effectStr, x: e.clientX, y: e.clientY })}
            onMouseMove={(e) => setFbTooltip({ text: effectStr, x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setFbTooltip(null)}
          >
            {effectLabel}
          </text>
          <line x1={boxX + 16} y1={separatorY} x2={boxX + boxW - 16} y2={separatorY} stroke="#fecaca" strokeWidth="1.5" />
          {effectLines.map((line, lIdx) => (
            <text
              key={lIdx}
              x={centerX}
              y={startY + lIdx * lineHeight}
              fill="#0f172a"
              fontSize={effectFontSize}
              fontWeight="700"
              textAnchor="middle"
              style={{ cursor: "pointer" }}
              onMouseEnter={(e) => setFbTooltip({ text: effectStr, x: e.clientX, y: e.clientY })}
              onMouseMove={(e) => setFbTooltip({ text: effectStr, x: e.clientX, y: e.clientY })}
              onMouseLeave={() => setFbTooltip(null)}
            >
              {line}
            </text>
          ))}

          {FISHBONE_CATS.map((cat, c) => {
            const isTop = c < 3;
            const baseX = isTop ? topXs[c] : botXs[c - 3];
            const endX = baseX - 110;
            const endY = isTop ? (spineY - 150) : (spineY + 150);

            // Category Box at the end of bone
            const boxW = 190;
            const boxH = 40;
            const boxX = endX - boxW / 2;
            const boxY = isTop ? endY - boxH : endY;

            const arr = fishbone[cat.key] || [];

            return (
              <g key={cat.key}>
                {/* Diagonal Bone pointing to spine */}
                <line x1={endX} y1={endY} x2={baseX} y2={spineY} stroke="#0f172a" strokeWidth="4" markerEnd="url(#fbArrow)" />

                {/* Category Box */}
                <rect x={boxX} y={boxY} width={boxW} height={boxH} rx="8" fill="#0f172a" />
                <text x={endX} y={boxY + 24} fill="#fff" fontSize="14" fontWeight="800" textAnchor="middle" letterSpacing="0.5px">{cat.label}</text>

                {/* Causes along the bone */}
                {arr.slice(0, 5).map((cause, i) => {
                  const t = (i + 1) / 6; // evenly space up to 5 causes
                  const tx = endX + (baseX - endX) * t;
                  const ty = endY + (spineY - endY) * t;
                  const sc = cause.score ? FISHBONE_SCORE_CONFIG[cause.score] : null;
                  const tooltipText = `${cause.text}${sc ? ` (Score: ${cause.score} · ${sc.label})` : ''}${cause.probable ? ' [Selected for 5 Whys]' : ''}`;

                  // Tick mark (horizontal line pointing to the cause)
                  const tickLen = 70;
                  const tickX1 = tx;
                  const tickX2 = tx - tickLen; // pointing left

                  return (
                    <g key={i} style={{ cursor: "pointer" }}
                      onMouseEnter={(e) => setFbTooltip({ text: tooltipText, x: e.clientX, y: e.clientY })}
                      onMouseMove={(e) => setFbTooltip({ text: tooltipText, x: e.clientX, y: e.clientY })}
                      onMouseLeave={() => setFbTooltip(null)}
                    >
                      <line x1={tx} y1={ty} x2={tickX2} y2={ty} stroke="#0f172a" strokeWidth="2.5" />
                      <text x={tickX2 - 6} y={ty + 4} fill="#1e293b" fontSize="12" fontWeight="600" textAnchor="end">
                        {cause.text.length > 15 ? cause.text.substring(0, 15) + '...' : cause.text}
                      </text>
                      {/* Connection node on bone */}
                      {sc ? (
                        <g>
                          <circle cx={tx} cy={ty} r="8.5" fill={sc.bg} stroke={sc.border} strokeWidth="1.5" />
                          <text x={tx} y={ty + 3.5} fill={sc.color} fontSize="9" fontWeight="800" textAnchor="middle">
                            {cause.score}
                          </text>
                        </g>
                      ) : (
                        <circle cx={tx} cy={ty} r="3.5" fill="#0f172a" />
                      )}
                      {cause.probable && (
                        <circle cx={tx} cy={ty} r={sc ? "12" : "8"} fill="none" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="4,2" />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        {fbTooltip && (
          <div style={{
            position: 'fixed',
            left: fbTooltip.x + 15,
            top: fbTooltip.y + 15,
            background: '#ffffff',
            color: '#1e293b',
            padding: '8px 12px',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 500,
            maxWidth: '300px',
            wordWrap: 'break-word',
            zIndex: 99999,
            pointerEvents: 'none',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            border: '1px solid #cbd5e1'
          }}>
            {fbTooltip.text}
          </div>
        )}
      </div>
    );
  };

  const getProbableCauses = () => {
    const probable = [];
    FISHBONE_CATS.forEach(cat => {
      (fishbone[cat.key] || []).forEach((c, i) => {
        if (c.probable) probable.push({ id: `${cat.key}-${i}`, cat: cat.key, ...c });
      });
    });
    return probable;
  };

  const getDeadlines = () => {
    const incDateStr = huDate || incident?.incidentDate || incident?.date || "";
    const incTimeStr = huTime || incident?.incidentTime || incident?.time || "00:00";
    const createdStr = incident?.createdAt || rawIncident?.createdAt || incident?.createdTime || rawIncident?.createdTime;
    let baseDate = null;

    if (createdStr) {
      baseDate = parseUTCToDate(createdStr) || new Date(createdStr);
    } else if (incDateStr) {
      baseDate = parseCopenhagenDateTime(incDateStr, incTimeStr) || new Date(`${incDateStr}T${incTimeStr}:00`);
    }

    if (baseDate && !isNaN(baseDate.getTime())) {
      const dHu = incident?.slaHeadsUpDue
        ? (parseUTCToDate(incident.slaHeadsUpDue) || new Date(incident.slaHeadsUpDue))
        : new Date(baseDate.getTime() + 1 * 60 * 60 * 1000);
      const dIr = incident?.slaInitialDue
        ? (parseUTCToDate(incident.slaInitialDue) || new Date(incident.slaInitialDue))
        : new Date(baseDate.getTime() + 24 * 60 * 60 * 1000);
      const dInv = incident?.slaInvestigationDue
        ? (parseUTCToDate(incident.slaInvestigationDue) || new Date(incident.slaInvestigationDue))
        : new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000);

      const formatDt = (d) => {
        if (!d || isNaN(d.getTime())) return "-";
        return d.toLocaleString("en-GB", {
          timeZone: "Europe/Copenhagen",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false
        }).replace(",", "");
      };

      return {
        baseDate,
        dHu,
        dIr,
        dInv,
        huDeadline: formatDt(dHu),
        irDeadline: formatDt(dIr),
        invDeadline: formatDt(dInv),
        formatDt
      };
    }

    return {
      baseDate: null,
      dHu: null,
      dIr: null,
      dInv: null,
      huDeadline: "-",
      irDeadline: "-",
      invDeadline: "-",
      formatDt: () => "-"
    };
  };

  const renderTimeline = () => {
    const { huDeadline, irDeadline, invDeadline } = getDeadlines();

    const huStatus = getStepStatusInfo("headsUp");
    const irStatus = getStepStatusInfo("initialReport");
    const invStatus = getStepStatusInfo("investigation");

    const huIsLate = Boolean(headsUpData?.lateSubmissionReason);
    const irIsLate = Boolean(initialReportData?.lateSubmissionReason);
    const invIsLate = Boolean(investigationData?.lateSubmissionReason);

    const s = [
      { key: "headsUp", num: 1, st: stages.headsUp, state: huStatus.state, statusLabel: huStatus.label, dueLabel: huDeadline, isLate: huIsLate },
      { key: "initialReport", num: 2, st: stages.initialReport, state: irStatus.state, statusLabel: irStatus.label, dueLabel: irDeadline, isLate: irIsLate },
      { key: "investigation", num: 3, st: stages.investigation, state: invStatus.state, statusLabel: invStatus.label, dueLabel: invDeadline, isLate: invIsLate }
    ];

    return (
      <div style={{ marginBottom: 28 }}>
        <div className="section-title" style={{ marginTop: 8, marginBottom: 16, fontSize: "16px", fontWeight: 700 }}>Investigation Timeline</div>
        <div className="inv-timeline">
          {s.map((stg, i) => {
            const isCompleted = stg.state === "done";
            const isPendingClosure = stg.state === "pending_closure";
            const isWaived = stg.state === "waived";
            const isInProgress = stg.state === "current" || stg.state === "revision_required";
            const isPending = stg.state === "pending";

            return (
              <div
                key={stg.key}
                className={`inv-stage state-${stg.state}`}
                style={{
                  display: "flex",
                  gap: "18px",
                  paddingBottom: i === s.length - 1 ? "0" : "20px",
                  position: "relative"
                }}
              >
                {/* Left Step Indicator */}
                <div className="inv-marker" style={{ position: "relative", flexShrink: 0, width: "36px", display: "flex", justifyContent: "center" }}>
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "14px",
                      fontWeight: 800,
                      zIndex: 2,
                      background: isCompleted ? "#10b981" : isWaived ? "#64748b" : isPendingClosure ? "#ea580c" : isInProgress ? "#e11d48" : "#ffffff",
                      color: isCompleted || isWaived || isPendingClosure || isInProgress ? "#ffffff" : "#94a3b8",
                      border: isPending ? "2px dashed #cbd5e1" : isWaived ? "2px solid #475569" : "none",
                      boxShadow: isPendingClosure ? "0 0 0 5px rgba(234, 88, 12, 0.2)" : isInProgress ? "0 0 0 5px rgba(225, 29, 72, 0.2)" : isCompleted ? "0 2px 6px rgba(16, 185, 129, 0.25)" : isWaived ? "0 2px 6px rgba(100, 116, 139, 0.25)" : "none"
                    }}
                  >
                    {isCompleted || isPendingClosure ? (
                      <CheckIcon />
                    ) : isWaived ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" title="Waived / Exempt">
                        <circle cx="12" cy="12" r="9" />
                        <line x1="5.7" y1="5.7" x2="18.3" y2="18.3" />
                      </svg>
                    ) : (
                      stg.num
                    )}
                  </div>
                  {i < s.length - 1 && (
                    <div
                      style={{
                        position: "absolute",
                        top: "36px",
                        bottom: "-20px",
                        left: "50%",
                        width: isWaived ? "2px" : "3px",
                        marginLeft: isWaived ? "-1px" : "-1.5px",
                        background: isCompleted ? "#10b981" : isWaived ? "repeating-linear-gradient(to bottom, #94a3b8 0px, #94a3b8 5px, transparent 5px, transparent 9px)" : isPendingClosure ? "#ea580c" : "#e2e8f0",
                        zIndex: 1
                      }}
                    />
                  )}
                </div>

                {/* Card Body */}
                <div
                  style={{
                    flex: 1,
                    background: isCompleted ? "#eefbf4" : isWaived ? "#f8fafc" : isPendingClosure ? "#fff7ed" : isInProgress ? "#fef2f2" : "#ffffff",
                    border: `1px ${isWaived ? "dashed" : "solid"} ${isCompleted ? "#d1fae5" : isWaived ? "#cbd5e1" : isPendingClosure ? "#fed7aa" : isInProgress ? "#fee2e2" : "#e2e8f0"}`,
                    borderLeft: `4px solid ${isCompleted ? "#10b981" : isWaived ? "#64748b" : isPendingClosure ? "#ea580c" : isInProgress ? "#ef4444" : "#cbd5e1"}`,
                    borderRadius: "8px",
                    padding: "16px 20px",
                    boxShadow: isWaived ? "none" : "0 1px 3px rgba(0,0,0,0.03)",
                    transition: "all 0.2s ease"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "14.5px", fontWeight: 700, color: isWaived ? "#334155" : "#0f172a" }}>{stg.st.label}</span>

                        {/* Status Chip */}
                        {isCompleted ? (
                          <span style={{ background: "#d1fae5", color: "#065f46", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            COMPLETED
                          </span>
                        ) : isWaived ? (
                          <span style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            WAIVED
                          </span>
                        ) : isPendingClosure ? (
                          <span style={{ background: "#ffedd5", color: "#c2410c", border: "1px solid #fdba74", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            PENDING CLOSURE
                          </span>
                        ) : stg.state === "revision_required" ? (
                          <span style={{ background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            REVISION REQUIRED
                          </span>
                        ) : isInProgress ? (
                          <span style={{ background: "#fee2e2", color: "#991b1b", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            {stg.statusLabel || "IN PROGRESS"}
                          </span>
                        ) : (
                          <span style={{ background: "#f1f5f9", color: "#64748b", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            PENDING
                          </span>
                        )}
                        {stg.isLate && (
                          <span style={{ background: "#fee2e2", color: "#991b1b", border: "1px solid #fecdd3", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.03em" }}>
                            LATE
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: "12px", color: "#64748b", marginTop: "6px" }}>
                        Deadline: {stg.dueLabel}
                        {stg.isLate && (
                          <span style={{ marginLeft: "8px", color: "#dc2626", fontWeight: 600 }}>
                            &bull; Submitted past deadline
                          </span>
                        )}
                        {isWaived && (
                          <span style={{ marginLeft: "8px", color: "#94a3b8", fontStyle: "italic", fontWeight: 500 }}>
                            &bull; Waived from investigation workflow
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons: View Form, Edit, Download - ONLY when form is filled */}
                    {(() => {
                      const isFormFilled = (() => {
                        if (stg.key === "headsUp") {
                          return Boolean(headsUpData && (headsUpData.submittedBy || headsUpData.createdTime || headsUpData.signature || headsUpApproved));
                        }
                        if (stg.key === "initialReport") {
                          return Boolean(hasInitialReportData && (initialReportSubmitted || initialReportApproved || (initialReportData && (initialReportData.submittedBy || initialReportData.signature))));
                        }
                        if (stg.key === "investigation") {
                          return Boolean(hasInvestigationData && (investigationSubmitted || investigationApproved || (investigationData && (Array.isArray(investigationData.signatures) && investigationData.signatures.length > 0))));
                        }
                        return false;
                      })();

                      const isFormApproved = (() => {
                        if (stg.key === "headsUp") return headsUpApproved;
                        if (stg.key === "initialReport") return initialReportApproved;
                        if (stg.key === "investigation") return investigationApproved;
                        return false;
                      })();

                      // Non-filled form: do not give any options
                      if (!isFormFilled) return null;

                      return (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          {/* 1. View Form Button (Icon only) */}
                          <button
                            type="button"
                            style={{
                              background: "#ffffff",
                              color: "#1e293b",
                              border: "1px solid #cbd5e1",
                              width: "32px",
                              height: "32px",
                              padding: 0,
                              borderRadius: "6px",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                              boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                              transition: "all 0.15s ease"
                            }}
                            title={`View ${stg.st.label} Form`}
                            onClick={() => {
                              setPdfTargetForm(stg.key);
                              setShowPdfExport(true);
                            }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                              <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                          </button>

                          {/* 2. Edit Button - ONLY when editable (Icon only) */}
                          {(() => {
                            const canEditStage = !isObserverUser() && (
                              (stg.key === "headsUp" && isReopenedToStep1)
                                ? true
                                : (stg.key === "initialReport" && isReopenedToStep2)
                                  ? true
                                  : (stg.key === "investigation" && isReopenedToStep3)
                                    ? true
                                    : !isFormApproved
                            );
                            if (!canEditStage) return null;
                            return (
                              <button
                                type="button"
                                style={{
                                  background: "#ffffff",
                                  color: "#1e293b",
                                  border: "1px solid #cbd5e1",
                                  width: "32px",
                                  height: "32px",
                                  padding: 0,
                                  borderRadius: "6px",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                  boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                                  transition: "all 0.15s ease"
                                }}
                                title={`Edit ${stg.st.label}`}
                                onClick={() => {
                                  if (stg.key === "headsUp") {
                                    setIsEditingHeadsUp(true);
                                    if (!huEditorName) setHuEditorName(getLoggedInUser() || "");
                                  }
                                  if (stg.key === "initialReport") {
                                    setInitialReportStarted(true);
                                    setIsEditingInitialReport(true);
                                    if (!irEditorName) setIrEditorName(getLoggedInUser() || "");
                                  }
                                  if (stg.key === "investigation") {
                                    setInvestigationStarted(true);
                                    setIsEditingInvestigation(true);
                                  }
                                  setActiveTab(stg.key);
                                  setTimeout(() => {
                                    document.getElementById('inc-panels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                  }, 100);
                                }}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                </svg>
                              </button>
                            );
                          })()}

                          {/* 3. Download Button (Icon only) */}
                          <button
                            type="button"
                            style={{
                              background: "#0f172a",
                              color: "#ffffff",
                              border: "1px solid #0f172a",
                              width: "32px",
                              height: "32px",
                              padding: 0,
                              borderRadius: "6px",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: downloadingForm === stg.key ? "wait" : "pointer",
                              boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                              transition: "all 0.15s ease"
                            }}
                            disabled={downloadingForm === stg.key}
                            title={`Download ${stg.st.label} PDF`}
                            onClick={() => handleExportSingleForm(stg.key, stg.st.label)}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                              <polyline points="7 10 12 15 17 10"></polyline>
                              <line x1="12" y1="15" x2="12" y2="3"></line>
                            </svg>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const formatDateTimeObj = (dStr) => {
    return formatToDenmark24HourObj(dStr);
  };


  const getSignatureUrl = (sig) => {
    if (!sig) return null;
    if (sig.startsWith("data:image") || sig.startsWith("blob:")) return sig;
    if (sig.startsWith("http://") || sig.startsWith("https://")) return sig;

    let filename = sig.trim();
    if (filename.includes("/signatures/")) {
      filename = filename.split("/signatures/").pop();
    } else if (filename.includes("/uploads/")) {
      filename = filename.split("/uploads/").pop();
    }
    filename = filename.replace(/^\/+/, "");

    const baseUrl = (import.meta.env?.VITE_API_BASE_URL || 'https://api.beam.safesiteworks.com/development/m3south').replace(/\/+$/, '');
    return `${baseUrl}/signatures/${filename}`;
  };

  const renderSignatureCard = (step, index) => {
    const { user, role, signature, color } = step;
    if (!user) return null;

    const getInitials = (name) => {
      const parts = name.split(" ");
      if (parts.length >= 2) return parts[0][0].toUpperCase() + parts[1][0].toUpperCase();
      return name.substring(0, 2).toUpperCase();
    };
    const initials = getInitials(user);
    const sigUrl = getSignatureUrl(signature);

    return (
      <div key={`sig-${index}`} className="audit-signature-card" style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 16px", background: "var(--bg-card, #fff)", borderRadius: 8, border: "1px solid var(--border-color)", marginBottom: 0, boxShadow: "0 1px 2px rgba(0,0,0,0.05)", flex: "1 1 280px", height: "auto" }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", background: (color || "#3b82f6") + "1a", color: color || "#3b82f6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
          {initials}
        </div>
        <div style={{ flex: 1, borderLeft: "1px solid var(--border-color)", paddingLeft: 16, display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-main)", marginBottom: 2 }}>{user}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{role}</div>
        </div>
      </div>
    );
  };

  const renderAuditCard = (step, index, totalSteps) => {
    const { title, type, user, role, timestamp, color } = step;
    if (!user || !timestamp) return null;
    const { date, time } = formatDateTimeObj(timestamp);
    const isLast = index === totalSteps - 1;
    const stepNumber = String(index + 1).padStart(2, '0');

    return (
      <div key={index} className="audit-timeline-step">
        {/* Connector Line */}
        {!isLast && <div className="audit-timeline-line"></div>}

        {/* Icon Circle */}
        <div className="audit-circle" style={{ background: color }}>
          {type === "APPROVED" ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
          ) : type === "CLOSED" ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          ) : type === "EDITED" ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          ) : type === "SUBMITTED" && title.includes("Investigation") ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          ) : title.includes("Initial") ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
          )}
        </div>

        <div className="audit-card-container">
          <div className="audit-details-card">
            {/* Number */}
            <div className="audit-step-num" style={{ color: color }}>{stepNumber}</div>

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4, flexWrap: "wrap" }}>
                <span className="audit-title" style={{ color: color }}>{title}</span>
                <span className="audit-badge" style={{ background: color + "1a", color: color, border: `1px solid ${color}33` }}>
                  {type === "APPROVED" ? "Marked OK & Signed Off" : type === "EDITED" ? "Updated & Re-submitted" : type === "RETURNED_FOR_REVISION" ? "Returned for Revision" : type === "CLOSED" ? "Incident Closed" : "Submitted"}
                </span>
              </div>
              <div style={{ fontSize: 13, color: "var(--text-main)", marginBottom: 4 }}>
                {type === "APPROVED" ? "Signed by" : type === "EDITED" ? "Updated by" : type === "RETURNED_FOR_REVISION" ? "Returned by" : type === "CLOSED" ? "Closed by" : "Submitted by"} <b>{user}</b> <span style={{ color: "var(--text-muted)" }}>({role})</span>
              </div>
              {step.reason && (
                <div style={{ fontSize: 12, color: type === "RETURNED_FOR_REVISION" ? "#991b1b" : type === "CLOSED" ? "#065f46" : "#92400e", marginBottom: 6, background: type === "RETURNED_FOR_REVISION" ? "#fef2f2" : type === "CLOSED" ? "#ecfdf5" : "#fffbeb", padding: "4px 8px", borderRadius: 4, display: "inline-block", border: type === "RETURNED_FOR_REVISION" ? "1px solid #fecaca" : type === "CLOSED" ? "1px solid #a7f3d0" : "1px solid #fef3c7" }}>
                  <strong>{type === "RETURNED_FOR_REVISION" ? "Reason for Revision:" : type === "CLOSED" ? "Closure Remarks:" : "Changes / Notes:"}</strong> {step.reason}
                </div>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 12, color: "var(--text-muted)", flexWrap: "wrap" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg> {date}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="6" x2="12" y2="12" /><line x1="12" y1="12" x2="16" y2="14" /></svg> {time}</span>
              </div>
            </div>

            {/* Arrow (only if signature card is displayed) */}
            {type !== "CLOSED" && (type !== "REOPENED" || Boolean(step.signature)) && (
              <svg className="audit-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
            )}
          </div>

          {type !== "CLOSED" && (type !== "REOPENED" || Boolean(step.signature)) && renderSignatureCard(step, index)}
        </div>
      </div>
    );
  };

  const huAudit = [];
  if (headsUpData && (headsUpData.submittedBy || headsUpData.signature)) {
    huAudit.push({
      title: "Heads-Up Notification (1hr)", type: "SUBMITTED",
      user: headsUpData.submittedBy || incident?.reportedBy || "User", role: headsUpData.submitterRole || "Submitter",
      timestamp: headsUpData.submittedTime || headsUpData.createdTime || incident?.createdTime, signature: headsUpData.signature,
      iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>,
      color: "#3b82f6"
    });
  }
  if (headsUpData?.editHistory && Array.isArray(headsUpData.editHistory)) {
    headsUpData.editHistory.forEach(ed => {
      const isApproved = ed.status === "APPROVED" || (ed.action && String(ed.action).toLowerCase().includes("approve"));
      const isReopened = ed.status === "REOPENED" || (ed.action && String(ed.action).toLowerCase().includes("reopen"));
      const isReturned = ed.status === "RETURNED_FOR_REVISION" || (ed.action && String(ed.action).toLowerCase().includes("return"));
      if (isApproved) {
        huAudit.push({
          title: "Heads-Up Notification (1hr)",
          type: "APPROVED",
          user: ed.approvedBy || "Reviewer",
          role: ed.role || "NNE Peer Reviewer",
          timestamp: ed.timestamp || ed.approvedTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-safe, #10b981)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>,
          color: "var(--color-safe, #10b981)"
        });
      } else if (isReopened) {
        huAudit.push({
          title: "Heads-Up Notification (1hr)",
          type: "REOPENED",
          user: ed.returnedBy || ed.reopenedBy || "Department User",
          role: ed.role || "Department User",
          reason: ed.reason,
          timestamp: ed.timestamp || ed.reopenedTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>,
          color: "#f59e0b"
        });
      } else if (isReturned) {
        huAudit.push({
          title: "Heads-Up Notification (1hr)",
          type: "RETURNED_FOR_REVISION",
          user: ed.returnedBy || "Reviewer",
          role: ed.role || "NNE Peer Reviewer",
          reason: ed.reason,
          timestamp: ed.returnedTime || ed.timestamp,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>,
          color: "#ef4444"
        });
      } else {
        huAudit.push({
          title: "Heads-Up Notification (1hr)",
          type: "EDITED",
          user: ed.editedBy || ed.editorName || "Editor",
          role: ed.role || "Submitter / Editor",
          reason: ed.reason || ed.editReason || ed.changes,
          timestamp: ed.editedTime || ed.timestamp,
          signature: ed.signature,
          color: "#3b82f6"
        });
      }
    });
  }
  const hasHuApprInHist = headsUpData?.editHistory && Array.isArray(headsUpData.editHistory) && headsUpData.editHistory.some(ed => ed.status === "APPROVED");
  if (headsUpApproved && !hasHuApprInHist) {
    huAudit.push({
      title: "Heads-Up Notification (1hr)", type: "APPROVED",
      user: headsUpData?.approvedBy || "Reviewer", role: headsUpData?.approverRole || "NNE Peer Reviewer",
      timestamp: headsUpData?.approvedTime || headsUpData?.updatedTime, signature: headsUpData?.approverSignature || headsUpData?.signature,
      iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-safe, #10b981)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>,
      color: "var(--color-safe, #10b981)"
    });
  }

  const irAudit = [];
  if (initialReportData && (initialReportData.submittedBy || initialReportData.signature || initialReportSubmitted)) {
    irAudit.push({
      title: "Initial Incident Report (24hr)", type: "SUBMITTED",
      user: initialReportData.submittedBy || irSubmittedBy || incident?.reporterName || incident?.reportedBy || "User", role: initialReportData.submitterRole || "Reporter",
      timestamp: initialReportData.submittedTime || initialReportData.createdTime || initialReportData.createdAt || initialReportData.updatedTime || incident?.updatedTime, signature: initialReportData.signature || irSubSignature,
      iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#eab308" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>,
      color: "#eab308"
    });
  }
  if (initialReportData?.editHistory && Array.isArray(initialReportData.editHistory)) {
    initialReportData.editHistory.forEach(ed => {
      const isApproved = ed.status === "APPROVED" || (ed.action && String(ed.action).toLowerCase().includes("approve"));
      const isReopened = ed.status === "REOPENED" || (ed.action && String(ed.action).toLowerCase().includes("reopen"));
      const isReturned = ed.status === "RETURNED_FOR_REVISION" || (ed.action && String(ed.action).toLowerCase().includes("return"));
      if (isApproved) {
        irAudit.push({
          title: "Initial Incident Report (24hr)",
          type: "APPROVED",
          user: ed.approvedBy || "Reviewer",
          role: ed.role || "Customer Approver",
          timestamp: ed.timestamp || ed.approvedTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>,
          color: "#8b5cf6"
        });
      } else if (isReopened) {
        irAudit.push({
          title: "Initial Incident Report (24hr)",
          type: "REOPENED",
          user: ed.returnedBy || ed.reopenedBy || "Department User",
          role: ed.role || "Department User",
          reason: ed.reason,
          timestamp: ed.timestamp || ed.reopenedTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>,
          color: "#f59e0b"
        });
      } else if (isReturned) {
        irAudit.push({
          title: "Initial Incident Report (24hr)",
          type: "RETURNED_FOR_REVISION",
          user: ed.returnedBy || "Reviewer",
          role: ed.role || "Customer Approver",
          reason: ed.reason,
          timestamp: ed.returnedTime || ed.timestamp,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>,
          color: "#ef4444"
        });
      } else {
        irAudit.push({
          title: "Initial Incident Report (24hr)",
          type: "EDITED",
          user: ed.editedBy || ed.editorName || "Editor",
          role: ed.role || "Reporter / Editor",
          reason: ed.reason || ed.editReason || ed.changes,
          timestamp: ed.editedTime || ed.timestamp,
          signature: ed.signature,
          color: "#f59e0b"
        });
      }
    });
  }
  const hasIrApprInHist = initialReportData?.editHistory && Array.isArray(initialReportData.editHistory) && initialReportData.editHistory.some(ed => ed.status === "APPROVED");
  if (initialReportApproved && !hasIrApprInHist) {
    const apprName = initialReportData?.approvedBy || initialReportData?.approverRole || "Reviewer";
    irAudit.push({
      title: "Initial Incident Report (24hr)", type: "APPROVED",
      user: apprName, role: initialReportData?.approverRole || "Customer Approver",
      timestamp: initialReportData?.approvedTime || initialReportData?.updatedTime, signature: initialReportData?.approverSignature || initialReportData?.signature,
      iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>,
      color: "#8b5cf6"
    });
  }

  const invAudit = [];
  if (investigationData && investigationData.signatures && Array.isArray(investigationData.signatures) && investigationData.signatures.length > 0) {
    investigationData.signatures.forEach((sigObj, idx) => {
      if (sigObj && (sigObj.name || sigObj.signature)) {
        invAudit.push({
          title: `Incident Investigation Report ${investigationData.signatures.length > 1 ? `Signature #${idx + 1}` : "(7 days)"}`,
          type: "SUBMITTED",
          user: sigObj.name || invInvName || incident?.investigatorName || "User",
          role: sigObj.role || "Site HSE Investigator",
          timestamp: sigObj.date || investigationData.submittedTime || investigationData.completedTime || investigationData.updatedTime || incident?.updatedTime,
          signature: sigObj.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ec4899" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>,
          color: "#ec4899"
        });
      }
    });
  } else if (investigationData && (investigationSubmitted || investigationData.submittedBy || invInvSignature)) {
    invAudit.push({
      title: "Incident Investigation Report (7 days)", type: "SUBMITTED",
      user: invInvName || investigationData.submittedBy || incident?.investigatorName || "User",
      role: invInvRole || "HSE Investigator",
      timestamp: invInvDate || investigationData.submittedTime || investigationData.createdTime || incident?.updatedTime,
      signature: invInvSignature || investigationData.signature,
      iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ec4899" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>,
      color: "#ec4899"
    });
  }
  if (investigationData?.editHistory && Array.isArray(investigationData.editHistory)) {
    investigationData.editHistory.forEach(ed => {
      const isApproved = ed.status === "APPROVED" || (ed.action && String(ed.action).toLowerCase().includes("approve")) || (ed.action && String(ed.action).toLowerCase().includes("sign"));
      const isReopen = ed.status === "REOPENED" || (ed.action && String(ed.action).toLowerCase().includes("reopen"));
      const isReturned = ed.status === "RETURNED_FOR_REVISION" || (ed.action && String(ed.action).toLowerCase().includes("return"));
      const eventTime = ed.timestamp || ed.returnedTime || ed.editedTime || ed.approvedTime;
      if (isApproved) {
        invAudit.push({
          title: "Incident Investigation Report (7 days)",
          type: "APPROVED",
          user: ed.reviewedBy || ed.approvedBy || "Reviewer",
          role: ed.role || "Site HSE Lead Reviewer",
          timestamp: eventTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#14b8a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>,
          color: "#14b8a6"
        });
      } else if (isReopen) {
        invAudit.push({
          title: "Incident Investigation Report (7 days)",
          type: "REOPENED",
          user: ed.returnedBy || ed.reopenedBy || "Department User",
          role: ed.role || "Department User",
          reason: ed.reason,
          timestamp: ed.timestamp || ed.reopenedTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>,
          color: "#f59e0b"
        });
      } else if (isReturned) {
        invAudit.push({
          title: "Incident Investigation Report (7 days)",
          type: "RETURNED_FOR_REVISION",
          user: ed.returnedBy || "User",
          role: ed.role || "Site HSE Lead Reviewer",
          reason: ed.reason || ed.editReason || ed.changes,
          timestamp: eventTime,
          signature: ed.signature,
          iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>,
          color: "#ef4444"
        });
      } else {
        invAudit.push({
          title: "Incident Investigation Report (7 days)",
          type: "EDITED",
          user: ed.editedBy || ed.editorName || "User",
          role: ed.role || "Investigator / Editor",
          reason: ed.reason || ed.editReason || ed.changes,
          timestamp: eventTime,
          signature: ed.signature,
          color: "#f59e0b"
        });
      }
    });
  }
  const hasInvApprInHist = investigationData?.editHistory && Array.isArray(investigationData.editHistory) && investigationData.editHistory.some(ed => ed.status === "APPROVED");
  if (investigationApproved && !hasInvApprInHist) {
    invAudit.push({
      title: "Incident Investigation Report (7 days)", type: "APPROVED",
      user: investigationData?.reviewedBy || "Reviewer", role: investigationData?.reviewerRole || "Leader",
      timestamp: investigationData?.reviewedTime || investigationData?.updatedTime, signature: investigationData?.reviewerSignature || investigationData?.signature,
      iconSvg: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#14b8a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>,
      color: "#14b8a6"
    });
  }

  const closureAuditSteps = (closureHistoryList.length > 0
    ? closureHistoryList
    : (incident.closedBy || incident.closedTime)
      ? [{
        closedBy: incident.closedBy,
        closedTime: incident.closedTime || incident.updatedTime,
        closureComments: incident.closureComments,
        cycle: 1
      }]
      : []
  ).map((c, idx) => ({
    title: idx > 0 ? `Incident Closed (Post-Reopen Cycle ${idx + 1})` : "Incident Closed",
    type: "CLOSED",
    user: c.closedBy || "Site HSE Lead / Admin",
    role: "Incident Closer",
    reason: c.closureComments || "Official incident closure",
    timestamp: c.closedTime || c.timestamp || incident.updatedTime,
    signature: undefined,
    iconSvg: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      </svg>
    ),
    color: "#059669"
  }));

  const reopenAuditSteps = reopenHistoryList.map((r, idx) => ({
    title: idx > 0 ? `Incident Reopened (#${idx + 1})` : "Incident Reopened",
    type: "REOPENED",
    user: r.reopenedBy || "Department User",
    role: r.role || "Department HSE User",
    reason: r.reason,
    timestamp: r.reopenedTime || r.timestamp,
    signature: r.signature,
    iconSvg: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="1 4 1 10 7 10"></polyline>
        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
      </svg>
    ),
    color: "#d97706"
  }));

  const allAuditSteps = [...huAudit, ...irAudit, ...invAudit, ...reopenAuditSteps, ...closureAuditSteps].sort((a, b) => {
    const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return tA - tB;
  });

  return (
    <div className="mod-page">
      <style>{`
        .success-styled:not(:focus) {
          border-color: #22c55e !important;
          color: #16a34a !important;
        }
      `}</style>

      {/* ── Print-only Header ── */}
      <div className="print-only-header">
        {(incident.stage === "CLOSED" || incident.status === "Closed" || incident.pipeline === "Closed" || incident.stage === "Closed" || isClosed) && (
          <div style={{ textAlign: "right", fontSize: "14px", fontWeight: "bold", marginBottom: "16px", color: "#333" }}>
            Completed Date: {formatToDenmark24Hour(incident.closedTime || incident.updatedTime || new Date())}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #e2e8f0", paddingBottom: "24px", marginBottom: "32px" }}>
          <img src={novoLogo} alt="Novo Nordisk" style={{ height: "60px", objectFit: "contain" }} />
          <img src={nneLogo} alt="NNE" style={{ height: "40px", objectFit: "contain" }} />
        </div>
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <h1 style={{ fontSize: "28px", margin: "0 0 12px 0", color: "#1e293b" }}>Incident Report {incident.caseNumber || incident.id}</h1>
          <h2 style={{ fontSize: "18px", margin: "0", color: "#64748b", fontWeight: "normal" }}>{incident.title || "—"}</h2>
        </div>
      </div>
      {/* ── End Print-only Header ── */}

      {!isPublicReadOnly && (
        <div className="hide-on-print" style={{ marginBottom: "16px", display: "flex", justifyContent: "flex-end" }}>
          <button onClick={() => navigate("/incident-management/list")} style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: "6px", padding: "8px 16px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--text-main)", fontWeight: 600, fontSize: "13px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            Back to Incidents List
          </button>
        </div>
      )}

      <DraftPublishBanner
        status={incident.stage}
        ownerUserId={incident.reporterId ?? rawIncident?.headsUp?.submittedById}
        moduleLabel="Incident Heads-Up"
        targetStatusLabel="HEADS_UP"
        onPublish={async () => {
          await publishHeadsUpDraft(incident.id);
          const fresh = await getIncidentById(id);
          setRawIncident(fresh?.data || fresh);
        }}
      />

      <div className="inc-head" style={{ background: "var(--bg-card, #fff)", padding: "24px", borderRadius: "12px", border: "1px solid var(--border-color)", boxShadow: "0 4px 12px rgba(0,0,0,0.03)", marginBottom: "32px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "20px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-muted)", background: "var(--bg-dark)", padding: "4px 10px", borderRadius: "6px", border: "1px solid var(--border-color)" }}>{incident.caseNumber || incident.id}</span>
          </div>
          <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text-main)", marginBottom: "12px", letterSpacing: "-0.5px" }}>{incident.title || incident.categories?.[0] || incident.caseNumber}</div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "14px", color: "var(--text-muted)", fontWeight: 500 }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              {incident.buildingName ? `${incident.buildingName}${incident.floorLevel ? ' - ' + incident.floorLevel : ''}` : (incident.location || "—")}
            </span>
            <span style={{ color: "var(--border-color)" }}>|</span>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>
              {incident.origin || incident.type || "—"}
            </span>
          </div>
        </div>
        <div className="inc-head-actions hide-on-print" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button
            className="mod-btn-outline"
            onClick={handleExportPdf}
            disabled={downloadingPdf}
            style={{ fontSize: "13px", padding: "8px 16px", borderRadius: "8px", fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
            {downloadingPdf ? pdfDownloadLabel : "Export PDF"}
          </button>


          {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
            <button
              className="mod-btn-primary"
              onClick={() => {
                setReopenReason("");
                setReopenError("");
                setReopenSignature(false);
                setShowReopenModal(true);
              }}
              style={{
                fontSize: "13px",
                padding: "8px 16px",
                borderRadius: "8px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "linear-gradient(135deg, #d97706 0%, #b45309 100%)",
                border: "none",
                color: "#ffffff",
                boxShadow: "0 2px 6px rgba(217, 119, 6, 0.25)"
              }}
              title={
                targetReopenStep === 1
                  ? "Reopen incident to Step 1 (Heads-Up Notification)"
                  : targetReopenStep === 2
                    ? "Reopen incident to Step 2 (Initial Incident Report)"
                    : "Reopen incident to Step 3 for investigation & corrective actions"
              }
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10"></polyline>
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
              </svg>
              Reopen Incident
            </button>
          )}

          {isAdminUser() && (
            <button
              className="mod-btn-outline"
              disabled={isDeletingIncident}
              onClick={() => setShowDeleteModal(true)}
              style={{
                fontSize: "13px",
                padding: "8px 16px",
                borderRadius: "8px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#E32B50",
                borderColor: "#E32B50",
                background: "rgba(227,43,80,0.06)",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
              Delete Incident
            </button>
          )}
        </div>
      </div>

      {/* Banner above Timeline: No Further Investigation Required */}
      {(incident.noFurtherInvestigation || huNoFurtherInvestigation || irNoFurtherInvestigation || headsUpData?.noFurtherInvestigation || initialReportData?.noFurtherInvestigation) && (
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "14px 20px",
          marginBottom: "20px",
          borderRadius: "10px",
          background: "linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(5, 150, 105, 0.06) 100%)",
          border: "1.5px solid rgba(16, 185, 129, 0.35)",
          boxShadow: "0 2px 8px rgba(16, 185, 129, 0.08)",
          flexWrap: "wrap"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#10b981", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 13 4 4L19 7" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 800, color: "#065f46" }}>
                No Further Investigation Required: YES
              </div>
              <div style={{ fontSize: "12.5px", color: "#047857", marginTop: "2px" }}>
                This incident is marked as not requiring Stage 3 detailed investigation. It can be closed directly after stage sign-off & approval.
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ background: "#059669", color: "#ffffff", padding: "4px 12px", borderRadius: "999px", fontSize: "11px", fontWeight: 700, letterSpacing: "0.03em" }}>
              INVESTIGATION WAIVED
            </span>
          </div>
        </div>
      )}

      {renderTimeline()}

      {/* Tabs */}
      <div className="inc-tabs">
        {[
          {
            id: "overview",
            label: "Overview",
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3h7v9H3z" />
                <path d="M14 3h7v5h-7z" />
                <path d="M14 12h7v9h-7z" />
                <path d="M3 16h7v5H3z" />
              </svg>
            )
          },
          {
            id: "headsUp",
            label: "Step 1: Heads-Up (1hr)",
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            ),
            tabBadge: getStepStatusInfo("headsUp").label,
            tabBadgeClass: getStepStatusInfo("headsUp").chipClass
          },
          {
            id: "initialReport",
            label: "Step 2: Initial Report (24hr)",
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            ),
            tabBadge: getStepStatusInfo("initialReport").label,
            tabBadgeClass: getStepStatusInfo("initialReport").chipClass
          },
          {
            id: "investigation",
            label: "Step 3: Investigation Report (7 days)",
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            ),
            tabBadge: getStepStatusInfo("investigation").label,
            tabBadgeClass: getStepStatusInfo("investigation").chipClass
          },
          {
            id: "immediateActions",
            label: "Immediate Actions",
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            ),
            tabBadge: (() => {
              const list = [];
              (huImmActions || []).forEach(a => {
                if (a.action || a.responsible || a.time) list.push(a);
              });
              if (hasInitialReportData) {
                let irActs = rawIncident?.initialReport?.immediateActions || rawIncident?.initial_report?.immediateActions;
                if (typeof irActs === "string") {
                  try { irActs = JSON.parse(irActs); } catch (e) { irActs = []; }
                }
                const irList = Array.isArray(irActs) && irActs.length > 0 ? irActs : (initialReportSubmitted ? immActions : []);
                (irList || []).forEach(a => {
                  const actText = (a.action || a.description || "").trim();
                  if (actText) {
                    const isDup = list.some(ex => (ex.action || ex.description || "").trim().toLowerCase() === actText.toLowerCase() && (ex.time || ex.timeImplemented || "") === (a.time || a.timeImplemented || ""));
                    if (!isDup) list.push(a);
                  }
                });
              }
              return list.length > 0 ? `${list.length}` : undefined;
            })(),
            tabBadgeClass: "chip-approved"
          },
          {
            id: "actions",
            label: "Corrective Actions",
            icon: (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            ),
            tabBadge: (actionsList && actionsList.length > 0) ? `${actionsList.length}` : undefined,
            tabBadgeClass: "chip-approved"
          }
        ].map(t => {
          const isActive = activeTab === t.id;
          const getBadgeStyle = (bText, bClass) => {
            if (isActive) {
              const b = String(bText || "").toUpperCase();
              if (b === "COMPLETED" || bClass === "chip-done" || bClass === "chip-approved" || !isNaN(Number(b))) {
                return { background: "#ffffff", color: "#059669", fontWeight: 800, border: "1px solid rgba(255,255,255,0.9)", boxShadow: "0 2px 6px rgba(0,0,0,0.16)" };
              }
              if (b === "IN REVIEW" || b === "REVISION REQUIRED") {
                return { background: "#ffffff", color: "#b91c1c", fontWeight: 800, border: "1px solid rgba(255,255,255,0.9)", boxShadow: "0 2px 6px rgba(0,0,0,0.16)" };
              }
              return { background: "rgba(255, 255, 255, 0.25)", color: "#ffffff", border: "1px solid rgba(255, 255, 255, 0.4)" };
            }
            const b = String(bText || "").toUpperCase();
            if (b === "COMPLETED" || bClass === "chip-done" || bClass === "chip-approved" || !isNaN(Number(b))) {
              return { background: "#d1fae5", color: "#065f46", border: "1px solid #a7f3d0" };
            }
            if (b === "IN REVIEW") {
              return { background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca" };
            }
            if (b === "REVISION REQUIRED") {
              return { background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d" };
            }
            if (b === "PENDING CLOSURE" || b === "REOPENED") {
              return { background: "#ffedd5", color: "#c2410c", border: "1px solid #fed7aa" };
            }
            if (b === "WAIVED") {
              return { background: "#f1f5f9", color: "#475569", border: "1px solid #cbd5e1" };
            }
            return { background: "#f1f5f9", color: "#64748b", border: "1px solid #cbd5e1" };
          };

          return (
            <button
              key={t.id}
              type="button"
              className={`inc-tab ${isActive ? "active" : ""}`}
              onClick={() => {
                setActiveTab(t.id);
                if (!isContractorUser() && (t.tabBadge === "IN REVIEW" || t.tabBadge === "REVISION REQUIRED" || t.tabBadge === "Pending NNE Review")) {
                  scrollToReviewSection(t.id);
                }
              }}
            >
              {t.icon && <span className="inc-tab-icon">{t.icon}</span>}
              <span className="inc-tab-label">{t.label}</span>
              {t.tabBadge && (
                <span
                  className={`inv-chip ${t.tabBadgeClass}`}
                  style={{
                    marginLeft: "6px",
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "2px 8px",
                    borderRadius: "999px",
                    fontSize: "10.5px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.03em",
                    lineHeight: 1.3,
                    ...getBadgeStyle(t.tabBadge, t.tabBadgeClass),
                    cursor: (!isContractorUser() && (t.tabBadge === "IN REVIEW" || t.tabBadge === "REVISION REQUIRED" || t.tabBadge === "Pending NNE Review")) ? "pointer" : "inherit"
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTab(t.id);
                    if (!isContractorUser()) {
                      scrollToReviewSection(t.id);
                    }
                  }}
                  title={!isContractorUser() && (t.tabBadge === "IN REVIEW" || t.tabBadge === "REVISION REQUIRED") ? "Click to scroll to Review Section" : undefined}
                >
                  {t.tabBadge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div id="inc-panels">
        <div className={`inc-tab-panel ${activeTab === "overview" ? "active" : ""}`}>
          <div className="mod-card">
            <div className="mod-card-header"><span className="mod-card-title">Incident Details</span></div>
            <div className="mod-card-body">
              <dl className="detail-meta" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px 16px" }}>
                {/* Left Column Fields */}
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Incident Code</dt>
                    <dd style={{ fontWeight: 600, fontSize: "14px", color: "var(--text-main)" }}>{incident.caseNumber || incident.id || "—"}</dd>
                  </div>
                  {incident.title && (
                    <div>
                      <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Incident Title</dt>
                      <dd style={{ fontWeight: 600, fontSize: "14px", color: "var(--text-main)" }}>{incident.title}</dd>
                    </div>
                  )}
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Incident Category</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>{incident.categories ? (Array.isArray(incident.categories) ? incident.categories.join(", ") : incident.categories) : incident.category || "—"}</dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Contractor</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                      {(incident.contractorsInvolved || incident.contractor) ? (
                        <>
                          <ContractorLogo
                            logoVal={findContractorLogo(incident.contractorsInvolved || incident.contractor, contractorsList)}
                            name={incident.contractorsInvolved || incident.contractor}
                            size={22}
                          />
                          <span>{incident.contractorsInvolved || incident.contractor}</span>
                        </>
                      ) : "—"}
                    </dd>
                  </div>
                  {incident.subContractor && (
                    <div>
                      <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Sub Contractor</dt>
                      <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>{incident.subContractor}</dd>
                    </div>
                  )}
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Status</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{
                          display: "inline-block",
                          padding: "3px 10px",
                          background: isClosed ? "#ecfdf5" : isCurrentlyReopened ? "#fffbeb" : "var(--bg-card-hover)",
                          color: isClosed ? "#059669" : isCurrentlyReopened ? "#b45309" : "inherit",
                          border: isClosed ? "1px solid #a7f3d0" : isCurrentlyReopened ? "1px solid #fde68a" : "1px solid var(--border-color)",
                          borderRadius: "12px",
                          fontSize: "12px",
                          fontWeight: 700
                        }}>
                          {isClosed ? "Closed" : isCurrentlyReopened ? "Reopened (In Investigation)" : "Open"}
                        </span>
                        {reopenHistoryList.length > 0 && isClosed && (
                          <span style={{ fontSize: "11px", fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "2px 8px", borderRadius: "10px", border: "1px solid #fde68a" }}>
                            Reopened &amp; Closed ({reopenHistoryList.length}x)
                          </span>
                        )}
                        {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
                          <button
                            type="button"
                            className="mod-btn-outline"
                            onClick={() => {
                              setReopenReason("");
                              setReopenError("");
                              setReopenSignature(false);
                              setShowReopenModal(true);
                            }}
                            style={{ fontSize: "11px", padding: "2px 10px", borderRadius: "6px", fontWeight: 700, color: "#d97706", borderColor: "#d97706", cursor: "pointer" }}
                          >
                            Reopen Incident
                          </button>
                        )}
                      </div>
                      {isClosed && (incident.closedTime || incident.updatedTime) && (
                        <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "4px" }}>
                          Closed: {formatToDenmark24Hour(incident.closedTime || incident.updatedTime)}
                        </div>
                      )}
                      {isCurrentlyReopened && reopenHistoryList.length > 0 && (
                        <div style={{ fontSize: "11.5px", color: "#b45309", marginTop: "4px", fontWeight: 500 }}>
                          Reopened: {formatToDenmark24Hour(reopenHistoryList[reopenHistoryList.length - 1].reopenedTime)} by {reopenHistoryList[reopenHistoryList.length - 1].reopenedBy}
                        </div>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Potential Severity</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}><SevPill level={incident.potentialSeverity} /></dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Investigation Level</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                      {incident.investigationLevel ? (
                        <><span style={{ display: "inline-block", padding: "2px 8px", background: "#fef3c7", color: "#d97706", borderRadius: "4px", fontSize: "12px", fontWeight: 600 }}>{incident.investigationLevel}</span> <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>{incident.investigationLevel === "L2" ? "(Fishbone + 5 Whys)" : incident.investigationLevel === "L3" ? "(Root Cause Analysis)" : "(Standard)"}</span></>
                      ) : "—"}
                    </dd>
                  </div>
                  {(incident.safetyCategory || headsUpData?.safetyCategory || initialReportData?.safetyCategory || investigationData?.safetyCategory) && (
                    <div>
                      <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Safety Category &amp; Subcategory</dt>
                      <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>
                        {investigationData?.safetyCategory || initialReportData?.safetyCategory || headsUpData?.safetyCategory || incident.safetyCategory}
                        {(investigationData?.subcategory || initialReportData?.subcategory || headsUpData?.subcategory || incident.subcategory)
                          ? ` — ${investigationData?.subcategory || initialReportData?.subcategory || headsUpData?.subcategory || incident.subcategory}`
                          : ""}
                      </dd>
                    </div>
                  )}
                  {incident.subContractor && (
                    <div>
                      <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Sub Contractor</dt>
                      <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>{incident.subContractor}</dd>
                    </div>
                  )}
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Required Approval</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>Site HSE Lead + Overall PM</dd>
                  </div>
                </div>

                {/* Right Column Fields */}
                <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Date / Time</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>
                      {incident.incidentDate ? new Date(incident.incidentDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : "—"} {incident.incidentTime || ""}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Location</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>{[incident.buildingName, incident.floorLevel, incident.specificLocation].filter(Boolean).join(" - ") || incident.location || "—"}</dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Reporter</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>{headsUpData?.submittedBy || incident.reporterName || incident.reportedBy || incident.createdBy || incident.investigatorName || "Site HSE"}</dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Actual Severity</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}><SevPill level={incident.actualSeverity} /></dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Investigation Team</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>Site HSE, contractor rep, AMO (if injury)</dd>
                  </div>
                  <div>
                    <dt style={{ color: "var(--text-muted)", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: "4px" }}>Description</dt>
                    <dd style={{ fontWeight: 500, fontSize: "14px", color: "var(--text-main)" }}>{headsUpData?.descriptionWhatHappened || headsUpData?.whatHappened || headsUpData?.descriptionConsequence || incident.description || incident.details || "—"}</dd>
                  </div>
                  {headsUpData?.lateSubmissionReason && (
                    <div style={{ gridColumn: "1 / -1", marginTop: 8, padding: "10px 14px", background: "#fff1f2", border: "1px solid #fecdd3", borderLeft: "4px solid #e11d48", borderRadius: "6px" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#9f1239", textTransform: "uppercase", letterSpacing: "0.5px" }}>⚠️ Reason for Late Submission (1-Hour Deadline Exceeded)</div>
                      <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#881337", marginTop: "4px" }}>{headsUpData.lateSubmissionReason}</div>
                    </div>
                  )}
                </div>
              </dl>

              {/* Location Floor Map Snapshot (matching exportable PDF) */}
              {locationMapSrc && (
                <div style={{ marginTop: "20px", border: "1px solid var(--border-color, #cbd5e1)", borderRadius: "8px", overflow: "hidden", background: "var(--bg-card-subtle, #f8fafc)" }}>
                  <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border-color, #cbd5e1)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#ffffff" }}>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block" }}></span>
                      Location Floor Map &bull; {incident.buildingName || huBuildingName || "Building"} {incident.floorLevel || huFloorLevel ? `(${incident.floorLevel || huFloorLevel})` : ""}
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 600 }}>
                      {[incident.buildingName, incident.floorLevel, incident.specificLocation].filter(Boolean).join(" - ") || "Incident Location Layout"}
                    </span>
                  </div>
                  <div style={{ padding: "12px" }}>
                    <a
                      href={locationMapSrc}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => openLocationMapInNewTab(e, locationMapSrc)}
                      style={{ display: "block", textDecoration: "none" }}
                      title="Click to view full image in new tab"
                    >
                      <div style={{ background: "#ffffff", border: "1px solid var(--border-color, #cbd5e1)", borderRadius: "6px", overflow: "hidden", display: "flex", justifyContent: "center" }}>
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
            </div>
          </div>

          {/* Incident Reopen & Closure Lifecycle History */}
          {(reopenHistoryList.length > 0 || closureHistoryList.length > 0 || isClosed) && (
            <div className="mod-card" style={{ marginTop: 24, borderLeft: "4px solid #f59e0b" }}>
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 17, color: "var(--text-main)" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="1 4 1 10 7 10"></polyline>
                      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                    </svg>
                    Incident Reopen &amp; Closure Lifecycle History
                  </span>
                  <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
                    Comprehensive audit logs tracking when and who reopened the incident, reasons provided, and subsequent closure sign-offs.
                  </div>
                </div>
                {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
                  <button
                    className="mod-btn-primary"
                    style={{ background: "linear-gradient(135deg, #d97706 0%, #b45309 100%)", padding: "6px 14px", fontSize: "12.5px", fontWeight: 700 }}
                    onClick={() => {
                      setReopenReason("");
                      setReopenError("");
                      setReopenSignature(false);
                      setShowReopenModal(true);
                    }}
                  >
                    + Reopen Incident
                  </button>
                )}
              </div>
              <div className="mod-card-body" style={{ padding: "16px 20px" }}>
                {isCurrentlyReopened && (
                  <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: 13, display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 18 }}>⚠️</span>
                    <div>
                      <strong>Incident is currently REOPENED.</strong>{" "}
                      {isReopenedToStep1 ? (
                        <>Step 1 (Heads-Up Notification) is unlocked for Department and Admin editing. Subsequent steps remain waived.</>
                      ) : isReopenedToStep2 ? (
                        <>Step 2 (Initial Incident Report) is unlocked for Department and Admin editing. Step 1 remains COMPLETED and Step 3 remains waived.</>
                      ) : (
                        <>Step 3 (Investigation Form) and Corrective Actions are unlocked for Department editing. Step 1 and Step 2 remain COMPLETED.</>
                      )}
                    </div>
                  </div>
                )}
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                    <thead>
                      <tr style={{ background: "var(--bg-dark, #f8fafc)", borderBottom: "1.5px solid var(--border-color)", textAlign: "left", color: "var(--text-muted)" }}>
                        <th style={{ padding: "10px 12px", width: "16%", fontWeight: 700 }}>Stage / Event</th>
                        <th style={{ padding: "10px 12px", width: "22%", fontWeight: 700 }}>Action Performed By</th>
                        <th style={{ padding: "10px 12px", width: "34%", fontWeight: 700 }}>Reason / Closure Remarks</th>
                        <th style={{ padding: "10px 12px", width: "16%", fontWeight: 700 }}>Timestamp</th>
                        <th style={{ padding: "10px 12px", width: "12%", fontWeight: 700 }}>Signature</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const allCombined = [
                          ...reopenHistoryList.map((r, i) => ({
                            type: "REOPENED",
                            badge: "REOPENED",
                            badgeClass: "badge-reopened",
                            badgeBg: "#fef3c7",
                            badgeColor: "#b45309",
                            user: r.reopenedBy || "Department User",
                            role: r.role || "Department HSE User",
                            reason: r.reason || "Reopened for investigation & corrective actions",
                            time: r.reopenedTime || r.timestamp,
                            sig: r.signature,
                            cycle: r.cycle || (i + 1)
                          })),
                          ...(closureHistoryList.length > 0 ? closureHistoryList : (incident.closedBy ? [{
                            closedBy: incident.closedBy,
                            closedTime: incident.closedTime,
                            closureComments: incident.closureComments,
                            cycle: 1
                          }] : [])).map((c, i) => ({
                            type: "CLOSED",
                            badge: i === 0 && reopenHistoryList.length === 0 ? "CLOSED" : `CLOSED (CYCLE ${i + 1})`,
                            badgeClass: "badge-closed",
                            badgeBg: "#ecfdf5",
                            badgeColor: "#059669",
                            user: c.closedBy || "Site HSE Lead / Admin",
                            role: "Incident Closer",
                            reason: c.closureComments || "Official incident closure sign-off",
                            time: c.closedTime || c.timestamp,
                            sig: null,
                            cycle: c.cycle || (i + 1)
                          }))
                        ].sort((a, b) => {
                          const tA = a.time ? new Date(a.time).getTime() : 0;
                          const tB = b.time ? new Date(b.time).getTime() : 0;
                          return tA - tB;
                        });

                        return allCombined.map((ev, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid var(--border-color)", background: idx % 2 === 0 ? "transparent" : "var(--bg-dark, #fafafa)" }}>
                            <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                              <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700, background: ev.badgeBg, color: ev.badgeColor, border: `1px solid ${ev.badgeColor}33` }}>
                                {ev.badge}
                              </span>
                            </td>
                            <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                              <div style={{ fontWeight: 700, color: "var(--text-main)" }}>{ev.user}</div>
                              <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>{ev.role}</div>
                            </td>
                            <td style={{ padding: "10px 12px", verticalAlign: "top", color: "var(--text-main)", lineHeight: 1.5 }}>
                              {ev.reason || "—"}
                            </td>
                            <td style={{ padding: "10px 12px", verticalAlign: "top", color: "var(--text-muted)", fontSize: "12px" }}>
                              {formatToDenmark24Hour(ev.time)}
                            </td>
                            <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                              {ev.type === "REOPENED" ? (
                                ev.sig ? (
                                  <img src={getSignatureUrl(ev.sig) || getAttachmentUrl(ev.sig)} alt="Sig" style={{ height: 28, maxWidth: 100, objectFit: "contain", borderBottom: "1px solid #94a3b8" }} />
                                ) : (
                                  <span style={{ color: "var(--text-muted)", fontSize: "11px", fontStyle: "italic" }}>No signature</span>
                                )
                              ) : (
                                <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>—</span>
                              )}
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Audit Trail & Sign-Off Log */}
          <div className="mod-card" style={{ marginTop: 24 }}>
            <div className="mod-card-header" style={{ paddingBottom: 4, display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "18px", color: "var(--text-main)" }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" />
                </svg>
                Audit Trail & Sign-Off Log
              </span>
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginLeft: 32 }}>Track all sign-offs and approvals in the incident management process.</div>
            </div>
            <div className="mod-card-body" style={{ padding: "20px 16px" }}>
              {allAuditSteps.length > 0 ? (
                <div className="audit-timeline-wrap">
                  {allAuditSteps.map((step, i) => renderAuditCard(step, i, allAuditSteps.length))}
                </div>
              ) : (
                <div style={{ fontSize: 14, color: "var(--text-muted)", fontStyle: "italic", padding: "16px", background: "var(--bg-dark, #f8fafc)", borderRadius: 8, border: "1px dashed var(--border-color)", textAlign: "center" }}>No audit events yet.</div>
              )}
            </div>
          </div>

          {/* Event Log */}
          <div className="mod-card" style={{ marginTop: 24 }}>
            <div className="mod-card-header" style={{ paddingBottom: 16 }}>
              <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "18px", color: "var(--text-main)" }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                  <path d="M9 14h6" /><path d="M9 10h6" /><path d="M9 18h6" />
                </svg>
                Event Log
              </span>
            </div>
            <div className="mod-card-body" style={{ padding: 0 }}>
              {(() => {
                const formatDateTime = (dStr) => {
                  return formatToDenmark24Hour(dStr);
                };

                const allEvents = [];
                // Add all closure events from history
                (closureHistoryList.length > 0 ? closureHistoryList : (incident?.closedBy ? [{
                  closedBy: incident?.closedBy,
                  closedTime: incident?.closedTime || incident?.updatedTime,
                  closureComments: incident?.closureComments
                }] : [])).forEach((c, idx) => {
                  const cTime = c.closedTime || c.timestamp || incident?.updatedTime;
                  allEvents.push({
                    text: idx > 0 ? `Incident closed (Post-reopening cycle ${idx + 1})${c.closureComments ? ` — "${c.closureComments}"` : ''}` : `Incident closed${c.closureComments ? ` — "${c.closureComments}"` : ''}`,
                    user: c.closedBy || "System Admin / Site HSE",
                    rawDate: cTime,
                    date: formatDateTime(cTime)
                  });
                });

                // Add all reopen events from history
                const trackedReopenTimes = new Set();
                reopenHistoryList.forEach((r, idx) => {
                  const rTime = r.reopenedTime || r.timestamp;
                  if (rTime) trackedReopenTimes.add(rTime);
                  allEvents.push({
                    text: `Incident reopened by Department${r.reason ? ` — "${r.reason}"` : ''}`,
                    user: `${r.reopenedBy || 'Department User'}${r.role ? ` (${r.role})` : ''}`,
                    rawDate: rTime,
                    date: formatDateTime(rTime)
                  });
                });

                // Stage 3 Investigation events
                if (investigationApproved) {
                  allEvents.push({
                    text: "Incident Investigation Report marked OK & signed off",
                    user: investigationData.reviewedBy || investigationData.approvedBy || "Reviewer",
                    rawDate: investigationData.reviewedTime || investigationData.approvedTime || investigationData.updatedTime,
                    date: formatDateTime(investigationData.reviewedTime || investigationData.approvedTime || investigationData.updatedTime)
                  });
                }
                if (investigationData?.editHistory && Array.isArray(investigationData.editHistory)) {
                  investigationData.editHistory.forEach(ed => {
                    const eventTime = ed.timestamp || ed.reopenedTime || ed.returnedTime || ed.editedTime || ed.date || ed.time;
                    const isReopen = ed.status === "REOPENED" || (ed.action && String(ed.action).toLowerCase().includes("reopen"));

                    // Skip if already tracked via reopenHistoryList
                    if (isReopen && (trackedReopenTimes.has(eventTime) || trackedReopenTimes.has(ed.timestamp))) {
                      return;
                    }

                    const isReturned = ed.status === "RETURNED_FOR_REVISION" || (ed.action && String(ed.action).toLowerCase().includes("return"));
                    allEvents.push({
                      text: isReopen
                        ? `Incident reopened by Department${ed.reason ? ` — "${ed.reason}"` : ''}`
                        : isReturned
                          ? `Incident Investigation Report returned for revision${ed.reason ? ` — "${ed.reason}"` : ''}`
                          : `Incident Investigation Report edited & re-submitted${ed.reason ? ` — "${ed.reason}"` : ''}`,
                      user: ed.returnedBy || ed.reopenedBy || ed.editedBy || "User",
                      rawDate: eventTime,
                      date: formatDateTime(eventTime)
                    });
                  });
                }
                if (investigationSubmitted || (investigationData && (investigationData.signatures?.length > 0 || investigationData.submittedBy))) {
                  const invSigUser = (investigationData?.signatures && investigationData.signatures[0]?.name) || investigationData?.submittedBy || invInvName || incident?.investigatorName || "Investigator";
                  const invSigRaw = (investigationData?.signatures && investigationData.signatures[0]?.date) || investigationData?.submittedTime || investigationData?.completedTime || investigationData?.updatedTime || incident?.updatedTime;
                  allEvents.push({
                    text: "Incident Investigation Report submitted",
                    user: invSigUser,
                    rawDate: invSigRaw,
                    date: formatDateTime(invSigRaw)
                  });
                }

                // Stage 2 Initial Report events
                if (initialReportApproved) {
                  allEvents.push({
                    text: "Initial Incident Report marked OK & signed off",
                    user: initialReportData.approvedBy || "Reviewer",
                    rawDate: initialReportData.approvedTime || initialReportData.updatedTime,
                    date: formatDateTime(initialReportData.approvedTime || initialReportData.updatedTime)
                  });
                }
                if (initialReportData?.editHistory && Array.isArray(initialReportData.editHistory)) {
                  initialReportData.editHistory.forEach(ed => {
                    const eventTime = ed.timestamp || ed.returnedTime || ed.editedTime || ed.date || ed.time;
                    const isReturned = ed.status === "RETURNED_FOR_REVISION" || (ed.action && String(ed.action).toLowerCase().includes("return"));
                    allEvents.push({
                      text: isReturned
                        ? `Initial Incident Report returned for revision${ed.reason ? ` — "${ed.reason}"` : ''}`
                        : `Initial Incident Report edited & re-submitted${ed.reason ? ` — "${ed.reason}"` : ''}`,
                      user: ed.returnedBy || ed.editedBy || "User",
                      rawDate: eventTime,
                      date: formatDateTime(eventTime)
                    });
                  });
                }
                if (initialReportSubmitted) {
                  const irRawDate = initialReportData.submittedTime || initialReportData.createdTime || initialReportData.createdAt || initialReportData.updatedTime || incident?.updatedTime;
                  allEvents.push({
                    text: "Initial Incident Report submitted",
                    user: initialReportData.submittedBy || irSubmittedBy || incident?.reporterName || incident?.reportedBy || "User",
                    rawDate: irRawDate,
                    date: formatDateTime(irRawDate)
                  });
                }

                // Stage 1 Heads-Up events
                if (headsUpApproved) {
                  allEvents.push({
                    text: "Heads-Up Notification marked OK & approved",
                    user: headsUpData.approvedBy || reviewerName || "Reviewer",
                    rawDate: headsUpData.approvedTime || headsUpData.updatedTime,
                    date: formatDateTime(headsUpData.approvedTime || headsUpData.updatedTime)
                  });
                }
                let hasOfflineOrDraftEntry = false;
                if (headsUpData?.editHistory && Array.isArray(headsUpData.editHistory)) {
                  headsUpData.editHistory.forEach(ed => {
                    const eventTime = ed.timestamp || ed.returnedTime || ed.editedTime || ed.date || ed.time;
                    const isOfflineDraft = ed.action === "OFFLINE_DRAFT_SYNCED" || ed.action === "DRAFT_SAVED" || ed.status === "DRAFT";
                    const isDraftPublish = ed.action === "DRAFT_PUBLISHED";
                    if (isOfflineDraft) hasOfflineOrDraftEntry = true;
                    const isReturned = ed.status === "RETURNED_FOR_REVISION" || (ed.action && String(ed.action).toLowerCase().includes("return"));
                    allEvents.push({
                      text: isOfflineDraft
                        ? (ed.reason || "Added when network was unavailable (offline LocalDB) and synced in DRAFT status")
                        : isDraftPublish
                          ? (ed.reason || "Heads-Up Draft published to HEADS_UP status")
                          : isReturned
                            ? `Heads-Up Notification returned for revision${ed.reason ? ` — "${ed.reason}"` : ''}`
                            : `Heads-Up Notification edited & re-submitted${ed.reason ? ` — "${ed.reason}"` : ''}`,
                      user: ed.returnedBy || ed.editedBy || headsUpData.submittedBy || "User",
                      rawDate: eventTime,
                      date: formatDateTime(eventTime)
                    });
                  });
                }
                if (incident?.syncedFromOffline && !hasOfflineOrDraftEntry) {
                  const offlineSyncTime = incident?.syncedAt || incident?.createdTime;
                  const offlineActor = headsUpData?.submittedBy || incident?.reporterName || incident?.reportedBy || "User";
                  allEvents.push({
                    text: `Added by ${offlineActor} when network was unavailable (offline LocalDB) and synced in DRAFT status`,
                    user: offlineActor,
                    rawDate: offlineSyncTime,
                    date: formatDateTime(offlineSyncTime)
                  });
                }
                if (headsUpData && incident?.stage !== "DRAFT" && (headsUpData.submittedBy || headsUpData.createdTime || incident?.id)) {
                  const huRawDate = incident?.publishedAt || headsUpData.submittedTime || headsUpData.createdTime || headsUpData.createdAt || incident?.createdTime;
                  allEvents.push({
                    text: "Heads-Up Notification submitted",
                    user: headsUpData.submittedBy || incident?.reporterName || incident?.reportedBy || "User",
                    rawDate: huRawDate,
                    date: formatDateTime(huRawDate)
                  });
                }

                // Sort by date descending (newest first)
                allEvents.sort((a, b) => {
                  const tA = a.rawDate ? new Date(a.rawDate).getTime() : 0;
                  const tB = b.rawDate ? new Date(b.rawDate).getTime() : 0;
                  return tB - tA;
                });

                if (allEvents.length === 0) {
                  return <div style={{ padding: 16, color: "var(--text-muted)", fontStyle: "italic", textAlign: "center" }}>No events found.</div>;
                }

                return (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, textAlign: "left", minWidth: "500px" }}>
                      <thead>
                        <tr style={{ background: "var(--bg-dark, #f4f6f8)", borderBottom: "1px solid var(--border-color)", color: "var(--text-main)" }}>
                          <th style={{ padding: "12px 16px", width: 60, fontWeight: 700 }}>#</th>
                          <th style={{ padding: "12px 16px", fontWeight: 700 }}>EVENT</th>
                          <th style={{ padding: "12px 16px", fontWeight: 700 }}>BY</th>
                          <th style={{ padding: "12px 16px", fontWeight: 700 }}>DATE & TIME</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allEvents.map((ev, i) => (
                          <tr key={i} style={{ borderBottom: "1px solid var(--border-color)" }}>
                            <td style={{ padding: "12px 16px" }}>
                              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", borderRadius: 4, fontWeight: 700 }}>{i + 1}</span>
                            </td>
                            <td style={{ padding: "12px 16px", color: "var(--text-main)", fontWeight: 500 }}>{ev.text}</td>
                            <td style={{ padding: "12px 16px", color: "var(--text-muted)" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                                {ev.user}
                              </div>
                            </td>
                            <td style={{ padding: "12px 16px", color: "var(--text-muted)" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                                {ev.date}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
        <div className={`inc-tab-panel ${activeTab === "headsUp" ? "active" : ""}`}>
          {!isObserverUser() && isEditingHeadsUp && (!headsUpApproved || isReopenedToStep1) ? (
            /* ================= EDIT HEADS-UP NOTIFICATION FORM ================= */
            <div className="mod-card mb-4">
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary, #3b82f6)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    Edit: Heads-Up Notification (1hr)
                  </span>
                  <span className="inv-chip chip-draft" style={{ background: "rgba(59, 130, 246, 0.1)", color: "var(--accent-primary, #3b82f6)", borderColor: "rgba(59, 130, 246, 0.3)" }}>
                    Editing Active
                  </span>
                </div>
                <button
                  type="button"
                  className="mod-btn-outline"
                  style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}
                  onClick={() => setIsEditingHeadsUp(false)}
                >
                  Cancel Edit
                </button>
              </div>
              <div className="mod-card-body" style={{ padding: "24px" }}>
                {/* 1. Project & Location Details */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "16px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "12px", fontWeight: 700 }}>1</span>
                  Project Details & Location
                </div>
                <div className="grid-2">
                  <div className="mod-form-group">
                    <label className="mod-form-label">Project Name</label>
                    <input type="text" className="mod-form-input readonly-box" value={huProject} readOnly />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Incident Title / Short Summary</label>
                    <input type="text" className="mod-form-input" placeholder="e.g. Scaffolding pipe drop during dismantling" value={huTitle} onChange={(e) => setHuTitle(e.target.value)} />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>DATE OF INCIDENT / OCCURRENCE (YYYY-MM-DD) <span style={{ color: "#DC2626" }}>*</span></span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setShowHuDateHelp(prev => !prev);
                        }}
                        title={showHuDateHelp ? "Hide date guidance" : "Click to view date guidance"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "transparent",
                          border: "none",
                          color: showHuDateHelp ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: 0,
                          flexShrink: 0,
                          transition: "color 0.15s ease"
                        }}
                        aria-label="Date guidance"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill={showHuDateHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </button>
                    </label>
                    {showHuDateHelp && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", lineHeight: "1.4" }}>
                        Enter the date when the incident <strong style={{ color: "var(--text-main)" }}>actually occurred</strong>, not the date when the incident report is being created or registered in the system.
                      </div>
                    )}
                    <input type="date" className="mod-form-input" value={huDate} onChange={(e) => setHuDate(e.target.value)} />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>TIME OF INCIDENT / OCCURRENCE (24HR) <span style={{ color: "#DC2626" }}>*</span></span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setShowHuTimeHelp(prev => !prev);
                        }}
                        title={showHuTimeHelp ? "Hide time guidance" : "Click to view time guidance"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "transparent",
                          border: "none",
                          color: showHuTimeHelp ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: 0,
                          flexShrink: 0,
                          transition: "color 0.15s ease"
                        }}
                        aria-label="Time guidance"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill={showHuTimeHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </button>
                    </label>
                    {showHuTimeHelp && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", lineHeight: "1.4" }}>
                        Enter the time when the incident <strong style={{ color: "var(--text-main)" }}>actually occurred</strong>, not the time when the incident report is being created or registered in the system.
                      </div>
                    )}
                    <input
                      type="text"
                      className="mod-form-input"
                      placeholder="HH:MM (24-hour)"
                      value={huTime}
                      readOnly
                      onClick={() => {
                        setTempHuTime(huTime || "12:00");
                        setShowHuTimePicker(true);
                      }}
                      style={{ cursor: "pointer", background: "var(--input-bg, #fff)" }}
                    />
                  </div>

                  <div className="mod-form-group">
                    <label className="mod-form-label">Location / Building *</label>
                    <select
                      className="mod-form-select"
                      value={huBuildingId}
                      onChange={(e) => {
                        const bId = e.target.value;
                        setHuBuildingId(bId);
                        const bObj = buildingsList.find(b => String(b.build_id || b.id) === String(bId));
                        if (bObj) setHuBuildingName(bObj.building_name);
                        setHuFloorLevel("");
                      }}
                    >
                      <option value="">Select Building / Area</option>
                      {[...buildingsList].sort((a, b) => (a.building_name || a.name || "").localeCompare(b.building_name || b.name || "", undefined, { numeric: true, sensitivity: 'base' })).map((b) => (
                        <option key={b.build_id || b.id} value={b.build_id || b.id}>
                          {b.building_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Floor / Level</label>
                    <select
                      className="mod-form-select"
                      value={huFloorLevel}
                      onChange={(e) => setHuFloorLevel(e.target.value)}
                      disabled={!huBuildingId && floorsList.length === 0}
                    >
                      <option value="">Select Floor / Level</option>
                      {floorsList
                        .filter(f => !huBuildingId || String(f.build_id || f.buildingId) === String(huBuildingId))
                        .map(f => (
                          <option key={f.floor_id || f.id} value={f.floor_name || f.name}>
                            {f.floor_name || f.name}
                          </option>
                        ))}
                      {huFloorLevel && !floorsList.some(f => (f.floor_name || f.name) === huFloorLevel) && (
                        <option value={huFloorLevel}>{huFloorLevel}</option>
                      )}
                    </select>
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Specific Location / Grid / Room</label>
                    <input type="text" className="mod-form-input" placeholder="e.g. Room 102, Grid B-4" value={huSpecificLocation} onChange={(e) => setHuSpecificLocation(e.target.value)} />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">
                      Contractor(s) Involved * {isContractorUser() && <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 400 }}>(Locked to your company)</span>}
                    </label>
                    <select
                      className="mod-form-select"
                      value={huContractor}
                      onChange={(e) => {
                        if (isContractorUser()) return;
                        setHuContractor(e.target.value);
                      }}
                      disabled={isContractorUser()}
                      style={isContractorUser() ? { cursor: "not-allowed", opacity: 0.85, backgroundColor: "var(--bg-body, #f8fafc)" } : {}}
                    >
                      <option value="">Select Contractor</option>
                      {contractorsList.map((c) => {
                        const val = c.subcontractor_name || c.subContractorName || c.company_name || c.name;
                        return (
                          <option key={c.subcontractor_id || c.id || c.name} value={val}>
                            {val}
                          </option>
                        );
                      })}
                      {huContractor && !contractorsList.some(c => (c.subcontractor_name || c.subContractorName || c.company_name || c.name) === huContractor) && (
                        <option value={huContractor}>{huContractor}</option>
                      )}
                    </select>
                    {isContractorUser() && (
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px", display: "block" }}>
                        Contractor locked to your company ({huContractor})
                      </span>
                    )}
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">
                      Sub Contractor <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 400 }}>(Optional)</span>
                    </label>
                    <input
                      type="text"
                      className="mod-form-input"
                      placeholder="e.g. Subcontractor company name"
                      value={huSubContractor}
                      onChange={(e) => setHuSubContractor(e.target.value)}
                    />
                  </div>
                  <div className="mod-form-group full-width" style={{ gridColumn: "1 / -1" }}>
                    {selectedPdf && (
                      <div style={{ position: "relative", marginTop: "16px", border: "1px solid var(--border-color)", borderRadius: "8px", overflow: "hidden", minHeight: "400px" }}>
                        <FloorDrawing
                          pdf={selectedPdf}
                          zones={selectedZones}
                          level={huFloorLevel}
                          selectedRooms={selectedRooms}
                          onRoomsSelected={handleRoomsSelected}
                          roomStatusMap={roomStatusMap}
                          onMapSnapshot={setHuLocationMapImage}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <hr style={{ margin: "24px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* 2. Incident Records */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "16px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "12px", fontWeight: 700 }}>2</span>
                  <span>Incident Records</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowHuCategoryReferenceTable(prev => !prev);
                    }}
                    title={showHuCategoryReferenceTable ? "Hide Incident Category definitions" : "Click to view Incident Management Practice definitions table"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "transparent",
                      border: "none",
                      color: showHuCategoryReferenceTable ? "#2563eb" : "#64748b",
                      cursor: "pointer",
                      padding: 0,
                      flexShrink: 0,
                      transition: "color 0.15s ease"
                    }}
                    aria-label="Incident Management Practice definitions"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill={showHuCategoryReferenceTable ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                  </button>
                </div>

                {showHuCategoryReferenceTable && (
                  <IncidentCategoryReferenceTable onClose={() => setShowHuCategoryReferenceTable(false)} />
                )}

                <div className="grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>Incident Category *</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setShowHuCategoryReferenceTable(prev => !prev);
                        }}
                        title={showHuCategoryReferenceTable ? "Hide Incident Category definitions" : "Click to view Incident Management Practice definitions table"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "transparent",
                          border: "none",
                          color: showHuCategoryReferenceTable ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: 0,
                          flexShrink: 0,
                          transition: "color 0.15s ease"
                        }}
                        aria-label="Incident Management Practice definitions"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill={showHuCategoryReferenceTable ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </button>
                    </label>
                    <IncidentCategoryDropdown
                      options={incidentCategories}
                      value={huCategories[0] || ""}
                      onChange={(cat) => handleHuCategoryToggle(cat)}
                      placeholder="Select Incident Category..."
                    />
                  </div>
                  {(() => {
                    const currentHuCat = huCategories[0] || "";
                    const huSevConfig = getCategorySeverityConfig(currentHuCat, huActualSeverity);
                    const effActual = huSevConfig.isActualFixed ? huSevConfig.actualValue : huActualSeverity;
                    const effPotential = huSevConfig.isPotentialFixed ? "N/A" : huPotentialSeverity;

                    return (
                      <>
                        <div className="mod-form-group">
                          <label className="mod-form-label">Actual Severity Assessment *</label>
                          <SeverityDropdown
                            id="hu-actual-severity-dropdown"
                            value={effActual}
                            onChange={(val) => {
                              const newConfig = getCategorySeverityConfig(currentHuCat, val);
                              setHuActualSeverity(val);
                              if (newConfig.isPotentialFixed) {
                                setHuPotentialSeverity("N/A");
                              } else if (huPotentialSeverity === "N/A" || !newConfig.allowedPotentialLevels.includes(Number(huPotentialSeverity))) {
                                setHuPotentialSeverity("");
                              }
                            }}
                            placeholder="Select Actual Severity"
                            disabled={huSevConfig.isActualFixed}
                            allowedLevels={huSevConfig.allowedActualLevels}
                          />
                          <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                            what actually happened
                            {huSevConfig.noteActual && (
                              <span style={{ color: "#DC2626", fontWeight: 600, marginLeft: "6px" }}>• {huSevConfig.noteActual}</span>
                            )}
                          </div>
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label">Potential Severity Assessment *</label>
                          <SeverityDropdown
                            id="hu-potential-severity-dropdown"
                            value={effPotential}
                            onChange={(val) => setHuPotentialSeverity(val)}
                            placeholder="Select Potential Severity"
                            disabled={huSevConfig.isPotentialFixed}
                            allowedLevels={huSevConfig.allowedPotentialLevels}
                          />
                          <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                            what could realistically have happened under slightly different circumstances
                            {huSevConfig.notePotential && (
                              <span style={{ color: "#DC2626", fontWeight: 600, marginLeft: "6px" }}>• {huSevConfig.notePotential}</span>
                            )}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "16px" }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Safety Category <span style={{ color: "#DC2626" }}>*</span></label>
                    <select
                      className="mod-form-select"
                      value={huSafetyCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHuSafetyCategory(val);
                        setHuSubcategory(val === "Other" ? "Please Fill" : "");
                        setHuCustomSubcategory("");
                      }}
                    >
                      <option value="">-- Select category --</option>
                      {SAFETY_CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mod-form-group">
                    <label className="mod-form-label">Subcategory <span style={{ color: "#DC2626" }}>*</span></label>
                    <select
                      className="mod-form-select"
                      value={huSubcategory}
                      disabled={!huSafetyCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHuSubcategory(val);
                        if (val !== "Please Fill") setHuCustomSubcategory("");
                      }}
                    >
                      <option value="">-- Select subcategory --</option>
                      {getSafetySubcategories(huSafetyCategory).map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {(huSafetyCategory === "Other" || huSubcategory === "Please Fill") && (
                  <div className="mod-form-group" style={{ marginTop: "12px" }}>
                    <label className="mod-form-label">Specify Other Detail <span style={{ color: "#DC2626" }}>*</span></label>
                    <input
                      type="text"
                      className="mod-form-input"
                      placeholder="Enter custom safety category detail..."
                      value={huCustomSubcategory}
                      onChange={(e) => setHuCustomSubcategory(e.target.value)}
                    />
                  </div>
                )}

                {(() => {
                  const currentHuCat = huCategories[0] || "";
                  const huSevConfig = getCategorySeverityConfig(currentHuCat, huActualSeverity);
                  const effActual = huSevConfig.isActualFixed ? huSevConfig.actualValue : huActualSeverity;
                  const effPotential = huSevConfig.isPotentialFixed ? "N/A" : huPotentialSeverity;
                  const isHipo = Number(effActual) >= 4 || Number(effPotential) >= 4;

                  return isHipo ? (
                    <div style={{ marginTop: "12px", padding: "10px 14px", background: "rgba(227, 43, 80, 0.1)", border: "1px solid rgba(227, 43, 80, 0.3)", borderRadius: "6px", color: "#E32B50", fontSize: "13px", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                      Critical Incident — Level 3 / Escalated Investigation Protocol Applies.
                    </div>
                  ) : null;
                })()}

                <hr style={{ margin: "24px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* 3. Incident Description */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "16px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "12px", fontWeight: 700 }}>3</span>
                  Incident Description & Consequences
                </div>
                <div className="mod-form-group">
                  <label className="mod-form-label">Brief Description: What Happened? *</label>
                  <textarea className="mod-form-textarea" rows="3" placeholder="Provide a concise and objective description of the event..." value={huDescription} onChange={(e) => setHuDescription(e.target.value)}></textarea>
                </div>
                <div className="mod-form-group" style={{ marginTop: "16px" }}>
                  <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>What is the consequence of this incident?</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowHuConsequenceHelp(prev => !prev);
                      }}
                      title={showHuConsequenceHelp ? "Hide consequence guidance" : "Click to view consequence guidance"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "transparent",
                        border: "none",
                        color: showHuConsequenceHelp ? "#2563eb" : "#64748b",
                        cursor: "pointer",
                        padding: 0,
                        flexShrink: 0,
                        transition: "color 0.15s ease"
                      }}
                      aria-label="Consequence guidance"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill={showHuConsequenceHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                    </button>
                  </label>
                  {showHuConsequenceHelp && (
                    <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", lineHeight: "1.4" }}>
                      write the consequence that best reflects what <strong style={{ color: "var(--text-main)" }}>actually happened</strong>, considering the actual injury/health, environmental, property/equipment, or operational impact. Do not consider what could have happened, as this is assessed separately under Potential Severity.
                    </div>
                  )}
                  <textarea className="mod-form-textarea" rows="2" value={huConsequence} onChange={(e) => setHuConsequence(e.target.value)}></textarea>
                </div>

                {/* 4. Environmental Incident Details if applicable */}
                {huCategories.some(c => c && c.toLowerCase().includes("environment")) && (
                  <>
                    <hr style={{ margin: "24px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />
                    <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "16px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(45, 158, 90, 0.15)", color: "#2D9E5A", fontSize: "12px", fontWeight: 700 }}>4</span>
                      Environmental Incident Details
                    </div>
                    <div className="mod-form-group" style={{ marginBottom: "16px" }}>
                      <label className="mod-form-label">Type of Spillage</label>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "8px", marginTop: "6px" }}>
                        {[
                          "Chemical / hazardous material",
                          "Fuel / Oil / Diesel / Hydraulic",
                          "Paints / solvents",
                          "Concrete / slurry / silt / muddy water",
                          "Sewage / blackwater",
                          "Other"
                        ].map(opt => (
                          <label key={opt} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                            <input type="checkbox" checked={huEnvSpillType.includes(opt)} onChange={() => handleHuEnvToggle("envSpillType", opt)} />
                            {opt}
                          </label>
                        ))}
                      </div>
                      {huEnvSpillType.includes("Other") && (
                        <input type="text" className="mod-form-input" style={{ marginTop: "8px" }} placeholder="Specify other spill type..." value={huEnvSpillOther} onChange={(e) => setHuEnvSpillOther(e.target.value)} />
                      )}
                    </div>
                    <div className="grid-2">
                      <div className="mod-form-group">
                        <label className="mod-form-label">What has been spilled?</label>
                        <input type="text" className="mod-form-input" placeholder="e.g. Hydraulic oil ISO 46" value={huEnvSpilledWhat} onChange={(e) => setHuEnvSpilledWhat(e.target.value)} />
                      </div>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Cause of spillage</label>
                        <input type="text" className="mod-form-input" placeholder="e.g. Ruptured hose on excavator" value={huEnvCause} onChange={(e) => setHuEnvCause(e.target.value)} />
                      </div>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Approx quantity of spillage</label>
                        <input type="text" className="mod-form-input" placeholder="e.g. ~15 Litres" value={huEnvQuantity} onChange={(e) => setHuEnvQuantity(e.target.value)} />
                      </div>
                    </div>
                    <div className="mod-form-group" style={{ marginTop: "16px" }}>
                      <label className="mod-form-label">Where the spillage entered?</label>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "8px", marginTop: "6px" }}>
                        {[
                          "Ground / soil",
                          "Watercourse / storm drain / surface water",
                          "Foul sewer",
                          "Hardstanding / containment / drip tray / bund",
                          "Atmosphere (vapour/gas)",
                          "Other"
                        ].map(opt => (
                          <label key={opt} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                            <input type="checkbox" checked={huEnvSpecify.includes(opt)} onChange={() => handleHuEnvToggle("envSpecify", opt)} />
                            {opt}
                          </label>
                        ))}
                      </div>
                      {huEnvSpecify.includes("Other") && (
                        <input type="text" className="mod-form-input" style={{ marginTop: "8px" }} placeholder="Specify other media/location entered..." value={huEnvSpecifyOther} onChange={(e) => setHuEnvSpecifyOther(e.target.value)} />
                      )}
                    </div>

                    <div style={{ marginTop: "16px", padding: "14px", background: "var(--bg-dark, #f8fafc)", borderRadius: "6px", border: "1px solid var(--border-color)" }}>
                      <label className="mod-form-label" style={{ fontWeight: 600, marginBottom: "8px" }}>Has the Gatekeeper been informed?</label>
                      <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                          <input type="radio" name="huGatekeeperInformed" checked={huGatekeeperInformed === true} onChange={() => setHuGatekeeperInformed(true)} />
                          Yes
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                          <input type="radio" name="huGatekeeperInformed" checked={huGatekeeperInformed === false} onChange={() => setHuGatekeeperInformed(false)} />
                          No
                        </label>
                      </div>
                      {huGatekeeperInformed && (
                        <div style={{ marginTop: "10px" }}>
                          <label className="mod-form-label" style={{ fontSize: "12px" }}>Gatekeeper Contact Person Name</label>
                          <input type="text" className="mod-form-input" placeholder="Type contact person name..." value={huGatekeeperName} onChange={(e) => setHuGatekeeperName(e.target.value)} />
                        </div>
                      )}
                    </div>
                  </>
                )}

                <hr style={{ margin: "24px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* 5 / 4. Immediate Actions Taken */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "16px", color: "var(--text-main)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "12px", fontWeight: 700 }}>
                      {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) ? "5" : "4"}
                    </span>
                    <span>Immediate Actions Taken</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowHuImmActionsHelp(prev => !prev);
                      }}
                      title={showHuImmActionsHelp ? "Hide immediate actions guidance" : "Click to view immediate actions guidance"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "transparent",
                        border: "none",
                        color: showHuImmActionsHelp ? "#2563eb" : "#64748b",
                        cursor: "pointer",
                        padding: 0,
                        flexShrink: 0,
                        transition: "color 0.15s ease"
                      }}
                      aria-label="Immediate actions guidance"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill={showHuImmActionsHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                    </button>
                  </span>
                  <button type="button" className="mod-btn-outline" style={{ padding: "4px 10px", fontSize: "12px" }} onClick={addHuAction}>
                    + Add Action
                  </button>
                </div>
                {showHuImmActionsHelp && (
                  <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "12px", lineHeight: "1.4" }}>
                    Describe the <strong style={{ color: "var(--text-main)" }}>immediate actions taken after the incident</strong> to control the situation, make the area safe, and prevent further consequences, such as stopping work, providing first aid, isolating the area/equipment, or containing a spill. Do not include long-term corrective or preventive actions identified during the investigation.
                  </div>
                )}
                {huImmActions.length === 0 ? (
                  <div style={{ padding: "12px", background: "var(--bg-dark, #f8fafc)", borderRadius: "6px", fontSize: "13px", color: "var(--text-muted)", fontStyle: "italic", textAlign: "center" }}>
                    No immediate actions added yet. Click "+ Add Action" to record immediate corrective measures.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {huImmActions.map((act, idx) => (
                      <div key={idx} style={{ padding: "16px", background: "var(--bg-card, #fff)", border: "1px solid var(--border-color)", borderRadius: "8px" }}>
                        <div className="grid-2">
                          <div className="mod-form-group">
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Action <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="text" className="mod-form-input" placeholder="What action was taken?" value={act.action} onChange={(e) => updateHuAction(idx, "action", e.target.value)} />
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Responsible <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="text" className="mod-form-input" placeholder="Person / Team" value={act.responsible} onChange={(e) => updateHuAction(idx, "responsible", e.target.value)} />
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
                          <div className="mod-form-group" style={{ flex: "1 1 120px" }}>
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Date <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="date" className="mod-form-input" value={act.date || huDate} onChange={(e) => updateHuAction(idx, "date", e.target.value)} />
                          </div>
                          <div className="mod-form-group" style={{ flex: "1 1 120px" }}>
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Time Implemented <span style={{ color: "#DC2626" }}>*</span></label>
                            <input
                              type="text"
                              className="mod-form-input"
                              placeholder="HH:MM"
                              value={act.time}
                              readOnly
                              onClick={() => {
                                setTempHuActionTime(act.time || "12:00");
                                setShowHuActionTimePicker(idx);
                              }}
                              style={{ cursor: "pointer", background: "var(--input-bg, #fff)" }}
                            />
                          </div>
                          <button type="button" style={{ padding: "6px 12px", border: "1px solid var(--color-risk-bg)", background: "var(--bg-card)", color: "var(--color-risk)", borderRadius: 6, fontSize: 12, cursor: "pointer", height: 36 }} onClick={() => removeHuAction(idx)} title="Remove action">
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ marginTop: "16px", padding: "16px", background: "var(--bg-dark, #f8fafc)", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700, marginBottom: "8px" }}>Has the Gatekeeper been informed?</label>
                    <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                        <input type="radio" name="huGatekeeperInformed" checked={huGatekeeperInformed === true} onChange={() => setHuGatekeeperInformed(true)} />
                        Yes
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                        <input type="radio" name="huGatekeeperInformed" checked={huGatekeeperInformed === false} onChange={() => setHuGatekeeperInformed(false)} />
                        No
                      </label>
                    </div>
                  </div>
                  {huGatekeeperInformed && (
                    <div className="mod-form-group" style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Gatekeeper Contact Person Name</label>
                      <input type="text" className="mod-form-input" style={{ width: "100%" }} placeholder="Type contact person name..." value={huGatekeeperName} onChange={(e) => setHuGatekeeperName(e.target.value)} />
                    </div>
                  )}
                </div>

                <hr style={{ margin: "24px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* Optional Incident Photos & Attachments */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "12px", fontWeight: 700 }}>
                    {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) ? "6" : "5"}
                  </span>
                  Photos &amp; Attachments from Incident Location <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-muted)" }}>(Optional)</span>
                </div>
                <IncidentPhotoUploader photos={huPhotos} onChange={setHuPhotos} onError={showError} />

                <hr style={{ margin: "24px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* Submitter & Revision Signatures */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "15px", marginBottom: "16px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 24, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "12px", fontWeight: 700 }}>
                    {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) ? "7" : "6"}
                  </span>
                  Editor Details & Revision Sign-Off
                </div>
                <div className="grid-2">
                  <div className="mod-form-group">
                    <label className="mod-form-label">Editor Name *</label>
                    <input type="text" className="mod-form-input" value={huEditorName} onChange={(e) => setHuEditorName(e.target.value)} placeholder="Full Name" />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Editor Role</label>
                    <input type="text" className="mod-form-input" value={huEditorRole} onChange={(e) => setHuEditorRole(e.target.value)} placeholder="e.g. HSE Manager / Editor" />
                  </div>
                </div>
                <div className="mod-form-group" style={{ marginTop: "14px" }}>
                  <label className="mod-form-label">Reason for Revision / Change Summary *</label>
                  <textarea className="mod-form-textarea" rows="2" placeholder="Describe the corrections or updates made to this Heads-Up report..." value={huEditReason} onChange={(e) => setHuEditReason(e.target.value)}></textarea>
                </div>
                <div style={{ marginTop: 14, padding: "10px 14px", background: huNoFurtherInvestigation ? "rgba(16, 185, 129, 0.08)" : "var(--bg-dark, #f8fafc)", borderRadius: "8px", border: huNoFurtherInvestigation ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid var(--border-color)", display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    type="checkbox"
                    id="editHuNoFurtherInvestigation"
                    checked={huNoFurtherInvestigation}
                    onChange={e => setHuNoFurtherInvestigation(e.target.checked)}
                    style={{ width: 17, height: 17, cursor: "pointer" }}
                  />
                  <label htmlFor="editHuNoFurtherInvestigation" style={{ fontWeight: 600, fontSize: 13, cursor: "pointer", color: "var(--text-main)" }}>
                    No further investigation required (Incident can be closed after approval)
                  </label>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
                  <button type="button" className="mod-btn-outline" onClick={() => setIsEditingHeadsUp(false)}>
                    Cancel
                  </button>
                  <button type="button" className="mod-btn-primary im-btn-primary" onClick={handleSaveHeadsUp}>
                    Update Heads-Up Notification
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ================= READ-ONLY FULL VIEW MODE ================= */
            <div className="mod-card mb-4">
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="mod-card-title">Step 1: Heads-Up Notification (1hr)</span>
                  {isReopenedToStep1 ? (
                    <span className="inv-chip chip-inprogress" style={{ background: "#fef3c7", color: "#b45309", borderColor: "#fde68a" }}>
                      Reopened for Editing
                    </span>
                  ) : headsUpApproved ? (
                    <span className="inv-chip chip-approved">Reviewed & Approved</span>
                  ) : (
                    <span
                      className="inv-chip chip-inprogress"
                      style={{ cursor: !isContractorUser() ? "pointer" : "default" }}
                      title={!isContractorUser() ? "Click to scroll down to Review Section" : undefined}
                      onClick={() => !isContractorUser() && scrollToReviewSection("headsUp")}
                    >
                      Pending NNE Review
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
                    <button
                      type="button"
                      className="mod-btn-outline"
                      style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 700, color: "#d97706", borderColor: "#d97706", display: "inline-flex", alignItems: "center", gap: "6px" }}
                      onClick={() => {
                        setReopenReason("");
                        setReopenError("");
                        setReopenSignature(false);
                        setShowReopenModal(true);
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
                      Reopen Incident
                    </button>
                  )}
                  {(!headsUpApproved || isReopenedToStep1) && !isEditingHeadsUp && !isObserverUser() && (
                    <button
                      type="button"
                      className="mod-btn-outline"
                      style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--accent-primary, #3b82f6)", borderColor: "var(--accent-primary, #3b82f6)" }}
                      onClick={() => {
                        setIsEditingHeadsUp(true);
                        if (!huEditorName) setHuEditorName(getLoggedInUser() || "");
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                      Edit Heads-Up Form
                    </button>
                  )}
                  {headsUpApproved && (
                    <>
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-main)", borderColor: "var(--border-color)" }}
                        onClick={() => {
                          setPdfTargetForm("headsUp");
                          setShowPdfExport(true);
                        }}
                        title="View full clean Heads-Up form in modal"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                        View in Modal
                      </button>
                      <button
                        type="button"
                        className="mod-btn-primary"
                        style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}
                        onClick={() => handleExportSingleForm("headsUp", "Heads-Up Notification")}
                        disabled={downloadingForm === "headsUp"}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                          <polyline points="7 10 12 15 17 10"></polyline>
                          <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        {downloadingForm === "headsUp" ? formDownloadLabel : "Download Form 1 PDF"}
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="mod-card-body" style={{ padding: "24px" }}>
                {isReopenedToStep1 && (
                  <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: 13, display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 18 }}>⚠️</span>
                    <div>
                      <strong>Heads-Up Notification is currently REOPENED.</strong> Department and Admin users have permissions to edit this form, update immediate containment actions, or modify investigation waiver requirements.
                    </div>
                  </div>
                )}
                <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "20px" }}>
                  Submitted by <b>{huSubmitterName || incident.reportedBy || incident.gatekeeperName || "User"}</b> on <b>{(() => {
                    const rawSub = huSubmittedTime || incident.createdTime;
                    if (rawSub) {
                      const formatted = formatToDenmark24Hour(rawSub);
                      if (formatted && formatted !== "—") return formatted;
                    }
                    return incident.incidentDate || "—";
                  })()}</b>
                </div>

                {/* 1. Location & Identification / Project Details */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "11px", fontWeight: 700 }}>1</span>
                  Project Details & Location
                </div>
                <div className="grid-2" style={{ rowGap: "14px" }}>
                  <div className="mod-form-group"><label className="mod-form-label">Project Name</label><div className="readonly-box">{huProject || incident.projectName || "M3 South"}</div></div>
                  <div className="mod-form-group"><label className="mod-form-label">Incident Title</label><div className="readonly-box">{huTitle || incident.title || "—"}</div></div>
                  <div className="mod-form-group"><label className="mod-form-label">Date / Time of Incident Occurrence</label><div className="readonly-box">{huDate || incident.incidentDate || "—"} {huTime || incident.incidentTime || ""}</div></div>
                  <div className="mod-form-group"><label className="mod-form-label">Location / Building</label><div className="readonly-box">{huBuildingName || incident.buildingName || incident.building || "—"}</div></div>
                  <div className="mod-form-group"><label className="mod-form-label">Floor / Level</label><div className="readonly-box">{huFloorLevel || incident.floorLevel || "—"}</div></div>
                  <div className="mod-form-group"><label className="mod-form-label">Specific Location</label><div className="readonly-box">{huSpecificLocation || incident.specificLocation || "—"}</div></div>
                  <div className="mod-form-group"><label className="mod-form-label">Contractor(s) Involved</label><div className="readonly-box">{huContractor || incident.contractorsInvolved || "—"}</div></div>
                  {(huSubContractor || incident.subContractor) && (
                    <div className="mod-form-group"><label className="mod-form-label">Sub Contractor</label><div className="readonly-box">{huSubContractor || incident.subContractor}</div></div>
                  )}
                </div>

                {/* Location Floor Map Snapshot (matching exportable PDF) */}
                {locationMapSrc && (
                  <div style={{ marginTop: "16px", border: "1px solid var(--border-color, #cbd5e1)", borderRadius: "6px", overflow: "hidden", background: "var(--bg-card-subtle, #f8fafc)" }}>
                    <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-color, #cbd5e1)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#ffffff" }}>
                      <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block" }}></span>
                        Location Floor Map &bull; {huBuildingName || incident.buildingName || "Building"} {huFloorLevel || incident.floorLevel ? `(${huFloorLevel || incident.floorLevel})` : ""}
                      </span>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 600 }}>
                        {huSpecificLocation || incident.specificLocation || "Incident Location Layout"}
                      </span>
                    </div>
                    <div style={{ padding: "12px" }}>
                      <a
                        href={locationMapSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => openLocationMapInNewTab(e, locationMapSrc)}
                        style={{ display: "block", textDecoration: "none" }}
                        title="Click to view full image in new tab"
                      >
                        <div style={{ background: "#ffffff", border: "1px solid var(--border-color, #cbd5e1)", borderRadius: "6px", overflow: "hidden", display: "flex", justifyContent: "center" }}>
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

                <hr style={{ margin: "20px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* 2. Incident Records */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "11px", fontWeight: 700 }}>2</span>
                  Incident Records & Severity
                </div>
                <div className="grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px" }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Category</label>
                    <div className="readonly-box">
                      <span className="badge" style={{ background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontWeight: 700 }}>
                        {huCategories[0] || rawIncident?.headsUp?.categories?.[0] || rawIncident?.headsUp?.category || (initialReportSubmitted ? "—" : (incident.categories?.[0] || incident.category || "—"))}
                      </span>
                    </div>
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Actual Severity</label>
                    <div className="readonly-box" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      {(() => {
                        const level = huActualSeverity || incident.actualSeverity || incident.severity;
                        if (!level) return <span style={{ color: "var(--text-muted)" }}>—</span>;
                        return <SevPill level={level} />;
                      })()}
                    </div>
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Potential Severity</label>
                    <div className="readonly-box" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      {(() => {
                        const level = huPotentialSeverity || incident.potentialSeverity;
                        if (!level) return <span style={{ color: "var(--text-muted)" }}>—</span>;
                        return <SevPill level={level} />;
                      })()}
                    </div>
                  </div>
                </div>

                {(huSafetyCategory || huSubcategory || huCustomSubcategory) && (
                  <div className="grid-2" style={{ marginTop: "14px", gap: "14px" }}>
                    <div className="mod-form-group">
                      <label className="mod-form-label">Safety Category</label>
                      <div className="readonly-box">{huSafetyCategory || "—"}</div>
                    </div>
                    <div className="mod-form-group">
                      <label className="mod-form-label">Subcategory</label>
                      <div className="readonly-box">
                        {formatSafetySubcategoryForSubmit(huSafetyCategory, huSubcategory, huCustomSubcategory) || "—"}
                      </div>
                    </div>
                  </div>
                )}

                <hr style={{ margin: "20px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* 3. Description */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "11px", fontWeight: 700 }}>3</span>
                  Incident Description & Consequences
                </div>
                <div className="mod-form-group">
                  <label className="mod-form-label">What Happened?</label>
                  <div className="readonly-box" style={{ minHeight: "60px", whiteSpace: "pre-wrap" }}>
                    {huDescription || headsUpData?.descriptionWhatHappened || headsUpData?.whatHappened || incident.description || "—"}
                  </div>
                </div>
                <div className="mod-form-group" style={{ marginTop: "14px" }}>
                  <label className="mod-form-label">Consequence</label>
                  <div className="readonly-box" style={{ minHeight: "45px", whiteSpace: "pre-wrap" }}>
                    {huConsequence || headsUpData?.descriptionConsequence || "—"}
                  </div>
                </div>

                {/* 4. Environmental Details if applicable */}
                {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) && (
                  <>
                    <hr style={{ margin: "20px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />
                    <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(45, 158, 90, 0.15)", color: "#2D9E5A", fontSize: "11px", fontWeight: 700 }}>4</span>
                      Environmental Incident Details
                    </div>
                    <div className="grid-2" style={{ rowGap: "14px" }}>
                      <div className="mod-form-group"><label className="mod-form-label">Type of Spillage</label><div className="readonly-box">{Array.isArray(huEnvSpillType) ? huEnvSpillType.join(", ") : (huEnvSpillType || headsUpData?.spillType || "—")}</div></div>
                      <div className="mod-form-group"><label className="mod-form-label">Substance Spilled</label><div className="readonly-box">{huEnvSpilledWhat || headsUpData?.spillSubstance || "—"}</div></div>
                      <div className="mod-form-group"><label className="mod-form-label">Cause of Spillage</label><div className="readonly-box">{huEnvCause || headsUpData?.spillCause || "—"}</div></div>
                      <div className="mod-form-group"><label className="mod-form-label">Approx Quantity</label><div className="readonly-box">{huEnvQuantity || headsUpData?.spillQuantity || "—"}</div></div>
                      <div className="mod-form-group" style={{ gridColumn: "span 2" }}><label className="mod-form-label">System / Media Entered</label><div className="readonly-box">{Array.isArray(huEnvSpecify) ? huEnvSpecify.join(", ") : (huEnvSpecify || headsUpData?.spillSystemEntered || "—")}</div></div>
                      <div className="mod-form-group"><label className="mod-form-label">Gatekeeper Informed?</label><div className="readonly-box">{huGatekeeperInformed ? "Yes" : "No"}</div></div>
                      <div className="mod-form-group"><label className="mod-form-label">Gatekeeper Contact Person</label><div className="readonly-box">{huGatekeeperInformed ? (huGatekeeperName || "—") : "N/A"}</div></div>
                    </div>
                  </>
                )}

                <hr style={{ margin: "20px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* 5 / 4. Immediate Actions Taken */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "11px", fontWeight: 700 }}>
                    {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) ? "5" : "4"}
                  </span>
                  Immediate Actions Taken
                </div>
                {huImmActions && huImmActions.length > 0 ? (
                  <div style={{ overflowX: "auto", marginBottom: "14px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", minWidth: "500px" }}>
                      <thead>
                        <tr style={{ background: "var(--bg-dark, #f8fafc)", borderBottom: "1px solid var(--border-color)", textAlign: "left" }}>
                          <th style={{ padding: "8px 12px", width: "40px" }}>#</th>
                          <th style={{ padding: "8px 12px" }}>Action Description</th>
                          <th style={{ padding: "8px 12px" }}>Responsible</th>
                          <th style={{ padding: "8px 12px" }}>Date & Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {huImmActions.map((act, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid var(--border-color)" }}>
                            <td style={{ padding: "8px 12px", fontWeight: 700 }}>{idx + 1}</td>
                            <td style={{ padding: "8px 12px" }}>{act.action || act.description || "—"}</td>
                            <td style={{ padding: "8px 12px" }}>{act.responsible || act.assignedTo || "—"}</td>
                            <td style={{ padding: "8px 12px" }}>{act.date || act.targetDate || "—"} {act.time || act.timeImplemented || ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div style={{ padding: "10px", background: "var(--bg-dark, #f8fafc)", borderRadius: "6px", fontSize: "13px", color: "var(--text-muted)", fontStyle: "italic", marginBottom: "14px" }}>
                    No immediate actions recorded.
                  </div>
                )}

                <hr style={{ margin: "20px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* Optional Incident Photos & Attachments */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "11px", fontWeight: 700 }}>
                    {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) ? "6" : "5"}
                  </span>
                  Photos &amp; Attachments from Incident Location <span style={{ fontSize: "11.5px", fontWeight: 500, color: "var(--text-muted)" }}>(Optional)</span>
                </div>
                <IncidentPhotoUploader photos={huPhotos} readOnly={true} emptyText="No photos or attachments added." />

                <hr style={{ margin: "20px 0", borderColor: "var(--border-color)", borderStyle: "dashed" }} />

                {/* Submitter Details */}
                <div className="form-section-title" style={{ fontWeight: 700, fontSize: "14px", marginBottom: "14px", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: "50%", background: "rgba(59, 130, 246, 0.1)", color: "#3b82f6", fontSize: "11px", fontWeight: 700 }}>
                    {(huCategories.some(c => c && c.toLowerCase().includes("environment")) || headsUpData?.isEnvironmental) ? "7" : "6"}
                  </span>
                  Submitter Contact Details
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Submitted By</label>
                    <div className="readonly-box">{huSubmitterName || incident.reportedBy || "User"}</div>
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Email Address</label>
                    <div className="readonly-box">{headsUpData?.submittedByEmail || incident.reporterEmail || "—"}</div>
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Contact Number</label>
                    <div className="readonly-box">{headsUpData?.submittedByPhone || incident.reporterPhone || "—"}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Time Picker Modal for huTime */}
          {showHuTimePicker && (
            <AnalogTimePicker
              initialTime={tempHuTime}
              onSave={(newT) => {
                setHuTime(newT);
                setShowHuTimePicker(false);
              }}
              onClose={() => setShowHuTimePicker(false)}
            />
          )}

          {/* Time Picker Modal for Immediate Actions */}
          {showHuActionTimePicker !== null && (
            <AnalogTimePicker
              initialTime={tempHuActionTime}
              onSave={(newT) => {
                updateHuAction(showHuActionTimePicker, "time", newT);
                setShowHuActionTimePicker(null);
              }}
              onClose={() => setShowHuActionTimePicker(null)}
            />
          )}

          {/* Review Section */}
          {huAudit.length > 0 && (
            <div className="mod-card mb-4" style={{ marginTop: 24 }}>
              <div className="mod-card-header">
                <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "18px", color: "var(--text-main)" }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" />
                  </svg>
                  Audit Trail & Sign-Off Log
                </span>
              </div>
              <div className="mod-card-body" style={{ padding: "20px 16px" }}>
                <div className="audit-timeline-wrap">
                  {huAudit.map((step, i) => renderAuditCard(step, i, huAudit.length))}
                </div>
              </div>
            </div>
          )}

          {/* Direct Close Section if Heads-Up is Approved and No Further Investigation Required */}
          {headsUpApproved && (huNoFurtherInvestigation || incident.noFurtherInvestigation) && !hasInitialReportData && !isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && !isObserverUser() && (
            <div className="mod-card mb-4" style={{ marginTop: 24, borderTop: "3px solid #10b981", background: "rgba(16, 185, 129, 0.04)" }}>
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <span className="mod-card-title" style={{ color: "#059669", display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                    No Further Investigation Required
                  </span>
                  <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 4 }}>
                    Heads-Up Notification is approved with no further investigation required. This incident can now be officially closed.
                  </div>
                </div>
                <button
                  className="mod-btn-primary im-btn-primary"
                  style={{ background: "var(--color-risk, #dc2626)", padding: "8px 20px", fontSize: "13px", fontWeight: 700 }}
                  onClick={async () => {
                    try {
                      const userName = getLoggedInUser() || "Site HSE Admin";
                      await closeIncident(id, { closedBy: userName });
                      showSuccess("Incident Closed Successfully!");
                      const data = await getIncidentById(id);
                      setRawIncident(data?.data || data);
                      setActiveTab("overview");
                    } catch (err) {
                      const msg = err.response?.data?.message || err.response?.data?.error || err.message || "Failed to close incident";
                      showError(Array.isArray(msg) ? msg[0] : msg);
                    }
                  }}
                >
                  Close Incident
                </button>
              </div>
            </div>
          )}

          {isHuPendingReview && !isContractorUser() && !isObserverUser() && !isClosed && (
            <div className="mod-card mb-4" id="headsUp-review-section">
              <div className="mod-card-header"><span className="mod-card-title">Review: Heads-Up Notification</span></div>
              <div className="mod-card-body">
                <div className="mod-form-group">
                  <label className="mod-form-label">Review Comments / Revision Reason</label>
                  <textarea
                    className="mod-form-textarea"
                    placeholder="Add review comments or specify reasons for revision..."
                    rows="3"
                    value={huReviewComments}
                    onChange={(e) => setHuReviewComments(e.target.value)}
                  />
                </div>
                <div className="mod-form-group" style={{ marginTop: 16 }}>
                  <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Reviewer Name</label>
                  <input type="text" className="mod-form-input" placeholder="Type your full name" value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} readOnly style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.8 }} />
                </div>
                <div className="mod-form-group" style={{ marginTop: 16 }}>
                  <label className="mod-form-label" style={{ textTransform: "uppercase" }}>
                    Approver Initials <span style={{ color: "var(--color-risk, #ef4444)" }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="mod-form-input"
                    placeholder="e.g. JD"
                    value={reviewerRole}
                    onChange={(e) => {
                      setReviewerRole(e.target.value);
                      if (reviewerRoleError) setReviewerRoleError("");
                    }}
                    onBlur={() => {
                      if (!reviewerRole.trim()) setReviewerRoleError("Approver Initials are required");
                    }}
                    style={{ borderColor: reviewerRoleError ? "var(--color-risk, #ef4444)" : undefined }}
                  />
                  {reviewerRoleError && (
                    <span style={{ fontSize: "0.75rem", color: "var(--color-risk, #ef4444)", marginTop: "4px", display: "block" }}>
                      {reviewerRoleError}
                    </span>
                  )}
                </div>
                <div className="markok" onClick={() => setMarkedOk(!markedOk)} style={{ borderColor: markedOk ? "var(--color-safe)" : "var(--border-color)", opacity: markedOk ? 1 : 0.7, marginTop: 16 }}>
                  <input type="checkbox" checked={markedOk} onChange={() => { }} />
                  <div>
                    <div className="mk-t">Marked OK</div>
                    <div className="mk-s">I have reviewed this report and confirm it is complete and accurate.</div>
                  </div>
                </div>

                {/* No Further Investigation Checkbox for Department Reviewer */}
                <div style={{ marginTop: 16, padding: "12px 16px", background: huNoFurtherInvestigation ? "rgba(16, 185, 129, 0.08)" : "var(--bg-dark, #f8fafc)", borderRadius: "8px", border: huNoFurtherInvestigation ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid var(--border-color)", display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    type="checkbox"
                    id="reviewHuNoFurtherInvestigation"
                    checked={huNoFurtherInvestigation}
                    onChange={e => setHuNoFurtherInvestigation(e.target.checked)}
                    style={{ width: 18, height: 18, cursor: "pointer" }}
                  />
                  <label htmlFor="reviewHuNoFurtherInvestigation" style={{ fontWeight: 600, fontSize: 13.5, cursor: "pointer", color: "var(--text-main)" }}>
                    No further investigation required (Incident can be closed after approval)
                  </label>
                </div>

                <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
                  <button
                    type="button"
                    className="mod-btn-outline"
                    style={{ color: "var(--color-risk)", borderColor: "var(--color-risk-bg)" }}
                    disabled={isReturningRevision}
                    onClick={() => handleReturnForRevision("HEADS_UP")}
                  >
                    {isReturningRevision ? "Returning..." : "Return for Revision"}
                  </button>
                  <button
                    type="button"
                    className="mod-btn-primary im-btn-primary"
                    disabled={isApprovingHu}
                    onClick={async () => {
                      if (!reviewerName || !reviewerName.trim()) {
                        showError("Reviewer Name is required");
                        return;
                      }
                      if (!reviewerRole || !reviewerRole.trim()) {
                        setReviewerRoleError("Approver Initials are required");
                        showError("Approver Initials are required");
                        return;
                      }
                      if (!markedOk) {
                        showError("Please confirm by checking Marked OK");
                        return;
                      }
                      try {
                        setIsApprovingHu(true);
                        const userName = reviewerName || getLoggedInUser();
                        await approveHeadsUp(id, {
                          approvedBy: userName,
                          approverRole: reviewerRole.trim(),
                          signature: null,
                          noFurtherInvestigation: huNoFurtherInvestigation
                        });
                        showSuccess("Heads-Up Notification Approved!");
                        setHeadsUpApproved(true);
                        try {
                          const refreshed = await getIncidentById(id);
                          setRawIncident(refreshed?.data || refreshed);
                        } catch (e) { }
                        if (huNoFurtherInvestigation) {
                          navigate("/incident-management/list");
                        } else {
                          setActiveTab("initialReport");
                          window.scrollTo(0, 0);
                        }
                      } catch (err) {
                        console.error("Failed to approve Heads Up", err);
                        const msg = err.response?.data?.message || err.message || "Failed to approve Heads Up";
                        showError(Array.isArray(msg) ? msg[0] : msg);
                      } finally {
                        setIsApprovingHu(false);
                      }
                    }}
                  >
                    {isApprovingHu ? "Approving..." : "Approve & Sign Off"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={`inc-tab-panel ${activeTab === "initialReport" ? "active" : ""}`}>
          {((waivedAtStep === 1 || (isNoFurtherInvestigation && !hasInitialReportData && !initialReportSubmitted && !initialReportApproved)) && !isReopenedToStep2) ? (
            <div className="mod-card">
              <div className="mod-card-body" style={{ padding: "40px 24px", textAlign: "center" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#ecfdf5", color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: 28, border: "2px solid #a7f3d0" }}>
                  ✓
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: 700, color: "#065f46", margin: "0 0 8px 0" }}>Stage 2 Initial Incident Report Waived</h3>
                <p style={{ color: "#047857", fontSize: "14px", maxWidth: "600px", margin: "0 auto 24px", lineHeight: "1.5" }}>
                  This incident was marked as <strong>"No further investigation required"</strong> at the Heads-Up Notification stage. No 24-hour Initial Incident Report or Stage 3 Investigation is required for this incident.
                </p>
                <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
                  <button
                    className="mod-btn-outline"
                    style={{ padding: "8px 20px", fontSize: "13px", fontWeight: 600 }}
                    onClick={() => setActiveTab("headsUp")}
                  >
                    ← View Filled Heads-Up Form
                  </button>
                  {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
                    <button
                      className="mod-btn-outline"
                      style={{ padding: "8px 20px", fontSize: "13px", fontWeight: 700, color: "#d97706", borderColor: "rgba(245, 158, 11, 0.4)", background: "rgba(245, 158, 11, 0.08)" }}
                      onClick={() => {
                        setReopenReason("");
                        setReopenError("");
                        setReopenSignature(false);
                        setShowReopenModal(true);
                      }}
                      title="Reopen this incident for further updates"
                    >
                      ↺ Reopen Incident
                    </button>
                  )}
                  {headsUpApproved && !isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && !isObserverUser() && (
                    <button
                      className="mod-btn-primary im-btn-primary"
                      style={{ background: "var(--color-risk, #dc2626)", padding: "8px 20px", fontSize: "13px", fontWeight: 700 }}
                      onClick={async () => {
                        try {
                          const userName = getLoggedInUser() || "Site HSE Admin";
                          await closeIncident(id, { closedBy: userName });
                          showSuccess("Incident Closed Successfully!");
                          navigate("/incident-management/list");
                        } catch (err) {
                          const msg = err.response?.data?.message || err.message || "Failed to close incident";
                          showError(Array.isArray(msg) ? msg[0] : msg);
                        }
                      }}
                    >
                      Close Incident
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : !headsUpApproved && !isClosed ? (
            <div className="mod-card"><div className="mod-card-body"><div className="locked-state">
              <div className="locked-icon"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></svg></div>
              <div className="locked-title">Initial Incident Report Not Yet Available</div>
              <div className="locked-text">Available after the Heads-Up Notification is completed and approved. Due by <b>{stages.initialReport.dueLabel || "24h from event"}</b>.</div>
            </div></div></div>
          ) : (!initialReportStarted && !hasInitialReportData && !initialReportSubmitted && !isClosed) ? (
            <div className="mod-card" style={{ padding: "80px 32px", textAlign: "center", borderTop: "4px solid var(--accent-primary)" }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text-main)", marginBottom: 12 }}>Initial Incident Report (24hr)</div>
              <div style={{ color: "var(--text-muted)", marginBottom: 24, fontSize: 14 }}>The Heads-Up Notification has been approved. You can now begin the 24-hour Initial Incident Report.</div>
              {!isObserverUser() ? (
                <button className="mod-btn-primary im-btn-primary" style={{ padding: "10px 24px", fontSize: 14 }} onClick={() => { setInitialReportStarted(true); setIsEditingInitialReport(false); window.scrollTo(0, 0); }}>Start Initial Report</button>
              ) : (
                <div style={{ display: "inline-block", padding: "8px 16px", borderRadius: 8, background: "var(--bg-dark)", border: "1px solid var(--border-color)", fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
                  Read-Only View — Initial Incident Report has not been submitted yet.
                </div>
              )}
            </div>
          ) : (
            <div className="mod-card">
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="mod-card-title">Initial Incident Report (24hr)</span>
                  {initialReportApproved ? (
                    <span className="inv-chip chip-done">Completed</span>
                  ) : (isEditingInitialReport && initialReportSubmitted) ? (
                    <span className="inv-chip chip-inprogress">Editing</span>
                  ) : initialReportSubmitted ? (
                    <span
                      className="inv-chip chip-current"
                      style={{ cursor: !isContractorUser() ? "pointer" : "default" }}
                      title={!isContractorUser() ? "Click to scroll down to Review Section" : undefined}
                      onClick={() => !isContractorUser() && scrollToReviewSection("initialReport")}
                    >
                      In Review
                    </span>
                  ) : (
                    <span className="inv-chip chip-upcoming">In Progress</span>
                  )}
                  {initialReportData?.lateSubmissionReason && (
                    <span style={{ background: "#fee2e2", color: "#991b1b", border: "1px solid #fecdd3", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase" }}>
                      Late Submission
                    </span>
                  )}
                </div>
                {(initialReportApproved || initialReportSubmitted) && (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="mod-btn-outline"
                      style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-main)", borderColor: "var(--border-color)" }}
                      onClick={() => {
                        setPdfTargetForm("initialReport");
                        setShowPdfExport(true);
                      }}
                      title="View full clean Initial Report in modal"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                      View in Modal
                    </button>
                    {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "6px", color: "#d97706", borderColor: "rgba(245, 158, 11, 0.4)", background: "rgba(245, 158, 11, 0.08)" }}
                        onClick={() => {
                          setReopenReason("");
                          setReopenError("");
                          setReopenSignature(false);
                          setShowReopenModal(true);
                        }}
                        title="Reopen this incident for further updates"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="1 4 1 10 7 10"></polyline>
                          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                        </svg>
                        Reopen Incident
                      </button>
                    )}
                    {!isClosed && !isObserverUser() && (!initialReportApproved || isReopenedToStep2) && !isEditingInitialReport && initialReportSubmitted && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--accent-primary, #3b82f6)", borderColor: "var(--accent-primary, #3b82f6)" }}
                        onClick={() => {
                          setIsEditingInitialReport(true);
                          if (!irEditorName) setIrEditorName(getLoggedInUser() || "");
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                        Edit Report Form
                      </button>
                    )}
                    {isEditingInitialReport && initialReportSubmitted && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "6px 12px", fontSize: "12px", fontWeight: 600 }}
                        onClick={() => setIsEditingInitialReport(false)}
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button
                      type="button"
                      className="mod-btn-primary"
                      style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}
                      onClick={() => handleExportSingleForm("initialReport", "Initial Incident Report")}
                      disabled={downloadingForm === "initialReport"}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                      {downloadingForm === "initialReport" ? formDownloadLabel : "Download Form 2 PDF"}
                    </button>
                  </div>
                )}
                <div style={{ width: "100%", fontSize: "13px", color: "#b45309", background: "#fef3c7", border: "1px solid #fde68a", padding: "10px 16px", borderRadius: "8px", fontWeight: "600", display: "flex", overflow: "hidden", whiteSpace: "nowrap", marginTop: "8px" }}>
                  <marquee scrollamount="5">⚠️ Must be completed within 24 hours of the incident occurrence.</marquee>
                </div>
              </div>
              {initialReportData?.lateSubmissionReason && (
                <div style={{ margin: "16px 20px 0", padding: "12px 16px", background: "#fff1f2", border: "1px solid #fecdd3", borderLeft: "4px solid #e11d48", borderRadius: "6px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#9f1239", textTransform: "uppercase", letterSpacing: "0.5px" }}>⚠️ Reason for Late Submission (24-Hour Deadline Exceeded)</div>
                  <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#881337", marginTop: "4px" }}>{initialReportData.lateSubmissionReason}</div>
                </div>
              )}
              <div className="mod-card-body">
                {isReopenedToStep2 && (
                  <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: 13, display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 18 }}>⚠️</span>
                    <div>
                      <strong>Initial Incident Report (Step 2) is currently REOPENED.</strong> You can edit and update this report. Upon submission, the Department will review and sign off.
                    </div>
                  </div>
                )}
                <fieldset disabled={isObserverUser() || (!isEditingInitialReport && initialReportSubmitted)} style={{ border: "none", padding: 0, margin: 0, opacity: (!isEditingInitialReport && initialReportSubmitted) ? 0.95 : 1 }}>
                  {/* A. Heads-Up Summary & Incident Title */}
                  <div className="fsec" id="initial-report-incident-section"><div className="fsec-title">A. Incident Details & Heads-Up Summary</div>
                    <div className="mod-form-group" style={{ marginBottom: "14px" }}>
                      <label className="mod-form-label">Incident Title <span style={{ color: "#DC2626" }}>*</span></label>
                      <input
                        type="text"
                        className="mod-form-input"
                        placeholder="Enter incident title..."
                        value={irTitle}
                        onChange={(e) => {
                          setIrTitle(e.target.value);
                          if (irErrors.irTitle) setIrErrors(prev => ({ ...prev, irTitle: null }));
                        }}
                      />
                      {irErrors.irTitle && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irTitle}</span>}
                    </div>
                    <div className="readonly-box">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <b>Incident Category:</b> {huCategories[0] || rawIncident?.headsUp?.categories?.[0] || rawIncident?.headsUp?.category || (initialReportSubmitted ? "—" : (incident.categories?.[0] || incident.category || "—"))}
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowIrCategoryReferenceTable(prev => !prev);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setShowIrCategoryReferenceTable(prev => !prev);
                            }
                          }}
                          title={showIrCategoryReferenceTable ? "Hide Incident Category definitions" : "Click to view Incident Management Practice definitions table"}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: showIrCategoryReferenceTable ? "rgba(37, 99, 235, 0.1)" : "transparent",
                            borderRadius: "50%",
                            border: "none",
                            color: showIrCategoryReferenceTable ? "#2563eb" : "#64748b",
                            cursor: "pointer",
                            padding: "2px",
                            flexShrink: 0,
                            pointerEvents: "auto",
                            transition: "all 0.15s ease"
                          }}
                          aria-label="Incident Management Practice definitions"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill={showIrCategoryReferenceTable ? "rgba(37, 99, 235, 0.15)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="16" x2="12" y2="12" />
                            <line x1="12" y1="8" x2="12.01" y2="8" />
                          </svg>
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center" }}>
                        <span><b>Actual Severity:</b> {huActualSeverity && huActualSeverity !== "N/A" ? <SevPill level={huActualSeverity} /> : (incident.actualSeverity ? <SevPill level={incident.actualSeverity} /> : <SevPill level="N/A" />)}</span>
                        <span><b>Potential Severity:</b> {huPotentialSeverity && huPotentialSeverity !== "N/A" ? <SevPill level={huPotentialSeverity} /> : (incident.potentialSeverity ? <SevPill level={incident.potentialSeverity} /> : <SevPill level="N/A" />)}</span>
                      </div>
                      <div><b>Location:</b> {incident.buildingName ? `${incident.buildingName}${incident.floorLevel ? ' - ' + incident.floorLevel : ''}` : (incident.building || incident.location || "—")}</div>
                      <div><b>Description:</b> {headsUpData?.descriptionWhatHappened || headsUpData?.whatHappened || headsUpData?.descriptionConsequence || incident.description || incident.details || "—"}</div>
                    </div>
                  </div>

                  <div className="fsec">
                    <div className="fsec-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span>B. Incident Category <span style={{ color: "#DC2626" }}>*</span></span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowIrCategoryReferenceTable(prev => !prev);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setShowIrCategoryReferenceTable(prev => !prev);
                          }
                        }}
                        title={showIrCategoryReferenceTable ? "Hide Incident Category definitions" : "Click to view Incident Management Practice definitions table"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: showIrCategoryReferenceTable ? "rgba(37, 99, 235, 0.1)" : "transparent",
                          borderRadius: "50%",
                          border: "none",
                          color: showIrCategoryReferenceTable ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: "2px",
                          flexShrink: 0,
                          pointerEvents: "auto",
                          transition: "all 0.15s ease"
                        }}
                        aria-label="Incident Management Practice definitions"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill={showIrCategoryReferenceTable ? "rgba(37, 99, 235, 0.15)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </span>
                    </div>

                    {showIrCategoryReferenceTable && (
                      <div style={{ pointerEvents: "auto", marginTop: "12px", marginBottom: "16px" }}>
                        <IncidentCategoryReferenceTable onClose={() => setShowIrCategoryReferenceTable(false)} />
                      </div>
                    )}

                    <div className="fsec-note">The categorisation may change following the incident investigation.</div>
                    {irErrors.irCategories && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", marginBottom: "8px", display: "block" }}>{irErrors.irCategories}</span>}

                    <div style={{ maxWidth: "480px", marginTop: "10px" }}>
                      <IncidentCategoryDropdown
                        options={incidentCategories}
                        value={irCategories[0] || ""}
                        onChange={(cat) => handleIrCategoryToggle(cat)}
                        placeholder="Select Incident Category..."
                        hasError={Boolean(irErrors.irCategories)}
                        disabled={isObserverUser() || (!isEditingInitialReport && initialReportSubmitted)}
                        id="ir-incident-category-dropdown"
                      />
                    </div>

                    {irCategories.some(c => String(c).toLowerCase() === 'other' || String(c).toLowerCase() === 'others' || String(c).startsWith('Other:') || String(c).startsWith('Others:')) && (
                      <div className="mod-form-group" style={{ marginTop: 12, maxWidth: "480px" }}>
                        <label className="mod-form-label">Other Category</label>
                        <input className="mod-form-input" placeholder="Specify other incident category..." value={irCategoriesOther} onChange={e => setIrCategoriesOther(e.target.value)} />
                      </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "16px" }}>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Safety Category <span style={{ color: "#DC2626" }}>*</span></label>
                        <select
                          className="mod-form-select"
                          style={irErrors.irSafetyCategory ? { borderColor: "#DC2626" } : undefined}
                          value={irSafetyCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            setIrSafetyCategory(val);
                            setIrSubcategory(val === "Other" ? "Please Fill" : "");
                            setIrCustomSubcategory("");
                            setIrErrors(prev => ({ ...prev, irSafetyCategory: null, irSubcategory: null, irCustomSubcategory: null }));
                          }}
                        >
                          <option value="">-- Select category --</option>
                          {SAFETY_CATEGORIES.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        {irErrors.irSafetyCategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irSafetyCategory}</span>}
                      </div>

                      <div className="mod-form-group">
                        <label className="mod-form-label">Subcategory <span style={{ color: "#DC2626" }}>*</span></label>
                        <select
                          className="mod-form-select"
                          style={irErrors.irSubcategory ? { borderColor: "#DC2626" } : undefined}
                          value={irSubcategory}
                          disabled={!irSafetyCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            setIrSubcategory(val);
                            if (val !== "Please Fill") setIrCustomSubcategory("");
                            setIrErrors(prev => ({ ...prev, irSubcategory: null, irCustomSubcategory: null }));
                          }}
                        >
                          <option value="">-- Select subcategory --</option>
                          {getSafetySubcategories(irSafetyCategory).map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        {irErrors.irSubcategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irSubcategory}</span>}
                      </div>
                    </div>

                    {(irSafetyCategory === "Other" || irSubcategory === "Please Fill") && (
                      <div className="mod-form-group" style={{ marginTop: "12px" }}>
                        <label className="mod-form-label">Specify Other Detail <span style={{ color: "#DC2626" }}>*</span></label>
                        <input
                          type="text"
                          className="mod-form-input"
                          style={irErrors.irCustomSubcategory ? { borderColor: "#DC2626" } : undefined}
                          placeholder="Enter custom safety category detail..."
                          value={irCustomSubcategory}
                          onChange={(e) => {
                            setIrCustomSubcategory(e.target.value);
                            if (irErrors.irCustomSubcategory) setIrErrors(prev => ({ ...prev, irCustomSubcategory: null }));
                          }}
                        />
                        {irErrors.irCustomSubcategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irCustomSubcategory}</span>}
                      </div>
                    )}

                    {(() => {
                      const currentIrCat = irCategories[0] || "";
                      const irSevConfig = getCategorySeverityConfig(currentIrCat, irActualSeverity);
                      const effActual = irSevConfig.isActualFixed ? irSevConfig.actualValue : (irActualSeverity === "N/A" ? "" : irActualSeverity);
                      const effPotential = irSevConfig.isPotentialFixed ? "N/A" : (irPotentialSeverity === "N/A" ? "" : irPotentialSeverity);
                      const isDisabled = isObserverUser() || (!isEditingInitialReport && initialReportSubmitted);

                      return (
                        <>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px", marginTop: "16px" }}>
                            <div className="mod-form-group">
                              <label className="mod-form-label">
                                Actual Severity Assessment {!irSevConfig.isActualNA && <span style={{ color: "#DC2626" }}>*</span>}
                              </label>
                              <SeverityDropdown
                                id="ir-actual-severity-dropdown"
                                value={effActual}
                                onChange={(val) => {
                                  const newConfig = getCategorySeverityConfig(currentIrCat, val);
                                  setIrActualSeverity(val);
                                  if (newConfig.isPotentialFixed) {
                                    setIrPotentialSeverity("N/A");
                                  } else if (irPotentialSeverity === "N/A" || (irPotentialSeverity && !newConfig.allowedPotentialLevels.includes(Number(irPotentialSeverity)))) {
                                    setIrPotentialSeverity("");
                                  }
                                  if (irErrors?.irActualSeverity) {
                                    setIrErrors(prev => ({ ...prev, irActualSeverity: null }));
                                  }
                                }}
                                placeholder="Select Actual Severity"
                                disabled={isDisabled || irSevConfig.isActualFixed}
                                allowedLevels={irSevConfig.allowedActualLevels}
                              />
                              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                                what actually happened
                                {irSevConfig.noteActual && (
                                  <span style={{ color: "#DC2626", fontWeight: 600, marginLeft: "6px" }}>• {irSevConfig.noteActual}</span>
                                )}
                              </div>
                              {irErrors?.irActualSeverity && (
                                <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irActualSeverity}</span>
                              )}
                            </div>

                            <div className="mod-form-group">
                              <label className="mod-form-label">
                                Potential Severity Assessment {!irSevConfig.isPotentialFixed && <span style={{ color: "#DC2626" }}>*</span>}
                              </label>
                              <SeverityDropdown
                                id="ir-potential-severity-dropdown"
                                value={effPotential}
                                onChange={(val) => {
                                  setIrPotentialSeverity(val);
                                  if (irErrors?.irPotentialSeverity) {
                                    setIrErrors(prev => ({ ...prev, irPotentialSeverity: null }));
                                  }
                                }}
                                placeholder="Select Potential Severity"
                                disabled={isDisabled || irSevConfig.isPotentialFixed}
                                allowedLevels={irSevConfig.allowedPotentialLevels}
                              />
                              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                                what could realistically have happened under slightly different circumstances
                                {irSevConfig.notePotential && (
                                  <span style={{ color: "#DC2626", fontWeight: 600, marginLeft: "6px" }}>• {irSevConfig.notePotential}</span>
                                )}
                              </div>
                              {irErrors?.irPotentialSeverity && (
                                <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irPotentialSeverity}</span>
                              )}
                            </div>
                          </div>

                          {(() => {
                            const isHipo = Number(effActual) >= 4 || Number(effPotential) >= 4;
                            return isHipo ? (
                              <div style={{ marginTop: "12px", padding: "10px 14px", background: "rgba(227, 43, 80, 0.1)", border: "1px solid rgba(227, 43, 80, 0.3)", borderRadius: "6px", color: "#E32B50", fontSize: "13px", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                                Critical Incident — Level 3 / Escalated Investigation Protocol Applies.
                              </div>
                            ) : null;
                          })()}
                        </>
                      );
                    })()}
                  </div>

                  {(() => {
                    const activeIncidentCats = (irCategories.length > 0 ? irCategories : (incident?.categories || [])).map(c => String(c).toLowerCase());

                    const isEnvIncident = activeIncidentCats.some(c => c.includes("environment") || c.includes("environ"));
                    const isPropDamageIncident = activeIncidentCats.some(c => c.includes("property"));

                    if (isEnvIncident) {
                      return (
                        <div className="fsec">
                          <div className="fsec-title" style={{ color: "var(--color-caution)" }}>C. Environmental Incident Details</div>
                          <div style={{ background: "var(--color-caution-bg)", border: "1px solid rgba(217,119,6,0.3)", borderRadius: "8px", padding: "16px" }}>
                            <div className="mod-form-group" style={{ marginBottom: "16px" }}>
                              <label className="mod-form-label">Type of Spillage <span style={{ color: "#DC2626" }}>*</span></label>
                              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "8px" }}>
                                {["Oil and hydrocarbon spills", "Chemical Spill", "Paint Spill", "Other"].map(opt => (
                                  <label key={opt} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                                    <input type="checkbox" checked={irEnvSpillType.includes(opt)} onChange={() => handleEnvToggle("irEnvSpillType", opt)} /> {opt}
                                  </label>
                                ))}
                              </div>
                              {irEnvSpillType.includes("Other") && (
                                <input type="text" className="mod-form-input" placeholder="Specify other type of spillage..." value={irEnvSpillOther} onChange={e => setIrEnvSpillOther(e.target.value)} />
                              )}
                              {irErrors.irEnvSpillType && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irEnvSpillType}</span>}
                            </div>
                            <div className="mod-form-group full-width" style={{ marginBottom: "16px" }}>
                              <label className="mod-form-label">What has been spilled: <span style={{ color: "#DC2626" }}>*</span></label>
                              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px" }}>Include the chemical name from the SDS, if available at the time of reporting</div>
                              <textarea className="mod-form-textarea" style={{ borderColor: irErrors.irEnvSpillSubstance ? "#DC2626" : undefined }} value={irEnvSpillSubstance} onChange={e => { setIrEnvSpillSubstance(e.target.value); if (irErrors.irEnvSpillSubstance) setIrErrors({ ...irErrors, irEnvSpillSubstance: null }); }} rows={2} placeholder="What was spilled?"></textarea>
                              {irErrors.irEnvSpillSubstance && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irEnvSpillSubstance}</span>}
                            </div>
                            <div className="grid-2" style={{ gap: "16px", marginBottom: "16px" }}>
                              <div className="mod-form-group">
                                <label className="mod-form-label">Cause of Spillage: <span style={{ color: "#DC2626" }}>*</span></label>
                                <input type="text" className="mod-form-input" style={{ borderColor: irErrors.irEnvSpillCause ? "#DC2626" : undefined }} value={irEnvSpillCause} onChange={e => { setIrEnvSpillCause(e.target.value); if (irErrors.irEnvSpillCause) setIrErrors({ ...irErrors, irEnvSpillCause: null }); }} placeholder="Enter cause of spillage" />
                                {irErrors.irEnvSpillCause && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irEnvSpillCause}</span>}
                              </div>
                              <div className="mod-form-group">
                                <label className="mod-form-label">Approximate quantity of spillage (Liter /Kg): <span style={{ color: "#DC2626" }}>*</span></label>
                                <input type="text" className="mod-form-input" style={{ borderColor: irErrors.irEnvSpillQuantity ? "#DC2626" : undefined }} value={irEnvSpillQuantity} onChange={e => { setIrEnvSpillQuantity(e.target.value); if (irErrors.irEnvSpillQuantity) setIrErrors({ ...irErrors, irEnvSpillQuantity: null }); }} placeholder="e.g. 50 Liters" />
                                {irErrors.irEnvSpillQuantity && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irEnvSpillQuantity}</span>}
                              </div>
                            </div>
                            <div className="mod-form-group" style={{ marginBottom: "16px" }}>
                              <label className="mod-form-label">Specify if the spillage enter the rainwater system, process wastewater system, soil, asphalt etc. <span style={{ color: "#DC2626" }}>*</span></label>
                              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "8px", marginBottom: "8px" }}>
                                {["Rainwater", "Process", "Soil", "Other"].map(opt => (
                                  <label key={opt} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", cursor: "pointer" }}>
                                    <input type="checkbox" checked={irEnvSystemEntered.includes(opt)} onChange={() => handleEnvToggle("irEnvSystemEntered", opt)} /> {opt}
                                  </label>
                                ))}
                              </div>
                              {irEnvSystemEntered.includes("Other") && (
                                <input type="text" className="mod-form-input" placeholder="Specify other entry location..." value={irEnvSystemOther} onChange={e => setIrEnvSystemOther(e.target.value)} style={{ marginTop: "8px" }} />
                              )}
                              {irErrors.irEnvSystemEntered && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irEnvSystemEntered}</span>}
                            </div>
                            <div className="mod-form-group">
                              <label className="mod-form-label">Containment & Cleanup Actions Taken</label>
                              <textarea className="mod-form-textarea" placeholder="Describe deployment of spill kits, absorbents, and disposal..." value={irEnvContainment} onChange={e => setIrEnvContainment(e.target.value)} rows={3}></textarea>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    if (isPropDamageIncident) {
                      return (
                        <div className="fsec">
                          <div className="fsec-title">C. Property Damage & Asset Details</div>
                          <div className="grid-2">
                            <div className="mod-form-group">
                              <label className="mod-form-label">Damaged Asset / Equipment / Structure</label>
                              <input className="mod-form-input" placeholder="e.g. Site boundary wall / Scaffolding" value={irPropDamaged} onChange={e => setIrPropDamaged(e.target.value)} />
                            </div>
                            <div className="mod-form-group">
                              <label className="mod-form-label">Plant / Vehicle Involved</label>
                              <input className="mod-form-input" placeholder="e.g. Forklift FL-04" value={irPropEquipmentInvolved} onChange={e => setIrPropEquipmentInvolved(e.target.value)} />
                            </div>
                            <div className="mod-form-group">
                              <label className="mod-form-label">Estimated Repair / Replacement Cost</label>
                              <input className="mod-form-input" placeholder="e.g. $5,000 / 35,000 DKK" value={irPropEstimatedCost} onChange={e => setIrPropEstimatedCost(e.target.value)} />
                            </div>
                          </div>
                          <div className="mod-form-group" style={{ marginTop: 12 }}>
                            <label className="mod-form-label">Description & Extent of Damage</label>
                            <textarea className="mod-form-textarea" placeholder="Describe the severity and damage sustained..." value={irPropDamageDesc} onChange={e => setIrPropDamageDesc(e.target.value)}></textarea>
                          </div>
                          <div className="mod-form-group" style={{ marginTop: 12 }}>
                            <label className="mod-form-label">Immediate Containment / Isolation Action Taken</label>
                            <textarea className="mod-form-textarea" placeholder="Describe lock-out, tag-out, or area isolation..." value={irPropImmediateAction} onChange={e => setIrPropImmediateAction(e.target.value)}></textarea>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="fsec"><div className="fsec-title">C. Injured / Ill Person Details</div>
                        <div className="grid-2">
                          <div className="mod-form-group">
                            <label className="mod-form-label">Name of Injured / Ill Person <span style={{ color: "#DC2626" }}>*</span></label>
                            <input className="mod-form-input" placeholder="Name..." value={irInjuredName} onChange={e => { setIrInjuredName(e.target.value); if (irErrors.irInjuredName) setIrErrors({ ...irErrors, irInjuredName: null }) }} />
                            {irErrors.irInjuredName && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{irErrors.irInjuredName}</span>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Company <span style={{ color: "#DC2626" }}>*</span></label>
                            <input className="mod-form-input" value={irInjuredCompany} onChange={e => { setIrInjuredCompany(e.target.value); if (irErrors.irInjuredCompany) setIrErrors({ ...irErrors, irInjuredCompany: null }) }} />
                            {irErrors.irInjuredCompany && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{irErrors.irInjuredCompany}</span>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Manager / Supervisor <span style={{ color: "#DC2626" }}>*</span></label>
                            <input className="mod-form-input" placeholder="Supervisor Name" value={irInjuredSupervisor} onChange={e => { setIrInjuredSupervisor(e.target.value); if (irErrors.irInjuredSupervisor) setIrErrors({ ...irErrors, irInjuredSupervisor: null }) }} />
                            {irErrors.irInjuredSupervisor && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{irErrors.irInjuredSupervisor}</span>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Job Title <span style={{ color: "#DC2626" }}>*</span></label>
                            <input className="mod-form-input" placeholder="e.g. Electrician" value={irInjuredJobTitle} onChange={e => { setIrInjuredJobTitle(e.target.value); if (irErrors.irInjuredJobTitle) setIrErrors({ ...irErrors, irInjuredJobTitle: null }) }} />
                            {irErrors.irInjuredJobTitle && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{irErrors.irInjuredJobTitle}</span>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">LENGTH OF SERVICE IN THE PROJECT<span style={{ color: "#DC2626" }}>*</span></label>
                            <input className="mod-form-input" placeholder="e.g. 2 years" value={irLengthOfService} onChange={e => { setIrLengthOfService(e.target.value); if (irErrors.irLengthOfService) setIrErrors({ ...irErrors, irLengthOfService: null }) }} />
                            {irErrors.irLengthOfService && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{irErrors.irLengthOfService}</span>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Years of Experience in Role <span style={{ color: "#DC2626" }}>*</span></label>
                            <input className="mod-form-input" placeholder="e.g. 5 years" value={irExperienceInRole} onChange={e => { setIrExperienceInRole(e.target.value); if (irErrors.irExperienceInRole) setIrErrors({ ...irErrors, irExperienceInRole: null }) }} />
                            {irErrors.irExperienceInRole && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{irErrors.irExperienceInRole}</span>}
                          </div>
                        </div>
                        <div className="mod-form-group" style={{ marginTop: 8 }}>
                          <label className="mod-form-label">What was the worker doing at the time of the incident? <span style={{ color: "#DC2626" }}>*</span></label>
                          <textarea className="mod-form-textarea" placeholder="Describe the task / activity being performed..." value={irWorkerActivity} onChange={e => { setIrWorkerActivity(e.target.value); if (irErrors.irWorkerActivity) setIrErrors({ ...irErrors, irWorkerActivity: null }) }}></textarea>
                          {irErrors.irWorkerActivity && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irWorkerActivity}</span>}
                        </div>
                      </div>
                    );
                  })()}

                  {/* E. Incident Description (Now D) */}
                  <div className="fsec"><div className="fsec-title">D. INCIDENT DESCRIPTION <span style={{ color: "#DC2626" }}>*</span></div>
                    <div className="mod-form-group">
                      <textarea className="mod-form-textarea" style={{ minHeight: 120, borderColor: irErrors.irDescription ? "#DC2626" : undefined }} value={irDescription} onChange={e => { setIrDescription(e.target.value); if (irErrors.irDescription) setIrErrors({ ...irErrors, irDescription: null }) }} placeholder="Describe in detail what happened, including the sequence of events..."></textarea>
                      {irErrors.irDescription && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irDescription}</span>}
                    </div>
                  </div>

                  {/* F. Photos (Now E) */}
                  <div className="fsec"><div className="fsec-title">E. Photos & Attachments from the incident location <span style={{ color: "#DC2626" }}>*</span></div>
                    <div className="fsec-note">Minimum of 2 and maximum of 10 files (max 20 MB per file). Supported: JPG, PNG, WEBP, GIF, HEIC, PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, CSV. For environmental incidents, include one photo before the spill is contained and one after.</div>

                    {irErrors.photos && <div style={{ fontSize: "0.85rem", color: "#DC2626", marginBottom: "8px", fontWeight: "bold" }}>{irErrors.photos}</div>}

                    <input type="file" accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv" multiple ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileUpload} />

                    {!isObserverUser() && !isCameraActive && (!initialReportSubmitted || isEditingInitialReport) && (
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <button className="mod-btn-outline" onClick={startCamera} style={{ padding: "4px 12px", fontSize: "12px" }}>Take Photo</button>
                        <button className="mod-btn-outline" onClick={() => fileInputRef.current.click()} style={{ padding: "4px 12px", fontSize: "12px" }}>Upload Photo / Document</button>
                        <span style={{ fontSize: "12px", color: photos.length > 10 ? "#DC2626" : "var(--text-muted)", fontWeight: photos.length > 10 ? 700 : 500 }}>
                          {photos.length}/10 files (max 20 MB each)
                        </span>
                      </div>
                    )}

                    {isCameraActive && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ width: "100%", maxWidth: 480, height: 320, background: "#ccc", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-main)", overflow: "hidden", position: "relative" }}>
                          <video ref={videoRef} autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }}></video>
                          <canvas ref={canvasRef} style={{ display: 'none' }}></canvas>
                        </div>
                        <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
                          <button type="button" onClick={capturePhoto} style={{ background: "var(--accent-primary)", color: "#fff", border: "none", borderRadius: 6, padding: "6px 16px", fontWeight: 700, cursor: "pointer" }}>Capture</button>
                          <button type="button" className="mod-btn-outline" onClick={turnCamera} style={{ padding: "6px 16px" }}>Turn Camera</button>
                          <button type="button" className="mod-btn-outline" onClick={stopCamera} style={{ padding: "6px 16px" }}>Stop Camera</button>
                        </div>
                        <div style={{ fontSize: 13, color: photos.length > 10 ? "#DC2626" : "var(--text-muted)", marginTop: 8 }}>{photos.length}/10 files (max 20 MB each)</div>
                      </div>
                    )}

                    <div className="photo-grid" style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 12 }}>
                      {photos.length === 0 && !isCameraActive && (
                        <div className="photo-thumb" style={{ width: 100, height: 100, background: "var(--bg-dark)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "11px", border: "1px solid var(--border-color)", borderRadius: 8 }}>No photos</div>
                      )}
                      {photos.map((p, idx) => {
                        const docInfo = getFileAttachmentInfo(p);
                        const fileSrc = typeof p === "object" ? p.data : getAttachmentUrl(p);
                        const isFailed = failedImages[`ir_${idx}`];
                        const showAsDoc = docInfo.isDoc || isFailed;
                        return (
                          <div
                            key={idx}
                            style={{
                              position: "relative",
                              width: 120,
                              height: 120,
                              borderRadius: 8,
                              overflow: "hidden",
                              border: "1px solid var(--border-color)",
                              background: showAsDoc ? (docInfo.bg || "#f8fafc") : "#f8fafc",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                              transition: "all 0.15s ease"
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
                                <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 6px", borderRadius: 4, background: docInfo.color || "#ef4444", color: "#fff", display: "inline-block" }}>
                                  {docInfo.type || "DOC / PDF"}
                                </span>
                                <div style={{ fontSize: 10, color: "#334155", marginTop: 6, maxWidth: 104, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", margin: "6px auto 0" }}>
                                  {docInfo.name || `Document ${idx + 1}`}
                                </div>
                                <span style={{ fontSize: 9, color: "var(--accent-primary, #2563eb)", marginTop: 4, display: "block", textDecoration: "underline" }}>
                                  Click to open
                                </span>
                              </div>
                            ) : (
                              <img
                                src={fileSrc}
                                alt={`Captured ${idx}`}
                                onError={() => setFailedImages(prev => ({ ...prev, [`ir_${idx}`]: true }))}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            )}
                            {!isObserverUser() && (!initialReportSubmitted || isEditingInitialReport) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removePhoto(idx);
                                }}
                                style={{ position: "absolute", top: 4, right: 4, background: "var(--color-risk, #dc2626)", color: "#fff", border: "none", borderRadius: "50%", width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 14, fontWeight: "bold", zIndex: 10 }}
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

                  {/* G, H, I, J Conditional on Injury Categories */}
                  {(() => {
                    const activeIncidentCats = (irCategories.length > 0 ? irCategories : (incident?.categories || [])).map(c => String(c).toLowerCase());
                    const INJURY_CATS = ["no treatment injury", "first aid injury", "medical treatment injury", "restricted work injury", "lost time injury", "permanent disability", "fatality", "occupational illness", "personal injury"];
                    const isLostTimeCase = Boolean(
                      isTreatmentLostTime(irTreatmentProvided) ||
                      isCategoryLostTime(irCategories) ||
                      activeIncidentCats.some(c => c.includes("lost time")) ||
                      isCategoryLostTime(incident?.categories) ||
                      isCategoryLostTime(incident?.category)
                    );

                    const isInjuryIncident = activeIncidentCats.some(c => INJURY_CATS.includes(c) || c.includes("injury") || c.includes("lost time")) || isLostTimeCase;

                    if (!isInjuryIncident) return null;

                    return (
                      <>
                        {/* G. Injury / Illness Information */}
                        <div className="fsec">
                          <div className="fsec-title" style={{ justifyContent: "space-between" }}>
                            <span>G. Injury / Illness Information</span>
                          </div>
                          <div className="mod-form-group"><label className="mod-form-label">Nature of Injury</label>
                            <textarea className="mod-form-textarea" placeholder="e.g. Laceration to left hand, sprained ankle..." value={irNatureOfInjury} onChange={e => setIrNatureOfInjury(e.target.value)}></textarea>
                          </div>
                          <div className="grid-2">
                            <div className="mod-form-group">
                              <label className="mod-form-label">
                                Treatment Provided {isLostTimeCase && <span style={{ color: "#DC2626" }}>*</span>}
                              </label>
                              <select
                                className={`mod-form-select ${irErrors.irTreatmentProvided ? "mod-input-error" : ""}`}
                                style={{ borderColor: irErrors.irTreatmentProvided ? "#DC2626" : undefined }}
                                value={Array.isArray(irTreatmentProvided) ? (irTreatmentProvided[0] || "") : (irTreatmentProvided || "")}
                                onChange={e => {
                                  const val = e.target.value;
                                  setIrTreatmentProvided(val);
                                  if (irErrors?.irTreatmentProvided) {
                                    setIrErrors(prev => ({ ...prev, irTreatmentProvided: null }));
                                  }
                                }}
                              >
                                <option value="">Select...</option>
                                {TREATMENT_PROVIDED.map(s => <option key={s} value={s}>{s}</option>)}
                              </select>
                              {irErrors.irTreatmentProvided && (
                                <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>
                                  {irErrors.irTreatmentProvided}
                                </span>
                              )}
                            </div>
                            {isLostTimeCase && (
                              <div className="mod-form-group">
                                <label className="mod-form-label">
                                  ANTICIPATED ABSENCE FROM WORK
                                </label>
                                <input
                                  className="mod-form-input"
                                  placeholder="e.g. 3 days, 2 weeks, None, Unknown..."
                                  value={irAnticipatedAbsence}
                                  onChange={e => {
                                    setIrAnticipatedAbsence(e.target.value);
                                  }}
                                />
                              </div>
                            )}
                          </div>
                          {isLostTimeCase && (
                            <div className="mod-form-group" style={{ marginTop: "12px" }}>
                              <label className="mod-form-label">
                                EASY Code / EASY Number <span style={{ color: "#DC2626" }}>*</span>
                              </label>
                              <input
                                type="text"
                                className={`mod-form-input ${irErrors.irEasyCode ? "mod-input-error" : ""}`}
                                style={{ borderColor: irErrors.irEasyCode ? "#DC2626" : undefined }}
                                placeholder="e.g. EASY-2026-XXXX..."
                                value={irEasyCode}
                                onChange={e => {
                                  setIrEasyCode(e.target.value);
                                  setInvEasyCode(e.target.value);
                                  if (irErrors.irEasyCode) {
                                    setIrErrors(prev => ({ ...prev, irEasyCode: null }));
                                  }
                                }}
                              />
                              {irErrors.irEasyCode && (
                                <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>
                                  {irErrors.irEasyCode}
                                </span>
                              )}
                              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px" }}>
                                Note: Detailed EASY documentation containing personal or health information must not be attached. Only the relevant EASY code/number may be reported.
                              </div>
                            </div>
                          )}
                        </div>

                        {/* H. Type of Accident Categories */}
                        <div className="fsec"><div className="fsec-title">H. Type of Accident Categories <span style={{ color: "#DC2626" }}>*</span></div>
                          <div className="fsec-note">Select all accident categories that apply.</div>
                          {irErrors.irAccidentCategories && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", marginBottom: "8px", display: "block" }}>{irErrors.irAccidentCategories}</span>}
                          <div className="chk-grid-3">
                            {ACCIDENT_TYPE_CATEGORIES.map((cat, i) => {
                              if (!cat) return <div key={`empty-${i}`} />;
                              return (
                                <label className="chk" key={cat}>
                                  <input
                                    type="checkbox"
                                    checked={irAccidentCategories.includes(cat)}
                                    onChange={e => {
                                      if (irErrors.irAccidentCategories) setIrErrors({ ...irErrors, irAccidentCategories: null });
                                      if (e.target.checked) setIrAccidentCategories([...irAccidentCategories, cat]);
                                      else setIrAccidentCategories(irAccidentCategories.filter(c => c !== cat));
                                    }}
                                  />
                                  <span>{cat}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        {/* I. Indicate Type(s) of Injury */}
                        <div className="fsec"><div className="fsec-title">I. Indicate Type(s) of Injury <span style={{ color: "#DC2626" }}>*</span></div>
                          <div className="fsec-note">Select all that apply.</div>
                          {irErrors.irInjuryTypes && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", marginBottom: "8px", display: "block" }}>{irErrors.irInjuryTypes}</span>}
                          <div className="chk-grid-3" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "8px 16px", marginBottom: "16px" }}>
                            {INJURY_TYPES.map((cat, i) => {
                              if (!cat) return <div key={`empty-${i}`} />;
                              return (
                                <label className="chk" key={cat}>
                                  <input
                                    type="checkbox"
                                    checked={irInjuryTypes.includes(cat)}
                                    onChange={e => {
                                      if (irErrors.irInjuryTypes) setIrErrors({ ...irErrors, irInjuryTypes: null });
                                      if (e.target.checked) {
                                        setIrInjuryTypes([...irInjuryTypes, cat]);
                                      } else {
                                        setIrInjuryTypes(irInjuryTypes.filter(c => c !== cat));
                                        if (cat === "Other") setIrInjuryOtherText("");
                                      }
                                    }}
                                  />
                                  <span>{cat}</span>
                                </label>
                              );
                            })}
                          </div>
                          {irInjuryTypes.includes("Other") && (
                            <div className="mod-form-group" style={{ marginBottom: "0" }}>
                              <label className="mod-form-label" style={{ textTransform: "none", letterSpacing: "normal", fontWeight: 700 }}>Other (please state):</label>
                              <textarea
                                className="mod-form-textarea"
                                rows="2"
                                value={irInjuryOtherText}
                                onChange={e => setIrInjuryOtherText(e.target.value)}
                              ></textarea>
                            </div>
                          )}
                        </div>

                        {/* J. Parts of the Body Injured */}
                        <div className="fsec"><div className="fsec-title">J. Indicate Parts of the Body Injured <span style={{ color: "#DC2626" }}>*</span></div>
                          <div className="fsec-note">Click the body map to select injured areas, or add manually. Click a highlighted area again to remove it.</div>
                          {irErrors.bodyParts && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", marginBottom: "8px", display: "block" }}>{irErrors.bodyParts}</span>}
                          <div className="bodyj-split" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 12 }}>
                            <div className="bodyj-map" style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: 12, padding: "24px 16px" }}>
                              {(() => {
                                const isPartSelected = (partName, side) => {
                                  if (!bodyParts || bodyParts.length === 0) return false;
                                  return bodyParts.some(item => {
                                    const lowerItem = String(item).toLowerCase();
                                    if (lowerItem.includes('entire body') || lowerItem.includes('multiple locations')) return true;

                                    const lowerPart = String(partName).toLowerCase();
                                    let matchesPart = lowerItem.includes(lowerPart);

                                    if (lowerPart === 'eye' && lowerItem.includes('eye')) matchesPart = true;
                                    if (lowerPart === 'ear' && lowerItem.includes('ear')) matchesPart = true;
                                    if (lowerPart === 'facial' && (lowerItem.includes('facial') || lowerItem.includes('teeth'))) matchesPart = true;

                                    if (lowerPart === 'chest' && (lowerItem.includes('ribs') || lowerItem.includes('torso') || lowerItem.includes('chest'))) matchesPart = true;
                                    if (lowerPart === 'pelvis' && (lowerItem.includes('abdomen') || lowerItem.includes('pelvis'))) matchesPart = true;
                                    if (lowerPart === 'back' && (lowerItem.includes('spine') || lowerItem.includes('back'))) matchesPart = true;
                                    if (lowerPart === 'head' && (lowerItem.includes('cranium') || lowerItem.includes('head'))) matchesPart = true;
                                    if ((lowerPart === 'foot' || lowerPart === 'toe' || lowerPart === 'toe(s)') && (lowerItem.includes('foot') || lowerItem.includes('toe'))) matchesPart = true;
                                    if ((lowerPart === 'hand' || lowerPart === 'finger' || lowerPart === 'finger(s)') && (lowerItem.includes('hand') || lowerItem.includes('finger'))) matchesPart = true;

                                    if (!side) return matchesPart;
                                    const sideLower = side.toLowerCase();
                                    const hasSide = lowerItem.includes(`(${sideLower})`) || lowerItem.includes(` ${sideLower}`) || lowerItem.includes(`_${sideLower}`);
                                    const itemHasNoSide = !lowerItem.includes('(l)') && !lowerItem.includes('(r)') && !lowerItem.includes(' left') && !lowerItem.includes(' right');

                                    return matchesPart && (hasSide || itemHasNoSide);
                                  });
                                };

                                const fillFor = (partName, side) => {
                                  return isPartSelected(partName, side) ? "#ef4444" : "#b4c6e7";
                                };

                                const toggleBodyPart = (partName, side) => {
                                  if (irErrors.bodyParts) setIrErrors({ ...irErrors, bodyParts: null });
                                  const targetLabel = side ? `${partName} (${side})` : partName;
                                  if (bodyParts.includes(targetLabel)) {
                                    setBodyParts(bodyParts.filter(p => p !== targetLabel));
                                  } else {
                                    setBodyParts([...bodyParts, targetLabel]);
                                  }
                                };

                                return (
                                  <div className="body-figs" style={{ display: "flex", justifyContent: "space-around" }}>
                                    {/* FRONT VIEW */}
                                    <div className="body-fig" style={{ textAlign: "center" }}>
                                      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>FRONT VIEW</div>
                                      <svg width="150" height="300" viewBox="0 0 140 280" style={{ cursor: "pointer" }}>
                                        <circle cx="70" cy="24" r="16" fill={fillFor("Head")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Head")} />
                                        <circle cx="70" cy="24" r="9" fill={isPartSelected("Facial area") || isPartSelected("Teeth") || isPartSelected("Eye") ? "#ef4444" : "#ffffff"} stroke="#ffffff" strokeWidth="1" onClick={(e) => { e.stopPropagation(); toggleBodyPart("Facial area"); }} />
                                        <rect x="61" y="42" width="18" height="9" rx="3" fill={fillFor("Neck")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Neck")} />
                                        <circle cx="42" cy="59" r="8" fill={fillFor("Shoulder", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Shoulder", "R")} />
                                        <circle cx="98" cy="59" r="8" fill={fillFor("Shoulder", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Shoulder", "L")} />
                                        <rect x="52" y="53" width="36" height="26" rx="4" fill={fillFor("Chest")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Chest")} />
                                        <rect x="54" y="81" width="32" height="18" rx="3" fill={fillFor("Pelvis or abdomen")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Pelvis or abdomen")} />
                                        <rect x="52" y="101" width="36" height="24" rx="4" fill={fillFor("Pelvis or abdomen")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Pelvis or abdomen")} />
                                        <rect x="36" y="69" width="12" height="38" rx="5" fill={fillFor("Arm, Elbow", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Arm, Elbow", "R")} />
                                        <rect x="92" y="69" width="12" height="38" rx="5" fill={fillFor("Arm, Elbow", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Arm, Elbow", "L")} />
                                        <circle cx="36" cy="112" r="5" fill={isPartSelected("Wrist", "R") || isPartSelected("Hand", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Wrist", "R")} />
                                        <circle cx="104" cy="112" r="5" fill={isPartSelected("Wrist", "L") || isPartSelected("Hand", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Wrist", "L")} />
                                        <rect x="30" y="119" width="12" height="18" rx="6" fill={isPartSelected("Hand", "R") || isPartSelected("Finger(s)", "R") || isPartSelected("Finger", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Hand", "R")} />
                                        <rect x="98" y="119" width="12" height="18" rx="6" fill={isPartSelected("Hand", "L") || isPartSelected("Finger(s)", "L") || isPartSelected("Finger", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Hand", "L")} />
                                        <rect x="52" y="127" width="14" height="48" rx="6" fill={fillFor("Legs, Knee", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "R")} />
                                        <rect x="74" y="127" width="14" height="48" rx="6" fill={fillFor("Legs, Knee", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "L")} />
                                        <circle cx="59" cy="179" r="5" fill={fillFor("Legs, Knee", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "R")} />
                                        <circle cx="81" cy="179" r="5" fill={fillFor("Legs, Knee", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "L")} />
                                        <rect x="53" y="186" width="12" height="44" rx="5" fill={fillFor("Legs, Knee", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "R")} />
                                        <rect x="75" y="186" width="12" height="44" rx="5" fill={fillFor("Legs, Knee", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "L")} />
                                        <circle cx="59" cy="234" r="4" fill={isPartSelected("Ankle", "R") || isPartSelected("Foot", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Ankle", "R")} />
                                        <circle cx="81" cy="234" r="4" fill={isPartSelected("Ankle", "L") || isPartSelected("Foot", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Ankle", "L")} />
                                        <ellipse cx="53" cy="244" rx="10" ry="5" fill={isPartSelected("Foot", "R") || isPartSelected("Toe(s)", "R") || isPartSelected("Toe", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Foot", "R")} />
                                        <ellipse cx="87" cy="244" rx="10" ry="5" fill={isPartSelected("Foot", "L") || isPartSelected("Toe(s)", "L") || isPartSelected("Toe", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Foot", "L")} />
                                      </svg>
                                    </div>

                                    {/* BACK VIEW */}
                                    <div className="body-fig" style={{ textAlign: "center" }}>
                                      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>BACK VIEW</div>
                                      <svg width="150" height="300" viewBox="0 0 140 280" style={{ cursor: "pointer" }}>
                                        <circle cx="70" cy="24" r="16" fill={fillFor("Head")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Head")} />
                                        <circle cx="52" cy="24" r="4" fill={fillFor("Ear", "L")} stroke="#ffffff" strokeWidth="1.5" onClick={(e) => { e.stopPropagation(); toggleBodyPart("Ear", "L"); }} />
                                        <circle cx="88" cy="24" r="4" fill={fillFor("Ear", "R")} stroke="#ffffff" strokeWidth="1.5" onClick={(e) => { e.stopPropagation(); toggleBodyPart("Ear", "R"); }} />
                                        <rect x="61" y="42" width="18" height="9" rx="3" fill={fillFor("Neck")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Neck")} />
                                        <circle cx="42" cy="59" r="8" fill={fillFor("Shoulder", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Shoulder", "L")} />
                                        <circle cx="98" cy="59" r="8" fill={fillFor("Shoulder", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Shoulder", "R")} />
                                        <rect x="52" y="53" width="36" height="46" rx="4" fill={isPartSelected("Back incl. spine") || isPartSelected("Back") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Back incl. spine")} />
                                        <rect x="52" y="101" width="36" height="24" rx="4" fill={isPartSelected("Back incl. spine") || isPartSelected("Back") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Back incl. spine")} />
                                        <rect x="36" y="69" width="12" height="38" rx="5" fill={fillFor("Arm, Elbow", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Arm, Elbow", "L")} />
                                        <rect x="92" y="69" width="12" height="38" rx="5" fill={fillFor("Arm, Elbow", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Arm, Elbow", "R")} />
                                        <circle cx="36" cy="112" r="5" fill={isPartSelected("Wrist", "L") || isPartSelected("Hand", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Wrist", "L")} />
                                        <circle cx="104" cy="112" r="5" fill={isPartSelected("Wrist", "R") || isPartSelected("Hand", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Wrist", "R")} />
                                        <circle cx="30" cy="125" r="9" fill={isPartSelected("Hand", "L") || isPartSelected("Finger(s)", "L") || isPartSelected("Finger", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Hand", "L")} />
                                        <circle cx="110" cy="125" r="9" fill={isPartSelected("Hand", "R") || isPartSelected("Finger(s)", "R") || isPartSelected("Finger", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Hand", "R")} />
                                        <rect x="52" y="127" width="14" height="48" rx="6" fill={fillFor("Legs, Knee", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "L")} />
                                        <rect x="74" y="127" width="14" height="48" rx="6" fill={fillFor("Legs, Knee", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "R")} />
                                        <circle cx="59" cy="179" r="5" fill={fillFor("Legs, Knee", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "L")} />
                                        <circle cx="81" cy="179" r="5" fill={fillFor("Legs, Knee", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "R")} />
                                        <rect x="53" y="186" width="12" height="44" rx="5" fill={fillFor("Legs, Knee", "L")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "L")} />
                                        <rect x="75" y="186" width="12" height="44" rx="5" fill={fillFor("Legs, Knee", "R")} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Legs, Knee", "R")} />
                                        <circle cx="59" cy="234" r="4" fill={isPartSelected("Ankle", "L") || isPartSelected("Foot", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Ankle", "L")} />
                                        <circle cx="81" cy="234" r="4" fill={isPartSelected("Ankle", "R") || isPartSelected("Foot", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Ankle", "R")} />
                                        <ellipse cx="53" cy="244" rx="10" ry="5" fill={isPartSelected("Foot", "L") || isPartSelected("Toe(s)", "L") || isPartSelected("Toe", "L") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Foot", "L")} />
                                        <ellipse cx="87" cy="244" rx="10" ry="5" fill={isPartSelected("Foot", "R") || isPartSelected("Toe(s)", "R") || isPartSelected("Toe", "R") ? "#ef4444" : "#b4c6e7"} stroke="#ffffff" strokeWidth="2" onClick={() => toggleBodyPart("Foot", "R")} />
                                      </svg>
                                    </div>
                                  </div>
                                );
                              })()}
                              <div className="bmap-hint" style={{ marginTop: 12, fontSize: 11, color: "var(--text-muted)", textAlign: "center" }}>Tip: (L) / (R) are the worker's left / right.</div>
                            </div>
                            <div className="bodyj-select">
                              <div className="mod-form-group">
                                <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Add a body part (manual)</label>
                                <div style={{ display: "flex", gap: "8px" }}>
                                  <select className="mod-form-select" style={{ flex: 1 }} value={manualBodyPart} onChange={e => setManualBodyPart(e.target.value)}>
                                    <option value="">Select...</option>
                                    {BODY_PARTS_SSW.map(s => <option key={s} value={s}>{s}</option>)}
                                  </select>
                                  <button className="mod-btn-outline" style={{ padding: "0 12px" }} onClick={() => {
                                    if (manualBodyPart && !bodyParts.includes(manualBodyPart)) {
                                      setBodyParts([...bodyParts, manualBodyPart]);
                                      setManualBodyPart("");
                                    }
                                  }}>Add</button>
                                </div>
                              </div>
                              <label className="mod-form-label" style={{ marginTop: 24, textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Selected injured areas</label>
                              <div className="chip-list bodyj-chips" style={{ border: "1px dashed var(--border-color)", padding: 12, borderRadius: 8, minHeight: 80, display: "flex", flexWrap: "wrap", gap: 8 }}>
                                {bodyParts.map(bp => (
                                  <div key={bp} style={{ background: "var(--bg-dark)", border: "1px solid var(--border-color)", padding: "4px 8px 4px 12px", borderRadius: 16, fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                                    {bp}
                                    <button onClick={() => setBodyParts(bodyParts.filter(p => p !== bp))} style={{ background: "var(--color-gray-bg)", border: "none", borderRadius: "50%", width: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 14 }}>×</button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    );
                  })()}

                  {/* K. Immediate Actions Taken */}
                  <div className="fsec"><div className="fsec-title" style={{ justifyContent: "space-between" }}>
                    <span>K. Immediate Actions Taken</span>
                    {!isObserverUser() && (!initialReportSubmitted || isEditingInitialReport) && (
                      <button className="mod-btn-outline" onClick={() => setImmActions([...immActions, { action: '', responsible: '', time: '' }])} style={{ padding: "4px 12px", fontSize: "12px" }}>+ Add Action</button>
                    )}
                  </div>

                    {immActions.length === 0 ? (
                      <div className="readonly-box" style={{ marginTop: 8, fontStyle: "italic", color: "var(--text-muted)" }}>No immediate actions recorded yet.</div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 12 }}>
                        {immActions.map((act, idx) => (
                          <div key={idx} style={{ border: "1px solid var(--border-color)", borderRadius: 8, padding: 16 }}>
                            <div className="grid-2">
                              <div className="mod-form-group">
                                <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Action</label>
                                <input className="mod-form-input" value={act.action} onChange={e => { const updated = [...immActions]; updated[idx].action = e.target.value; setImmActions(updated); }} />
                              </div>
                              <div className="mod-form-group">
                                <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Responsible</label>
                                <input className="mod-form-input" value={act.responsible} onChange={e => { const updated = [...immActions]; updated[idx].responsible = e.target.value; setImmActions(updated); }} />
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginTop: 12, flexWrap: "wrap" }}>
                              <div className="mod-form-group" style={{ flex: "1 1 120px" }}>
                                <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Date</label>
                                <input type="date" className="mod-form-input" value={act.date || ""} onChange={e => { const updated = [...immActions]; updated[idx].date = e.target.value; setImmActions(updated); }} />
                              </div>
                              <div className="mod-form-group" style={{ flex: "1 1 120px" }}>
                                <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: 11, fontWeight: 700 }}>Time Implemented</label>
                                <input type="text" readOnly className="mod-form-input" placeholder="Select time" value={act.time || ""} style={{ cursor: (!initialReportSubmitted || isEditingInitialReport) ? "pointer" : "default" }} onClick={() => { if (!initialReportSubmitted || isEditingInitialReport) { setTempActionTime(act.time || "12:00"); setShowActionTimePicker(idx); } }} />
                              </div>
                              {!isObserverUser() && (!initialReportSubmitted || isEditingInitialReport) && (
                                <button style={{ padding: "6px 12px", border: "1px solid var(--color-risk-bg)", background: "var(--bg-card)", color: "var(--color-risk)", borderRadius: 6, fontSize: 12, cursor: "pointer", height: 36 }} onClick={() => setImmActions(immActions.filter((_, i) => i !== idx))}>Remove</button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {showActionTimePicker !== null && (
                      <AnalogTimePicker
                        initialTime={tempActionTime}
                        onSave={(val) => {
                          const updated = [...immActions];
                          updated[showActionTimePicker].time = val;
                          setImmActions(updated);
                          setShowActionTimePicker(null);
                        }}
                        onCancel={() => setShowActionTimePicker(null)}
                      />
                    )}
                  </div>

                  {/* L. Initial Root Cause Assessment */}
                  <div className="fsec">
                    <div className="fsec-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span>L. Initial Root Cause Assessment <span style={{ color: "#DC2626" }}>*</span></span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowIrRootCauseHelp(prev => !prev);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setShowIrRootCauseHelp(prev => !prev);
                          }
                        }}
                        title={showIrRootCauseHelp ? "Hide initial root cause guidance" : "Click to view initial root cause guidance"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: showIrRootCauseHelp ? "rgba(37, 99, 235, 0.1)" : "transparent",
                          borderRadius: "50%",
                          border: "none",
                          color: showIrRootCauseHelp ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: "2px",
                          flexShrink: 0,
                          pointerEvents: "auto",
                          transition: "all 0.15s ease"
                        }}
                        aria-label="Initial root cause guidance"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill={showIrRootCauseHelp ? "rgba(37, 99, 235, 0.15)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </span>
                    </div>

                    {showIrRootCauseHelp && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "8px", lineHeight: "1.4", pointerEvents: "auto" }}>
                        Based on the information currently available, describe the <strong style={{ color: "var(--text-main)" }}>likely causes and contributing factors</strong> of the incident. These may be updated or confirmed during the full investigation.
                      </div>
                    )}

                    <div className="mod-form-group">
                      <textarea className="mod-form-textarea" style={{ borderColor: irErrors.irInitialRootCause ? "#DC2626" : undefined }} placeholder="Initial view on why the incident occurred..." value={irInitialRootCause} onChange={e => { setIrInitialRootCause(e.target.value); if (irErrors.irInitialRootCause) setIrErrors({ ...irErrors, irInitialRootCause: null }) }}></textarea>
                      {irErrors.irInitialRootCause && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{irErrors.irInitialRootCause}</span>}
                    </div>
                    <div className="grid-2">
                      <div className="mod-form-group"><label className="mod-form-label">Environmental Conditions</label>
                        <select className="mod-form-select" value={irEnvironmentalConditions} onChange={e => setIrEnvironmentalConditions(e.target.value)}>
                          <option value="">Select...</option>
                          {['Normal', 'Wet/Slippery', 'Poor Lighting', 'High Noise', 'Confined', 'Extreme Temperature', 'Windy'].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                      <div className="mod-form-group"><label className="mod-form-label">Equipment Involved</label>
                        <select className="mod-form-select" value={irEquipmentInvolved} onChange={e => setIrEquipmentInvolved(e.target.value)}>
                          <option value="">Select...</option>
                          {['None', 'Hand Tools', 'Power Tools', 'Crane/Lifting', 'Scaffold', 'MEWP', 'Vehicle/Plant', 'Electrical Equipment', 'Other'].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                    {irEquipmentInvolved === 'Other' && (
                      <div className="mod-form-group" style={{ marginTop: 12 }}>
                        <label className="mod-form-label">Other Equipment Involved</label>
                        <input className="mod-form-input" placeholder="Specify other equipment..." value={irEquipmentInvolvedOther} onChange={e => setIrEquipmentInvolvedOther(e.target.value)} />
                      </div>
                    )}
                  </div>

                  {/* M. Report Submitter / Editor & Revision Details */}
                  {(isEditingInitialReport && initialReportSubmitted) ? (
                    <div className="fsec" style={{ marginTop: 16, borderTop: "2px solid #f59e0b", paddingTop: 16 }}>
                      <div className="fsec-title" style={{ color: "#d97706", display: "flex", alignItems: "center", gap: 8 }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                        M. Editor Information & Revision Details
                      </div>
                      <div className="mod-form-group">
                        <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Edited By (Name) <span style={{ color: "#DC2626" }}>*</span></label>
                        <input
                          type="text"
                          className="mod-form-input"
                          placeholder="Type your full name..."
                          value={irEditorName || getLoggedInUser() || ""}
                          onChange={e => setIrEditorName(e.target.value)}
                        />
                      </div>
                      <div className="mod-form-group" style={{ marginTop: 16 }}>
                        <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Reason for Revision / What was edited <span style={{ color: "#DC2626" }}>*</span></label>
                        <textarea
                          className="mod-form-textarea"
                          rows="2"
                          placeholder="Briefly state what details were modified or updated in this revision..."
                          value={irEditReason}
                          onChange={e => setIrEditReason(e.target.value)}
                        />
                      </div>

                      {/* Investigation waiver option for Department/Admin editor */}
                      {(isNneUser() || isAdminUser()) && !isContractorUser() && (
                        <div style={{ marginTop: 16, padding: "12px 16px", background: irNoFurtherInvestigation ? "rgba(16, 185, 129, 0.08)" : "var(--bg-dark, #f8fafc)", borderRadius: "8px", border: irNoFurtherInvestigation ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid var(--border-color)", display: "flex", alignItems: "center", gap: 10 }}>
                          <input
                            type="checkbox"
                            id="editIrNoFurtherInvestigation"
                            checked={irNoFurtherInvestigation}
                            onChange={e => setIrNoFurtherInvestigation(e.target.checked)}
                            style={{ width: 18, height: 18, cursor: "pointer" }}
                          />
                          <label htmlFor="editIrNoFurtherInvestigation" style={{ fontWeight: 600, fontSize: 13.5, cursor: "pointer", color: "var(--text-main)" }}>
                            No further investigation required (Stage 3 Investigation will be waived)
                          </label>
                        </div>
                      )}
                    </div>
                  ) : initialReportSubmitted ? (
                    <div className="fsec">
                      <div className="fsec-title">M. Submitter Contact Details</div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Submitted By</label>
                          <div className="readonly-box">
                            {irSubmittedBy || incident.reporterName || incident.reportedBy || "User"}
                          </div>
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Email Address</label>
                          <div className="readonly-box">
                            {initialReportData?.submittedByEmail || incident.reporterEmail || "—"}
                          </div>
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Contact Number</label>
                          <div className="readonly-box">
                            {initialReportData?.submittedByPhone || incident.reporterPhone || "—"}
                          </div>
                        </div>
                      </div>

                      {irNoFurtherInvestigation && (
                        <div style={{ marginTop: 16, padding: "12px 16px", background: "rgba(16, 185, 129, 0.08)", borderRadius: "8px", border: "1px solid rgba(16, 185, 129, 0.25)", display: "flex", alignItems: "center", gap: 10, color: "#059669", fontWeight: 600, fontSize: 13.5 }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>
                          No further investigation required (Incident can be closed after approval)
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="fsec">
                      <div className="fsec-title">M. Report Submitter & Contact Details</div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Submitted By (Name) <span style={{ color: "#DC2626" }}>*</span></label>
                          <input
                            type="text"
                            className="mod-form-input"
                            placeholder="Type your full name..."
                            value={irSubmittedBy || userContact.name}
                            readOnly
                            disabled
                            style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                          />
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Email Address</label>
                          <input
                            type="email"
                            className="mod-form-input"
                            value={irSubmittedByEmail || "—"}
                            readOnly
                            disabled
                            style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                          />
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Contact Number</label>
                          <input
                            type="text"
                            className="mod-form-input"
                            value={irSubmittedByPhone || "—"}
                            readOnly
                            disabled
                            style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="fsec">
                    <div className="fsec-note">Distribution: NNE Site HSE, NNE Construction Management</div>
                    {!headsUpApproved && (
                      <div style={{ background: "#fffbeb", border: "1px solid #fef3c7", borderLeft: "4px solid #f59e0b", padding: "12px 16px", borderRadius: "6px", marginTop: "16px", display: "flex", alignItems: "center", gap: "10px", color: "#92400e", fontSize: "13px" }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                        <div>
                          <strong>Stage Gate Prerequisite:</strong> Stage 1 Heads-Up Notification must be reviewed & approved by NNE before the Initial Incident Report can be submitted.
                        </div>
                      </div>
                    )}

                    {/* SLA Warning Banner & Late Submission Reason Input */}
                    {(() => {
                      const { dIr, irDeadline } = getDeadlines();
                      const isLate = dIr && new Date() > dIr && !initialReportSubmitted;
                      if (!isLate) return null;
                      return (
                        <div style={{
                          marginTop: "16px",
                          marginBottom: "16px",
                          padding: "16px",
                          backgroundColor: "#fff1f2",
                          border: "1px solid #fecdd3",
                          borderLeft: "4px solid #e11d48",
                          borderRadius: "8px"
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#be123c", fontWeight: "600", fontSize: "14px", marginBottom: "8px" }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="12" y1="8" x2="12" y2="12" />
                              <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            <span>SLA Deadline Exceeded (24hr Initial Incident Report)</span>
                          </div>
                          <p style={{ margin: "0 0 10px 0", fontSize: "13px", color: "#4b5563" }}>
                            The 24-hour deadline for submitting the Initial Incident Report passed on <strong>{irDeadline}</strong>.
                            Please provide the reason for submitting this report late. An email notification with this explanation will automatically be sent to the incident submitter.
                          </p>
                          <div className="mod-form-group" style={{ marginBottom: 0 }}>
                            <label className="mod-form-label" style={{ fontWeight: 600, color: "#1f2937" }}>
                              Reason for Late Submission <span style={{ color: "#e11d48" }}>*</span>
                            </label>
                            <textarea
                              className={`mod-form-textarea ${irErrors?.irLateReason ? "mod-input-error" : ""}`}
                              rows={3}
                              placeholder="Explain why the Initial Incident Report is being submitted after the 24-hour deadline..."
                              value={irLateReason}
                              onChange={(e) => {
                                setIrLateReason(e.target.value);
                                if (irErrors?.irLateReason) {
                                  setIrErrors(prev => ({ ...prev, irLateReason: null }));
                                }
                              }}
                              style={{ width: "100%", borderRadius: "6px", borderColor: irErrors?.irLateReason ? "#e11d48" : "#cbd5e1" }}
                            />
                            {irErrors?.irLateReason && (
                              <span style={{ color: "#e11d48", fontSize: "12px", display: "block", marginTop: "4px" }}>
                                {irErrors.irLateReason}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {!isObserverUser() && (!initialReportSubmitted || isEditingInitialReport) && !isClosed && (
                      <div style={{ display: "flex", gap: "12px", marginTop: "16px" }}>
                        <button className="mod-btn-primary im-btn-primary" disabled={!headsUpApproved} title={!headsUpApproved ? "Stage 1 Heads-Up Notification must be approved first" : ""} onClick={async () => {
                          try {
                            const activeIncidentCats = (irCategories.length > 0 ? irCategories : (incident?.categories || [])).map(c => String(c).toLowerCase());
                            const INJURY_CATS = ["no treatment injury", "first aid injury", "medical treatment injury", "restricted work injury", "lost time injury", "permanent disability", "fatality", "occupational illness", "personal injury"];
                            const isInjuryIncident = activeIncidentCats.some(c => INJURY_CATS.includes(c));

                            const isEnvIncident = activeIncidentCats.some(c => c.includes("environment") || c.includes("environ"));
                            const isPropDamageIncident = activeIncidentCats.some(c => c.includes("property"));

                            let newErrors = {};

                            const { dIr: dlIr } = getDeadlines();
                            if (dlIr && new Date() > dlIr && !initialReportSubmitted && !irLateReason?.trim()) {
                              newErrors.irLateReason = "Reason for late submission is required because the 24-hour deadline has passed.";
                            }

                            if (!isEnvIncident && !isPropDamageIncident && !irInjuryNotApplicable) {
                              if (!irInjuredName?.trim()) newErrors.irInjuredName = "Name of injured person is required";
                              if (!irInjuredCompany?.trim()) newErrors.irInjuredCompany = "Company is required";
                              if (!irInjuredSupervisor?.trim()) newErrors.irInjuredSupervisor = "Manager/Supervisor is required";
                              if (!irInjuredJobTitle?.trim()) newErrors.irInjuredJobTitle = "Job title is required";
                              if (!irLengthOfService?.trim()) newErrors.irLengthOfService = "Length of service is required";
                              if (!irExperienceInRole?.trim()) newErrors.irExperienceInRole = "Years of experience is required";
                              if (!irWorkerActivity?.trim()) newErrors.irWorkerActivity = "Worker activity is required";
                            }

                            if (isEnvIncident) {
                              if (!irEnvSpillType || irEnvSpillType.length === 0) newErrors.irEnvSpillType = "Type of spillage is required";
                              if (!irEnvSpillSubstance?.trim()) newErrors.irEnvSpillSubstance = "What has been spilled is required";
                              if (!irEnvSpillCause?.trim()) newErrors.irEnvSpillCause = "Cause of spillage is required";
                              if (!irEnvSpillQuantity?.trim()) newErrors.irEnvSpillQuantity = "Approximate quantity of spillage is required";
                              if (!irEnvSystemEntered || irEnvSystemEntered.length === 0) newErrors.irEnvSystemEntered = "Please specify entry system";
                            }

                            if (!irTitle?.trim()) newErrors.irTitle = "Incident Title is required";
                            if (!irDescription?.trim()) newErrors.irDescription = "Incident description is required";
                            if (!irInitialRootCause?.trim()) newErrors.irInitialRootCause = "Initial root cause is required";
                            if (!irCategories || irCategories.length === 0) newErrors.irCategories = "Incident category is required";
                            if (!irSafetyCategory) newErrors.irSafetyCategory = "Safety Category is required";
                            if (!irSubcategory) newErrors.irSubcategory = "Subcategory is required";
                            if ((irSafetyCategory === "Other" || irSubcategory === "Please Fill") && !irCustomSubcategory?.trim()) {
                              newErrors.irCustomSubcategory = "Please specify other safety category detail";
                            }

                            const currentSubmitCat = irCategories[0] || "";
                            const submitSevConfig = getCategorySeverityConfig(currentSubmitCat, irActualSeverity);
                            const effActualSubmit = submitSevConfig.isActualFixed ? submitSevConfig.actualValue : (irActualSeverity === "N/A" ? "" : irActualSeverity);
                            const effPotentialSubmit = submitSevConfig.isPotentialFixed ? "N/A" : (irPotentialSeverity === "N/A" ? "" : irPotentialSeverity);

                            if (!submitSevConfig.isActualNA && (!effActualSubmit || effActualSubmit === "N/A")) {
                              newErrors.irActualSeverity = "Actual severity is required";
                            }
                            if (!submitSevConfig.isPotentialFixed && (!effPotentialSubmit || effPotentialSubmit === "N/A")) {
                              newErrors.irPotentialSeverity = "Potential severity is required";
                            }

                            if (isInjuryIncident) {
                              if (!irAccidentCategories || irAccidentCategories.length === 0) newErrors.irAccidentCategories = "Type of accident category is required";
                              if (!irInjuryTypes || irInjuryTypes.length === 0) newErrors.irInjuryTypes = "Type of injury is required";
                              if (!bodyParts || bodyParts.length === 0) newErrors.bodyParts = "Injured body part is required";
                            }

                            const isLostTime = Boolean(
                              isTreatmentLostTime(irTreatmentProvided) ||
                              activeIncidentCats.some(c => c.includes("lost time")) ||
                              isCategoryLostTime(irCategories)
                            );
                            if (isLostTime) {
                              if (!isTreatmentLostTime(irTreatmentProvided)) {
                                newErrors.irTreatmentProvided = "Treatment provided must be 'Lost Time' for Lost Time Injury";
                              }
                              if (!irEasyCode || !irEasyCode.trim()) {
                                newErrors.irEasyCode = "EASY Code / EASY Number is required for Lost Time Injury";
                              }
                            }

                            if (photos.length < 2) newErrors.photos = "A minimum of 2 photos are required";
                            else if (photos.length > 10) newErrors.photos = `Maximum 10 files are allowed for Incident Initial Report photos & attachments (currently ${photos.length}). Please remove ${photos.length - 10} file(s) before submitting.`;

                            if (Object.keys(newErrors).length > 0) {
                              setIrErrors(newErrors);
                              if (newErrors.irTitle) {
                                showError(newErrors.irTitle);
                                document.getElementById("initial-report-incident-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
                              } else if (newErrors.irSafetyCategory || newErrors.irSubcategory || newErrors.irCustomSubcategory) {
                                showError(newErrors.irSafetyCategory || newErrors.irSubcategory || newErrors.irCustomSubcategory);
                              } else if (newErrors.irLateReason) {
                                showError(newErrors.irLateReason);
                              } else if (newErrors.irActualSeverity) {
                                showError(newErrors.irActualSeverity);
                              } else if (newErrors.irPotentialSeverity) {
                                showError(newErrors.irPotentialSeverity);
                              } else if (newErrors.irEasyCode) {
                                showError(newErrors.irEasyCode);
                              } else if (newErrors.irTreatmentProvided) {
                                showError(newErrors.irTreatmentProvided);
                              } else if (newErrors.photos && Object.keys(newErrors).length === 1) {
                                showError(newErrors.photos);
                              } else if (newErrors.photos) {
                                showError(photos.length > 10 ? newErrors.photos : "Please fill out all mandatory fields and ensure at least 2 photos are added.");
                              } else {
                                showError("Please fill out all mandatory fields.");
                              }
                              return;
                            }

                            const formData = new FormData();
                            const userName = irSubmittedBy || getLoggedInUser() || incident.reporterName || incident.reportedBy || "User";

                            if (irLateReason?.trim()) {
                              formData.append("lateSubmissionReason", irLateReason.trim());
                            }
                            const loggedInUserObj = getLoggedInUserObj();
                            const resolvedIrEmail = (irSubmittedByEmail || userContact.email || loggedInUserObj?.email || "").trim();
                            const resolvedIrPhone = (irSubmittedByPhone || userContact.phone || "").trim();
                            if (resolvedIrEmail) {
                              formData.append("submittedByEmail", resolvedIrEmail);
                            }
                            if (resolvedIrPhone) {
                              formData.append("submittedByPhone", resolvedIrPhone);
                            }
                            if (loggedInUserObj?.id !== undefined && loggedInUserObj?.id !== null && loggedInUserObj?.id !== "") {
                              formData.append("submittedById", String(loggedInUserObj.id));
                            }

                            // 1. Photos & Documents
                            const existingPhotos = [];
                            photos.forEach((p, idx) => {
                              if (typeof p === "string" && p.startsWith("data:")) {
                                const blob = dataURLtoBlob(p);
                                if (blob) {
                                  const ext = getExtensionFromMime(blob.type, ".jpg");
                                  formData.append("photos", blob, `attachment_${idx + 1}${ext}`);
                                }
                              } else if (p && typeof p === "object" && p.data && p.data.startsWith("data:")) {
                                const blob = dataURLtoBlob(p.data);
                                if (blob) {
                                  const origExt = p.name ? ("." + p.name.split(".").pop().toLowerCase()) : "";
                                  const ext = origExt && origExt.length <= 5 ? origExt : getExtensionFromMime(blob.type, ".jpg");
                                  formData.append("photos", blob, p.name || `attachment_${idx + 1}${ext}`);
                                }
                              } else if (p instanceof File || p instanceof Blob) {
                                formData.append("photos", p);
                              } else if (typeof p === "string" && p.trim()) {
                                existingPhotos.push(p.trim());
                              }
                            });
                            if (existingPhotos.length > 0) {
                              formData.append("existingPhotos", JSON.stringify(existingPhotos));
                            }

                            // 1. Title
                            if (irTitle?.trim()) {
                              formData.append("title", irTitle.trim());
                            }

                            // 2. Severities & Flags (omit N/A severities: Actual=N/A for Near Miss, Potential=N/A for Fatality)
                            const isActualNA = submitSevConfig.isActualNA || effActualSubmit === "N/A";
                            const isPotentialNA = (submitSevConfig.isPotentialFixed && submitSevConfig.fixedPotentialValue === "N/A") || effPotentialSubmit === "N/A";
                            const finalActSev = !isActualNA && effActualSubmit ? String(effActualSubmit) : "";
                            const finalPotSev = !isPotentialNA && effPotentialSubmit ? String(effPotentialSubmit) : "";

                            if (finalActSev) {
                              formData.append("actualSeverity", finalActSev);
                            }
                            if (finalPotSev) {
                              formData.append("potentialSeverity", finalPotSev);
                            }

                            const isHipo = (finalPotSev ? Number(finalPotSev) >= 4 : false) || (finalActSev ? Number(finalActSev) >= 4 : false);
                            formData.append("isHipo", String(isHipo));
                            formData.append("hasInjuryIllness", String(!isEnvIncident && !isPropDamageIncident && !irInjuryNotApplicable));

                            // 3. Injured Person Details
                            if (irInjuredName) formData.append("injuredPersonName", irInjuredName);
                            if (irInjuredCompany) formData.append("injuredPersonCompany", irInjuredCompany);
                            if (irInjuredSupervisor) formData.append("injuredPersonSupervisor", irInjuredSupervisor);
                            if (irInjuredJobTitle) formData.append("injuredPersonJobTitle", irInjuredJobTitle);
                            if (irLengthOfService) formData.append("lengthOfService", irLengthOfService);
                            if (irExperienceInRole) formData.append("experienceInRole", irExperienceInRole);
                            if (irWorkerActivity) formData.append("workerActivity", irWorkerActivity);

                            // 4. Injury & Treatment Details
                            formData.append("natureOfInjury", irNatureOfInjury || "None reported");
                            formData.append("treatmentPrescribed", irTreatmentProvided || "First aid");
                            formData.append("anticipatedAbsence", irAnticipatedAbsence || "0 days");
                            formData.append("treatmentProvided", JSON.stringify(irTreatmentProvided ? [irTreatmentProvided] : []));
                            formData.append("easyCode", irEasyCode ? irEasyCode.trim() : "");
                            if (irMedicalTreatmentClass) formData.append("medicalTreatmentClass", irMedicalTreatmentClass);

                            // 5. Initial Assessment & Root Cause
                            if (irDescription?.trim()) formData.append("description", irDescription.trim());
                            if (irInitialRootCause) formData.append("initialRootCause", irInitialRootCause);
                            if (irEnvironmentalConditions) formData.append("environmentalConditions", irEnvironmentalConditions);
                            if (irEquipmentInvolved) {
                              const equipment = irEquipmentInvolved === "Other" && irEquipmentInvolvedOther ? `Other: ${irEquipmentInvolvedOther}` : irEquipmentInvolved;
                              formData.append("equipmentInvolved", equipment);
                            }

                            // 6. Categories & Body Parts
                            const finalCategories = irCategories.map(c => (c === "Other" || c === "Others") && irCategoriesOther ? `Other: ${irCategoriesOther}` : c);
                            formData.append("categories", JSON.stringify(finalCategories));
                            formData.append("safetyCategory", irSafetyCategory ? irSafetyCategory.trim() : "");
                            formData.append(
                              "subcategory",
                              irSafetyCategory ? formatSafetySubcategoryForSubmit(irSafetyCategory, irSubcategory, irCustomSubcategory) : ""
                            );
                            formData.append("accidentCategories", JSON.stringify(irAccidentCategories));
                            formData.append("injuryTypes", JSON.stringify(irInjuryTypes));
                            formData.append("injuryOtherText", irInjuryOtherText || "");
                            formData.append("immediateActions", JSON.stringify(immActions.map(a => ({
                              action: a.action || "",
                              responsible: a.responsible || "",
                              targetDate: a.date || a.targetDate || "",
                              timeImplemented: a.time || a.timeImplemented || ""
                            }))));
                            formData.append("noFurtherInvestigation", String(irNoFurtherInvestigation));

                            const bodyPartsSelection = bodyParts.map(bp => {
                              if (bp.endsWith(" (R)")) return { part: bp.replace(" (R)", ""), side: "R" };
                              if (bp.endsWith(" (L)")) return { part: bp.replace(" (L)", ""), side: "L" };
                              return { part: bp, side: "L" };
                            });
                            formData.append("bodyPartsInjured", JSON.stringify({ selections: bodyPartsSelection }));

                            // Environmental / Property damage payloads
                            if (isEnvIncident) {
                              const finalSpillType = Array.isArray(irEnvSpillType) && irEnvSpillType.includes("Other") && irEnvSpillOther
                                ? [...irEnvSpillType.filter(t => t !== "Other"), `Other: ${irEnvSpillOther}`]
                                : irEnvSpillType;
                              const finalSystemEntered = Array.isArray(irEnvSystemEntered) && irEnvSystemEntered.includes("Other") && irEnvSystemOther
                                ? [...irEnvSystemEntered.filter(s => s !== "Other"), `Other: ${irEnvSystemOther}`]
                                : irEnvSystemEntered;

                              formData.append("environmentalDetails", JSON.stringify({
                                spillType: finalSpillType,
                                spillSubstance: irEnvSpillSubstance,
                                spillQuantity: irEnvSpillQuantity,
                                spillCause: irEnvSpillCause,
                                spillSystemEntered: finalSystemEntered,
                                containmentCleanup: irEnvContainment
                              }));
                            }
                            if (isPropDamageIncident) {
                              formData.append("propertyDamageDetails", JSON.stringify({
                                propertyDamaged: irPropDamaged,
                                damageDescription: irPropDamageDesc,
                                equipmentInvolved: irPropEquipmentInvolved,
                                estimatedCost: irPropEstimatedCost,
                                immediateActionTaken: irPropImmediateAction
                              }));
                            }

                            // 7. User Metadata & Signature
                            if (isEditingInitialReport) {
                              formData.append("editedBy", irEditorName || getLoggedInUser());
                              formData.append("editorRole", irEditorRole || "Contractor / HSE Editor");
                              formData.append("editReason", irEditReason || "Updated Initial Incident Report");
                              if (irEditorSignature && typeof irEditorSignature === "string") {
                                formData.append("editorSignature", irEditorSignature);
                                formData.append("signature", irEditorSignature);
                              }
                            } else {
                              formData.append("submittedBy", userName);
                              if (irSubSignature && typeof irSubSignature === "string") {
                                formData.append("signature", irSubSignature);
                              }
                            }

                            await submitInitialReport(id, formData);
                            showSuccess(isEditingInitialReport ? "Initial Incident Report Updated Successfully!" : "Initial Incident Report Submitted Successfully!");
                            navigate("/incident-management/list");
                          } catch (err) {
                            console.error("Failed to submit initial report", err);
                            const msg = err.response?.data?.message || err.message || "Failed to submit initial report";
                            showError(Array.isArray(msg) ? msg[0] : msg);
                          }
                        }}>{isEditingInitialReport ? "Update Initial Incident Report" : "Submit Initial Incident Report"}</button>
                        {isEditingInitialReport && (
                          <button type="button" className="mod-btn-outline" onClick={() => setIsEditingInitialReport(false)}>Cancel Edit</button>
                        )}
                      </div>
                    )}
                  </div>
                </fieldset>

                {/* Review & Sign-Off Section if submitted and pending approval */}
                {initialReportSubmitted && isIrPendingReview && !isClosed && !isContractorUser() && !isObserverUser() && (
                  <div className="mod-card mb-4" id="initialReport-review-section" style={{ marginTop: 24, borderTop: "3px solid var(--accent-primary, #3b82f6)" }}>
                    <div className="mod-card-header"><span className="mod-card-title">Review & Sign-Off: Initial Incident Report</span></div>
                    <div className="mod-card-body">
                      <div className="mod-form-group">
                        <label className="mod-form-label">Review Comments / Revision Reason</label>
                        <textarea
                          className="mod-form-textarea"
                          placeholder="Add review comments or specify reasons for revision..."
                          rows="3"
                          value={irReviewComments}
                          onChange={(e) => setIrReviewComments(e.target.value)}
                        />
                      </div>
                      <div className="mod-form-group" style={{ marginTop: 16 }}>
                        <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Reviewer Name</label>
                        <input type="text" className="mod-form-input" placeholder="Type your full name" value={irReviewerName} onChange={(e) => setIrReviewerName(e.target.value)} readOnly style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.8 }} />
                      </div>
                      <div className="mod-form-group" style={{ marginTop: 16 }}>
                        <label className="mod-form-label" style={{ textTransform: "uppercase" }}>
                          Approver Initials <span style={{ color: "var(--color-risk, #ef4444)" }}>*</span>
                        </label>
                        <input
                          type="text"
                          className="mod-form-input"
                          placeholder="e.g. JD"
                          value={irReviewerRole}
                          onChange={(e) => {
                            setIrReviewerRole(e.target.value);
                            if (irReviewerRoleError) setIrReviewerRoleError("");
                          }}
                          onBlur={() => {
                            if (!irReviewerRole.trim()) setIrReviewerRoleError("Approver Initials are required");
                          }}
                          style={{ borderColor: irReviewerRoleError ? "var(--color-risk, #ef4444)" : undefined }}
                        />
                        {irReviewerRoleError && (
                          <span style={{ fontSize: "0.75rem", color: "var(--color-risk, #ef4444)", marginTop: "4px", display: "block" }}>
                            {irReviewerRoleError}
                          </span>
                        )}
                      </div>
                      <div className="markok" onClick={() => setIrMarkedOk(!irMarkedOk)} style={{ borderColor: irMarkedOk ? "var(--color-safe)" : "var(--border-color)", opacity: irMarkedOk ? 1 : 0.7, marginTop: 16 }}>
                        <input type="checkbox" checked={irMarkedOk} onChange={() => { }} />
                        <div>
                          <div className="mk-t">Marked OK</div>
                          <div className="mk-s">I have reviewed this report and confirm it is complete and accurate.</div>
                        </div>
                      </div>

                      {/* No Further Investigation Checkbox for Department Reviewer */}
                      <div style={{ marginTop: 16, padding: "12px 16px", background: irNoFurtherInvestigation ? "rgba(16, 185, 129, 0.08)" : "var(--bg-dark, #f8fafc)", borderRadius: "8px", border: irNoFurtherInvestigation ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid var(--border-color)", display: "flex", alignItems: "center", gap: 10 }}>
                        <input
                          type="checkbox"
                          id="reviewIrNoFurtherInvestigation"
                          checked={irNoFurtherInvestigation}
                          onChange={e => setIrNoFurtherInvestigation(e.target.checked)}
                          style={{ width: 18, height: 18, cursor: "pointer" }}
                        />
                        <label htmlFor="reviewIrNoFurtherInvestigation" style={{ fontWeight: 600, fontSize: 13.5, cursor: "pointer", color: "var(--text-main)" }}>
                          No further investigation required (Incident can be closed after approval)
                        </label>
                      </div>

                      <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
                        <button
                          type="button"
                          className="mod-btn-outline"
                          style={{ color: "var(--color-risk)", borderColor: "var(--color-risk-bg)" }}
                          disabled={isReturningRevision}
                          onClick={() => handleReturnForRevision("INITIAL_REPORT")}
                        >
                          {isReturningRevision ? "Returning..." : "Return for Revision"}
                        </button>
                        <button
                          type="button"
                          className="mod-btn-primary im-btn-primary"
                          disabled={isApprovingIr}
                          onClick={async () => {
                            if (!irReviewerName || !irReviewerName.trim()) {
                              showError("Reviewer Name is required");
                              return;
                            }
                            if (!irReviewerRole || !irReviewerRole.trim()) {
                              setIrReviewerRoleError("Approver Initials are required");
                              showError("Approver Initials are required");
                              return;
                            }
                            if (!irMarkedOk) {
                              showError("Please confirm by checking Marked OK");
                              return;
                            }
                            try {
                              setIsApprovingIr(true);
                              const userName = irReviewerName || getLoggedInUser();
                              await approveInitialReport(id, {
                                signature: null,
                                approvedBy: userName,
                                approverRole: irReviewerRole.trim(),
                                noFurtherInvestigation: irNoFurtherInvestigation
                              });
                              showSuccess("Initial Report Approved!");
                              setInitialReportApproved(true);
                              try {
                                const refreshed = await getIncidentById(id);
                                setRawIncident(refreshed?.data || refreshed);
                              } catch (e) { }
                              if (irNoFurtherInvestigation || huNoFurtherInvestigation || incident.noFurtherInvestigation) {
                                navigate("/incident-management/list");
                              } else {
                                setActiveTab("investigation");
                                window.scrollTo(0, 0);
                              }
                            } catch (err) {
                              console.error("Failed to approve initial report", err);
                              const msg = err.response?.data?.message || err.message || "Failed to approve initial report";
                              showError(Array.isArray(msg) ? msg[0] : msg);
                            } finally {
                              setIsApprovingIr(false);
                            }
                          }}
                        >
                          {isApprovingIr ? "Approving..." : "Approve & Sign Off"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Audit Trail & Sign-off Log */}
                {initialReportSubmitted && irAudit.length > 0 && (
                  <div className="mod-card mb-4" style={{ marginTop: 24 }}>
                    <div className="mod-card-header">
                      <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "18px", color: "var(--text-main)" }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" />
                        </svg>
                        Audit Trail & Sign-Off Log
                      </span>
                    </div>
                    <div className="mod-card-body" style={{ padding: "20px 16px" }}>
                      <div className="audit-timeline-wrap">
                        {irAudit.map((step, i) => renderAuditCard(step, i, irAudit.length))}
                      </div>
                    </div>
                  </div>
                )}


              </div>
            </div>
          )}
        </div>

        <div className={`inc-tab-panel ${activeTab === "investigation" ? "active" : ""}`}>
          {((isNoFurtherInvestigation || huNoFurtherInvestigation || irNoFurtherInvestigation || incident?.noFurtherInvestigation || waivedAtStep) && !hasInvestigationData && !isReopenedToStep3) ? (
            <div className="mod-card">
              <div className="mod-card-body" style={{ padding: "40px 24px", textAlign: "center" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#ecfdf5", color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", fontSize: 28, border: "2px solid #a7f3d0" }}>
                  ✓
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: 700, color: "#065f46", margin: "0 0 8px 0" }}>Stage 3 Investigation Report Waived</h3>
                <p style={{ color: "#047857", fontSize: "14px", maxWidth: "600px", margin: "0 auto 24px", lineHeight: "1.5" }}>
                  This incident was marked as <strong>"No further investigation required"</strong>{hasInitialReportData ? " at the Initial Report stage" : " at the Heads-Up Notification stage"}. Detailed 7-day Stage 3 Investigation (5-Whys, Fishbone, RCA) is waived and not required.
                </p>
                <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
                  <button
                    className="mod-btn-outline"
                    style={{ padding: "8px 20px", fontSize: "13px", fontWeight: 600 }}
                    onClick={() => setActiveTab(hasInitialReportData ? "initialReport" : "headsUp")}
                  >
                    ← View Filled {hasInitialReportData ? "Initial Report" : "Heads-Up Form"}
                  </button>
                  {isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && (
                    <button
                      className="mod-btn-outline"
                      style={{ padding: "8px 20px", fontSize: "13px", fontWeight: 700, color: "#d97706", borderColor: "rgba(245, 158, 11, 0.4)", background: "rgba(245, 158, 11, 0.08)" }}
                      onClick={() => {
                        setReopenReason("");
                        setReopenError("");
                        setReopenSignature(false);
                        setShowReopenModal(true);
                      }}
                      title="Reopen this waived incident"
                    >
                      ↺ Reopen Incident
                    </button>
                  )}
                  {(headsUpApproved || initialReportApproved) && !isClosed && (isNneUser() || isAdminUser()) && !isContractorUser() && !isObserverUser() && (
                    <button
                      className="mod-btn-primary im-btn-primary"
                      style={{ background: "var(--color-risk, #dc2626)", padding: "8px 20px", fontSize: "13px", fontWeight: 700 }}
                      onClick={async () => {
                        try {
                          const userName = getLoggedInUser() || "Site HSE Admin";
                          await closeIncident(id, { closedBy: userName });
                          showSuccess("Incident Closed Successfully!");
                          navigate("/incident-management/list");
                        } catch (err) {
                          const msg = err.response?.data?.message || err.message || "Failed to close incident";
                          showError(Array.isArray(msg) ? msg[0] : msg);
                        }
                      }}
                    >
                      Close Incident
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : !initialReportApproved && !isClosed ? (
            <div className="mod-card"><div className="mod-card-body"><div className="locked-state">
              <div className="locked-icon"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></svg></div>
              <div className="locked-title">Investigation Report Not Yet Available</div>
              <div className="locked-text">Available after the Initial Incident Report is completed. Due by <b>7d from event</b>.</div>
            </div></div></div>
          ) : (!investigationStarted && !investigationSubmitted && !isClosed) ? (
            <div className="mod-card" style={{ padding: "80px 32px", textAlign: "center", borderTop: "4px solid var(--accent-primary)" }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text-main)", marginBottom: 12 }}>Incident Investigation Report (7 days)</div>
              <div style={{ color: "var(--text-muted)", marginBottom: 24, fontSize: 14 }}>The Initial Incident Report is complete. You can now begin the full investigation report.</div>
              {!isObserverUser() ? (
                <button className="mod-btn-primary im-btn-primary" style={{ padding: "10px 24px", fontSize: 14 }} onClick={() => { setInvestigationStarted(true); setIsEditingInvestigation(false); window.scrollTo(0, 0); }}>Start Investigation Report</button>
              ) : (
                <div style={{ display: "inline-block", padding: "8px 16px", borderRadius: 8, background: "var(--bg-dark)", border: "1px solid var(--border-color)", fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
                  Read-Only View — Investigation Report has not been submitted yet.
                </div>
              )}
            </div>
          ) : (
            <div className="mod-card">
              <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="mod-card-title">Incident Investigation Report (7 days)</span>
                  {investigationApproved ? (
                    !isClosed ? (
                      <span className="inv-chip chip-inprogress">Pending Closure</span>
                    ) : (
                      <span className="inv-chip chip-done">Completed</span>
                    )
                  ) : (isEditingInvestigation && investigationSubmitted) ? (
                    <span className="inv-chip chip-inprogress">Editing</span>
                  ) : investigationSubmitted ? (
                    <span
                      className="inv-chip chip-current"
                      style={{ cursor: !isContractorUser() ? "pointer" : "default" }}
                      title={!isContractorUser() ? "Click to scroll down to Review Section" : undefined}
                      onClick={() => !isContractorUser() && scrollToReviewSection("investigation")}
                    >
                      In Review
                    </span>
                  ) : (
                    <span className="inv-chip chip-upcoming">In Progress</span>
                  )}
                  {investigationData?.lateSubmissionReason && (
                    <span style={{ background: "#fee2e2", color: "#991b1b", border: "1px solid #fecdd3", padding: "2px 8px", borderRadius: "999px", fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase" }}>
                      Late Submission
                    </span>
                  )}
                </div>
                {(investigationApproved || investigationSubmitted || isClosed) && (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="mod-btn-outline"
                      style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-main)", borderColor: "var(--border-color)" }}
                      onClick={() => {
                        setPdfTargetForm("investigation");
                        setShowPdfExport(true);
                      }}
                      title="View full clean Investigation Report in modal"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                      View in Modal
                    </button>
                    {!isClosed && !isObserverUser() && !isEditingInvestigation && (investigationSubmitted || isCurrentlyReopened) && (
                      isCurrentlyReopened
                        ? true
                        : (!investigationApproved || isNneUser() || isAdminUser())
                    ) && (
                        <button
                          type="button"
                          className="mod-btn-outline"
                          style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--accent-primary, #3b82f6)", borderColor: "var(--accent-primary, #3b82f6)" }}
                          onClick={() => {
                            setInvestigationStarted(true);
                            setIsEditingInvestigation(true);
                          }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                          </svg>
                          Edit Investigation Form
                        </button>
                      )}
                    {isEditingInvestigation && investigationSubmitted && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "6px 12px", fontSize: "12px", fontWeight: 600 }}
                        onClick={() => setIsEditingInvestigation(false)}
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button
                      type="button"
                      className="mod-btn-primary"
                      style={{ padding: "6px 14px", fontSize: "13px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" }}
                      onClick={() => handleExportSingleForm("investigation", "Incident Investigation Report")}
                      disabled={downloadingForm === "investigation"}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                      {downloadingForm === "investigation" ? formDownloadLabel : "Download Form 3 PDF"}
                    </button>
                  </div>
                )}
                <div style={{ width: "100%", fontSize: "13px", color: "#b45309", background: "#fef3c7", border: "1px solid #fde68a", padding: "10px 16px", borderRadius: "8px", fontWeight: "600", display: "flex", overflow: "hidden", whiteSpace: "nowrap", marginTop: "8px" }}>
                  <marquee scrollamount="5">⚠️ Must be completed within 7 days of the incident occurrence.</marquee>
                </div>
              </div>
              {investigationData?.lateSubmissionReason && (
                <div style={{ margin: "16px 20px 0", padding: "12px 16px", background: "#fff1f2", border: "1px solid #fecdd3", borderLeft: "4px solid #e11d48", borderRadius: "6px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#9f1239", textTransform: "uppercase", letterSpacing: "0.5px" }}>⚠️ Reason for Late Submission (7-Day Deadline Exceeded)</div>
                  <div style={{ fontSize: "13.5px", fontWeight: 600, color: "#881337", marginTop: "4px" }}>{investigationData.lateSubmissionReason}</div>
                </div>
              )}
              <div className="mod-card-body">
                {isCurrentlyReopened && isContractorUser() && (
                  <div style={{ marginBottom: 16, padding: "12px 16px", borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: 13, display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 18 }}>ℹ️</span>
                    <div>
                      <strong>Incident Reopened:</strong> This incident was reopened by the Department. You can edit and update this report. Upon submission, the Department will review and approve the updates.
                    </div>
                  </div>
                )}
                <fieldset disabled={isObserverUser() || (!isEditingInvestigation && investigationSubmitted)} style={{ border: "none", padding: 0, margin: 0, opacity: (!isEditingInvestigation && investigationSubmitted) ? 0.95 : 1 }}>

                  {/* Incident Details & Title */}
                  <div className="fsec" id="investigation-incident-section">
                    <div className="fsec-title">Incident Details</div>
                    <div className="mod-form-group" style={{ marginBottom: "14px" }}>
                      <label className="mod-form-label">Incident Title <span style={{ color: "#DC2626" }}>*</span></label>
                      <input
                        type="text"
                        className="mod-form-input"
                        placeholder="Enter incident title..."
                        value={invTitle}
                        onChange={(e) => {
                          setInvTitle(e.target.value);
                          if (invErrors.invTitle) setInvErrors(prev => ({ ...prev, invTitle: null }));
                        }}
                      />
                      {invErrors.invTitle && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invTitle}</span>}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "14px" }}>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Safety Category <span style={{ color: "#DC2626" }}>*</span></label>
                        <select
                          className="mod-form-select"
                          style={invErrors.invSafetyCategory ? { borderColor: "#DC2626" } : undefined}
                          value={invSafetyCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            setInvSafetyCategory(val);
                            setInvSubcategory(val === "Other" ? "Please Fill" : "");
                            setInvCustomSubcategory("");
                            setInvErrors(prev => ({ ...prev, invSafetyCategory: null, invSubcategory: null, invCustomSubcategory: null }));
                          }}
                        >
                          <option value="">-- Select category --</option>
                          {SAFETY_CATEGORIES.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        {invErrors.invSafetyCategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invSafetyCategory}</span>}
                      </div>

                      <div className="mod-form-group">
                        <label className="mod-form-label">Subcategory <span style={{ color: "#DC2626" }}>*</span></label>
                        <select
                          className="mod-form-select"
                          style={invErrors.invSubcategory ? { borderColor: "#DC2626" } : undefined}
                          value={invSubcategory}
                          disabled={!invSafetyCategory}
                          onChange={(e) => {
                            const val = e.target.value;
                            setInvSubcategory(val);
                            if (val !== "Please Fill") setInvCustomSubcategory("");
                            setInvErrors(prev => ({ ...prev, invSubcategory: null, invCustomSubcategory: null }));
                          }}
                        >
                          <option value="">-- Select subcategory --</option>
                          {getSafetySubcategories(invSafetyCategory).map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        {invErrors.invSubcategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invSubcategory}</span>}
                      </div>
                    </div>

                    {(invSafetyCategory === "Other" || invSubcategory === "Please Fill") && (
                      <div className="mod-form-group" style={{ marginTop: "12px" }}>
                        <label className="mod-form-label">Specify Other Detail <span style={{ color: "#DC2626" }}>*</span></label>
                        <input
                          type="text"
                          className="mod-form-input"
                          style={invErrors.invCustomSubcategory ? { borderColor: "#DC2626" } : undefined}
                          placeholder="Enter custom safety category detail..."
                          value={invCustomSubcategory}
                          onChange={(e) => {
                            setInvCustomSubcategory(e.target.value);
                            if (invErrors.invCustomSubcategory) setInvErrors(prev => ({ ...prev, invCustomSubcategory: null }));
                          }}
                        />
                        {invErrors.invCustomSubcategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invCustomSubcategory}</span>}
                      </div>
                    )}
                  </div>

                  {/* 1. Investigation Team */}
                  <div className="fsec" id="investigation-team-section"><div className="fsec-title" style={{ justifyContent: "space-between", display: "flex" }}>
                    <span>1. Investigation Team <span style={{ color: "#DC2626", marginLeft: 4 }}>*</span></span>
                    {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                      <button className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={() => { addInvTeamMember(); if (invErrors.invTeam) setInvErrors(prev => ({ ...prev, invTeam: null })); }}>+ Add Member</button>
                    )}
                  </div>
                    {invErrors.invTeam && <div style={{ fontSize: "0.8rem", color: "#DC2626", marginBottom: 8, fontWeight: 600 }}>{invErrors.invTeam}</div>}
                    {invTeam.length === 0 ? <div className="muted-empty" style={{ fontStyle: "italic", fontSize: 13, color: "var(--text-muted)", padding: "8px 0" }}>No team members added yet.</div> : invTeam.map((m, i) => (
                      <div key={i} className="subcard" style={{ border: (invErrors[`inv_team_${i}_name`] || invErrors[`inv_team_${i}_role`] || invErrors[`inv_team_${i}_company`]) ? "1px solid #DC2626" : "1px solid var(--border-color)", padding: 16, borderRadius: 8, marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, alignItems: "center" }}>
                          <span style={{ fontWeight: 700, fontSize: 13 }}>Member {i + 1}</span>
                          {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button
                                type="button"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #fca5a5", background: "#fee2e2", color: "#ef4444", cursor: "pointer", transition: "all 0.2s" }}
                                onClick={() => removeInvTeamMember(i)}
                                title="Remove Member"
                              >
                                <i className="ti ti-x" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                              </button>
                              {i === invTeam.length - 1 && (
                                <button
                                  type="button"
                                  style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #86efac", background: "#dcfce7", color: "#16a34a", cursor: "pointer", transition: "all 0.2s" }}
                                  onClick={() => { addInvTeamMember(); if (invErrors.invTeam) setInvErrors(prev => ({ ...prev, invTeam: null })); }}
                                  title="Add Member"
                                >
                                  <i className="ti ti-check" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Name <span style={{ color: "#DC2626" }}>*</span></label>
                            <input
                              id={`invTeam-name-${i}`}
                              className={`mod-form-input ${m.name.trim() ? 'success-styled' : ''}`}
                              style={invErrors[`inv_team_${i}_name`] ? { borderColor: "#DC2626" } : undefined}
                              value={m.name}
                              onChange={e => {
                                updateInvTeamMember(i, 'name', e.target.value);
                                if (invErrors[`inv_team_${i}_name`]) setInvErrors(prev => ({ ...prev, [`inv_team_${i}_name`]: null, invTeam: null }));
                              }}
                              onKeyDown={e => e.key === 'Enter' && addInvTeamMember()}
                            />
                            {invErrors[`inv_team_${i}_name`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`inv_team_${i}_name`]}</div>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Position / Role <span style={{ color: "#DC2626" }}>*</span></label>
                            <input
                              className={`mod-form-input ${m.role.trim() ? 'success-styled' : ''}`}
                              style={invErrors[`inv_team_${i}_role`] ? { borderColor: "#DC2626" } : undefined}
                              value={m.role}
                              onChange={e => {
                                updateInvTeamMember(i, 'role', e.target.value);
                                if (invErrors[`inv_team_${i}_role`]) setInvErrors(prev => ({ ...prev, [`inv_team_${i}_role`]: null, invTeam: null }));
                              }}
                              onKeyDown={e => e.key === 'Enter' && addInvTeamMember()}
                            />
                            {invErrors[`inv_team_${i}_role`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`inv_team_${i}_role`]}</div>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Company <span style={{ color: "#DC2626" }}>*</span></label>
                            <select
                              className={`mod-form-select ${m.company ? 'success-styled' : ''}`}
                              style={invErrors[`inv_team_${i}_company`] ? { borderColor: "#DC2626" } : undefined}
                              value={m.company}
                              onChange={e => {
                                updateInvTeamMember(i, 'company', e.target.value);
                                if (invErrors[`inv_team_${i}_company`]) setInvErrors(prev => ({ ...prev, [`inv_team_${i}_company`]: null, invTeam: null }));
                              }}
                            >
                              <option value="">Select Company / Contractor...</option>
                              {contractorsList && contractorsList.length > 0 && contractorsList.map(c => {
                                const val = c.subcontractor_name || c.subContractorName || c.company_name || c.name;
                                return (
                                  <option key={c.subcontractor_id || c.id || c.name} value={val}>
                                    {val}
                                  </option>
                                );
                              })}
                              {m.company && !(contractorsList || []).some(c => (c.subcontractor_name || c.subContractorName || c.company_name || c.name) === m.company) && (
                                <option value={m.company}>{m.company}</option>
                              )}
                            </select>
                            {invErrors[`inv_team_${i}_company`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`inv_team_${i}_company`]}</div>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 2. Investigation Description */}
                  <div className="fsec"><div className="fsec-title">2. Investigation Description <span style={{ color: "#DC2626" }}>*</span></div>
                    <div className="mod-form-group">
                      <label className="mod-form-label" style={{ textTransform: "none", letterSpacing: "normal" }}>Description of process, timelines, tools, parties involved, systems reviewed, equipment and findings.</label>
                      <textarea className="mod-form-textarea" style={{ minHeight: 120, borderColor: invErrors.invDetails ? "#DC2626" : undefined }} placeholder="Describe the incident, investigation findings, and sequence of events..." value={invDetails} onChange={e => { setInvDetails(e.target.value); if (invErrors.invDetails) setInvErrors({ ...invErrors, invDetails: null }); }}></textarea>
                      {invErrors.invDetails && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invDetails}</span>}
                    </div>
                  </div>

                  {/* 3. Witness Statements */}
                  <div className="fsec"><div className="fsec-title" style={{ justifyContent: "space-between", display: "flex" }}>
                    <span>3. Witness Statements</span>
                    {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                      <button className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={addInvWitness}>+ Add Witness</button>
                    )}
                  </div>
                    <div className="fsec-note">Witness statements are collected as part of the investigation. Attach the signed Witness Statement form under Supporting Attachments.</div>
                    {invWitnesses.length === 0 ? <div className="muted-empty" style={{ fontStyle: "italic", fontSize: 13, color: "var(--text-muted)", padding: "8px 0" }}>No witnesses added yet.</div> : invWitnesses.map((w, i) => (
                      <div key={i} className="subcard" style={{ border: "1px solid var(--border-color)", padding: 16, borderRadius: 8, marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, alignItems: "center" }}>
                          <span style={{ fontWeight: 700, fontSize: 13 }}>Witness {i + 1}</span>
                          {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button
                                type="button"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #fca5a5", background: "#fee2e2", color: "#ef4444", cursor: "pointer", transition: "all 0.2s" }}
                                onClick={() => removeInvWitness(i)}
                                title="Remove Witness"
                              >
                                <i className="ti ti-x" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                              </button>
                              {i === invWitnesses.length - 1 && (
                                <button
                                  type="button"
                                  style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #86efac", background: "#dcfce7", color: "#16a34a", cursor: "pointer", transition: "all 0.2s" }}
                                  onClick={() => addInvWitness()}
                                  title="Add Witness"
                                >
                                  <i className="ti ti-check" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Name</label>
                            <input
                              id={`invWitness-name-${i}`}
                              className={`mod-form-input ${w.name.trim() ? 'success-styled' : ''}`}
                              value={w.name}
                              onChange={e => updateInvWitness(i, 'name', e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInvWitness(); } }}
                            />
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Badge No.</label>
                            <input
                              className={`mod-form-input ${w.badge.trim() ? 'success-styled' : ''}`}
                              value={w.badge}
                              onChange={e => updateInvWitness(i, 'badge', e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInvWitness(); } }}
                            />
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Employer</label>
                            <input
                              className={`mod-form-input ${w.employer.trim() ? 'success-styled' : ''}`}
                              value={w.employer}
                              onChange={e => updateInvWitness(i, 'employer', e.target.value)}
                            />
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Occupation</label>
                            <input
                              className={`mod-form-input ${w.occupation.trim() ? 'success-styled' : ''}`}
                              value={w.occupation}
                              onChange={e => updateInvWitness(i, 'occupation', e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInvWitness(); } }}
                            />
                          </div>
                        </div>
                        <div className="mod-form-group" style={{ marginTop: 12 }}>
                          <label className="mod-form-label">Brief description of the incident</label>
                          <textarea
                            className={`mod-form-textarea ${w.desc.trim() ? 'success-styled' : ''}`}
                            value={w.desc}
                            onChange={e => updateInvWitness(i, 'desc', e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addInvWitness(); } }}
                          ></textarea>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 4. Fishbone Analysis */}
                  <div className="fsec">
                    <div className="fsec-title" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <span>4. Fishbone Analysis – Cause and Effect</span>
                      <button
                        type="button"
                        onClick={() => setShowFishboneFiveWhysHelp(true)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          background: "#eff6ff",
                          color: "#2563eb",
                          border: "1px solid #bfdbfe",
                          borderRadius: "999px",
                          padding: "2px 10px",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          transition: "all 0.15s ease"
                        }}
                        title="Click to view 5-Whys cause selection information"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                        <span>5-Whys Info</span>
                      </button>
                    </div>
                    <div className="fsec-note">Interactive Ishikawa diagram. Add causes under the six categories – People, Machine / Equipment, Method / Procedure, Materials, Environmental Conditions, Measurement.</div>
                    {renderFishboneSvg()}
                    <div style={{ marginTop: 12, padding: "12px 16px", background: "var(--bg-card, #ffffff)", border: "1px solid var(--border-color, #e2e8f0)", borderRadius: 8, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
                      <div style={{ fontSize: 13, color: "var(--text-main, #0f172a)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => setShowFishboneFiveWhysHelp(true)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 24,
                            height: 24,
                            borderRadius: "50%",
                            background: "#2563eb",
                            color: "#ffffff",
                            border: "none",
                            cursor: "pointer",
                            boxShadow: "0 1px 3px rgba(37,99,235,0.3)",
                            flexShrink: 0
                          }}
                          title="Click for 5-Whys cause selection details"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="16" x2="12" y2="12" />
                            <line x1="12" y1="8" x2="12.01" y2="8" />
                          </svg>
                        </button>
                        <span><b>Tick the box on any cause</b> to carry it into the 5 Whys analysis below. Scoring (1 Very Low – 5 Very High) prioritises identified causes by risk.</span>
                        <button
                          type="button"
                          onClick={() => setShowFishboneFiveWhysHelp(true)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#2563eb",
                            textDecoration: "underline",
                            fontWeight: 700,
                            cursor: "pointer",
                            fontSize: "12px",
                            padding: "0 2px"
                          }}
                        >
                          Learn more
                        </button>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted, #64748b)", textTransform: "uppercase", letterSpacing: "0.5px", marginRight: 4 }}>Risk Level:</span>
                        {[1, 2, 3, 4, 5].map(lvl => {
                          const sc = FISHBONE_SCORE_CONFIG[lvl];
                          return (
                            <span
                              key={lvl}
                              style={{
                                padding: "2px 8px",
                                borderRadius: 4,
                                background: sc.bg,
                                color: sc.color,
                                border: `1px solid ${sc.border}`,
                                fontSize: 11,
                                fontWeight: 700
                              }}
                            >
                              {lvl} · {sc.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginTop: 16 }}>
                      {FISHBONE_CATS.map(cat => (
                        <div key={cat.key} style={{ borderTop: `4px solid ${cat.color}`, background: "var(--bg-card, #fff)", border: "1px solid var(--border-color)", borderTopColor: cat.color, padding: 16, borderRadius: 8, overflow: "hidden", boxShadow: "var(--shadow-sm, 0 2px 4px rgba(0,0,0,0.02))" }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-main)", marginBottom: 2 }}>{cat.label}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 12 }}>{cat.hint}</div>
                          {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                            <div style={{ display: "flex", gap: 8, marginBottom: 16, alignItems: "stretch" }}>
                              <input
                                placeholder="Add cause..."
                                value={fishboneInput[cat.key]}
                                onChange={e => setFishboneInput({ ...fishboneInput, [cat.key]: e.target.value })}
                                onKeyDown={e => e.key === 'Enter' && addFishboneCause(cat.key)}
                                style={{ flex: 1, padding: "10px 12px", fontSize: 13, border: "1px solid var(--border-color, #e2e8f0)", borderRadius: 6, background: "var(--bg-dark, #fff)", outline: "none", color: "var(--text-main)" }}
                              />
                              <button
                                style={{ background: "var(--accent-primary, #0f172a)", border: "none", color: "#fff", padding: "0 16px", borderRadius: 6, cursor: "pointer", fontSize: 18, fontWeight: 500, display: "flex", alignItems: "center", justifyContent: "center" }}
                                onClick={() => addFishboneCause(cat.key)}
                              >+</button>
                            </div>
                          )}
                          {fishbone[cat.key].map((cause, i) => {
                            const causeSc = cause.score ? FISHBONE_SCORE_CONFIG[cause.score] : null;
                            return (
                              <div
                                key={i}
                                style={{
                                  border: "1px solid var(--border-color)",
                                  borderLeft: causeSc ? `5px solid ${causeSc.bg}` : (cause.probable ? "5px solid var(--color-risk, #f43f5e)" : "1px solid var(--border-color)"),
                                  padding: 12,
                                  borderRadius: 8,
                                  marginBottom: 10,
                                  background: cause.probable ? "var(--color-risk-bg, #fff1f2)" : "var(--bg-dark, #fff)",
                                  borderColor: cause.probable ? "var(--color-risk, #f43f5e)" : "var(--border-color, #e2e8f0)",
                                  boxShadow: causeSc ? "0 1px 3px rgba(0,0,0,0.04)" : "none"
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                                  <input
                                    type="checkbox"
                                    id={`fb-cause-${cat.key}-${i}`}
                                    checked={cause.probable}
                                    onChange={() => toggleFishboneProbable(cat.key, i)}
                                    style={{ marginTop: 2, accentColor: "var(--color-risk, #e11d48)", width: 17, height: 17, cursor: "pointer", flexShrink: 0 }}
                                    title="Check this box to carry into 5-Whys analysis"
                                  />
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <span style={{ fontSize: 13, color: "var(--text-main)", lineHeight: 1.4, wordBreak: "break-all", display: "block" }}>{cause.text}</span>
                                    {!cause.probable ? (
                                      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 4 }}>
                                        <span
                                          onClick={() => toggleFishboneProbable(cat.key, i)}
                                          style={{ fontSize: 11, color: "#64748b", cursor: "pointer", userSelect: "none", fontWeight: 500 }}
                                          title="Check box to carry this cause into 5-Whys"
                                        >
                                          ☐ Check box for 5-Whys
                                        </span>
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); setShowFishboneFiveWhysHelp(true); }}
                                          style={{ background: "transparent", border: "none", color: "#3b82f6", cursor: "pointer", padding: "0 2px", display: "inline-flex", alignItems: "center" }}
                                          title="Click for 5-Whys guide"
                                        >
                                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
                                        </button>
                                      </div>
                                    ) : (
                                      <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                                        <span style={{ fontSize: 10, fontWeight: 800, color: "#fff", background: "var(--color-risk, #e11d48)", padding: "2px 8px", borderRadius: 10, letterSpacing: "0.4px" }}>
                                          ✓ SELECTED FOR 5 WHYS
                                        </span>
                                        <span style={{ fontSize: 11, color: "var(--color-risk, #e11d48)", fontWeight: 600 }}>
                                          (In Section 6 below)
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                  {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                                    <button style={{ background: "var(--color-gray-bg, #f1f5f9)", border: "none", color: "var(--text-muted, #64748b)", cursor: "pointer", width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }} onClick={() => removeFishboneCause(cat.key, i)}>×</button>
                                  )}
                                </div>
                                <div style={{ display: "flex", gap: 6, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
                                  <span style={{ fontSize: 12, color: "var(--text-muted, #64748b)", fontWeight: 600, marginRight: 2 }}>Score:</span>
                                  {[1, 2, 3, 4, 5].map(s => {
                                    const sc = FISHBONE_SCORE_CONFIG[s];
                                    const isSelected = cause.score === s;
                                    return (
                                      <button
                                        key={s}
                                        type="button"
                                        title={`${s} - ${sc.label}`}
                                        disabled={isObserverUser() || (investigationSubmitted && !isEditingInvestigation)}
                                        style={{
                                          width: 28,
                                          height: 28,
                                          padding: 0,
                                          border: isSelected ? `2px solid ${sc.border}` : `1px solid ${sc.border}`,
                                          background: isSelected ? sc.bg : "#ffffff",
                                          color: isSelected ? sc.color : (sc.color === '#FFFFFF' ? sc.border : '#1e293b'),
                                          borderRadius: 6,
                                          cursor: (isObserverUser() || (investigationSubmitted && !isEditingInvestigation)) ? "default" : "pointer",
                                          fontSize: 12,
                                          fontWeight: isSelected ? 800 : 600,
                                          boxShadow: isSelected ? "0 1px 3px rgba(0,0,0,0.25)" : "none",
                                          transition: "all 0.15s ease",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          justifyContent: "center"
                                        }}
                                        onClick={() => setFishboneScore(cat.key, i, s)}
                                      >
                                        {s}
                                      </button>
                                    );
                                  })}
                                  {causeSc && (
                                    <span
                                      style={{
                                        fontSize: 11,
                                        fontWeight: 700,
                                        padding: "2px 8px",
                                        borderRadius: 4,
                                        background: causeSc.bg,
                                        color: causeSc.color,
                                        border: `1px solid ${causeSc.border}`,
                                        marginLeft: 4
                                      }}
                                    >
                                      {causeSc.label}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 5. Effect Description */}
                  <div className="fsec"><div className="fsec-title">5. Incident / Effect <span style={{ color: "#DC2626" }}>*</span></div>
                    <div className="mod-form-group">
                      <label className="mod-form-label" style={{ textTransform: "none", letterSpacing: "normal" }}>Describe the effect/outcome of the incident for the fishbone diagram</label>
                      <textarea className="mod-form-textarea" style={{ borderColor: invErrors.invEffect ? "#DC2626" : undefined }} placeholder="Describe the effect / incident event..." value={invEffect} onChange={e => { setInvEffect(e.target.value); if (invErrors.invEffect) setInvErrors({ ...invErrors, invEffect: null }); }}></textarea>
                      {invErrors.invEffect && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invEffect}</span>}
                    </div>
                  </div>

                  {/* 6. Probable Causes Banner & 5-Whys */}
                  <div className="fsec">
                    <div style={{ background: "rgba(227,43,80,0.06)", border: "1px solid rgba(227,43,80,0.35)", padding: 16, borderRadius: 8 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: "var(--color-risk)" }}>Causes Selected for 5 Whys ({getProbableCauses().length})</div>
                      {getProbableCauses().length === 0 ? (
                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8 }}>No causes selected yet. Tick any cause above – in any category – to analyse it.</div>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                          {getProbableCauses().map(c => {
                            const sc = c.score ? FISHBONE_SCORE_CONFIG[c.score] : null;
                            return (
                              <span
                                key={c.id}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  background: "var(--bg-card)",
                                  border: "1px solid var(--color-risk)",
                                  color: "var(--color-risk)",
                                  padding: "4px 12px",
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 600
                                }}
                              >
                                {c.text}
                                {sc ? (
                                  <span
                                    style={{
                                      background: sc.bg,
                                      color: sc.color,
                                      border: `1px solid ${sc.border}`,
                                      padding: "1px 6px",
                                      borderRadius: 4,
                                      fontSize: 10,
                                      fontWeight: 800
                                    }}
                                  >
                                    Score: {c.score} · {sc.label}
                                  </span>
                                ) : (
                                  <span style={{ color: "var(--text-muted)", fontSize: 11 }}>(No score)</span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="fsec" id="investigation-five-whys-section">
                    <div className="fsec-title" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <span>6. 5-Whys Root Cause Analysis <span style={{ color: "#DC2626", marginLeft: 4 }}>*</span></span>
                      <button
                        type="button"
                        onClick={() => setShowFishboneFiveWhysHelp(true)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          background: "#eff6ff",
                          color: "#2563eb",
                          border: "1px solid #bfdbfe",
                          borderRadius: "999px",
                          padding: "2px 10px",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          transition: "all 0.15s ease"
                        }}
                        title="Click to view instructions for selecting causes"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                        <span>How to Select Causes</span>
                      </button>
                    </div>
                    {invErrors.fiveWhys && <div style={{ fontSize: "0.8rem", color: "#DC2626", marginBottom: 8, fontWeight: 600 }}>{invErrors.fiveWhys}</div>}
                    {getProbableCauses().length === 0 ? (
                      <div className="muted-empty" style={{ fontStyle: "normal", fontSize: 13, color: "var(--text-muted)", padding: "14px 18px", background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 18 }}>ℹ️</span>
                          <span>No causes selected yet. <strong>Tick the checkbox [✓]</strong> on any cause in the Fishbone diagram above to carry it into this 5-Whys analysis.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowFishboneFiveWhysHelp(true)}
                          style={{
                            background: "#2563eb",
                            color: "#fff",
                            border: "none",
                            borderRadius: 6,
                            padding: "6px 14px",
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer"
                          }}
                        >
                          View Selection Guide
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                        {getProbableCauses().map(c => {
                          const whys = fiveWhys[c.id] || [];
                          const hasCauseError = Boolean(invErrors[`why_${c.id}`] || [0, 1, 2, 3, 4].some(w => invErrors[`why_${c.id}_${w}`]));
                          return (
                            <div key={c.id} style={{ border: hasCauseError ? "1px solid #DC2626" : "1px solid var(--border-color)", padding: 16, borderRadius: 8, background: "var(--bg-card)" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border-color)", paddingBottom: 8, marginBottom: 12 }}>
                                <span style={{ fontSize: 12, fontWeight: 800, color: "var(--text-main)", textTransform: "uppercase" }}>CAUSE: {c.text}</span>
                                {c.score && (
                                  <span style={{
                                    fontSize: 10,
                                    fontWeight: 800,
                                    padding: "2px 6px",
                                    borderRadius: 4,
                                    background: FISHBONE_SCORE_CONFIG[c.score].bg,
                                    color: FISHBONE_SCORE_CONFIG[c.score].color,
                                    border: `1px solid ${FISHBONE_SCORE_CONFIG[c.score].border}`
                                  }}>
                                    Score {c.score} · {FISHBONE_SCORE_CONFIG[c.score].label}
                                  </span>
                                )}
                              </div>
                              {invErrors[`why_${c.id}`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginBottom: 12, fontWeight: 600 }}>{invErrors[`why_${c.id}`]}</div>}
                              {[0, 1, 2, 3, 4].map(w => (
                                <div key={w} className="mod-form-group" style={{ marginBottom: 12 }}>
                                  <label className="mod-form-label">
                                    Why {w + 1} <span style={{ color: "#DC2626" }}>*</span>
                                  </label>
                                  <input
                                    className={`mod-form-input ${invErrors[`why_${c.id}_${w}`] ? "mod-input-error" : ""}`}
                                    style={{ borderColor: invErrors[`why_${c.id}_${w}`] ? "#DC2626" : undefined }}
                                    placeholder={`Enter Why ${w + 1}...`}
                                    value={whys[w] || ""}
                                    onChange={e => {
                                      const newW = [...whys];
                                      newW[w] = e.target.value;
                                      setFiveWhys({ ...fiveWhys, [c.id]: newW });
                                      if (invErrors[`why_${c.id}_${w}`] || invErrors[`why_${c.id}`]) {
                                        setInvErrors(prev => {
                                          const next = { ...prev };
                                          delete next[`why_${c.id}_${w}`];
                                          const remainingWhyErrors = [0, 1, 2, 3, 4].some(i => i !== w && next[`why_${c.id}_${i}`]);
                                          if (!remainingWhyErrors) delete next[`why_${c.id}`];
                                          const anyWhyErrors = Object.keys(next).some(k => k.startsWith("why_"));
                                          if (!anyWhyErrors) delete next.fiveWhys;
                                          return next;
                                        });
                                      }
                                    }}
                                  />
                                  {invErrors[`why_${c.id}_${w}`] && (
                                    <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>
                                      {invErrors[`why_${c.id}_${w}`]}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 7. Problem Statement */}
                  <div className="fsec"><div className="fsec-title">7. Problem Statement <span style={{ color: "#DC2626" }}>*</span></div>
                    <div className="mod-form-group">
                      <label className="mod-form-label" style={{ textTransform: "none", letterSpacing: "normal" }}>Clearly state the problem being investigated</label>
                      <textarea className="mod-form-textarea" style={{ borderColor: invErrors.invProblem ? "#DC2626" : undefined }} placeholder="State the problem..." value={invProblem} onChange={e => { setInvProblem(e.target.value); if (invErrors.invProblem) setInvErrors({ ...invErrors, invProblem: null }); }}></textarea>
                      {invErrors.invProblem && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{invErrors.invProblem}</span>}
                    </div>
                  </div>

                  {/* 8. Root Causes */}
                  <div className="fsec"><div className="fsec-title" style={{ justifyContent: "space-between", display: "flex" }}>
                    <span>8. Identified Root Causes <span style={{ color: "#DC2626" }}>*</span></span>
                    {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                      <button className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={() => { addInvRootCause(); if (invErrors.invRootCauses) setInvErrors({ ...invErrors, invRootCauses: null }); }}>+ Add Root Cause</button>
                    )}
                  </div>
                    {invErrors.invRootCauses && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginBottom: "8px", fontWeight: "bold" }}>{invErrors.invRootCauses}</div>}
                    {invRootCauses.length === 0 ? <div className="muted-empty" style={{ fontStyle: "italic", fontSize: 13, color: "var(--text-muted)", padding: "8px 0" }}>No root causes added yet.</div> : invRootCauses.map((rc, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
                        <span style={{ fontWeight: 700, color: "var(--accent-primary)", width: 24 }}>{String.fromCharCode(97 + i)}.</span>
                        <input
                          id={`invRootCause-${i}`}
                          className={`mod-form-input ${rc.trim() ? 'success-styled' : ''}`}
                          style={{ flex: 1, borderColor: (invErrors.invRootCauses && !rc.trim()) ? "#DC2626" : undefined }}
                          value={rc}
                          onChange={e => { updateInvRootCause(i, e.target.value); if (invErrors.invRootCauses) setInvErrors({ ...invErrors, invRootCauses: null }); }}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addInvRootCause();
                            }
                          }}
                        />
                        {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #fca5a5", background: "#fee2e2", color: "#ef4444", cursor: "pointer", transition: "all 0.2s" }}
                              onClick={() => removeInvRootCause(i)}
                              title="Remove"
                            >
                              <i className="ti ti-x" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                            </button>
                            {i === invRootCauses.length - 1 && (
                              <button
                                type="button"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #86efac", background: "#dcfce7", color: "#16a34a", cursor: "pointer", transition: "all 0.2s" }}
                                onClick={() => addInvRootCause()}
                                title="Add Root Cause"
                              >
                                <i className="ti ti-check" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* 9. Contributing Factors */}
                  <div className="fsec"><div className="fsec-title" style={{ justifyContent: "space-between", display: "flex" }}>
                    <span>9. Contributing Factors</span>
                    {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                      <button className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={addInvFactor}>+ Add Factor</button>
                    )}
                  </div>
                    <div className="fsec-note">e.g. Human Factor, Environmental Factor, Procedural Factor</div>
                    {invFactors.length === 0 ? <div className="muted-empty" style={{ fontStyle: "italic", fontSize: 13, color: "var(--text-muted)", padding: "8px 0" }}>No contributing factors added yet.</div> : invFactors.map((f, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
                        <span style={{ fontWeight: 700, color: "var(--accent-primary)", width: 24 }}>{String.fromCharCode(97 + i)}.</span>
                        <input
                          id={`invFactor-${i}`}
                          className={`mod-form-input ${f.trim() ? 'success-styled' : ''}`}
                          style={{ flex: 1 }}
                          value={f}
                          onChange={e => updateInvFactor(i, e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addInvFactor();
                            }
                          }}
                        />
                        {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #fca5a5", background: "#fee2e2", color: "#ef4444", cursor: "pointer", transition: "all 0.2s" }}
                              onClick={() => removeInvFactor(i)}
                              title="Remove"
                            >
                              <i className="ti ti-x" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                            </button>
                            {i === invFactors.length - 1 && (
                              <button
                                type="button"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #86efac", background: "#dcfce7", color: "#16a34a", cursor: "pointer", transition: "all 0.2s" }}
                                onClick={() => addInvFactor()}
                                title="Add Factor"
                              >
                                <i className="ti ti-check" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* 10. Corrective Action */}
                  <div className="fsec"><div className="fsec-title" style={{ justifyContent: "space-between", display: "flex", alignItems: "center" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <span>10. Corrective Action <span style={{ color: "#DC2626", marginLeft: 2 }}>*</span></span>
                      <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setShowCorrectiveInfo(prev => !prev);
                          }}
                          onMouseEnter={() => setHoverCorrectiveInfo(true)}
                          onMouseLeave={() => setHoverCorrectiveInfo(false)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "20px",
                            height: "20px",
                            borderRadius: "50%",
                            border: (showCorrectiveInfo || hoverCorrectiveInfo) ? "1.5px solid #dc2626" : "1.5px solid #94a3b8",
                            background: (showCorrectiveInfo || hoverCorrectiveInfo) ? "#fee2e2" : "#ffffff",
                            color: (showCorrectiveInfo || hoverCorrectiveInfo) ? "#dc2626" : "#64748b",
                            cursor: "pointer",
                            padding: 0,
                            transition: "all 0.15s ease",
                            outline: "none"
                          }}
                          title="An action taken to eliminate the cause of an incident or nonconformity and prevent it from happening again."
                          aria-label="Corrective Action Info"
                        >
                          <i className="ti ti-info-circle" style={{ fontSize: "14px", fontWeight: "bold" }}></i>
                        </button>
                        {hoverCorrectiveInfo && !showCorrectiveInfo && (
                          <div
                            style={{
                              position: "absolute",
                              top: "calc(100% + 8px)",
                              left: "0",
                              background: "#ffffff",
                              border: "1px solid #fca5a5",
                              boxShadow: "0 6px 16px rgba(185, 28, 28, 0.15)",
                              borderRadius: "8px",
                              padding: "10px 14px",
                              zIndex: 100,
                              width: "340px",
                              maxWidth: "90vw",
                              textTransform: "none",
                              letterSpacing: "normal",
                              fontWeight: "normal",
                              fontSize: "12.5px",
                              color: "#b91c1c",
                              lineHeight: "1.5",
                              pointerEvents: "none"
                            }}
                          >
                            <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                              <i className="ti ti-info-circle" style={{ fontSize: "16px", color: "#dc2626", marginTop: "1px", flexShrink: 0 }}></i>
                              <span style={{ color: "#b91c1c", fontWeight: 600 }}>
                                An action taken to eliminate the cause of an incident or nonconformity and prevent it from happening again.
                              </span>
                            </div>
                          </div>
                        )}
                      </span>
                    </span>
                    <button className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={addInvCorrective}>+ Add Action</button>
                  </div>
                    {showCorrectiveInfo && (
                      <div style={{
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: "8px",
                        padding: "10px 14px",
                        marginBottom: "14px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "#b91c1c",
                        fontSize: "13px",
                        fontWeight: 600,
                        animation: "fadeIn 0.2s ease"
                      }}>
                        <i className="ti ti-info-circle" style={{ fontSize: "18px", color: "#dc2626", flexShrink: 0 }}></i>
                        <span>An action taken to eliminate the cause of an incident or nonconformity and prevent it from happening again.</span>
                      </div>
                    )}
                    {invErrors.correctiveActions && <div style={{ fontSize: "0.8rem", color: "#DC2626", marginBottom: 8, fontWeight: 600 }}>{invErrors.correctiveActions}</div>}
                    {invCorrective.length === 0 ? <div className="muted-empty" style={{ fontStyle: "italic", fontSize: 13, color: "var(--text-muted)", padding: "8px 0" }}>No actions added yet.</div> : invCorrective.map((c, i) => (
                      <div key={i} className="subcard" style={{ border: "1px solid var(--border-color)", padding: 16, borderRadius: 8, marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, alignItems: "center" }}>
                          <span style={{ fontWeight: 700, fontSize: 13 }}>Action #{i + 1}</span>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #fca5a5", background: "#fee2e2", color: "#ef4444", cursor: "pointer", transition: "all 0.2s" }}
                              onClick={() => removeInvCorrective(i)}
                              title="Remove Action"
                            >
                              <i className="ti ti-x" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                            </button>
                            {i === invCorrective.length - 1 && (
                              <button
                                type="button"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "6px", border: "1px solid #86efac", background: "#dcfce7", color: "#16a34a", cursor: "pointer", transition: "all 0.2s" }}
                                onClick={() => addInvCorrective()}
                                title="Add Action"
                              >
                                <i className="ti ti-check" style={{ fontSize: "16px", fontWeight: "bold" }}></i>
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label">Description <span style={{ color: "#DC2626" }}>*</span></label>
                          <textarea
                            id={`invCorrective-desc-${i}`}
                            className={`mod-form-textarea ${c.desc.trim() ? 'success-styled' : ''}`}
                            style={invErrors[`ca_${i}_desc`] ? { borderColor: "#DC2626" } : undefined}
                            value={c.desc}
                            onChange={e => { updateInvCorrective(i, 'desc', e.target.value); if (invErrors[`ca_${i}_desc`]) setInvErrors({ ...invErrors, [`ca_${i}_desc`]: null, correctiveActions: null }); }}
                            onKeyDown={e => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                addInvCorrective();
                              }
                            }}
                          ></textarea>
                          {invErrors[`ca_${i}_desc`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`ca_${i}_desc`]}</div>}
                        </div>
                        <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Responsible Person <span style={{ color: "#DC2626" }}>*</span></label>
                            <input
                              className={`mod-form-input ${c.resp.trim() ? 'success-styled' : ''}`}
                              style={invErrors[`ca_${i}_resp`] ? { borderColor: "#DC2626" } : undefined}
                              value={c.resp}
                              onChange={e => { updateInvCorrective(i, 'resp', e.target.value); if (invErrors[`ca_${i}_resp`]) setInvErrors({ ...invErrors, [`ca_${i}_resp`]: null, correctiveActions: null }); }}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  addInvCorrective();
                                }
                              }}
                            />
                            {invErrors[`ca_${i}_resp`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`ca_${i}_resp`]}</div>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Deadline <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="date" className={`mod-form-input ${c.deadline ? 'success-styled' : ''}`} style={invErrors[`ca_${i}_deadline`] ? { borderColor: "#DC2626" } : undefined} value={c.deadline} onChange={e => { updateInvCorrective(i, 'deadline', e.target.value); if (invErrors[`ca_${i}_deadline`]) setInvErrors({ ...invErrors, [`ca_${i}_deadline`]: null, correctiveActions: null }); }} />
                            {invErrors[`ca_${i}_deadline`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`ca_${i}_deadline`]}</div>}
                          </div>
                        </div>
                        <div className="mod-form-group" style={{ marginTop: 12 }}>
                          <label className="mod-form-label">Priority <span style={{ color: "#DC2626" }}>*</span></label>
                          <select className={`mod-form-select ${c.priority ? 'success-styled' : ''}`} style={invErrors[`ca_${i}_priority`] ? { borderColor: "#DC2626" } : undefined} value={c.priority} onChange={e => { updateInvCorrective(i, 'priority', e.target.value); if (invErrors[`ca_${i}_priority`]) setInvErrors({ ...invErrors, [`ca_${i}_priority`]: null, correctiveActions: null }); }}>
                            <option value="">Select...</option>
                            <option value="Low">Low</option><option value="Medium">Medium</option><option value="High">High</option><option value="Critical">Critical</option>
                          </select>
                          {invErrors[`ca_${i}_priority`] && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors[`ca_${i}_priority`]}</div>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 11. Severity Assessment */}
                  <div className="fsec"><div className="fsec-title">11. Severity Assessment</div>
                    <div className="fsec-note">Assess the consequence severity (1 – 5) using the Severity Table. Record the severity before and after the corrective actions.</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 12 }}>Severity Before Corrective Actions</div>
                        <div style={{ display: "flex", gap: 8 }}>
                          {SEVERITY_SCALE.map(s => {
                            const isSelected = invPreSev === s.level;
                            return (
                              <button
                                key={s.level}
                                type="button"
                                disabled={isObserverUser() || (investigationSubmitted && !isEditingInvestigation)}
                                title={`${s.level} - ${s.label} (${s.riskLabel})`}
                                style={{
                                  flex: 1,
                                  padding: "12px 4px",
                                  background: s.bg,
                                  color: s.color,
                                  border: isSelected ? "3px solid #0f172a" : `1px solid ${s.border}`,
                                  borderRadius: 8,
                                  opacity: isSelected ? 1 : (invPreSev ? 0.45 : 0.85),
                                  cursor: (isObserverUser() || (investigationSubmitted && !isEditingInvestigation)) ? "default" : "pointer",
                                  boxShadow: isSelected ? "0 0 0 2px rgba(15, 23, 42, 0.4), 0 2px 4px rgba(0,0,0,0.15)" : "none",
                                  transition: "all 0.15s ease",
                                  transform: isSelected ? "scale(1.02)" : "scale(1)"
                                }}
                                onClick={() => setInvPreSev(s.level)}
                              >
                                <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{s.level}</div>
                                <div style={{ fontSize: 10.5, fontWeight: 700, marginTop: 4 }}>{s.label}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 12 }}>Severity After Corrective Actions</div>
                        <div style={{ display: "flex", gap: 8 }}>
                          {SEVERITY_SCALE.map(s => {
                            const isSelected = invPostSev === s.level;
                            return (
                              <button
                                key={s.level}
                                type="button"
                                disabled={isObserverUser() || (investigationSubmitted && !isEditingInvestigation)}
                                title={`${s.level} - ${s.label} (${s.riskLabel})`}
                                style={{
                                  flex: 1,
                                  padding: "12px 4px",
                                  background: s.bg,
                                  color: s.color,
                                  border: isSelected ? "3px solid #0f172a" : `1px solid ${s.border}`,
                                  borderRadius: 8,
                                  opacity: isSelected ? 1 : (invPostSev ? 0.45 : 0.85),
                                  cursor: (isObserverUser() || (investigationSubmitted && !isEditingInvestigation)) ? "default" : "pointer",
                                  boxShadow: isSelected ? "0 0 0 2px rgba(15, 23, 42, 0.4), 0 2px 4px rgba(0,0,0,0.15)" : "none",
                                  transition: "all 0.15s ease",
                                  transform: isSelected ? "scale(1.02)" : "scale(1)"
                                }}
                                onClick={() => setInvPostSev(s.level)}
                              >
                                <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{s.level}</div>
                                <div style={{ fontSize: 10.5, fontWeight: 700, marginTop: 4 }}>{s.label}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    {invPreSev && invPostSev && (() => {
                      const pre = SEVERITY_SCALE.find(s => s.level === invPreSev);
                      const post = SEVERITY_SCALE.find(s => s.level === invPostSev);
                      return (
                        <div style={{ marginTop: 16, background: "var(--color-safe-bg, rgba(123,190,151,0.1))", border: "1px solid var(--color-safe, rgba(123,190,151,0.5))", padding: "12px 16px", borderRadius: 8, color: "var(--color-safe, #2D7A4F)", fontWeight: 700, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                          <span>Severity Reduction:</span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                            {pre && (
                              <span style={{ padding: "2px 8px", borderRadius: 4, background: pre.bg, color: pre.color, border: `1px solid ${pre.border}`, fontSize: 11, fontWeight: 800 }}>
                                {pre.level} ({pre.label})
                              </span>
                            )}
                            <span style={{ fontWeight: 800 }}>→</span>
                            {post && (
                              <span style={{ padding: "2px 8px", borderRadius: 4, background: post.bg, color: post.color, border: `1px solid ${post.border}`, fontSize: 11, fontWeight: 800 }}>
                                {post.level} ({post.label})
                              </span>
                            )}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Investigation Env / Property Damage Section */}
                  {(() => {
                    const activeIncidentCats = (
                      (initialReportData?.categories && initialReportData.categories.length > 0)
                        ? initialReportData.categories
                        : (irCategories.length > 0 ? irCategories : (incident?.categories || []))
                    ).map(c => String(c).toLowerCase());

                    const isEnvIncident = activeIncidentCats.some(c => c.includes("environment") || c.includes("environ"));
                    const isPropDamageIncident = activeIncidentCats.some(c => c.includes("property"));

                    if (isEnvIncident) {
                      return (
                        <div className="fsec">
                          <div className="fsec-title">Environmental Remediation & Waste Management</div>
                          <div className="mod-form-group" style={{ marginBottom: 12 }}>
                            <label className="mod-form-label">Remediation & Site Cleanup Plan</label>
                            <textarea className="mod-form-textarea" placeholder="Detail environmental remediation, soil testing, ground clearance..." value={invEnvRemediation} onChange={e => setInvEnvRemediation(e.target.value)}></textarea>
                          </div>
                          <div className="grid-2">
                            <div className="mod-form-group">
                              <label className="mod-form-label">Waste Disposal Contractor / Invoice Ref</label>
                              <input className="mod-form-input" placeholder="e.g. Hazardous Waste Contractor ref / manifest #" value={invEnvWasteDisposal} onChange={e => setInvEnvWasteDisposal(e.target.value)} />
                            </div>
                            <div className="mod-form-group">
                              <label className="mod-form-label">Environmental Regulatory Notification</label>
                              <input className="mod-form-input" placeholder="e.g. Logged internally / EPA notifiable status" value={invEnvRegNotification} onChange={e => setInvEnvRegNotification(e.target.value)} />
                            </div>
                          </div>
                        </div>
                      );
                    }

                    if (isPropDamageIncident) {
                      return (
                        <div className="fsec">
                          <div className="fsec-title">Property Damage Loss Assessment & Safeguards</div>
                          <div className="mod-form-group" style={{ marginBottom: 12 }}>
                            <label className="mod-form-label">Root Damage & Loss Assessment</label>
                            <textarea className="mod-form-textarea" placeholder="Detail inspection report and technical root assessment of property..." value={invPropLossAssessment} onChange={e => setInvPropLossAssessment(e.target.value)}></textarea>
                          </div>
                          <div className="grid-2">
                            <div className="mod-form-group">
                              <label className="mod-form-label">Insurance Claim & Recovery Status</label>
                              <input className="mod-form-input" placeholder="e.g. Claim # filed / quotation approved" value={invPropInsuranceClaim} onChange={e => setInvPropInsuranceClaim(e.target.value)} />
                            </div>
                            <div className="mod-form-group">
                              <label className="mod-form-label">Preventive Machinery & Plant Controls</label>
                              <input className="mod-form-input" placeholder="e.g. Added physical bollards / updated inspection" value={invPropPreventiveSafeguards} onChange={e => setInvPropPreventiveSafeguards(e.target.value)} />
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })()}

                  {/* 12. Incident Learning & Prevention */}
                  <div className="fsec"><div className="fsec-title">12. Incident Learning</div>
                    <div className="mod-form-group" style={{ marginBottom: 16 }}><label className="mod-form-label" style={{ textTransform: "none", letterSpacing: "normal" }}>What was learned from this incident...</label>
                      <textarea className="mod-form-textarea" placeholder="Detail the incident learnings and prevention insights..." value={invLessons} onChange={e => setInvLessons(e.target.value)}></textarea>
                    </div>

                  </div>

                  {/* 13. Photos */}
                  <div className="fsec"><div className="fsec-title">13. Photos from the incident location</div>
                    <div className="fsec-note">Photos from initial incident report are automatically included. You may add additional photos if available (optional, up to 20 files total, max 20 MB per file). For environmental incidents, include one photo before the spill is contained/treated and one after.</div>
                    {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                        <button type="button" className="mod-btn-outline" style={{ fontSize: 13 }} onClick={startInvCamera}>Take Photo</button>
                        <button type="button" className="mod-btn-outline" style={{ fontSize: 13 }} onClick={() => invFileInputRef.current?.click()}>Upload Photo / Document</button>
                        <input type="file" ref={invFileInputRef} accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv" multiple style={{ display: "none" }} onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length === 0) return;
                          const { valid, errorMessage } = validateUploadFiles(files, {
                            existingCount: invPhotos.length,
                            maxFiles: 20,
                            maxFileSizeMB: 20,
                            label: "Incident Investigation photos",
                          });
                          if (!valid) {
                            showError(errorMessage);
                            e.target.value = '';
                            return;
                          }
                          files.forEach(f => {
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              setInvPhotos(prev => [...prev, {
                                data: ev.target.result,
                                name: f.name,
                                type: f.type || ''
                              }]);
                            };
                            reader.readAsDataURL(f);
                          });
                          e.target.value = '';
                        }} />
                      </div>
                    )}
                    {isInvCameraActive && (
                      <div className="cam-wrap" style={{ marginTop: 12 }}>
                        <video ref={invVideoRef} autoPlay playsInline style={{ width: "100%", maxWidth: 420, borderRadius: 8, background: "#000" }}></video>
                        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                          <button type="button" className="mod-btn-primary im-btn-primary" style={{ padding: "4px 12px", fontSize: 13 }} onClick={() => {
                            if (invPhotos.length >= 20) {
                              showError("Maximum 20 photos are allowed for Incident Investigation.");
                              return;
                            }
                            const v = invVideoRef.current;
                            const c = invCanvasRef.current;
                            if (!v || !c) return;
                            const w = v.videoWidth || 640, h = v.videoHeight || 480;
                            c.width = w; c.height = h;
                            c.getContext('2d').drawImage(v, 0, 0, w, h);
                            const data = c.toDataURL('image/jpeg', 0.8);
                            setInvPhotos([...invPhotos, data]);
                          }}>Capture</button>
                          <button type="button" className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: 13 }} onClick={turnInvCamera}>Turn Camera</button>
                          <button type="button" className="mod-btn-outline" style={{ padding: "4px 12px", fontSize: 13 }} onClick={stopInvCamera}>Stop Camera</button>
                        </div>
                        <canvas ref={invCanvasRef} style={{ display: "none" }}></canvas>
                      </div>
                    )}
                    <div className="photo-count" style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                      <span>{invPhotos.length}/20 photos (max 20 MB each)</span>
                      {invPhotos.length > 0 && (
                        <span style={{ fontSize: 11, background: "#ecfdf5", color: "#059669", padding: "2px 8px", borderRadius: 4, fontWeight: 600, border: "1px solid #a7f3d0" }}>
                          ✓ Incident photos included
                        </span>
                      )}
                    </div>
                    {invPhotos.length > 0 ? (
                      <div className="photo-grid" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
                        {invPhotos.map((p, i) => {
                          const docInfo = getFileAttachmentInfo(p);
                          const fileSrc = typeof p === "object" ? p.data : getAttachmentUrl(p);
                          const isFailed = failedImages[`inv_${i}`];
                          const showAsDoc = docInfo.isDoc || isFailed;
                          return (
                            <div
                              key={i}
                              className="photo-thumb"
                              style={{
                                position: "relative",
                                width: 100,
                                height: 100,
                                borderRadius: 8,
                                overflow: "hidden",
                                border: "1px solid var(--border-color)",
                                background: showAsDoc ? (docInfo.bg || "#f8fafc") : "var(--bg-dark)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                transition: "all 0.15s ease"
                              }}
                              onClick={() => {
                                if (typeof fileSrc === "string" && fileSrc && fileSrc !== "#") {
                                  window.open(fileSrc, "_blank");
                                }
                              }}
                              title="Click to view / download"
                            >
                              {showAsDoc ? (
                                <div style={{ textAlign: "center", padding: 6, width: "100%" }}>
                                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 5px", borderRadius: 4, background: docInfo.color || "#ef4444", color: "#fff", display: "inline-block" }}>
                                    {docInfo.type || "DOC / PDF"}
                                  </span>
                                  <div style={{ fontSize: 9, color: "#334155", marginTop: 4, maxWidth: 86, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", margin: "4px auto 0" }}>
                                    {docInfo.name || `File ${i + 1}`}
                                  </div>
                                  <span style={{ fontSize: 8.5, color: "var(--accent-primary, #2563eb)", marginTop: 2, display: "block", textDecoration: "underline" }}>
                                    Open
                                  </span>
                                </div>
                              ) : (
                                <img
                                  src={fileSrc}
                                  alt={`photo ${i + 1}`}
                                  onError={() => setFailedImages(prev => ({ ...prev, [`inv_${i}`]: true }))}
                                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                />
                              )}
                              {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInvPhotos(invPhotos.filter((_, idx) => idx !== i));
                                  }}
                                  style={{ position: "absolute", top: 2, right: 2, width: 20, height: 20, borderRadius: "50%", border: "none", background: "var(--color-risk, #ef4444)", color: "#fff", cursor: "pointer", fontSize: 12, lineHeight: 1, zIndex: 10 }}
                                  title="Remove attachment"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      (isObserverUser() || (investigationSubmitted && !isEditingInvestigation)) && (
                        <div style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic", marginTop: 8 }}>No photos attached for this investigation.</div>
                      )
                    )}
                  </div>

                  {/* 14. Supporting Attachments */}
                  <div className="fsec" style={{ position: "relative" }}>
                    <div className="fsec-title">14. Supporting Attachments</div>
                    <div className="fsec-note">Check required attachments and select documents or photos to attach. Attached files will be automatically appended to the official export PDF.</div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                      {invAttachments.map((item, i) => {
                        const isEditable = !isObserverUser() && (!investigationSubmitted || isEditingInvestigation);
                        const fileExt = item.fileName ? item.fileName.split('.').pop()?.toUpperCase() : '';

                        return (
                          <React.Fragment key={item.key}>
                            {item.key === "wasteDisposalInvoice" && (
                              <div style={{
                                fontSize: "13.5px",
                                fontWeight: 700,
                                color: "var(--text-main)",
                                marginTop: 14,
                                marginBottom: 2,
                                paddingLeft: 2
                              }}>
                                For environmental incidents:
                              </div>
                            )}
                            <div style={{ border: `1px solid ${item.checked ? '#93c5fd' : 'var(--border-color)'}`, borderRadius: 8, padding: '12px 16px', background: item.checked ? 'rgba(59, 130, 246, 0.03)' : 'var(--bg-card, #fff)', transition: 'all 0.15s ease' }}>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                                <label className="chk" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: item.checked ? 600 : 500, color: "var(--text-main)", cursor: isEditable ? "pointer" : "default" }}>
                                  <input
                                    type="checkbox"
                                    checked={item.checked}
                                    disabled={!isEditable}
                                    onChange={e => {
                                      const updated = [...invAttachments];
                                      updated[i] = {
                                        ...updated[i],
                                        checked: e.target.checked
                                      };
                                      setInvAttachments(updated);
                                    }}
                                  />
                                  <span>{item.label}</span>
                                </label>

                                {/* Uploaded File Chip / Link */}
                                {item.fileUrl && (
                                  <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#f1f5f9", padding: "4px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}>
                                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 6px", borderRadius: 4, background: fileExt === 'PDF' ? '#ef4444' : '#3b82f6', color: '#fff' }}>
                                      {fileExt || 'FILE'}
                                    </span>
                                    <a
                                      href={getAttachmentUrl(item.fileUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      style={{ fontSize: 12, fontWeight: 600, color: "#2563eb", textDecoration: "none", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                                      title={`Open ${item.fileName}`}
                                    >
                                      {item.fileName || "Attached File"}
                                    </a>
                                    {isEditable && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = [...invAttachments];
                                          updated[i] = {
                                            ...updated[i],
                                            fileName: "",
                                            fileUrl: "",
                                            fileSize: 0,
                                            fileType: ""
                                          };
                                          setInvAttachments(updated);
                                        }}
                                        style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 14, lineHeight: 1, padding: "0 2px" }}
                                        title="Remove attached file"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Special EASY code numbering input & Note 1 */}
                              {item.key === "easyDocument" && (
                                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed #e2e8f0" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
                                    <label style={{ fontSize: 13, fontWeight: 600, color: "var(--text-main)" }}>EASY Code / Number:</label>
                                    <input
                                      type="text"
                                      className="mod-form-input"
                                      style={{ maxWidth: 280, height: 34, fontSize: 13, padding: "4px 10px" }}
                                      placeholder="e.g. EASY-2026-XXXX"
                                      value={invEasyCode}
                                      disabled={!isEditable}
                                      onChange={e => {
                                        const val = e.target.value;
                                        setInvEasyCode(val);
                                        if (val && !item.checked) {
                                          const updated = [...invAttachments];
                                          updated[i] = { ...updated[i], checked: true };
                                          setInvAttachments(updated);
                                        }
                                      }}
                                    />
                                  </div>
                                  <div style={{ fontSize: "0.78rem", color: "#b45309", background: "#fef3c7", border: "1px solid #fde68a", padding: "6px 10px", borderRadius: 6, lineHeight: 1.4 }}>
                                    <strong>Note 1:</strong> Detailed EASY documentation containing personal or health information <strong>must not be attached</strong>, unless specifically required, and must be handled in accordance with applicable confidentiality and data protection requirements. Only the relevant EASY code/number may be reported.
                                  </div>
                                </div>
                              )}

                              {/* Optional Details for Other Relevant Documentation */}
                              {item.key === "otherRelevantDocumentation" && item.checked && (
                                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed #e2e8f0" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                    <label style={{ fontSize: 13, fontWeight: 600, color: "var(--text-main)" }}>Document Details / Description:</label>
                                    <input
                                      type="text"
                                      className="mod-form-input"
                                      style={{ maxWidth: 360, height: 34, fontSize: 13, padding: "4px 10px" }}
                                      placeholder="Specify document description..."
                                      value={item.customText || ""}
                                      disabled={!isEditable}
                                      onChange={e => {
                                        const updated = [...invAttachments];
                                        updated[i] = { ...updated[i], customText: e.target.value };
                                        setInvAttachments(updated);
                                      }}
                                    />
                                  </div>
                                </div>
                              )}

                              {/* File Selection / Upload Box when Checked and Editable */}
                              {item.checked && isEditable && (
                                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed #e2e8f0", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                                  <label style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 6,
                                    background: item.fileUrl ? "#f8fafc" : "#2563eb",
                                    color: item.fileUrl ? "#334155" : "#ffffff",
                                    border: item.fileUrl ? "1px solid #cbd5e1" : "none",
                                    padding: "6px 14px",
                                    borderRadius: 6,
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: item.uploading ? "wait" : "pointer",
                                    boxShadow: item.fileUrl ? "none" : "0 1px 3px rgba(0,0,0,0.15)"
                                  }}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                      <polyline points="17 8 12 3 7 8"></polyline>
                                      <line x1="12" y1="3" x2="12" y2="15"></line>
                                    </svg>
                                    {item.uploading ? "Uploading..." : item.fileUrl ? "Replace File" : "Select Document / Photo"}
                                    <input
                                      type="file"
                                      style={{ display: "none" }}
                                      disabled={item.uploading}
                                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        const { valid, errorMessage } = validateUploadFiles([file], {
                                          maxFiles: 1,
                                          maxFileSizeMB: 20,
                                          label: "Incident Investigation attachment",
                                        });
                                        if (!valid) {
                                          showError(errorMessage);
                                          e.target.value = "";
                                          return;
                                        }
                                        try {
                                          const updatedUploading = [...invAttachments];
                                          updatedUploading[i] = { ...updatedUploading[i], uploading: true };
                                          setInvAttachments(updatedUploading);

                                          const res = await uploadIncidentAttachment(file);
                                          const fileUrl = res.url || res.data?.url;
                                          const fileName = res.fileName || file.name;
                                          const fileSize = res.fileSize || file.size;
                                          const mimeType = res.mimeType || file.type;

                                          setInvAttachments(prev => {
                                            const next = [...prev];
                                            next[i] = {
                                              ...next[i],
                                              uploading: false,
                                              checked: true,
                                              fileName,
                                              fileUrl,
                                              fileSize,
                                              fileType: mimeType
                                            };
                                            return next;
                                          });
                                          showSuccess(`Attached ${fileName} successfully!`);
                                        } catch (err) {
                                          console.error("Failed to upload attachment file:", err);
                                          showError(extractApiErrorMessage(err, "Failed to upload attachment. Please try again."));
                                          setInvAttachments(prev => {
                                            const next = [...prev];
                                            next[i] = { ...next[i], uploading: false };
                                            return next;
                                          });
                                        } finally {
                                          e.target.value = "";
                                        }
                                      }}
                                    />
                                  </label>
                                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                                    {item.fileUrl ? `Attached: ${item.fileName} (${item.fileSize ? Math.round(item.fileSize / 1024) + ' KB' : 'Saved'})` : "Supports PDF, JPG, PNG, WEBP, DOCX (1 file, max 20 MB)"}
                                  </span>
                                </div>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                    <div className="mod-form-group">
                      <label className="mod-form-label" style={{ textTransform: "none", letterSpacing: "normal" }}>Explanation for missing attachments <span style={{ color: "#DC2626" }}>*</span></label>
                      <textarea className="mod-form-textarea" style={invErrors.missingExplain ? { borderColor: "#DC2626" } : {}} placeholder="Explain any missing supporting attachments..." value={invMissingExplain} onChange={e => { setInvMissingExplain(e.target.value); if (invErrors.missingExplain) setInvErrors({ ...invErrors, missingExplain: null }); }}></textarea>
                      {invErrors.missingExplain && <div style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: 4 }}>{invErrors.missingExplain}</div>}
                    </div>
                  </div>


                  {/* 17. Signature */}
                  <div className="fsec"><div className="fsec-title">Submitted By</div>
                    {/* <div className="fsec-note">The Site HSE Investigator signs the completed report. It then routes to the reviewer (always Site HSE) for sign-off in the next step.</div> */}

                    {investigationData?.signatures && Array.isArray(investigationData.signatures) && investigationData.signatures.length > 0 && (
                      <div style={{ marginBottom: 20 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: "var(--text-main)", marginBottom: 12 }}>Submitted Investigation Sign-Offs ({investigationData.signatures.length})</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                          {investigationData.signatures.map((sig, idx) => {
                            const sigUrl = getSignatureUrl(sig.signature);
                            return (
                              <div key={idx} style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 16px", background: "var(--bg-card, #fff)", borderRadius: 8, border: "1px solid var(--border-color)", boxShadow: "0 1px 2px rgba(0,0,0,0.05)", width: "320px", flexShrink: 0 }}>
                                <div style={{ width: 40, height: 40, borderRadius: "50%", background: "#ec48991a", color: "#ec4899", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
                                  {sig.name ? sig.name.substring(0, 2).toUpperCase() : "SIG"}
                                </div>
                                <div style={{ flex: 1, borderLeft: "1px solid var(--border-color)", paddingLeft: 16, display: "flex", flexDirection: "column" }}>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-main)" }}>{sig.name}</div>
                                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{sig.role} {sig.date ? `• ${sig.date}` : ""}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {(isEditingInvestigation && investigationSubmitted) ? (
                      <div id="investigation-editor-section" style={{ border: invErrors.invEditReason || invErrors.invEditorName ? "1px solid #DC2626" : "1px dashed #f59e0b", borderRadius: 8, padding: "16px", background: "var(--bg-dark)", maxWidth: 540, marginTop: 16 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12, color: "#d97706", display: "flex", alignItems: "center", gap: 8 }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                          Editor Information & Revision Details
                        </div>
                        <div className="mod-form-group" style={{ marginBottom: 12 }}>
                          <label className="mod-form-label">Edited By (Name) <span style={{ color: "#DC2626" }}>*</span></label>
                          <input
                            className={`mod-form-input ${invErrors.invEditorName ? "mod-input-error" : ""}`}
                            style={{ borderColor: invErrors.invEditorName ? "#DC2626" : undefined }}
                            value={invEditorName || getLoggedInUser() || ""}
                            onChange={e => {
                              setInvEditorName(e.target.value);
                              if (invErrors.invEditorName) setInvErrors(prev => ({ ...prev, invEditorName: null }));
                            }}
                          />
                          {invErrors.invEditorName && (
                            <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>
                              {invErrors.invEditorName}
                            </span>
                          )}
                        </div>
                        <div className="mod-form-group">
                          <label className="mod-form-label">Reason for Revision / What was edited <span style={{ color: "#DC2626" }}>*</span></label>
                          <textarea
                            className={`mod-form-textarea ${invErrors.invEditReason ? "mod-input-error" : ""}`}
                            style={{ borderColor: invErrors.invEditReason ? "#DC2626" : undefined }}
                            rows="2"
                            placeholder="Briefly state what details were modified in this revision..."
                            value={invEditReason}
                            onChange={e => {
                              setInvEditReason(e.target.value);
                              if (invErrors.invEditReason) setInvErrors(prev => ({ ...prev, invEditReason: null }));
                            }}
                          />
                          {invErrors.invEditReason && (
                            <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>
                              {invErrors.invEditReason}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : investigationSubmitted ? (
                      <div style={{ border: "1px dashed var(--border-color)", borderRadius: 8, padding: "16px", background: "var(--bg-dark)", width: "100%" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Investigator Name</label>
                            <div className="readonly-box">{invInvName || "Investigator"}</div>
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Role</label>
                            <div className="readonly-box">{invInvRole || "—"}</div>
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Email Address</label>
                            <div className="readonly-box">{investigationData?.submittedByEmail || "—"}</div>
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Contact Number</label>
                            <div className="readonly-box">{investigationData?.submittedByPhone || "—"}</div>
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Date</label>
                            <div className="readonly-box">{invInvDate || "—"}</div>
                          </div>
                        </div>
                        {invInvMarkedOk && (
                          <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8, color: "var(--color-safe)", fontSize: 12.5, fontWeight: 600 }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>
                            Confirmed by investigator (Marked OK)
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ border: "1px dashed var(--border-color)", borderRadius: 8, padding: "16px", background: "var(--bg-dark)", width: "100%" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 12 }}>
                          <div className="mod-form-group"><label className="mod-form-label">Investigator Name</label><input className="mod-form-input" value={invInvName} readOnly disabled style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }} /></div>
                          <div className="mod-form-group"><label className="mod-form-label">Role</label><input className="mod-form-input" value={invInvRole} onChange={e => setInvInvRole(e.target.value)} /></div>
                          <div className="mod-form-group"><label className="mod-form-label">Email Address</label><input type="email" className="mod-form-input" value={invSubmittedByEmail || "—"} readOnly disabled style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }} /></div>
                          <div className="mod-form-group"><label className="mod-form-label">Contact Number</label><input type="text" className="mod-form-input" value={invSubmittedByPhone || "—"} readOnly disabled style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }} /></div>
                          <div className="mod-form-group">
                            <label className="mod-form-label">Date</label>
                            <input
                              type="date"
                              className="mod-form-input"
                              value={invInvDate || getDenmarkDateString()}
                              readOnly
                              disabled
                              style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                            />
                          </div>
                        </div>
                        <div className="markok" onClick={() => setInvInvMarkedOk(!invInvMarkedOk)} style={{ borderColor: invInvMarkedOk ? "var(--color-safe)" : "var(--border-color)", opacity: invInvMarkedOk ? 1 : 0.7, marginTop: 16 }}>
                          <input type="checkbox" checked={invInvMarkedOk} onChange={() => { }} />
                          <div>
                            <div className="mk-t">Marked OK</div>
                            <div className="mk-s">Confirmed by investigator.</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="fsec">
                    {/* SLA Warning Banner & Late Submission Reason Input */}
                    {(() => {
                      const { dInv, invDeadline } = getDeadlines();
                      const isLate = dInv && new Date() > dInv && !investigationSubmitted;
                      if (!isLate) return null;
                      return (
                        <div style={{
                          marginTop: "16px",
                          marginBottom: "16px",
                          padding: "16px",
                          backgroundColor: "#fff1f2",
                          border: "1px solid #fecdd3",
                          borderLeft: "4px solid #e11d48",
                          borderRadius: "8px"
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#be123c", fontWeight: "600", fontSize: "14px", marginBottom: "8px" }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="12" y1="8" x2="12" y2="12" />
                              <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            <span>SLA Deadline Exceeded (7-Day Incident Investigation Report)</span>
                          </div>
                          <p style={{ margin: "0 0 10px 0", fontSize: "13px", color: "#4b5563" }}>
                            The 7-day deadline for submitting the Incident Investigation Report passed on <strong>{invDeadline}</strong>.
                            Please provide the reason for submitting this report late. An email notification with this explanation will automatically be sent to the incident submitter.
                          </p>
                          <div className="mod-form-group" style={{ marginBottom: 0 }}>
                            <label className="mod-form-label" style={{ fontWeight: 600, color: "#1f2937" }}>
                              Reason for Late Submission <span style={{ color: "#e11d48" }}>*</span>
                            </label>
                            <textarea
                              className={`mod-form-textarea ${invErrors?.invLateReason ? "mod-input-error" : ""}`}
                              rows={3}
                              placeholder="Explain why the Incident Investigation Report is being submitted after the 7-day deadline..."
                              value={invLateReason}
                              onChange={(e) => {
                                setInvLateReason(e.target.value);
                                if (invErrors?.invLateReason) {
                                  setInvErrors(prev => ({ ...prev, invLateReason: null }));
                                }
                              }}
                              style={{ width: "100%", borderRadius: "6px", borderColor: invErrors?.invLateReason ? "#e11d48" : "#cbd5e1" }}
                            />
                            {invErrors?.invLateReason && (
                              <span style={{ color: "#e11d48", fontSize: "12px", display: "block", marginTop: "4px" }}>
                                {invErrors.invLateReason}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {!isObserverUser() && (!investigationSubmitted || isEditingInvestigation) && !isClosed && (
                      <div style={{ display: "flex", gap: "12px", marginTop: "16px" }}>
                        <button className="mod-btn-primary im-btn-primary" onClick={async () => {
                          let hasError = false;
                          const newErrors = {};

                          const { dInv: dlInv } = getDeadlines();
                          if (dlInv && new Date() > dlInv && !investigationSubmitted && !invLateReason?.trim()) {
                            newErrors.invLateReason = "Reason for late submission is required because the 7-day deadline has passed.";
                            hasError = true;
                          }

                          if (!invTeam || invTeam.length === 0) {
                            newErrors.invTeam = "At least one member is required in the Investigation Team.";
                            hasError = true;
                          } else {
                            invTeam.forEach((m, i) => {
                              if (!m.name || !m.name.trim()) { newErrors[`inv_team_${i}_name`] = "Name is required."; hasError = true; }
                              if (!m.role || !m.role.trim()) { newErrors[`inv_team_${i}_role`] = "Position / Role is required."; hasError = true; }
                              if (!m.company || !m.company.trim()) { newErrors[`inv_team_${i}_company`] = "Company is required."; hasError = true; }
                            });
                          }

                          if (!invDetails || !invDetails.trim()) { newErrors.invDetails = "Investigation Description is required."; hasError = true; }
                          if (!invEffect || !invEffect.trim()) { newErrors.invEffect = "Incident/Effect description is required."; hasError = true; }
                          if (!invProblem || !invProblem.trim()) { newErrors.invProblem = "Problem Statement is required."; hasError = true; }
                          if (invRootCauses.length === 0 || !invRootCauses.some(rc => rc.trim())) { newErrors.invRootCauses = "At least one Root Cause is required."; hasError = true; }

                          const probableCausesList = getProbableCauses();
                          if (probableCausesList.length === 0) {
                            newErrors.fiveWhys = "Please select at least one probable cause from the Fishbone Diagram to analyse.";
                            hasError = true;
                          } else {
                            probableCausesList.forEach(c => {
                              const whys = fiveWhys[c.id] || [];
                              let causeHasEmptyWhy = false;
                              for (let w = 0; w < 5; w++) {
                                if (!whys[w] || !whys[w].trim()) {
                                  newErrors[`why_${c.id}_${w}`] = `Why ${w + 1} is required for "${c.text}".`;
                                  causeHasEmptyWhy = true;
                                  hasError = true;
                                }
                              }
                              if (causeHasEmptyWhy) {
                                newErrors[`why_${c.id}`] = `All 5 Why fields must be completed for "${c.text}".`;
                              }
                            });
                            if (Object.keys(newErrors).some(k => k.startsWith("why_"))) {
                              newErrors.fiveWhys = "All 5 Why fields are required for each selected cause.";
                            }
                          }

                          if (isEditingInvestigation && investigationSubmitted) {
                            if (!invEditorName || !invEditorName.trim()) {
                              newErrors.invEditorName = "Edited By (Name) is required.";
                              hasError = true;
                            }
                            if (!invEditReason || !invEditReason.trim()) {
                              newErrors.invEditReason = "Reason for revision / what was edited is required.";
                              hasError = true;
                            }
                          }

                          if (invCorrective.length === 0) {
                            newErrors.correctiveActions = "Please add at least one corrective action.";
                            hasError = true;
                          } else {
                            invCorrective.forEach((ca, i) => {
                              if (!ca.desc || !ca.desc.trim()) { newErrors[`ca_${i}_desc`] = "Description is required."; hasError = true; }
                              if (!ca.resp || !ca.resp.trim()) { newErrors[`ca_${i}_resp`] = "Responsible Person is required."; hasError = true; }
                              if (!ca.deadline) { newErrors[`ca_${i}_deadline`] = "Deadline is required."; hasError = true; }
                              if (!ca.priority) { newErrors[`ca_${i}_priority`] = "Priority is required."; hasError = true; }
                            });
                          }

                          if (!invTitle || !invTitle.trim()) {
                            newErrors.invTitle = "Incident Title is required.";
                            hasError = true;
                          }
                          if (!invSafetyCategory) {
                            newErrors.invSafetyCategory = "Safety Category is required.";
                            hasError = true;
                          }
                          if (!invSubcategory) {
                            newErrors.invSubcategory = "Subcategory is required.";
                            hasError = true;
                          }
                          if ((invSafetyCategory === "Other" || invSubcategory === "Please Fill") && !invCustomSubcategory?.trim()) {
                            newErrors.invCustomSubcategory = "Please specify other safety category detail.";
                            hasError = true;
                          }

                          if (!invMissingExplain || !invMissingExplain.trim()) {
                            newErrors.missingExplain = "Explanation for missing attachments is required.";
                            hasError = true;
                          }

                          if (hasError) {
                            setInvErrors(newErrors);
                            if (newErrors.invTitle) {
                              showError(newErrors.invTitle);
                            } else if (newErrors.invSafetyCategory || newErrors.invSubcategory || newErrors.invCustomSubcategory) {
                              showError(newErrors.invSafetyCategory || newErrors.invSubcategory || newErrors.invCustomSubcategory);
                            } else if (newErrors.invLateReason) {
                              showError(newErrors.invLateReason);
                            } else if (newErrors.invEditReason) {
                              showError(newErrors.invEditReason);
                            } else if (newErrors.invEditorName) {
                              showError(newErrors.invEditorName);
                            } else if (Object.keys(newErrors).some(k => k.startsWith("why_"))) {
                              showError("Please complete all 5 Why fields for each selected cause.");
                            } else if (newErrors.fiveWhys) {
                              showError(newErrors.fiveWhys);
                            } else {
                              showError("Please complete all mandatory fields, including the investigation team and explanation for missing attachments.");
                            }
                            if (newErrors.invTitle || newErrors.invSafetyCategory || newErrors.invSubcategory || newErrors.invCustomSubcategory) {
                              document.getElementById("investigation-incident-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
                            } else if (newErrors.invEditReason || newErrors.invEditorName) {
                              document.getElementById("investigation-editor-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
                            } else if (newErrors.fiveWhys || Object.keys(newErrors).some(k => k.startsWith("why_"))) {
                              document.getElementById("investigation-five-whys-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
                            } else if (newErrors.invTeam || Object.keys(newErrors).some(k => k.startsWith("inv_team_"))) {
                              document.getElementById("investigation-team-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
                            }
                            return;
                          }
                          setInvErrors({});

                          try {
                            const fishboneDataPayload = Object.keys(fishbone).map(catKey => ({
                              category: catKey,
                              causes: (fishbone[catKey] || []).map(c => ({
                                causeText: c.text || "",
                                score: c.score ? Number(c.score) : 0,
                                isSelectedForFiveWhys: c.probable || false
                              }))
                            }));

                            const fiveWhysDataPayload = getProbableCauses().map(c => {
                              const whys = fiveWhys[c.id] || [];
                              return {
                                fishboneCauseText: c.text || "",
                                why1: whys[0] || "",
                                why2: whys[1] || "",
                                why3: whys[2] || "",
                                why4: whys[3] || "",
                                why5: whys[4] || "",
                                rootCauseSummary: ""
                              };
                            });

                            const userName = invInvName || getLoggedInUser() || "Investigator";
                            const payload = {
                              investigationDetails: invDetails,
                              photos: invPhotos.map(p => typeof p === "object" && p.data ? p.data : p),
                              problemStatement: invProblem,
                              effectDescription: invEffect,
                              effect: invEffect,
                              lessonsLearned: invLessons,
                              preventativeMeasures: invPrevention,
                              preSeverity: invPreSev,
                              postSeverity: invPostSev,
                              severityBefore: invPreSev,
                              severityAfter: invPostSev,
                              team: invTeam,
                              witnesses: invWitnesses,
                              fishboneData: fishboneDataPayload,
                              fiveWhysData: fiveWhysDataPayload,
                              rootCauses: invRootCauses,
                              contributingFactors: invFactors,
                              mandatoryAttachments: {
                                contractorsIncidentReport: invAttachments.find(a => a.key === "contractorsIncidentReport") || { checked: false },
                                witnessStatement: invAttachments.find(a => a.key === "witnessStatement") || { checked: false },
                                rams: invAttachments.find(a => a.key === "rams") || { checked: false },
                                trainingRecords: invAttachments.find(a => a.key === "trainingRecords") || { checked: false },
                                permitsToWork: invAttachments.find(a => a.key === "permitsToWork") || { checked: false },
                                permitToWork: invAttachments.find(a => a.key === "permitsToWork") || { checked: false },
                                ptw: invAttachments.find(a => a.key === "permitsToWork") || { checked: false },
                                safePlanOfAction: invAttachments.find(a => a.key === "safePlanOfAction") || { checked: false },
                                photos: invAttachments.find(a => a.key === "photos") || { checked: false },
                                evidenceForActionsTaken: invAttachments.find(a => a.key === "evidenceForActionsTaken") || { checked: false },
                                equipmentDataSheets: invAttachments.find(a => a.key === "equipmentDataSheets") || { checked: false },
                                easyDocument: invAttachments.find(a => a.key === "easyDocument") || { checked: false },
                                otherRelevantDocumentation: invAttachments.find(a => a.key === "otherRelevantDocumentation") || { checked: false },
                                wasteDisposalInvoice: invAttachments.find(a => a.key === "wasteDisposalInvoice") || { checked: false },
                                safetyDataSheet: invAttachments.find(a => a.key === "safetyDataSheet") || { checked: false },
                                soilAnalysisReports: invAttachments.find(a => a.key === "soilAnalysisReports") || { checked: false },
                                waterAnalysisReports: invAttachments.find(a => a.key === "waterAnalysisReports") || { checked: false },
                                easyCode: invEasyCode || irEasyCode || "",
                                items: invAttachments.filter(a => a.checked || a.fileUrl),
                                missingExplanation: invMissingExplain
                              },
                              easyCode: invEasyCode || irEasyCode || "",
                              safetyCategory: invSafetyCategory ? invSafetyCategory.trim() : "",
                              subcategory: invSafetyCategory
                                ? formatSafetySubcategoryForSubmit(invSafetyCategory, invSubcategory, invCustomSubcategory)
                                : "",
                              ...(invTitle?.trim() ? { title: invTitle.trim() } : {}),
                              ...((isEditingInvestigation && investigationSubmitted) ? {
                                editedBy: invEditorName || getLoggedInUser(),
                                editorRole: invEditorRole || "HSE Investigator / Editor",
                                editReason: invEditReason?.trim() || "Updated Investigation Report",
                                ...(typeof invEditorSignature === "string" && invEditorSignature.trim() ? { editorSignature: invEditorSignature } : {})
                              } : {
                                signatures: [
                                  {
                                    role: invInvRole || "Site HSE Investigator",
                                    name: invInvName || userName,
                                    signature: invInvSignature,
                                    date: invInvDate || getDenmarkDateString()
                                  }
                                ]
                              }),
                              environmentalDetails: {
                                remediationPlan: invEnvRemediation,
                                wasteDisposal: invEnvWasteDisposal,
                                regulatoryNotification: invEnvRegNotification
                              },
                              propertyDamageDetails: {
                                lossAssessment: invPropLossAssessment,
                                insuranceClaim: invPropInsuranceClaim,
                                preventiveSafeguards: invPropPreventiveSafeguards
                              },
                              correctiveActions: invCorrective.map(c => ({
                                action: c.desc || c.action || c.description || "",
                                responsible: c.resp || c.responsible || "",
                                targetDate: c.deadline || c.targetDate || c.date || "",
                                priority: c.priority || "Medium",
                                status: c.status || "PENDING",
                                actionType: "CORRECTIVE"
                              })),
                              actionItems: invCorrective.map(c => ({
                                action: c.desc || c.action || c.description || "",
                                responsible: c.resp || c.responsible || "",
                                targetDate: c.deadline || c.targetDate || c.date || "",
                                priority: c.priority || "Medium",
                                status: c.status || "PENDING",
                                actionType: "CORRECTIVE"
                              })),
                              ...(invLateReason?.trim() ? { lateSubmissionReason: invLateReason.trim() } : {}),
                              ...((invSubmittedByEmail || userContact.email || getLoggedInUserObj()?.email) ? { submittedByEmail: (invSubmittedByEmail || userContact.email || getLoggedInUserObj()?.email).trim() } : {}),
                              ...((invSubmittedByPhone || userContact.phone) ? { submittedByPhone: (invSubmittedByPhone || userContact.phone).trim() } : {}),
                              ...(getLoggedInUserObj()?.id ? { submittedById: Number(getLoggedInUserObj().id) } : {})
                            };
                            await saveInvestigation(id, payload);
                            await Swal.fire({ title: "Success!", text: (isEditingInvestigation && investigationSubmitted) ? "Investigation Report Updated Successfully!" : "Investigation Report Submitted!", icon: "success", confirmButtonColor: "#0f172a" });
                            navigate("/incident-management/list");
                          } catch (err) {
                            console.error("Failed to submit investigation", err);
                            const msg = err.response?.data?.message || err.message || "Failed to submit investigation report";
                            showError(Array.isArray(msg) ? msg.join(", ") : msg);
                          }
                        }}>{(isEditingInvestigation && investigationSubmitted) ? "Update Investigation Report" : "Submit Investigation Report"}</button>
                        {(isEditingInvestigation && investigationSubmitted) && (
                          <button type="button" className="mod-btn-outline" onClick={() => setIsEditingInvestigation(false)}>Cancel Edit</button>
                        )}
                      </div>
                    )}
                  </div>
                </fieldset>

                {/* Review & Sign-Off Section if submitted and pending approval */}
                {investigationSubmitted && isInvPendingReview && !isClosed && !isContractorUser() && !isObserverUser() && (
                  <div className="mod-card mb-4" id="investigation-review-section" style={{ marginTop: 24, borderTop: "3px solid var(--accent-primary, #3b82f6)" }}>
                    <div className="mod-card-header">
                      <span className="mod-card-title">Review & Sign-Off: Investigation Report</span>
                    </div>
                    <div className="mod-card-body">
                      <div className="mod-form-group">
                        <label className="mod-form-label">Review Comments / Revision Reason</label>
                        <textarea
                          className="mod-form-textarea"
                          placeholder="Add review comments or specify reasons for revision..."
                          rows="3"
                          value={invReviewComments}
                          onChange={(e) => setInvReviewComments(e.target.value)}
                        />
                      </div>
                      <div className="mod-form-group" style={{ marginTop: 16 }}>
                        <label className="mod-form-label" style={{ textTransform: "uppercase" }}>Reviewer Name</label>
                        <input type="text" className="mod-form-input" placeholder="Type your full name" value={invReviewerName} onChange={(e) => setInvReviewerName(e.target.value)} readOnly style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.8 }} />
                      </div>
                      <div className="mod-form-group" style={{ marginTop: 16 }}>
                        <label className="mod-form-label" style={{ textTransform: "uppercase" }}>
                          Approver Initials <span style={{ color: "var(--color-risk, #ef4444)" }}>*</span>
                        </label>
                        <input
                          type="text"
                          className="mod-form-input"
                          placeholder="e.g. JD"
                          value={invReviewerRole}
                          onChange={(e) => {
                            setInvReviewerRole(e.target.value);
                            if (invReviewerRoleError) setInvReviewerRoleError("");
                          }}
                          onBlur={() => {
                            if (!invReviewerRole.trim()) setInvReviewerRoleError("Approver Initials are required");
                          }}
                          style={{ borderColor: invReviewerRoleError ? "var(--color-risk, #ef4444)" : undefined }}
                        />
                        {invReviewerRoleError && (
                          <span style={{ fontSize: "0.75rem", color: "var(--color-risk, #ef4444)", marginTop: "4px", display: "block" }}>
                            {invReviewerRoleError}
                          </span>
                        )}
                      </div>
                      <div className="markok" onClick={() => setInvRevMarkedOk(!invRevMarkedOk)} style={{ borderColor: invRevMarkedOk ? "var(--color-safe)" : "var(--border-color)", opacity: invRevMarkedOk ? 1 : 0.7, marginTop: 16 }}>
                        <input type="checkbox" checked={invRevMarkedOk} onChange={() => { }} />
                        <div>
                          <div className="mk-t">Marked OK</div>
                          <div className="mk-s">I have reviewed this report and confirm it is complete and accurate.</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
                        <button
                          type="button"
                          className="mod-btn-outline"
                          style={{ color: "var(--color-risk)", borderColor: "var(--color-risk-bg)" }}
                          disabled={isReturningRevision}
                          onClick={() => handleReturnForRevision("INVESTIGATION")}
                        >
                          {isReturningRevision ? "Returning..." : "Return for Revision"}
                        </button>
                        <button
                          type="button"
                          className="mod-btn-primary im-btn-primary"
                          disabled={isApprovingInv}
                          onClick={async () => {
                            if (!invReviewerName || !invReviewerName.trim()) {
                              showError("Reviewer Name is required");
                              return;
                            }
                            if (!invReviewerRole || !invReviewerRole.trim()) {
                              setInvReviewerRoleError("Approver Initials are required");
                              showError("Approver Initials are required");
                              return;
                            }
                            if (!invRevMarkedOk) {
                              showError("Please confirm by checking Marked OK");
                              return;
                            }
                            try {
                              setIsApprovingInv(true);
                              const userName = invReviewerName || getLoggedInUser();
                              await reviewInvestigation(id, {
                                approvedBy: userName,
                                approverRole: invReviewerRole.trim(),
                                signature: null
                              });
                              showSuccess("Investigation Report Signed Off!");
                              navigate("/incident-management/list");
                            } catch (err) {
                              console.error("Failed to sign off investigation", err);
                              const msg = err.response?.data?.message || err.message || "Failed to sign off investigation";
                              showError(Array.isArray(msg) ? msg[0] : msg);
                            } finally {
                              setIsApprovingInv(false);
                            }
                          }}
                        >
                          {isApprovingInv ? "Signing Off..." : "Approve & Sign Off"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Audit Trail & Sign-off Log */}
                {investigationSubmitted && invAudit.length > 0 && (
                  <div className="mod-card mb-4" style={{ marginTop: 24 }}>
                    <div className="mod-card-header">
                      <span className="mod-card-title" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "18px", color: "var(--text-main)" }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" />
                        </svg>
                        Audit Trail & Sign-Off Log
                      </span>
                    </div>
                    <div className="mod-card-body" style={{ padding: "20px 16px" }}>
                      <div className="audit-timeline-wrap">
                        {invAudit.map((step, i) => renderAuditCard(step, i, invAudit.length))}
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}
        </div>

        <div className={`inc-tab-panel ${activeTab === "immediateActions" ? "active" : ""}`}>
          {(() => {
            const list = [];
            // 1. Stage 1 (Heads-Up)
            (huImmActions || []).forEach(a => {
              if (a.action || a.responsible || a.time) {
                list.push({
                  action: a.action || a.description || "",
                  responsible: a.responsible || a.assignedTo || "",
                  date: a.date || huDate || "",
                  time: a.time || a.timeImplemented || "",
                  stage: "Stage 1 (Heads-Up)",
                  stageBadgeClass: "chip-inprogress"
                });
              }
            });

            // 2. Stage 2 (Initial Report)
            if (hasInitialReportData) {
              let irActs = rawIncident?.initialReport?.immediateActions || rawIncident?.initial_report?.immediateActions;
              if (typeof irActs === "string") {
                try { irActs = JSON.parse(irActs); } catch (e) { irActs = []; }
              }
              const irList = Array.isArray(irActs) && irActs.length > 0 ? irActs : (initialReportSubmitted ? immActions : []);
              (irList || []).forEach(a => {
                const actText = (a.action || a.description || "").trim();
                if (actText) {
                  const isDup = list.some(ex => ex.action.trim().toLowerCase() === actText.toLowerCase() && ex.time === (a.time || a.timeImplemented || ""));
                  if (!isDup) {
                    list.push({
                      action: actText,
                      responsible: a.responsible || a.assignedTo || "",
                      date: a.date || a.targetDate || "",
                      time: a.time || a.timeImplemented || "",
                      stage: "Stage 2 (Initial Report)",
                      stageBadgeClass: "chip-approved"
                    });
                  }
                }
              });
            }

            return (
              <div className="mod-card">
                <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                  <div>
                    <span className="mod-card-title">Immediate Actions</span>
                    <div style={{ fontSize: "12.5px", color: "var(--text-muted)", marginTop: "4px" }}>
                      Immediate containment and mitigation measures implemented for this incident.
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, padding: "4px 12px", borderRadius: "999px", background: "rgba(16, 185, 129, 0.12)", color: "#059669", border: "1px solid rgba(16, 185, 129, 0.3)" }}>
                      {list.length} {list.length === 1 ? "Action" : "Actions"}
                    </span>
                  </div>
                </div>

                <div className="mod-card-body">
                  {list.length === 0 ? (
                    <div style={{ padding: "40px 20px", textAlign: "center", background: "var(--bg-dark, #f8fafc)", borderRadius: "8px", color: "var(--text-muted)", fontSize: "13px", fontStyle: "italic" }}>
                      No immediate actions recorded yet for this incident.
                    </div>
                  ) : (
                    <div className="mod-table-wrap">
                      <div style={{ overflowX: "auto" }}>
                        <table className="mod-table" style={{ minWidth: "500px" }}>
                          <thead>
                            <tr>
                              <th style={{ width: "40px" }}>#</th>
                              <th>Immediate Action</th>
                              <th>Stage Added</th>
                              <th>Responsible Person</th>
                              <th>Date</th>
                              <th>Time</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((a, idx) => (
                              <tr key={idx}>
                                <td style={{ fontWeight: 700, color: "var(--text-muted)" }}>{idx + 1}</td>
                                <td>
                                  <div style={{ fontWeight: 600, color: "var(--text-main)" }}>
                                    {a.action || "—"}
                                  </div>
                                </td>
                                <td>
                                  <span className={`inv-chip ${a.stageBadgeClass}`} style={{ fontSize: "11px", fontWeight: 700 }}>
                                    {a.stage}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                    <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#e0e7ff", color: "#4338ca", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>
                                      {(a.responsible || "U").substring(0, 2).toUpperCase()}
                                    </div>
                                    <span style={{ fontSize: "13px" }}>{a.responsible || "—"}</span>
                                  </div>
                                </td>
                                <td style={{ fontSize: "13px" }}>{a.date || "—"}</td>
                                <td style={{ fontSize: "13px" }}>
                                  {a.time ? (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "var(--bg-dark, #f1f5f9)", padding: "2px 8px", borderRadius: "4px", fontWeight: 600 }}>
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                                      {a.time}
                                    </span>
                                  ) : "—"}
                                </td>
                                <td>
                                  <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: 700, background: "#dcfce7", color: "#16a34a" }}>
                                    IMPLEMENTED
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}


                  {/* Specific Environmental & Property Damage Containment (only for Environmental or Property Damage incidents) */}
                  {(() => {
                    const allIncidentCats = (
                      (initialReportData?.categories && initialReportData.categories.length > 0)
                        ? initialReportData.categories
                        : (irCategories.length > 0 ? irCategories : (huCategories || []).concat(incident?.categories || []))
                    ).filter(Boolean).map(c => String(c).toLowerCase());
                    const isEnvIncident = allIncidentCats.some(c => c.includes("environment") || c.includes("environ"));
                    const isPropIncident = allIncidentCats.some(c => c.includes("property"));

                    const showEnv = isEnvIncident && Boolean(irEnvContainment);
                    const showProp = isPropIncident && Boolean(irPropImmediateAction);

                    if (!showEnv && !showProp) return null;

                    return (
                      <div style={{ marginTop: "20px", border: "1px solid var(--border-color)", borderRadius: "10px", padding: "16px", background: "var(--bg-card, #fff)" }}>
                        <div style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--text-main)", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                          Specific Containment Measures
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "12px" }}>
                          {showEnv && (
                            <div style={{ padding: "10px 14px", background: "#fef3c722", border: "1px solid #fde68a", borderRadius: "8px" }}>
                              <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#b45309", marginBottom: "4px" }}>
                                Environmental Spill Containment & Cleanup
                              </div>
                              <div style={{ fontSize: "13px", color: "var(--text-main)", lineHeight: 1.5 }}>
                                {irEnvContainment}
                              </div>
                            </div>
                          )}
                          {showProp && (
                            <div style={{ padding: "10px 14px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "8px" }}>
                              <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                                Property & Asset Immediate Safeguards
                              </div>
                              <div style={{ fontSize: "13px", color: "var(--text-main)", lineHeight: 1.5 }}>
                                {irPropImmediateAction}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })()}
        </div>

        <div className={`inc-tab-panel ${activeTab === "actions" ? "active" : ""}`}>
          <div className="mod-card">
            <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span className="mod-card-title">Corrective Action</span>
                <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowActionsTabInfo(prev => !prev);
                    }}
                    onMouseEnter={() => setHoverActionsTabInfo(true)}
                    onMouseLeave={() => setHoverActionsTabInfo(false)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      border: (showActionsTabInfo || hoverActionsTabInfo) ? "1.5px solid #dc2626" : "1.5px solid #94a3b8",
                      background: (showActionsTabInfo || hoverActionsTabInfo) ? "#fee2e2" : "#ffffff",
                      color: (showActionsTabInfo || hoverActionsTabInfo) ? "#dc2626" : "#64748b",
                      cursor: "pointer",
                      padding: 0,
                      transition: "all 0.15s ease",
                      outline: "none"
                    }}
                    title="An action taken to eliminate the cause of an incident or nonconformity and prevent it from happening again."
                    aria-label="Corrective Action Info"
                  >
                    <i className="ti ti-info-circle" style={{ fontSize: "14px", fontWeight: "bold" }}></i>
                  </button>
                  {hoverActionsTabInfo && !showActionsTabInfo && (
                    <div
                      style={{
                        position: "absolute",
                        top: "calc(100% + 8px)",
                        left: "0",
                        background: "#ffffff",
                        border: "1px solid #fca5a5",
                        boxShadow: "0 6px 16px rgba(185, 28, 28, 0.15)",
                        borderRadius: "8px",
                        padding: "10px 14px",
                        zIndex: 100,
                        width: "340px",
                        maxWidth: "90vw",
                        textTransform: "none",
                        letterSpacing: "normal",
                        fontWeight: "normal",
                        fontSize: "12.5px",
                        color: "#b91c1c",
                        lineHeight: "1.5",
                        pointerEvents: "none"
                      }}
                    >
                      <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                        <i className="ti ti-info-circle" style={{ fontSize: "16px", color: "#dc2626", marginTop: "1px", flexShrink: 0 }}></i>
                        <span style={{ color: "#b91c1c", fontWeight: 600 }}>
                          An action taken to eliminate the cause of an incident or nonconformity and prevent it from happening again.
                        </span>
                      </div>
                    </div>
                  )}
                </span>
                {!isNneUser() && (
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontStyle: "italic", background: "var(--bg-dark)", padding: "3px 8px", borderRadius: "4px", border: "1px solid var(--border-color)", fontWeight: 600 }}>
                    NNE Department Access Only (Read-Only)
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                {isClosed && isNneUser() && (
                  <button
                    className="mod-btn-outline"
                    onClick={() => {
                      setReopenReason("");
                      setReopenError("");
                      setReopenSignature(false);
                      setShowReopenModal(true);
                    }}
                    style={{
                      background: "rgba(245, 158, 11, 0.12)",
                      borderColor: "#d97706",
                      color: "#b45309",
                      padding: "6px 16px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      borderRadius: "6px"
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M1 4v6h6"></path><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
                    Reopen Incident
                  </button>
                )}
                {(isNneUser() || isAdminUser()) && !isContractorUser() && !isObserverUser() && !isClosed && (
                  <button
                    className="mod-btn-primary im-btn-primary"
                    style={{ background: "var(--color-risk)", padding: "6px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
                    onClick={async () => {
                      try {
                        if (isReopenedToStep1 && !isHuReapproved) {
                          showError("Cannot close incident: Reopened Heads-Up Notification must be reviewed and approved by Department first.");
                          return;
                        }
                        if (isReopenedToStep2 && !isIrReapproved) {
                          showError("Cannot close incident: Reopened Initial Incident Report must be reviewed and approved by Department first.");
                          return;
                        }
                        if (isReopenedToStep3 && !isInvReapproved) {
                          showError("Cannot close incident: Reopened Incident Investigation Report must be reviewed and signed off by Department first.");
                          return;
                        }
                        const cats = (irCategories.length > 0 ? irCategories : (incident?.categories || [])).map(c => String(c).toLowerCase());
                        const isLostTime = isTreatmentLostTime(irTreatmentProvided) || cats.some(c => c.includes("lost time"));
                        const hasEasy = Boolean((invEasyCode && invEasyCode.trim()) || (irEasyCode && irEasyCode.trim()) || (incident?.investigation?.easyCode && incident.investigation.easyCode.trim()) || (incident?.initialReport?.easyCode && incident.initialReport.easyCode.trim()));
                        if (isLostTime && !hasEasy) {
                          showError("Cannot close incident: Lost Time Injury requires an EASY report code/number to be entered before closure.");
                          return;
                        }
                        const userName = getLoggedInUser() || "Site HSE Admin";
                        await closeIncident(id, { closedBy: userName });
                        showSuccess("Incident Closed Successfully!");
                        const data = await getIncidentById(id);
                        setRawIncident(data?.data || data);
                        setActiveTab("overview");
                      } catch (err) {
                        const msg = err.response?.data?.message || err.response?.data?.error || err.message || "Failed to close incident";
                        showError(Array.isArray(msg) ? msg[0] : msg);
                      }
                    }}
                  >
                    {reopenHistoryList?.length > 0 ? "Re-close Incident" : "Close Incident"}
                  </button>
                )}
                {isClosed && !isNneUser() && (
                  <span style={{ fontSize: "12px", color: "var(--text-muted)", fontStyle: "italic", padding: "4px 8px" }}>
                    Incident is Closed
                  </span>
                )}
                {isNneUser() && !isClosed && (
                  <button className="mod-btn-primary im-btn-primary" style={{ padding: "4px 12px", fontSize: "12px", cursor: "pointer" }} onClick={() => {
                    if (showAddAction) {
                      setShowAddAction(false);
                      setEditingActionId(null);
                      setNewAction({ action: "", responsible: "", targetDate: "", status: "PENDING", attachmentUrl: "", attachmentName: "", fileSize: null, fileType: "" });
                    } else {
                      setShowAddAction(true);
                    }
                  }}>{showAddAction ? (editingActionId ? 'Cancel Edit' : 'Cancel') : '+ Add Action'}</button>
                )}
              </div>
            </div>
            {showActionsTabInfo && (
              <div style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "8px",
                padding: "10px 14px",
                margin: "12px 16px 0",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                color: "#b91c1c",
                fontSize: "13px",
                fontWeight: 600
              }}>
                <i className="ti ti-info-circle" style={{ fontSize: "18px", color: "#dc2626", flexShrink: 0 }}></i>
                <span>An action taken to eliminate the cause of an incident or nonconformity and prevent it from happening again.</span>
              </div>
            )}
            {isNneUser() && showAddAction && !isClosed && (
              <div id="action-item-form" style={{ padding: "16px", borderBottom: "1px solid var(--border-color)", background: "var(--bg-dark)" }}>
                {editingActionId && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", padding: "8px 12px", borderRadius: "6px", background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.2)" }}>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--accent-primary, #2563eb)", display: "flex", alignItems: "center", gap: "6px" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                      Editing Corrective Action #{editingActionId}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddAction(false);
                        setEditingActionId(null);
                        setNewAction({ action: "", responsible: "", targetDate: "", status: "PENDING", attachmentUrl: "", attachmentName: "", fileSize: null, fileType: "" });
                      }}
                      style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "12px", fontWeight: 600 }}
                    >
                      ✕ Cancel Edit
                    </button>
                  </div>
                )}
                <div className="grid-2">
                  <div className="mod-form-group" style={{ gridColumn: "1 / -1" }}>
                    <label className="mod-form-label">Action Description</label>
                    <textarea
                      className="mod-form-textarea"
                      rows={3}
                      style={{ width: "100%", minHeight: "75px", resize: "vertical", fontFamily: "inherit" }}
                      value={newAction.action}
                      onChange={e => setNewAction({ ...newAction, action: e.target.value })}
                      placeholder="Describe the corrective action in detail..."
                    />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Owner</label>
                    <input className="mod-form-input" value={newAction.responsible} onChange={e => setNewAction({ ...newAction, responsible: e.target.value })} placeholder="e.g. HSE Team" />
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Target Date</label>
                    <input type="date" className="mod-form-input" value={newAction.targetDate} onChange={e => setNewAction({ ...newAction, targetDate: e.target.value })} />
                  </div>
                  <div className="mod-form-group" style={{ gridColumn: "1 / -1" }}>
                    <label className="mod-form-label">Status</label>
                    <select className="mod-form-select" value={newAction.status} onChange={e => setNewAction({ ...newAction, status: e.target.value })}>
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                  <div className="mod-form-group" style={{ gridColumn: "1 / -1", marginTop: "4px" }}>
                    <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                      Attachment (Document / Photo) {String(newAction.status || "").toUpperCase() === "COMPLETED" && (
                        <span style={{ color: "var(--color-risk, #ef4444)" }}>*</span>
                      )}
                    </label>
                    {newAction.attachmentUrl ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 14px", borderRadius: "8px", background: "var(--bg-card, #fff)", border: "1px solid var(--border-color)", width: "fit-content", maxWidth: "100%", flexWrap: "wrap" }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-main)", maxWidth: "260px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={newAction.attachmentName}>
                            {newAction.attachmentName || "Attached File"}
                          </span>
                          {newAction.fileSize && (
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              {Math.round(newAction.fileSize / 1024)} KB
                            </span>
                          )}
                        </div>
                        <a
                          href={getAttachmentUrl(newAction.attachmentUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "4px 10px",
                            borderRadius: "4px",
                            background: "#2563eb",
                            color: "#fff",
                            fontSize: "11.5px",
                            fontWeight: 600,
                            textDecoration: "none",
                            marginLeft: "6px"
                          }}
                          title="Open File in New Tab"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                          Open
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(newAction.attachmentUrl, newAction.attachmentName)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "4px 10px",
                            borderRadius: "4px",
                            background: "var(--bg-card, #fff)",
                            border: "1px solid var(--border-color)",
                            fontSize: "11.5px",
                            color: "var(--text-main)",
                            fontWeight: 600,
                            cursor: "pointer",
                            marginLeft: "4px"
                          }}
                          title="Download File"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                          Download
                        </button>
                        <label
                          style={{
                            cursor: actionFileUploading ? "not-allowed" : "pointer",
                            fontSize: "12px",
                            color: "var(--text-muted)",
                            textDecoration: "underline",
                            marginLeft: "4px"
                          }}
                        >
                          {actionFileUploading ? "Uploading..." : "Replace"}
                          <input type="file" accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv" style={{ display: "none" }} onChange={handleActionFileUpload} disabled={actionFileUploading} />
                        </label>
                        <button
                          type="button"
                          onClick={removeActionFile}
                          style={{ background: "transparent", border: "none", color: "var(--color-risk, #ef4444)", cursor: "pointer", padding: "2px 6px", borderRadius: "4px", fontSize: "15px", fontWeight: 700, marginLeft: "4px" }}
                          title="Remove attached file"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <label
                          className="mod-btn-outline"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            cursor: actionFileUploading ? "not-allowed" : "pointer",
                            padding: "7px 14px",
                            borderRadius: "6px",
                            fontSize: "12.5px",
                            fontWeight: 600,
                            background: "var(--bg-card, #fff)",
                            border: "1px dashed var(--border-color)",
                            color: "var(--text-main)",
                            opacity: actionFileUploading ? 0.7 : 1
                          }}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                          {actionFileUploading ? "Uploading..." : "Attach File / Photo"}
                          <input type="file" accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv" style={{ display: "none" }} onChange={handleActionFileUpload} disabled={actionFileUploading} />
                        </label>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)", fontStyle: "italic" }}>
                          Supports Images, PDF, Word, PowerPoint, Excel, and Text files
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="mod-form-group" style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                    {editingActionId && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "0 18px", height: "36px", width: "max-content", flexShrink: 0 }}
                        onClick={() => {
                          setShowAddAction(false);
                          setEditingActionId(null);
                          setNewAction({ action: "", responsible: "", targetDate: "", status: "PENDING", attachmentUrl: "", attachmentName: "", fileSize: null, fileType: "" });
                        }}
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button type="button" className="mod-btn-primary im-btn-primary" style={{ padding: "0 24px", height: "36px", width: "max-content", flexShrink: 0 }} onClick={addActionToList}>
                      {editingActionId ? "Update Action" : "Save Action"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(() => {
              const totalPages = Math.ceil(actionsList.length / actionsPerPage);
              const currentActions = actionsList.slice((actionPage - 1) * actionsPerPage, actionPage * actionsPerPage);
              const colCount = isNneUser() ? 6 : 5;

              return (
                <>
                  <div className="mod-table-wrap">
                    <div style={{ overflowX: "auto" }}>
                      <table className="mod-table" style={{ minWidth: "500px" }}>
                        <thead>
                          <tr>
                            <th>Action</th>
                            <th>Owner</th>
                            <th>Due</th>
                            <th>Attachment</th>
                            <th>Status</th>
                            {isNneUser() && <th style={{ width: 100, textAlign: "right" }}>Actions</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {loadingActions ? (
                            <tr><td colSpan={colCount} style={{ textAlign: "center", padding: "48px 0" }}><Loader size="md" text="Loading Actions..." /></td></tr>
                          ) : currentActions.length === 0 ? (
                            <tr><td colSpan={colCount} style={{ textAlign: "center", padding: "48px 0", color: "var(--text-muted)" }}>No corrective actions found</td></tr>
                          ) : currentActions.map((a, i) => {
                            const statusColor = a.status === 'COMPLETED' ? { bg: '#dcfce7', text: '#16a34a' } : a.status === 'IN_PROGRESS' ? { bg: '#fef08a', text: '#ca8a04' } : { bg: '#f1f5f9', text: '#64748b' };
                            const isExpanded = Boolean(expandedActionIds[a.id || i]);
                            const actionAttachmentUrl = a.attachmentUrl || a.fileUrl || (a.attachments && a.attachments[0]?.url) || (a.attachments && a.attachments[0]?.fileUrl);
                            const actionAttachmentName = a.attachmentName || a.fileName || (a.attachments && a.attachments[0]?.name) || (a.attachments && a.attachments[0]?.fileName) || "Attached File";
                            const actionAttachmentSize = a.fileSize || (a.attachments && a.attachments[0]?.size);

                            return (
                              <React.Fragment key={a.id || i}>
                                <tr
                                  onClick={() => toggleActionExpand(a.id || i)}
                                  style={{ cursor: "pointer", background: isExpanded ? "var(--bg-dark, #f8fafc)" : "transparent" }}
                                >
                                  <td>
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); toggleActionExpand(a.id || i); }}
                                        style={{ background: "none", border: "none", cursor: "pointer", padding: "2px", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                                      >
                                        <svg
                                          width="14"
                                          height="14"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2.5"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          style={{ transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s ease" }}
                                        >
                                          <polyline points="9 18 15 12 9 6"></polyline>
                                        </svg>
                                      </button>
                                      <span style={{ fontWeight: 600, color: "var(--text-main)" }}>{a.action}</span>
                                      {a.actionType && (
                                        <span style={{ fontSize: "10px", padding: "2px 6px", borderRadius: "4px", background: "var(--bg-dark, #f1f5f9)", color: "var(--text-muted)", border: "1px solid var(--border-color)", fontWeight: 700 }}>
                                          {a.actionType}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td>{a.responsible || "—"}</td>
                                  <td>{a.targetDate ? new Date(a.targetDate).toLocaleDateString() : '—'}</td>
                                  <td>
                                    {actionAttachmentUrl ? (
                                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }} onClick={e => e.stopPropagation()}>
                                        <span
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            padding: "3px 8px",
                                            borderRadius: "6px",
                                            background: "var(--bg-dark, #f1f5f9)",
                                            border: "1px solid var(--border-color)",
                                            color: "var(--text-main)",
                                            fontSize: "11.5px",
                                            fontWeight: 600,
                                            maxWidth: "130px"
                                          }}
                                          title={actionAttachmentName}
                                        >
                                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {actionAttachmentName}
                                          </span>
                                        </span>
                                        <a
                                          href={getAttachmentUrl(actionAttachmentUrl)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "3px",
                                            padding: "3px 7px",
                                            borderRadius: "4px",
                                            background: "#2563eb",
                                            color: "#fff",
                                            fontSize: "11px",
                                            fontWeight: 600,
                                            textDecoration: "none"
                                          }}
                                          title="Open File in New Tab"
                                        >
                                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                          Open
                                        </a>
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); handleDownloadFile(actionAttachmentUrl, actionAttachmentName); }}
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "3px",
                                            padding: "3px 7px",
                                            borderRadius: "4px",
                                            background: "var(--bg-card, #fff)",
                                            border: "1px solid var(--border-color)",
                                            color: "var(--text-main)",
                                            fontSize: "11px",
                                            fontWeight: 600,
                                            cursor: "pointer"
                                          }}
                                          title="Download File"
                                        >
                                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                                          Download
                                        </button>
                                      </div>
                                    ) : (
                                      <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>—</span>
                                    )}
                                  </td>
                                  <td>
                                    <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", background: statusColor.bg, color: statusColor.text }}>{a.status?.replace('_', ' ')}</span>
                                  </td>
                                  {isNneUser() && (
                                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }} onClick={e => e.stopPropagation()}>
                                      {!isClosed ? (
                                        <>
                                          <button onClick={() => editAction(a)} style={{ background: "var(--color-caution-bg)", border: "none", color: "var(--color-caution)", cursor: "pointer", marginRight: 8, padding: "6px", borderRadius: "6px", display: "inline-flex", alignItems: "center", justifyContent: "center" }} title="Edit">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                                          </button>
                                          <button onClick={() => deleteAction(a.id)} style={{ background: "var(--color-risk-bg)", border: "none", color: "var(--color-risk)", cursor: "pointer", padding: "6px", borderRadius: "6px", display: "inline-flex", alignItems: "center", justifyContent: "center" }} title="Delete">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                          </button>
                                        </>
                                      ) : (
                                        <span style={{ color: "var(--text-muted)", fontSize: "12px", fontStyle: "italic" }}>Locked</span>
                                      )}
                                    </td>
                                  )}
                                </tr>

                                {isExpanded && (
                                  <tr style={{ background: "#f8fafc" }}>
                                    <td colSpan={colCount} style={{ padding: "16px 24px", borderBottom: "1px solid var(--border-color)" }}>
                                      <div style={{ padding: "16px", background: "var(--bg-card, #fff)", borderRadius: "8px", border: "1px solid var(--border-color)", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                                        <div style={{ marginBottom: "14px", padding: "12px 14px", borderRadius: "6px", background: "var(--bg-dark, #f1f5f9)", border: "1px solid var(--border-color)" }}>
                                          <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-main)", marginBottom: "6px" }}>
                                            Action Description:
                                          </div>
                                          <div style={{ fontSize: "13px", color: "var(--text-main)", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                                            {a.action || "No description provided"}
                                          </div>
                                        </div>

                                        {actionAttachmentUrl && (
                                          <div style={{ marginBottom: "16px", padding: "12px 14px", borderRadius: "6px", background: "var(--bg-dark, #f1f5f9)", border: "1px solid var(--border-color)" }}>
                                            <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-main)", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                                              Attached File / Supporting Document
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                              <span style={{ fontSize: "12.5px", color: "var(--text-main)", fontWeight: 600 }}>
                                                {actionAttachmentName}
                                              </span>
                                              {actionAttachmentSize && (
                                                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                                                  ({Math.round(actionAttachmentSize / 1024)} KB)
                                                </span>
                                              )}
                                              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginLeft: "auto" }}>
                                                <a
                                                  href={getAttachmentUrl(actionAttachmentUrl)}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "5px",
                                                    padding: "5px 12px",
                                                    borderRadius: "5px",
                                                    background: "#2563eb",
                                                    color: "#fff",
                                                    fontSize: "11.5px",
                                                    fontWeight: 600,
                                                    textDecoration: "none",
                                                    boxShadow: "0 1px 2px rgba(37,99,235,0.2)"
                                                  }}
                                                  title="Open File in New Tab"
                                                >
                                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                                  Open File
                                                </a>
                                                <button
                                                  type="button"
                                                  onClick={() => handleDownloadFile(actionAttachmentUrl, actionAttachmentName)}
                                                  style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "5px",
                                                    padding: "5px 12px",
                                                    borderRadius: "5px",
                                                    background: "var(--bg-card, #fff)",
                                                    border: "1px solid var(--border-color)",
                                                    color: "var(--text-main)",
                                                    fontSize: "11.5px",
                                                    fontWeight: 600,
                                                    cursor: "pointer",
                                                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)"
                                                  }}
                                                  title="Download File to Computer"
                                                >
                                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                                                  Download File
                                                </button>
                                              </div>
                                            </div>
                                          </div>
                                        )}

                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                                          </svg>
                                          Status Change History
                                        </div>

                                        {a.statusHistory && Array.isArray(a.statusHistory) && a.statusHistory.length > 0 ? (
                                          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                            {a.statusHistory.map((hist, hIdx) => {
                                              const hStatusColor = hist.status === 'COMPLETED' ? { bg: '#dcfce7', text: '#16a34a' } : hist.status === 'IN_PROGRESS' ? { bg: '#fef08a', text: '#ca8a04' } : { bg: '#f1f5f9', text: '#64748b' };
                                              const formattedTime = hist.timestamp ? formatToDenmark24Hour(hist.timestamp) : "—";
                                              return (
                                                <div key={hIdx} style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "10px 14px", borderRadius: "6px", background: "var(--bg-dark, #f1f5f9)", border: "1px solid var(--border-color)" }}>
                                                  <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase", background: hStatusColor.bg, color: hStatusColor.text, marginTop: "2px" }}>
                                                    {hist.status?.replace('_', ' ')}
                                                  </span>
                                                  <div style={{ flex: 1, fontSize: "12px" }}>
                                                    <div style={{ color: "var(--text-main)", fontWeight: 600 }}>
                                                      Updated by <span style={{ color: "#3b82f6" }}>{hist.updatedBy || "System"}</span> on <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>{formattedTime}</span>
                                                    </div>
                                                    {hist.remarks && (
                                                      <div style={{ color: "var(--text-muted)", marginTop: "4px", fontStyle: "italic", fontSize: "12px" }}>
                                                        "{hist.remarks}"
                                                      </div>
                                                    )}
                                                  </div>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        ) : (
                                          <div style={{ fontSize: "12px", color: "var(--text-muted)", fontStyle: "italic" }}>
                                            No status history recorded yet. Current status is <strong>{a.status || "PENDING"}</strong> (updated by {a.updatedBy || "System"}).
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {!loadingActions && totalPages > 1 && (
                    <div className="beam-pagination">
                      <button className="beam-page-btn" disabled={actionPage === 1} onClick={() => setActionPage(actionPage - 1)}>←</button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <button key={page} className={`beam-page-number ${actionPage === page ? "beam-page-number--active" : ""}`} onClick={() => setActionPage(page)}>
                          {page}
                        </button>
                      ))}
                      <button className="beam-page-btn" disabled={actionPage === totalPages} onClick={() => setActionPage(actionPage + 1)}>→</button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Incident Form Viewer & PDF Export Modal */}
      {showPdfExport && (
        <IncidentPdfExporter
          incident={{
            id: rawIncident?.incident?.id || rawIncident?.id || id,
            ...(rawIncident?.incident || rawIncident || {}),
            noFurtherInvestigation: Boolean(
              rawIncident?.incident?.noFurtherInvestigation ||
              rawIncident?.incident?.no_further_investigation ||
              rawIncident?.headsUp?.noFurtherInvestigation ||
              rawIncident?.headsUp?.no_further_investigation ||
              rawIncident?.initialReport?.noFurtherInvestigation ||
              rawIncident?.initialReport?.no_further_investigation ||
              huNoFurtherInvestigation ||
              irNoFurtherInvestigation
            ),
            headsUp: {
              ...(rawIncident?.headsUp || {}),
              noFurtherInvestigation: Boolean(
                rawIncident?.headsUp?.noFurtherInvestigation ||
                rawIncident?.headsUp?.no_further_investigation ||
                huNoFurtherInvestigation
              ),
              categories: (huCategories && huCategories.length > 0) ? huCategories : (rawIncident?.headsUp?.categories || (rawIncident?.headsUp?.category ? [rawIncident.headsUp.category] : [])),
              category: huCategories?.[0] || rawIncident?.headsUp?.category || rawIncident?.headsUp?.categories?.[0] || "",
              photos: (huPhotos && huPhotos.length > 0) ? huPhotos : (rawIncident?.headsUp?.photos || []),
              submittedBy: rawIncident?.headsUp?.submittedBy || rawIncident?.incident?.reportedBy || "HSE Lead",
              immediateActions: (huImmActions && huImmActions.length > 0) ? huImmActions : (rawIncident?.headsUp?.immediateActions || rawIncident?.incident?.immediateActions || [])
            },
            initialReport: hasInitialReportData ? {
              ...(rawIncident?.initialReport || {}),
              noFurtherInvestigation: Boolean(
                rawIncident?.initialReport?.noFurtherInvestigation ||
                rawIncident?.initialReport?.no_further_investigation ||
                irNoFurtherInvestigation ||
                rawIncident?.incident?.noFurtherInvestigation
              ),
              categories: (irCategories && irCategories.length > 0) ? irCategories : (rawIncident?.initialReport?.categories || []),
              description: irDescription || rawIncident?.initialReport?.description,
              injuredPersonName: irInjuredName || rawIncident?.initialReport?.injuredPersonName,
              injuredPersonCompany: irInjuredCompany || rawIncident?.initialReport?.injuredPersonCompany,
              injuredPersonSupervisor: irInjuredSupervisor || rawIncident?.initialReport?.injuredPersonSupervisor,
              injuredPersonJobTitle: irInjuredJobTitle || rawIncident?.initialReport?.injuredPersonJobTitle,
              natureOfInjury: irNatureOfInjury || rawIncident?.initialReport?.natureOfInjury,
              treatmentProvided: irTreatmentProvided || rawIncident?.initialReport?.treatmentProvided,
              treatmentPrescribed: irTreatmentProvided || rawIncident?.initialReport?.treatmentPrescribed,
              anticipatedAbsence: irAnticipatedAbsence || rawIncident?.initialReport?.anticipatedAbsence,
              easyCode: irEasyCode || rawIncident?.initialReport?.easyCode,
              actualSeverity: irActualSeverity || rawIncident?.initialReport?.actualSeverity,
              potentialSeverity: irPotentialSeverity || rawIncident?.initialReport?.potentialSeverity,
              bodyPartsInjured: bodyParts?.length ? bodyParts : rawIncident?.initialReport?.bodyPartsInjured,
              immediateActions: immActions?.length ? immActions : (rawIncident?.initialReport?.immediateActions || []),
              environmentalDetails: {
                spillType: irEnvSpillType || rawIncident?.initialReport?.environmentalDetails?.spillType,
                spillSubstance: irEnvSpillSubstance || rawIncident?.initialReport?.environmentalDetails?.spillSubstance,
                spillQuantity: irEnvSpillQuantity || rawIncident?.initialReport?.environmentalDetails?.spillQuantity,
                spillCause: irEnvSpillCause || rawIncident?.initialReport?.environmentalDetails?.spillCause,
                spillSystemEntered: irEnvSystemEntered || rawIncident?.initialReport?.environmentalDetails?.spillSystemEntered,
                containmentCleanup: irEnvContainment || rawIncident?.initialReport?.environmentalDetails?.containmentCleanup
              },
              propertyDamageDetails: {
                propertyDamaged: irPropDamaged || rawIncident?.initialReport?.propertyDamageDetails?.propertyDamaged,
                equipmentInvolved: irPropEquipmentInvolved || rawIncident?.initialReport?.propertyDamageDetails?.equipmentInvolved,
                estimatedCost: irPropEstimatedCost || rawIncident?.initialReport?.propertyDamageDetails?.estimatedCost,
                damageDescription: irPropDamageDesc || rawIncident?.initialReport?.propertyDamageDetails?.damageDescription,
                immediateActionTaken: irPropImmediateAction || rawIncident?.initialReport?.propertyDamageDetails?.immediateActionTaken
              },
              photos: (photos && photos.length > 0) ? photos : (rawIncident?.initialReport?.photos || rawIncident?.incident?.photos || [])
            } : null,
            investigation: hasInvestigationData ? {
              ...(rawIncident?.investigation || {}),
              photos: (invPhotos && invPhotos.length > 0) ? invPhotos : (rawIncident?.investigation?.photos || []),
              team: invTeam?.length ? invTeam : rawIncident?.investigation?.team,
              investigationTeam: invTeam?.length ? invTeam : (rawIncident?.investigation?.investigationTeam || rawIncident?.investigation?.team),
              problemStatement: invProblem || rawIncident?.investigation?.problemStatement,
              investigationDetails: invDetails || rawIncident?.investigation?.investigationDetails,
              fishboneData: fishbone || rawIncident?.investigation?.fishboneData,
              fiveWhysData: fiveWhys || rawIncident?.investigation?.fiveWhysData,
              rootCauses: invRootCauses?.length ? invRootCauses : rawIncident?.investigation?.rootCauses,
              contributingFactors: invFactors?.length ? invFactors : rawIncident?.investigation?.contributingFactors,
              witnesses: invWitnesses?.length ? invWitnesses : rawIncident?.investigation?.witnesses,
              signatures: (rawIncident?.investigation?.signatures && rawIncident.investigation.signatures.length > 0)
                ? rawIncident.investigation.signatures
                : (invInvName || investigationSubmitted || investigationApproved) ? [{
                  role: invInvRole || "Site HSE Investigator",
                  name: invInvName || rawIncident?.investigation?.submittedBy || rawIncident?.incident?.reportedBy || "HSE Lead",
                  date: invInvDate || rawIncident?.incident?.date || getDenmarkDateString()
                }] : []
            } : null,
            categories: rawIncident?.incident?.categories || rawIncident?.categories || [],
            environmentalDetails: rawIncident?.incident?.environmentalDetails || rawIncident?.environmentalDetails || {},
            propertyDamageDetails: rawIncident?.incident?.propertyDamageDetails || rawIncident?.propertyDamageDetails || {}
          }}
          onClose={() => setShowPdfExport(false)}
          targetForm={pdfTargetForm}
        />
      )}

      {/* 5-Whys Cause Selection Guidance Modal */}
      {showFishboneFiveWhysHelp && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000100,
            padding: "24px 16px",
            overflowY: "auto"
          }}
          onClick={() => setShowFishboneFiveWhysHelp(false)}
        >
          <div
            style={{
              position: "relative",
              maxWidth: 620,
              width: "100%",
              backgroundColor: "var(--bg-card, #ffffff)",
              borderRadius: "18px",
              border: "1px solid var(--border-color, #e2e8f0)",
              borderTop: "5px solid #2563eb",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.05)",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "20px 24px 18px",
                borderBottom: "1px solid var(--border-color, #e2e8f0)",
                backgroundColor: "var(--bg-card, #ffffff)",
                flexShrink: 0
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "12px",
                    background: "linear-gradient(135deg, rgba(37, 99, 235, 0.15), rgba(29, 78, 216, 0.25))",
                    color: "#2563eb",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0
                  }}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "var(--text-main, #0f172a)" }}>
                    5-Whys Root Cause Selection
                  </h3>
                  <div style={{ fontSize: "12.5px", color: "var(--text-muted, #64748b)", marginTop: 2 }}>
                    How to carry Fishbone causes into the 5-Whys analysis
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFishboneFiveWhysHelp(false)}
                title="Close"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "none",
                  backgroundColor: "var(--color-gray-bg, #f1f5f9)",
                  color: "#64748b",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 18,
                  fontWeight: 600,
                  transition: "all 0.15s ease"
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "22px 24px", overflowY: "auto", fontSize: "13.5px", color: "var(--text-main, #1e293b)", lineHeight: 1.6 }}>
              {/* Highlight Announcement Box */}
              <div
                style={{
                  padding: "16px 18px",
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  borderLeft: "4px solid #2563eb",
                  borderRadius: "10px",
                  marginBottom: "20px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 14
                }}
              >
                <span style={{ fontSize: "24px", lineHeight: 1 }}>☑️</span>
                <div>
                  <div style={{ fontWeight: 800, color: "#1e40af", fontSize: "14.5px", marginBottom: 4 }}>
                    Check the Checkbox on Any Cause for 5-Whys
                  </div>
                  <div style={{ color: "#1e3a8a", fontSize: "13px", lineHeight: 1.5 }}>
                    To analyse a cause in the <strong>5-Whys Root Cause Analysis</strong>, you must <strong>tick the checkbox [✓]</strong> next to the cause in the Fishbone diagram categories.
                    Only checked causes will be carried forward into <strong>Section 6: 5-Whys Root Cause Analysis</strong>!
                  </div>
                </div>
              </div>

              {/* Step-by-Step Instructions */}
              <div style={{ fontWeight: 800, fontSize: "14px", marginBottom: "12px", color: "var(--text-main, #0f172a)" }}>
                Follow These Steps:
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#f1f5f9", color: "#334155", fontWeight: 800, fontSize: "12.5px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>1</div>
                  <div>
                    <strong style={{ color: "#0f172a" }}>Add Potential Causes:</strong> Enter potential contributing causes under any of the 6 Fishbone categories (People, Machine / Equipment, Method / Procedure, Materials, Environmental Conditions, Measurement) and click <kbd style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: 4, border: "1px solid #cbd5e1", fontSize: "12px" }}>+</kbd> or press <kbd style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: 4, border: "1px solid #cbd5e1", fontSize: "12px" }}>Enter</kbd>.
                  </div>
                </div>

                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#dbeafe", color: "#1d4ed8", fontWeight: 800, fontSize: "12.5px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>2</div>
                  <div>
                    <strong style={{ color: "#1d4ed8" }}>Tick the Checkbox [✓]:</strong> Check the box next to any probable cause you want to analyse. Once checked, a <span style={{ background: "#e11d48", color: "#fff", fontSize: "10px", fontWeight: 800, padding: "2px 7px", borderRadius: 10 }}>SELECTED FOR 5 WHYS</span> badge will appear.
                  </div>
                </div>

                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#f1f5f9", color: "#334155", fontWeight: 800, fontSize: "12.5px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>3</div>
                  <div>
                    <strong style={{ color: "#0f172a" }}>Score the Risk (1 to 5):</strong> Click the numbers 1 to 5 on the cause card to rate the risk severity from <strong>1 (Very Low Risk)</strong> up to <strong>5 (Very High Risk)</strong> to prioritize critical causes.
                  </div>
                </div>

                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#f1f5f9", color: "#334155", fontWeight: 800, fontSize: "12.5px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>4</div>
                  <div>
                    <strong style={{ color: "#0f172a" }}>Complete 5-Whys Below:</strong> Scroll down to <strong>Section 6: 5-Whys Root Cause Analysis</strong> where a dedicated 5-Whys card is automatically created for each checked cause. All 5 Why questions must be completed before submitting the investigation.
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                padding: "14px 24px",
                borderTop: "1px solid var(--border-color, #e2e8f0)",
                backgroundColor: "var(--bg-card, #f8fafc)",
                flexShrink: 0
              }}
            >
              <button
                type="button"
                onClick={() => setShowFishboneFiveWhysHelp(false)}
                className="mod-btn-primary"
                style={{
                  background: "#2563eb",
                  color: "#ffffff",
                  padding: "9px 24px",
                  borderRadius: "8px",
                  fontWeight: 700,
                  fontSize: "13.5px",
                  cursor: "pointer",
                  border: "none",
                  boxShadow: "0 2px 4px rgba(37,99,235,0.25)"
                }}
              >
                Understood, Got it!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Incident Modal */}
      {!isObserverUser() && showReopenModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000099,
            padding: "24px 16px",
            overflowY: "auto"
          }}
          onClick={() => !isReopeningIncident && setShowReopenModal(false)}
        >
          <div
            style={{
              position: "relative",
              maxWidth: 620,
              width: "100%",
              backgroundColor: "var(--bg-card, #ffffff)",
              borderRadius: "18px",
              border: "1px solid var(--border-color, #e2e8f0)",
              borderTop: "4px solid #f59e0b",
              boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.05)",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "20px 24px 18px",
                borderBottom: "1px solid var(--border-color, #e2e8f0)",
                backgroundColor: "var(--bg-card, #ffffff)",
                flexShrink: 0
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: "12px",
                    background: "linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(217, 119, 6, 0.32))",
                    color: "#d97706",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    border: "1px solid rgba(245, 158, 11, 0.4)",
                    boxShadow: "0 4px 12px rgba(245, 158, 11, 0.15)"
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="1 4 1 10 7 10"></polyline>
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                  </svg>
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: 3 }}>
                    <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 800, color: "var(--text-main, #0f172a)", letterSpacing: "-0.3px" }}>
                      {targetReopenStep === 1
                        ? "Reopen Heads-Up Notification (Step 1)"
                        : targetReopenStep === 2
                          ? "Reopen Initial Incident Report (Step 2)"
                          : "Reopen Incident Investigation"}
                    </h3>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "2px 8px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: 700,
                        background: "rgba(245, 158, 11, 0.15)",
                        color: "#b45309",
                        border: "1px solid rgba(245, 158, 11, 0.3)"
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#f59e0b" }}></span>
                      {targetReopenStep === 1
                        ? "Stage 1 Unlock"
                        : targetReopenStep === 2
                          ? "Stage 2 Unlock"
                          : "Stage 3 Unlock"}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--text-muted, #64748b)" }}>
                    <span>Case: <strong style={{ fontFamily: "monospace", color: "var(--text-main, #0f172a)", background: "var(--bg-dark, #f1f5f9)", padding: "1px 6px", borderRadius: "4px" }}>{incident?.caseNumber || `#${id}`}</strong></span>
                    <span>•</span>
                    <span>Department HSE Authorization</span>
                  </div>
                </div>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => !isReopeningIncident && setShowReopenModal(false)}
                disabled={isReopeningIncident}
                title="Close modal"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "8px",
                  border: "1px solid var(--border-color, #e2e8f0)",
                  background: "var(--bg-card, #ffffff)",
                  color: "var(--text-muted, #64748b)",
                  cursor: isReopeningIncident ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                  fontWeight: 700,
                  transition: "all 0.15s ease",
                  flexShrink: 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(239, 68, 68, 0.1)";
                  e.currentTarget.style.color = "#ef4444";
                  e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "var(--bg-card, #ffffff)";
                  e.currentTarget.style.color = "var(--text-muted, #64748b)";
                  e.currentTarget.style.borderColor = "var(--border-color, #e2e8f0)";
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div
              style={{
                padding: "20px 24px",
                overflowY: "auto",
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "18px"
              }}
            >
              {/* Informative Notice Box */}
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, rgba(254, 243, 199, 0.7) 0%, rgba(253, 230, 138, 0.35) 100%)",
                  border: "1px solid rgba(245, 158, 11, 0.4)",
                  display: "flex",
                  gap: "12px",
                  alignItems: "flex-start"
                }}
              >
                <div style={{ color: "#d97706", flexShrink: 0, marginTop: "2px" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                </div>
                <div style={{ fontSize: "12.5px", lineHeight: "1.55", color: "#92400e" }}>
                  <div style={{ fontWeight: 700, marginBottom: "3px" }}>
                    Lifecycle & Form Edit Notice
                  </div>
                  <div>
                    {targetReopenStep === 1 ? (
                      <>Reopening transitions this incident to <strong>Step 1: Heads-Up Notification</strong> for department and admin review.</>
                    ) : targetReopenStep === 2 ? (
                      <>Reopening transitions this incident to <strong>Step 2: Initial Incident Report (24hr)</strong> for department and admin review.</>
                    ) : (
                      <>Reopening transitions this incident to <strong>Step 3: Investigation Report &amp; Corrective Actions</strong>.</>
                    )}
                  </div>
                  <div style={{ marginTop: "3px" }}>
                    {targetReopenStep === 1 ? (
                      <>
                        • <strong>Step 1 (Heads-Up)</strong> will be unlocked for editing by Department and Admin users.<br />
                        • Stages 2 and 3 remain waived unless further investigation is re-enabled.<br />
                        • Contractor users will have read-only access.
                      </>
                    ) : targetReopenStep === 2 ? (
                      <>
                        • <strong>Step 1 (Heads-Up)</strong> remains marked as <strong style={{ color: "#15803d" }}>COMPLETED</strong>.<br />
                        • <strong>Step 2 (Initial Report)</strong> will be unlocked for editing by Department and Admin users.<br />
                        • Stage 3 remains waived unless further investigation is re-enabled.<br />
                        • Contractor users will have read-only access.
                      </>
                    ) : (
                      <>
                        • <strong>Step 1 (Heads-Up)</strong> and <strong>Step 2 (Initial Report)</strong> will remain marked as <strong style={{ color: "#15803d" }}>COMPLETED</strong>.<br />
                        • Department users will have permissions to edit Form 3 findings and add/manage corrective actions.<br />
                        • Contractor users will have read-only access.
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* User and Role Info */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                <div>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", fontWeight: 700, color: "var(--text-muted, #64748b)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                    Reopened By
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="text"
                      className="mod-form-input"
                      value={getLoggedInUser() || "Department User"}
                      readOnly
                      style={{
                        width: "100%",
                        background: "var(--bg-dark, #f8fafc)",
                        opacity: 0.9,
                        cursor: "not-allowed",
                        fontWeight: 600,
                        padding: "9px 12px",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color, #cbd5e1)"
                      }}
                    />
                    <span
                      style={{
                        position: "absolute",
                        right: 10,
                        top: "50%",
                        transform: "translateY(-50%)",
                        fontSize: "10px",
                        fontWeight: 700,
                        color: "#16a34a",
                        background: "rgba(22, 163, 74, 0.1)",
                        padding: "2px 6px",
                        borderRadius: "4px"
                      }}
                    >
                      Verified
                    </span>
                  </div>
                </div>
                <div>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", fontWeight: 700, color: "var(--text-muted, #64748b)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                    Role / Department
                  </label>
                  <input
                    type="text"
                    className="mod-form-input"
                    value={reopenRole}
                    onChange={(e) => setReopenRole(e.target.value)}
                    placeholder="e.g. Department HSE User"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--border-color, #cbd5e1)",
                      fontWeight: 500
                    }}
                  />
                </div>
              </div>

              {/* Reason for Reopening */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", fontWeight: 700, color: "var(--text-muted, #64748b)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    Reason for Reopening <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <span style={{ fontSize: "11px", color: "var(--text-muted, #64748b)", fontStyle: "italic" }}>
                    Mandatory for audit logs
                  </span>
                </div>

                {/* Quick Suggestion Chips */}
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "8px" }}>
                  {[
                    "Additional corrective actions required",
                    "New investigation evidence received",
                    "Root cause analysis revision",
                    "External audit compliance finding"
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        const trimmed = reopenReason ? `${reopenReason.trim()} • ${chip}` : chip;
                        setReopenReason(trimmed);
                        if (reopenError) setReopenError("");
                      }}
                      style={{
                        background: "var(--bg-dark, #f1f5f9)",
                        border: "1px solid var(--border-color, #cbd5e1)",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "11px",
                        fontWeight: 600,
                        color: "var(--text-main, #334155)",
                        cursor: "pointer",
                        transition: "all 0.15s ease"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "#d97706";
                        e.currentTarget.style.color = "#d97706";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "var(--border-color, #cbd5e1)";
                        e.currentTarget.style.color = "var(--text-main, #334155)";
                      }}
                    >
                      + {chip}
                    </button>
                  ))}
                </div>

                <textarea
                  className="mod-form-textarea"
                  rows="3"
                  value={reopenReason}
                  onChange={(e) => {
                    setReopenReason(e.target.value);
                    if (reopenError) setReopenError("");
                  }}
                  placeholder="Specify why this incident is being reopened (e.g., additional corrective actions required, new investigation findings, updated root cause analysis)..."
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    lineHeight: "1.5",
                    border: reopenError ? "1.5px solid #ef4444" : "1px solid var(--border-color, #cbd5e1)",
                    backgroundColor: "var(--bg-card, #ffffff)",
                    color: "var(--text-main, #0f172a)",
                    resize: "vertical",
                    minHeight: "85px"
                  }}
                />
                {reopenError && (
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#ef4444", fontSize: "12px", marginTop: "6px", fontWeight: 600 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                    {reopenError}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "16px 24px",
                borderTop: "1px solid var(--border-color, #e2e8f0)",
                backgroundColor: "var(--bg-card-hover, #f8fafc)",
                flexShrink: 0
              }}
            >
              <div style={{ fontSize: "11.5px", color: "var(--text-muted, #64748b)", display: "flex", alignItems: "center", gap: "5px" }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                Timestamp &amp; user log will be archived
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <button
                  type="button"
                  className="mod-btn-outline"
                  disabled={isReopeningIncident}
                  onClick={() => setShowReopenModal(false)}
                  style={{
                    padding: "8px 18px",
                    fontSize: "13px",
                    fontWeight: 600,
                    borderRadius: "8px",
                    cursor: isReopeningIncident ? "not-allowed" : "pointer"
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="mod-btn-primary"
                  disabled={isReopeningIncident}
                  style={{
                    background: "linear-gradient(135deg, #d97706 0%, #b45309 100%)",
                    border: "none",
                    color: "#fff",
                    padding: "8px 22px",
                    fontSize: "13px",
                    fontWeight: 700,
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(217, 119, 6, 0.35)",
                    cursor: isReopeningIncident ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}
                  onClick={handleReopenIncident}
                >
                  {isReopeningIncident ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" style={{ width: 14, height: 14, border: "2px solid #fff", borderTopColor: "transparent", borderRadius: "50%", display: "inline-block", animation: "spin 1s linear infinite" }}></span>
                      Reopening...
                    </>
                  ) : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
                      Confirm &amp; Reopen Incident
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {!isObserverUser() && showDeleteModal && (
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
          onClick={() => !isDeletingIncident && setShowDeleteModal(false)}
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
                <h3 style={{ margin: 0, fontSize: 17, color: "var(--text-main)" }}>Delete Incident Record</h3>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                  Case: <strong style={{ fontFamily: "monospace" }}>{incident?.caseNumber || incident?.title || `#${id}`}</strong>
                </p>
              </div>
            </div>

            <p style={{ fontSize: 14, lineHeight: 1.5, color: "var(--text-main)", marginBottom: 20 }}>
              Are you sure you want to permanently delete this incident record? This will delete all 3 stages (Heads-Up, Initial Report, Investigation) and all associated action items and photos. This action cannot be undone.
            </p>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="mod-btn-outline"
                disabled={isDeletingIncident}
                onClick={() => setShowDeleteModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mod-btn-primary"
                disabled={isDeletingIncident}
                style={{ background: "#E32B50", borderColor: "#E32B50", color: "#fff" }}
                onClick={handleDeleteIncident}
              >
                {isDeletingIncident ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
