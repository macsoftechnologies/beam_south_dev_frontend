import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import Loader from "../../../components/common/Loader/Loader";
import { getIncidents, getIncidentStats, deleteIncident } from "../../../services/incidentService";
import { getBuildings, getContractors } from "../../../services/authService";
import { formatToDenmark24Hour } from "../../../utils/dateUtils";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import { resolveHeadsUpCategory } from "./IMDashboard";
import TableMultiSelectFilter from "../../../components/common/TableMultiSelectFilter/TableMultiSelectFilter";
import "../../../styles/module-shared.css";
import "./IMList.css";

const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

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

const ContractorLogo = ({ logoVal, name, size = 24 }) => {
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

const StatusTracker = ({ inc, pipeline, isPendingClosure: initialIsPendingClosure }) => {
  const [realStage, setRealStage] = React.useState(String(pipeline).toUpperCase());
  const [realIsPendingClosure, setRealIsPendingClosure] = React.useState(initialIsPendingClosure);

  const initialIsWaived = Boolean(
    inc?.noFurtherInvestigation ||
    inc?.incident?.noFurtherInvestigation ||
    inc?.headsUp?.noFurtherInvestigation ||
    inc?.initialReport?.noFurtherInvestigation
  );
  const [realIsWaived, setRealIsWaived] = React.useState(initialIsWaived);

  const initialHasInitialReport = Boolean(
    inc?.initialReport && (
      (inc.initialReport.submittedBy && inc.initialReport.submittedBy !== "User") ||
      inc.initialReport.signature ||
      inc.initialReport.submittedTime ||
      inc.initialReport.injuredPersonName ||
      inc.initialReport.approvedBy ||
      inc.initialReport.description ||
      (Array.isArray(inc.initialReport.immediateActions) && inc.initialReport.immediateActions.length > 0)
    )
  );
  const [realHasInitialReport, setRealHasInitialReport] = React.useState(initialHasInitialReport);

  const initialHasInvestigation = Boolean(
    inc?.investigation && (
      (Array.isArray(inc.investigation.signatures) && inc.investigation.signatures.length > 0) ||
      (inc.investigation.problemStatement && inc.investigation.problemStatement.trim().length > 0) ||
      (inc.investigation.investigationDetails && inc.investigation.investigationDetails.trim().length > 0) ||
      inc.investigation.reviewedBy ||
      inc.investigation.approvedBy
    )
  );
  const [realHasInvestigation, setRealHasInvestigation] = React.useState(initialHasInvestigation);

  const initialReopenLogs = inc?.reopenLogs || inc?.incident?.reopenLogs;
  const [realReopenLogs, setRealReopenLogs] = React.useState(initialReopenLogs);

  React.useEffect(() => {
    let isMounted = true;
    const checkRealStatus = async () => {
      try {
        const { getIncidentById } = await import("../../../services/incidentService");
        const res = await getIncidentById(inc.id);
        if (!isMounted) return;
        const data = res?.data || res;
        if (!data) return;

        let latestStage = data.stage ? String(data.stage).toUpperCase() : realStage;

        // Backend doesn't reliably update the stage property, so we infer from nested approval signatures
        if (data.initialReport?.approvedBy) {
          latestStage = "INVESTIGATION";
        } else if (data.headsUp?.approvedBy) {
          if (latestStage === "HEADS_UP" || latestStage === "HEADS-UP") {
            latestStage = "INITIAL_REPORT";
          }
        }

        const isPending = typeof data.investigation === 'object' && !!(data.investigation?.reviewedBy || data.investigation?.approvedBy);
        if (isPending !== realIsPendingClosure) {
          setRealIsPendingClosure(isPending);
        }

        if (latestStage !== realStage) {
          setRealStage(latestStage);
        }

        const latestWaived = Boolean(
          data.noFurtherInvestigation ||
          data.incident?.noFurtherInvestigation ||
          data.headsUp?.noFurtherInvestigation ||
          data.initialReport?.noFurtherInvestigation
        );
        if (latestWaived !== realIsWaived) {
          setRealIsWaived(latestWaived);
        }

        const hasIr = Boolean(
          data.initialReport && (
            (data.initialReport.submittedBy && data.initialReport.submittedBy !== "User") ||
            data.initialReport.signature ||
            data.initialReport.submittedTime ||
            data.initialReport.injuredPersonName ||
            data.initialReport.approvedBy ||
            data.initialReport.description ||
            (Array.isArray(data.initialReport.immediateActions) && data.initialReport.immediateActions.length > 0)
          )
        );
        if (hasIr !== realHasInitialReport) {
          setRealHasInitialReport(hasIr);
        }

        const hasInv = Boolean(
          data.investigation && (
            (Array.isArray(data.investigation.signatures) && data.investigation.signatures.length > 0) ||
            (data.investigation.problemStatement && data.investigation.problemStatement.trim().length > 0) ||
            (data.investigation.investigationDetails && data.investigation.investigationDetails.trim().length > 0) ||
            data.investigation.reviewedBy ||
            data.investigation.approvedBy
          )
        );
        if (hasInv !== realHasInvestigation) {
          setRealHasInvestigation(hasInv);
        }

        if (data.reopenLogs !== undefined) {
          setRealReopenLogs(data.reopenLogs);
        }
      } catch (err) {
        console.error("StatusTracker fetch failed", err);
      }
    };

    // Fetch if the list says it's in an early stage or if waived to ensure accurate stage dots
    if (
      realStage === "HEADS_UP" ||
      realStage === "INITIAL_REPORT" ||
      realStage === "INITIAL" ||
      realStage === "INVESTIGATION" ||
      initialIsWaived
    ) {
      checkRealStatus();
    }

    return () => { isMounted = false; };
  }, [inc.id, pipeline, realIsPendingClosure, realStage, initialIsWaived]);

  let normalizedPipeline = realStage;
  if (normalizedPipeline === "INITIAL") normalizedPipeline = "INITIAL_REPORT";

  // In case the list API gave us clear signals, we still use them
  if (typeof inc?.investigation === 'object' && Object.keys(inc.investigation).length > 0) {
    if (normalizedPipeline === "INITIAL_REPORT" || normalizedPipeline === "HEADS_UP") {
      normalizedPipeline = "INVESTIGATION";
    }
  }

  const steps = [
    { key: "Heads-Up", title: "Heads-Up Notification" },
    { key: "Initial", title: "Initial Incident Report" },
    { key: "Investigation", title: "Investigation Report" }
  ];
  const order = {
    "HEADS_UP": 0, "Heads-Up": 0,
    "INITIAL_REPORT": 1, "Initial": 1,
    "INVESTIGATION": 2, "Investigation": 2,
    "CLOSED": 3, "Closed": 3
  };
  let curIdx = 0;
  if (order.hasOwnProperty(normalizedPipeline)) curIdx = order[normalizedPipeline];
  else if (order.hasOwnProperty(pipeline)) curIdx = order[pipeline];

  const isDraftStage = normalizedPipeline === "DRAFT" || String(pipeline || "").toUpperCase() === "DRAFT";
  const closed = normalizedPipeline === "CLOSED" || pipeline === "Closed";

  if (isDraftStage) {
    return (
      <div className="st-track" title="Private Draft (Only visible to you until published)">
        <span
          className="st-label"
          style={{
            color: "#b45309",
            background: "rgba(217, 119, 6, 0.14)",
            border: "1px solid rgba(217, 119, 6, 0.35)",
            padding: "2px 8px",
            borderRadius: "4px",
            fontWeight: 700,
          }}
        >
          Draft (Private)
        </span>
      </div>
    );
  }

  const hasReopen = Boolean(
    (Array.isArray(realReopenLogs) && realReopenLogs.length > 0) ||
    (typeof realReopenLogs === 'string' && realReopenLogs.length > 2 && realReopenLogs !== '[]')
  );
  const isCurrentlyReopened = !closed && hasReopen;
  let reopenedStep = 2; // Default investigation
  if (isCurrentlyReopened) {
    let logs = [];
    if (Array.isArray(realReopenLogs)) logs = realReopenLogs;
    else if (typeof realReopenLogs === 'string') {
      try { logs = JSON.parse(realReopenLogs); } catch (e) { }
    }
    const lastLog = logs.length > 0 ? logs[logs.length - 1] : null;
    const stageReopenedTo = lastLog?.stageReopenedTo || normalizedPipeline || realStage;
    if (stageReopenedTo === "HEADS_UP" || stageReopenedTo === "Heads-Up" || (realIsWaived && !realHasInitialReport)) {
      reopenedStep = 0;
    } else if (stageReopenedTo === "INITIAL_REPORT" || stageReopenedTo === "Initial" || (realIsWaived && !realHasInvestigation)) {
      reopenedStep = 1;
    } else {
      reopenedStep = 2;
    }
    curIdx = reopenedStep;
  }

  const isOpenedState = !closed && curIdx === 2 && realIsPendingClosure;

  const reopenedLabel = reopenedStep === 0
    ? "Reopened (Heads-Up)"
    : reopenedStep === 1
      ? "Reopened (Initial Report)"
      : "Reopened (Investigation)";

  const label = closed
    ? (realIsWaived ? "Closed (Waived)" : "Closed")
    : isCurrentlyReopened
      ? reopenedLabel
      : isOpenedState
        ? (realIsWaived ? "Pending Closure (Waived)" : "Pending Closure")
        : (steps[curIdx] ? steps[curIdx].title : pipeline);

  const getStageColor = () => {
    if (closed && realIsWaived) return "#475569"; // Slate for waived
    if (closed) return "#059669"; // Green
    if (isCurrentlyReopened) return "#d97706"; // Amber for Reopened
    if (isOpenedState) return "#ea580c"; // Orange
    if (curIdx === 0) return "#dc2626"; // Red
    if (curIdx === 1) return "#2563eb"; // Blue
    if (curIdx === 2) return "#7c3aed"; // Purple
    return "#dc2626";
  };
  const activeColor = getStageColor();

  const checkS = (
    <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 13 4 4L19 7" />
    </svg>
  );

  const waivedS = (
    <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <line x1="5.7" y1="5.7" x2="18.3" y2="18.3" />
    </svg>
  );

  return (
    <div className="st-track" title={realIsWaived && closed ? "Investigation Waived - Closed after stage sign-off" : label}>
      {steps.map((step, i) => {
        let state = "pending";
        if (i === 0) {
          if (isCurrentlyReopened && reopenedStep === 0) state = "current";
          else if (closed || isCurrentlyReopened || curIdx > 0) state = "done";
          else if (curIdx === 0) state = "current";
        } else if (i === 1) {
          if (realIsWaived && !realHasInitialReport) {
            state = "waived";
          } else if (isCurrentlyReopened && reopenedStep === 1) {
            state = "current";
          } else if (closed || (isCurrentlyReopened && reopenedStep > 1) || curIdx > 1) {
            state = "done";
          } else if (curIdx === 1) {
            state = "current";
          }
        } else if (i === 2) {
          if (realIsWaived && !realHasInvestigation) {
            state = "waived";
          } else if (closed) {
            state = "done";
          } else if (isOpenedState) {
            state = "opened";
          } else if (isCurrentlyReopened && reopenedStep === 2) {
            state = "current";
          } else if (curIdx === 2) {
            state = "current";
          }
        }

        const isWaivedStep = state === "waived";
        const dotStyle = (state === "current" || state === "opened")
          ? { background: activeColor, boxShadow: `0 0 0 3px ${activeColor}33` }
          : isWaivedStep
            ? { background: "#64748b", color: "#fff", border: "1.5px solid #475569" }
            : {};

        const lineClass = isWaivedStep
          ? "st-line on-waived"
          : (i <= curIdx || closed)
            ? "st-line on"
            : "st-line";

        return (
          <React.Fragment key={step.key}>
            <span className={lineClass} style={i === 0 ? { visibility: "hidden" } : {}}></span>
            <span
              className={`st-dot st-${state}`}
              title={isWaivedStep ? `${step.title} (Waived)` : step.title}
              style={dotStyle}
            >
              {state === "done" ? checkS : isWaivedStep ? waivedS : (i + 1)}
            </span>
          </React.Fragment>
        );
      })}
      <span className="st-label" style={{
        color: activeColor,
        background: (closed && realIsWaived) ? "rgba(100, 116, 139, 0.12)" : `${activeColor}1A`,
        border: (closed && realIsWaived) ? "1px solid rgba(100, 116, 139, 0.28)" : "none",
        padding: "4px 10px",
        borderRadius: "12px",
        fontWeight: 700,
        fontSize: "12px",
        display: "inline-block",
        lineHeight: 1
      }}>
        {label}
      </span>
    </div>
  );
};

function IMList() {
  const navigate = useNavigate();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const savedFilters = useMemo(() => {
    try {
      const raw = sessionStorage.getItem("im_list_filters");
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.error("Error reading saved IM list filters", err);
    }
    return null;
  }, []);

  // Column Filters + top chip filter
  const [filters, setFilters] = useState(() => ({
    statusChip: savedFilters?.statusChip || "all",
    title: savedFilters?.title || "",
    category: Array.isArray(savedFilters?.category) ? savedFilters.category : [],
    building: Array.isArray(savedFilters?.building) ? savedFilters.building : [],
    actualSeverity: Array.isArray(savedFilters?.actualSeverity) ? savedFilters.actualSeverity : [],
    potentialSeverity: Array.isArray(savedFilters?.potentialSeverity) ? savedFilters.potentialSeverity : [],
    investigationLevel: Array.isArray(savedFilters?.investigationLevel) ? savedFilters.investigationLevel : [],
    contractor: Array.isArray(savedFilters?.contractor) ? savedFilters.contractor : [],
    stage: Array.isArray(savedFilters?.stage) ? savedFilters.stage : [],
    origin: Array.isArray(savedFilters?.origin) ? savedFilters.origin : []
  }));

  // Sync active filters to sessionStorage for seamless return navigation
  useEffect(() => {
    try {
      sessionStorage.setItem("im_list_filters", JSON.stringify(filters));
    } catch (e) {}
  }, [filters]);

  const [buildings, setBuildings] = useState([]);
  const [contractors, setContractors] = useState([]);
  const [stats, setStats] = useState(null);

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const modCtx = getModuleUserContext("incident-management", currentUser);
  const rawRole = (modCtx.effectiveRole || localStorage.getItem("UserType") || currentUser?.role || "").toUpperCase();
  const isObserver = modCtx.isObserver;
  const isAdmin = modCtx.isAdmin;
  const isContractor = modCtx.isContractor;
  const isDepartment = modCtx.isDepartment;
  const contractorId = modCtx.contractorId;
  const departmentId = modCtx.departmentId;

  const [deletingIncident, setDeletingIncident] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteIncident = async () => {
    if (!deletingIncident) return;
    try {
      setIsDeleting(true);
      await deleteIncident(deletingIncident.id, {
        userId: currentUser?.id,
        userRole: rawRole,
      });
      setIncidents((prev) => prev.filter((i) => i.id !== deletingIncident.id));
      setTotalItems((prev) => Math.max(0, prev - 1));
      setDeletingIncident(null);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete incident.");
    } finally {
      setIsDeleting(false);
    }
  };

  const myContractor = useMemo(() => {
    if (!isContractor) return null;
    return (
      contractors.find(c =>
        (contractorId && (String(c.id) === String(contractorId) || String(c.subcontractor_id) === String(contractorId))) ||
        (currentUser?.subContractorName && (c.subContractorName === currentUser.subContractorName || c.company_name === currentUser.subContractorName)) ||
        (currentUser?.contractorName && (c.subContractorName === currentUser.contractorName || c.company_name === currentUser.contractorName)) ||
        (currentUser?.username && c.username === currentUser.username)
      ) || (contractors.length === 1 ? contractors[0] : null)
    );
  }, [isContractor, contractors, contractorId, currentUser?.subContractorName, currentUser?.contractorName, currentUser?.username]);

  const myContractorName =
    myContractor?.subContractorName ||
    myContractor?.company_name ||
    myContractor?.name ||
    currentUser?.subContractorName ||
    currentUser?.contractorName ||
    (contractors.some(c => c.subContractorName === currentUser?.companyName || c.company_name === currentUser?.companyName) ? (currentUser?.companyName || currentUser?.company_name) : "") ||
    "";

  const fetchIncidents = async () => {
    setLoading(true);
    try {
      const apiFilters = {
        page: currentPage,
        limit: itemsPerPage === "all" ? "all" : itemsPerPage,
      };

      if (isContractor) {
        apiFilters.userRole = "CONTRACTOR";
        if (contractorId) apiFilters.contractorId = contractorId;
        if (myContractorName) apiFilters.contractor = myContractorName;
      } else if (Array.isArray(filters.contractor) ? filters.contractor.length > 0 : filters.contractor) {
        apiFilters.contractor = Array.isArray(filters.contractor) ? filters.contractor.join(',') : filters.contractor;
      }

      if (Array.isArray(filters.category) ? filters.category.length > 0 : filters.category) {
        apiFilters.category = Array.isArray(filters.category) ? filters.category.join(',') : filters.category;
      }
      if (Array.isArray(filters.building) ? filters.building.length > 0 : filters.building) {
        apiFilters.building = Array.isArray(filters.building) ? filters.building.join(',') : filters.building;
      }
      if (Array.isArray(filters.actualSeverity) ? filters.actualSeverity.length > 0 : filters.actualSeverity) {
        apiFilters.actualSeverity = Array.isArray(filters.actualSeverity) ? filters.actualSeverity.join(',') : filters.actualSeverity;
      }
      if (Array.isArray(filters.potentialSeverity) ? filters.potentialSeverity.length > 0 : filters.potentialSeverity) {
        apiFilters.potentialSeverity = Array.isArray(filters.potentialSeverity) ? filters.potentialSeverity.join(',') : filters.potentialSeverity;
      }

      if (filters.statusChip && filters.statusChip !== "all" && (!filters.stage || filters.stage.length === 0)) {
        apiFilters.statusChip = filters.statusChip;
      }

      if (Array.isArray(filters.investigationLevel) ? filters.investigationLevel.length > 0 : filters.investigationLevel) {
        apiFilters.investigationLevel = Array.isArray(filters.investigationLevel) ? filters.investigationLevel.join(',') : filters.investigationLevel;
      }
      if (Array.isArray(filters.stage) ? filters.stage.length > 0 : filters.stage) {
        apiFilters.stage = Array.isArray(filters.stage) ? filters.stage.join(',') : filters.stage;
      }
      if (Array.isArray(filters.origin) ? filters.origin.length > 0 : filters.origin) {
        apiFilters.origin = Array.isArray(filters.origin) ? filters.origin.join(',') : filters.origin;
      }
      if (filters.title) apiFilters.search = filters.title;

      const response = await getIncidents(apiFilters);

      if (response && response.data && Array.isArray(response.data)) {
        setIncidents(response.data);
        const tot = response.total !== undefined ? response.total : response.data.length;
        setTotalItems(tot);
        const limitVal = itemsPerPage === "all" ? tot : Number(itemsPerPage);
        setTotalPages(response.totalPages !== undefined ? response.totalPages : Math.ceil(tot / (limitVal || 1)));
      } else if (Array.isArray(response)) {
        setIncidents(response);
        setTotalItems(response.length);
        const limitVal = itemsPerPage === "all" ? response.length : Number(itemsPerPage);
        setTotalPages(Math.ceil(response.length / (limitVal || 1)));
      }
    } catch (err) {
      console.error("Failed to load incidents", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const statsParams = { dateRange: "all" };
      if (isContractor) {
        statsParams.userRole = "CONTRACTOR";
        if (contractorId) statsParams.contractorId = contractorId;
        if (myContractorName) statsParams.contractor = myContractorName;
      } else if (filters.contractor) {
        statsParams.contractor = filters.contractor;
      }
      if (filters.building) statsParams.building = filters.building;
      const res = await getIncidentStats(statsParams);
      if (res) setStats(res);
    } catch (err) {
      console.error("Failed to load incident stats", err);
    }
  };

  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [bRes, cRes] = await Promise.all([
          getBuildings(1), // Assuming project 1
          getContractors(1, 1000)
        ]);
        setBuildings(Array.isArray(bRes) ? bRes : (bRes.data || []));
        setContractors(Array.isArray(cRes) ? cRes : (cRes.data || cRes.subContractors || []));
      } catch (err) {
        console.error("Failed to fetch dropdown data", err);
      }
    };
    fetchDropdowns();
  }, []);

  useEffect(() => {
    fetchIncidents();
  }, [currentPage, itemsPerPage, filters, isContractor, contractorId, myContractorName]);

  useEffect(() => {
    const onOfflineSynced = () => fetchIncidents();
    window.addEventListener("beam-offline-sync-complete", onOfflineSynced);
    return () => window.removeEventListener("beam-offline-sync-complete", onOfflineSynced);
  }, []);

  useEffect(() => {
    fetchStats();
  }, [filters.building, filters.contractor, isContractor, contractorId, myContractorName]);

  const handleFilterChange = (key, value) => {
    setCurrentPage(1);
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const filteredIncidents = useMemo(() => {
    if (!filters.title) return incidents;
    return incidents.filter(i => (i.title || '').toLowerCase().includes(filters.title.toLowerCase()));
  }, [incidents, filters.title]);

  const currentIncidents = filteredIncidents;
  const total = stats?.kpis?.total !== undefined ? stats.kpis.total : (isContractor ? filteredIncidents.length : totalItems);
  const openCount = stats?.kpis?.active !== undefined ? stats.kpis.active : filteredIncidents.filter(i => i.stage !== "CLOSED" && i.status !== "Closed").length;
  const invCount = stats?.pipeline
    ? (stats.pipeline.find(p => p.label === "Initial")?.count || 0) + (stats.pipeline.find(p => p.label === "Investigation")?.count || 0)
    : filteredIncidents.filter(i => i.stage === "INITIAL_REPORT" || i.stage === "INVESTIGATION" || i.pipeline === "Initial" || i.pipeline === "Investigation").length;

  // Pipeline Stages
  const pipelineStages = [
    { key: "HEADS_UP", statLabel: "Heads-Up", match: ["Heads-Up", "HEADS_UP"], label: "Heads-Up (1h)", color: "var(--text-main)", bg: "var(--color-gray-bg)" },
    { key: "INITIAL_REPORT", statLabel: "Initial", match: ["Initial", "INITIAL_REPORT"], label: "Initial Report (24h)", color: "var(--color-caution)", bg: "var(--color-caution-bg)" },
    { key: "INVESTIGATION", statLabel: "Investigation", match: ["Investigation", "INVESTIGATION"], label: "Investigation (7d)", color: "var(--text-muted)", bg: "var(--color-gray-bg)" },
    { key: "CLOSED", statLabel: "Closed", match: ["Closed", "CLOSED"], label: "Closed", color: "var(--color-safe)", bg: "var(--color-safe-bg)" }
  ];

  // Classification 
  const orderClass = [
    "Medical Treatment Injury",
    "First Aid Injury",
    "Near Miss",
    "Environmental Incident",
    "Occupational Illness",
    "Property Damage",
    "Lost Time Injury",
    "Restricted Work Injury",
    "No Treatment Injury",
    "Permanent Disability",
    "Fatality"
  ];
  const palClass = {
    "Medical Treatment Injury": "#E8663A",
    "First Aid Injury": "#583C66",
    "Near Miss": "#C07D10",
    "Environmental Incident": "#2D9E5A",
    "Occupational Illness": "#6366F1",
    "Property Damage": "#A1A5B3",
    "Lost Time Injury": "var(--nne-brand-red, #E32B50)",
    "Loss Time Injury": "var(--nne-brand-red, #E32B50)",
    "Restricted Work Injury": "#8F1B32",
    "No Treatment Injury": "#64748B",
    "Permanent Disability": "#991B1B",
    "Fatality": "#450A0A"
  };

  const classRows = orderClass.map(c => {
    let n = 0;
    if (stats?.types) {
      const found = stats.types.find(t => t.type === c || (c === "Lost Time Injury" && t.type === "Loss Time Injury"));
      n = found ? found.count : 0;
    } else {
      n = filteredIncidents.filter(i => resolveHeadsUpCategory(i.categories || i.category || i.classification || i.type) === c).length;
    }
    return n > 0 ? { label: c, n, color: palClass[c] || "#A1A5B3" } : null;
  }).filter(Boolean).sort((a, b) => b.n - a.n);
  if (!classRows.length) classRows.push({ label: "No incidents", n: 0, color: "#A1A5B3" });
  const maxClass = Math.max(...classRows.map(r => r.n), 1);

  // Potential Severity
  const potRows = [];
  for (let lvl = 5; lvl >= 1; lvl--) {
    const meta = severityMeta(lvl);
    let n = 0;
    if (stats?.potentialSeverity && stats.potentialSeverity[lvl] !== undefined) {
      n = stats.potentialSeverity[lvl];
    } else {
      n = filteredIncidents.filter(i => String(i.potentialSeverity) === String(lvl)).length;
    }
    potRows.push({ label: `${lvl} · ${meta.label}`, n, color: meta.color });
  }
  const maxPot = Math.max(...potRows.map(r => r.n), 1);

  return (
    <div className="mod-page">
      {/* ── Breadcrumbs ── */}
      <div style={{ marginBottom: "12px", color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 600, display: 'flex', gap: '6px', alignItems: 'center' }}>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate("/")}>Home</span> &rsaquo;
        <span style={{ cursor: 'pointer' }} onClick={() => navigate("/incident-management/dashboard")}>Incident Management</span> &rsaquo;
        <span style={{ color: 'var(--text-main)' }}>Incidents</span>
      </div>

      {/* ── Hero ── */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: 'var(--bg-card)', borderRadius: '8px', padding: '12px 16px',
        border: '1px solid var(--border-color)', boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
        marginBottom: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.1)',
            color: '#3B82F6', display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          </div>
          <div>
            <h1 style={{ margin: '0 0 2px 0', fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>Incidents</h1>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>{total} total incidents</p>
          </div>
        </div>
        <div>
          {!isObserver && (
            <button type="button" className="mod-btn-primary" onClick={() => navigate("/incident-management/create")}>
              + Report Incident
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="im-kpis">
        {[
          { label: "Total Incidents", value: total, sub: "this period", accent: "var(--accent-primary)" },
          { label: "Open", value: openCount, sub: "awaiting close-out", accent: "var(--color-caution)", valColor: "var(--color-caution)" },
          { label: "Under Investigation", value: invCount, sub: "initial / investigation", accent: "var(--text-muted)", valColor: "var(--text-muted)" }
        ].map(k => (
          <div key={k.label} className="im-stat" style={{ "--a": k.accent }}>
            <div className="im-stat-top"><span className="im-stat-label">{k.label}</span></div>
            <div className="im-stat-val" style={{ color: k.valColor || "var(--text, #334155)" }}>{k.value}</div>
            <div className="im-stat-sub">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Pipeline Overview */}
      <div className="mod-card mb-6">
        <div className="mod-card-header"><span className="mod-card-title">Investigation Pipeline</span></div>
        <div className="mod-card-body">
          <div style={{ display: "flex", gap: "12px", overflowX: "auto" }}>
            {pipelineStages.map(s => {
              let n = 0;
              if (stats?.pipeline) {
                const found = stats.pipeline.find(p => p.label === s.statLabel || s.match.includes(p.label));
                n = found ? found.count : 0;
              } else {
                n = filteredIncidents.filter(i => s.match.includes(i.stage) || s.match.includes(i.pipeline)).length;
              }
              const pct = Math.round(n / Math.max(total, 1) * 100);
              const isCardActive = filters.stage === s.key;
              return (
                <div
                  key={s.key}
                  style={{
                    flex: 1,
                    minWidth: 150,
                    textAlign: "center",
                    padding: "16px",
                    borderRadius: "8px",
                    background: s.bg,
                    cursor: "pointer",
                    border: isCardActive ? `2px solid ${s.color}` : "2px solid transparent",
                    boxShadow: isCardActive ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
                    transition: "all 0.2s ease"
                  }}
                  onClick={() => {
                    setCurrentPage(1);
                    const newStage = filters.stage === s.key ? "" : s.key;
                    const newChip = newStage === "CLOSED" ? "closed" : newStage ? "open" : "all";
                    setFilters(prev => ({ ...prev, stage: newStage, statusChip: newChip }));
                  }}
                  title={`Click to filter by ${s.label}`}
                >
                  <div style={{ fontSize: "28px", fontWeight: 700, color: s.color }}>{n}</div>
                  <div style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>{s.label}</div>
                  <div className="progress-bar" style={{ marginTop: 16 }}>
                    <div className="progress-fill" style={{ width: `${pct}%`, background: s.color }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Incident Categories & Severity */}
      <div className="grid-2 mb-6">
        <div className="mod-card">
          <div className="mod-card-header"><span className="mod-card-title">By Incident Category</span></div>
          <div className="mod-card-body">
            {classRows.map(r => {
              const isSelected = filters.category === r.label;
              return (
                <div
                  key={r.label}
                  className={`stat-bar ${isSelected ? "active" : ""}`}
                  onClick={() => handleFilterChange('category', isSelected ? '' : r.label)}
                  style={{
                    cursor: 'pointer',
                    padding: '4px 6px',
                    borderRadius: '6px',
                    background: isSelected ? 'rgba(59, 130, 246, 0.08)' : 'transparent',
                    border: isSelected ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid transparent',
                    transition: 'all 0.15s ease'
                  }}
                  title={`Click to filter by ${r.label}`}
                >
                  <span className="stat-bar-label" style={{ fontWeight: isSelected ? 700 : 500, color: isSelected ? 'var(--accent-primary, #3b82f6)' : undefined }}>
                    {r.label}
                  </span>
                  <div className="stat-bar-track">
                    <div className="stat-bar-fill" style={{ width: `${r.n / maxClass * 100}%`, background: r.color }}></div>
                  </div>
                  <span className="stat-bar-value" style={{ fontWeight: isSelected ? 700 : 500 }}>{r.n}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mod-card">
          <div className="mod-card-header"><span className="mod-card-title">By Potential Severity</span></div>
          <div className="mod-card-body">
            {potRows.map(r => (
              <div key={r.label} className="stat-bar">
                <span className="stat-bar-label">{r.label}</span>
                <div className="stat-bar-track">
                  <div className="stat-bar-fill" style={{ width: `${r.n / maxPot * 100}%`, background: r.color }}></div>
                </div>
                <span className="stat-bar-value">{r.n}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar" style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        {["all", "open", "closed"].map(f => (
          <span
            key={f}
            className={`filter-chip ${filters.statusChip === f && (!filters.stage || (f === "open" && filters.stage === "OPEN") || (f === "closed" && filters.stage === "CLOSED")) ? "active" : ""}`}
            onClick={() => {
              setCurrentPage(1);
              const stageVal = f === "open" ? "OPEN" : f === "closed" ? "CLOSED" : "";
              setFilters(prev => ({ ...prev, statusChip: f, stage: stageVal }));
            }}
          >
            {f === "all" ? "All" : f === "open" ? "Open" : "Closed"}
          </span>
        ))}
        {filters.stage && filters.stage !== "OPEN" && filters.stage !== "CLOSED" && (
          <span
            className="filter-chip active"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "rgba(59, 130, 246, 0.12)",
              color: "#2563EB",
              borderColor: "rgba(59, 130, 246, 0.4)",
              fontWeight: 600,
              cursor: "pointer"
            }}
            onClick={() => {
              setCurrentPage(1);
              setFilters(prev => ({ ...prev, stage: "", statusChip: "all" }));
            }}
            title="Click to clear stage filter"
          >
            Status: {
              filters.stage === "HEADS_UP" ? "Heads-Up (1h)" :
                filters.stage === "INITIAL_REPORT" ? "Initial Report (24h)" :
                  filters.stage === "INVESTIGATION" ? "Investigation (7d)" :
                    filters.stage === "REOPENED" ? "Reopened" : filters.stage
            }
            <span style={{ fontSize: "14px", marginLeft: "2px", lineHeight: 1 }}>&times;</span>
          </span>
        )}
        {filters.category && (
          <span
            className="filter-chip active"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "rgba(59, 130, 246, 0.12)",
              color: "#2563EB",
              borderColor: "rgba(59, 130, 246, 0.4)",
              fontWeight: 600,
              cursor: "pointer"
            }}
            onClick={() => handleFilterChange('category', '')}
            title="Click to clear incident category filter"
          >
            Incident Category: {filters.category}
            <span style={{ fontSize: "14px", marginLeft: "2px", lineHeight: 1 }}>&times;</span>
          </span>
        )}
      </div>

      {/* Table */}
      <div className="mod-card">
        <div className="mod-table-wrap">
          <table className="mod-table">
            <thead>
              <tr>
                <th className="ith">Ref.No</th>
                <th className="ith">TITLE</th>
                <th className="ith">OCCURRED</th>
                <th className="ith">DATE CREATED</th>
                <th className="ith">LAST EDITED</th>
                <th className="ith">INCIDENT CATEGORY</th>
                <th className="ith">BUILDING</th>
                <th className="ith">ACTUAL</th>
                <th className="ith">POTENTIAL</th>
                <th className="ith">INV.</th>
                <th className="ith">CONTRACTOR</th>
                <th className="ith">ORIGIN</th>
                <th className="ith" style={{ minWidth: 205, position: "sticky", right: isAdmin ? 60 : 0, zIndex: 20, background: "var(--bg-card, #fff)" }}>STATUS</th>
                {isAdmin && (
                  <th className="ith" style={{ minWidth: 60, width: 60, textAlign: "center", position: "sticky", right: 0, zIndex: 21, background: "var(--bg-card, #fff)" }}>ACTION</th>
                )}
              </tr>
              <tr style={{ background: "var(--bg-card)" }}>
                <th></th>
                <th>
                  <input
                    type="text"
                    className="mod-form-input"
                    style={{ padding: "4px 8px", fontSize: "11px", height: "auto", minWidth: "110px" }}
                    placeholder="Filter title..."
                    value={filters.title}
                    onChange={e => handleFilterChange('title', e.target.value)}
                  />
                </th>
                <th colSpan="3"></th>
                <th>
                  <TableMultiSelectFilter
                    options={orderClass}
                    selected={filters.category}
                    onChange={vals => handleFilterChange('category', vals)}
                    placeholder="All"
                    minWidth="110px"
                  />
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={buildings.map((b, i) => {
                      const bName = b.building_name || b.buildingName || b.name || (typeof b === 'string' ? b : String(b.build_id || i));
                      return { label: bName, value: bName };
                    })}
                    selected={filters.building}
                    onChange={vals => handleFilterChange('building', vals)}
                    placeholder="All"
                    minWidth="80px"
                  />
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={["1", "2", "3", "4", "5"]}
                    selected={filters.actualSeverity}
                    onChange={vals => handleFilterChange('actualSeverity', vals)}
                    placeholder="All"
                    minWidth="60px"
                  />
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={["1", "2", "3", "4", "5"]}
                    selected={filters.potentialSeverity}
                    onChange={vals => handleFilterChange('potentialSeverity', vals)}
                    placeholder="All"
                    minWidth="60px"
                  />
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={["L1", "L2", "L3"]}
                    selected={filters.investigationLevel}
                    onChange={vals => handleFilterChange('investigationLevel', vals)}
                    placeholder="All"
                    minWidth="60px"
                  />
                </th>
                <th>
                  {isContractor ? (
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)" }}>{myContractorName || "Contractor"}</span>
                  ) : (
                    <TableMultiSelectFilter
                      options={contractors.map((c, i) => {
                        const cName = c.subContractorName || c.name || (typeof c === 'string' ? c : String(c.id || i));
                        return { label: cName, value: cName };
                      })}
                      selected={filters.contractor}
                      onChange={vals => handleFilterChange('contractor', vals)}
                      placeholder="All"
                      minWidth="90px"
                    />
                  )}
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={[
                      { label: "Direct", value: "Direct" },
                      { label: "Observation", value: "Observation" }
                    ]}
                    selected={filters.origin}
                    onChange={vals => handleFilterChange('origin', vals)}
                    placeholder="All"
                    minWidth="75px"
                  />
                </th>
                <th style={{ minWidth: 205, position: "sticky", right: isAdmin ? 60 : 0, zIndex: 20, background: "var(--bg-card, #fff)" }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <TableMultiSelectFilter
                        options={[
                          { label: "Draft (Only Me)", value: "DRAFT" },
                          { label: "Open", value: "OPEN" },
                          { label: "Heads-Up (1h)", value: "HEADS_UP" },
                          { label: "Initial Report (24h)", value: "INITIAL_REPORT" },
                          { label: "Investigation (7d)", value: "INVESTIGATION" },
                          { label: "Closed", value: "CLOSED" },
                          { label: "Reopened", value: "REOPENED" }
                        ]}
                        selected={filters.stage}
                        onChange={vals => {
                          let newChip = "all";
                          const openStages = ["OPEN", "HEADS_UP", "INITIAL_REPORT", "INVESTIGATION", "REOPENED"];
                          if (vals.length > 0 && vals.every(v => openStages.includes(v))) {
                            newChip = "open";
                          } else if (vals.length === 1 && vals[0] === "CLOSED") {
                            newChip = "closed";
                          }
                          setCurrentPage(1);
                          setFilters(prev => ({ ...prev, stage: vals, statusChip: newChip }));
                        }}
                        placeholder="All"
                        align="right"
                        minWidth="100px"
                      />
                    </div>
                    {!isAdmin && (filters.title || (Array.isArray(filters.category) && filters.category.length > 0) || (Array.isArray(filters.building) && filters.building.length > 0) || (Array.isArray(filters.actualSeverity) && filters.actualSeverity.length > 0) || (Array.isArray(filters.potentialSeverity) && filters.potentialSeverity.length > 0) || (Array.isArray(filters.investigationLevel) && filters.investigationLevel.length > 0) || (Array.isArray(filters.contractor) && filters.contractor.length > 0) || (Array.isArray(filters.origin) && filters.origin.length > 0) || (Array.isArray(filters.stage) && filters.stage.length > 0)) && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "2px 8px", fontSize: "11px", height: "24px", whiteSpace: "nowrap" }}
                        title="Clear all filters"
                        onClick={() => {
                          setFilters({
                            statusChip: "all",
                            title: "",
                            category: [],
                            building: [],
                            actualSeverity: [],
                            potentialSeverity: [],
                            investigationLevel: [],
                            contractor: [],
                            stage: [],
                            origin: []
                          });
                          setCurrentPage(1);
                        }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </th>
                {isAdmin && (
                  <th style={{ minWidth: 60, width: 60, textAlign: "center", position: "sticky", right: 0, zIndex: 21, background: "var(--bg-card, #fff)" }}>
                    {(filters.title || (Array.isArray(filters.category) && filters.category.length > 0) || (Array.isArray(filters.building) && filters.building.length > 0) || (Array.isArray(filters.actualSeverity) && filters.actualSeverity.length > 0) || (Array.isArray(filters.potentialSeverity) && filters.potentialSeverity.length > 0) || (Array.isArray(filters.investigationLevel) && filters.investigationLevel.length > 0) || (Array.isArray(filters.contractor) && filters.contractor.length > 0) || (Array.isArray(filters.origin) && filters.origin.length > 0) || (Array.isArray(filters.stage) && filters.stage.length > 0)) && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "2px 8px", fontSize: "11px", height: "24px" }}
                        title="Clear all filters"
                        onClick={() => {
                          setFilters({
                            statusChip: "all",
                            title: "",
                            category: [],
                            building: [],
                            actualSeverity: [],
                            potentialSeverity: [],
                            investigationLevel: [],
                            contractor: [],
                            stage: [],
                            origin: []
                          });
                          setCurrentPage(1);
                        }}
                      >
                        Reset
                      </button>
                    )}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={isAdmin ? 15 : 14} style={{ textAlign: "center", padding: "48px 0" }}><Loader size="md" text="Loading Incidents..." /></td></tr>
              ) : currentIncidents.length === 0 ? (
                <tr><td colSpan={isAdmin ? 15 : 14} style={{ textAlign: "center", padding: "48px 0", color: "var(--text-muted)" }}>No incidents found</td></tr>
              ) : currentIncidents.map(inc => (
                <tr key={inc.id} onClick={() => navigate(`/incident-management/details/${inc.id}`)} style={{ cursor: "pointer" }}>
                  <td style={{ maxWidth: "180px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 600 }}>{inc.caseNumber || (inc.id ? `INC-2026-${String(inc.id).padStart(4, '0')}` : '—')}</td>
                  <td style={{ maxWidth: "200px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500 }} title={inc.title || ""}>{inc.title || "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{inc.incidentDate || inc.date || "—"}</td>
                  <td style={{ whiteSpace: "nowrap", fontSize: "12px" }}>{inc.createdTime || inc.createdAt ? formatToDenmark24Hour(inc.createdTime || inc.createdAt) : "—"}</td>
                  <td style={{ whiteSpace: "nowrap", fontSize: "12px" }}>{inc.updatedTime || inc.editedAt ? formatToDenmark24Hour(inc.updatedTime || inc.editedAt) : "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{resolveHeadsUpCategory(inc.categories || inc.category || "—")}</td>
                  <td>{inc.buildingName || inc.building || "—"}</td>
                  <td><SevPill level={inc.actualSeverity} /></td>
                  <td><SevPill level={inc.potentialSeverity} /></td>
                  <td>
                    {(inc.investigationLevel || inc.investigation) ? (
                      <span className={`badge ${(inc.investigationLevel || inc.investigation) === "L3" ? "badge-red" : (inc.investigationLevel || inc.investigation) === "L2" ? "badge-orange" : "badge-gray"}`}>
                        {inc.investigationLevel || inc.investigation}
                      </span>
                    ) : <span style={{ color: "var(--text-muted)" }}>—</span>}
                  </td>
                  <td>
                    {inc.contractorsInvolved || inc.contractor ? (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>
                        <ContractorLogo
                          logoVal={findContractorLogo(inc.contractorsInvolved || inc.contractor, contractors)}
                          name={inc.contractorsInvolved || inc.contractor}
                          size={24}
                        />
                        <span>{inc.contractorsInvolved || inc.contractor}</span>
                      </div>
                    ) : (
                      <span style={{ color: "var(--text-muted)" }}>—</span>
                    )}
                  </td>
                  <td><span style={{ whiteSpace: "nowrap" }}>{inc.origin || "Direct"}</span></td>
                  <td style={{ position: "sticky", right: isAdmin ? 60 : 0, zIndex: 1, background: "var(--bg-card, #fff)", borderLeft: "1px solid var(--border-color)", boxShadow: "-4px 0 12px rgba(0,0,0,0.02)" }}><StatusTracker inc={inc} pipeline={inc.stage || inc.pipeline || "Closed"} isPendingClosure={typeof inc.investigation === 'object' && !!(inc.investigation?.reviewedBy || inc.investigation?.approvedBy)} /></td>
                  {isAdmin && (
                    <td style={{ position: "sticky", right: 0, zIndex: 1, background: "var(--bg-card, #fff)", textAlign: "center", borderLeft: "1px solid var(--border-color)" }} onClick={(e) => e.stopPropagation()}>
                      <button
                        className="mod-btn-outline"
                        style={{
                          width: "30px",
                          height: "30px",
                          padding: 0,
                          borderRadius: "6px",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          color: "#E32B50",
                          borderColor: "rgba(227,43,80,0.3)",
                          background: "rgba(227,43,80,0.06)",
                        }}
                        title="Delete Incident (Admin only)"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingIncident(inc);
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          <line x1="10" y1="11" x2="10" y2="17" />
                          <line x1="14" y1="11" x2="14" y2="17" />
                        </svg>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── Pagination ── */}
        {!loading && totalItems > 0 && (
          <div className="beam-pagination" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px", borderTop: "1px solid var(--border-color)", flexWrap: "wrap", gap: "12px" }}>
            <div style={{ fontSize: "12px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "12px" }}>
              <span>
                Showing {totalItems === 0 ? 0 : (currentPage - 1) * (itemsPerPage === "all" ? totalItems : itemsPerPage) + 1} to {itemsPerPage === "all" ? totalItems : Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} incidents
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span>Per page:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    const val = e.target.value === "all" ? "all" : Number(e.target.value);
                    setItemsPerPage(val);
                    setCurrentPage(1);
                  }}
                  style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid var(--border-color)", background: "var(--bg-card)", color: "var(--text-main)" }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value="all">All</option>
                </select>
              </div>
            </div>

            {totalPages > 1 && itemsPerPage !== "all" && (
              <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                <button className="beam-page-btn" disabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>←</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 2)
                  .reduce((acc, page, i, arr) => {
                    if (i > 0 && page - arr[i - 1] > 1) {
                      acc.push('ellipsis-' + page);
                    }
                    acc.push(page);
                    return acc;
                  }, [])
                  .map(item => typeof item === 'string' ? (
                    <span key={item} style={{ padding: "0 6px", color: "var(--text-muted)", fontSize: "12px" }}>...</span>
                  ) : (
                    <button key={item} className={`beam-page-number ${currentPage === item ? "beam-page-number--active" : ""}`} onClick={() => handlePageChange(item)}>
                      {item}
                    </button>
                  ))}
                <button className="beam-page-btn" disabled={currentPage === totalPages} onClick={() => handlePageChange(currentPage + 1)}>→</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingIncident && (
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
          onClick={() => !isDeleting && setDeletingIncident(null)}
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
                <h3 style={{ margin: 0, fontSize: 17, color: "var(--text-main)" }}>Delete Incident</h3>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                  Case: <strong style={{ fontFamily: "monospace" }}>{deletingIncident.caseNumber || deletingIncident.title || `#${deletingIncident.id}`}</strong>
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
                disabled={isDeleting}
                onClick={() => setDeletingIncident(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mod-btn-primary"
                disabled={isDeleting}
                style={{ background: "#E32B50", borderColor: "#E32B50", color: "#fff" }}
                onClick={handleDeleteIncident}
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

export default IMList;
