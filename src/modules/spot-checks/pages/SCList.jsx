import React, { useState, useEffect, useCallback, useMemo } from "react";
import TableMultiSelectFilter from "../../../components/common/TableMultiSelectFilter/TableMultiSelectFilter";
import { useNavigate } from "react-router-dom";
import { spotCheckService } from "../../../services/spotCheckService";
import { getBuildings, getContractors } from "../../../services/authService";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import { showSuccess, showError, showDeleteConfirm, showDeleteSuccess } from "../../../components/common/Toast/Toast";
import Swal from "sweetalert2";
import "./SCDashboard.css";

// ── Contractor Logo Helpers ──
const getLogoUrl = (logoVal) => {
  if (!logoVal) return null;
  if (logoVal.startsWith("data:") || logoVal.startsWith("http://") || logoVal.startsWith("https://")) return logoVal;
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
  return `${baseUrl}/subcontractors/${logoVal}`;
};

const findContractorLogo = (contractorName, contractorsList = []) => {
  if (!contractorName || contractorName === "Unassigned" || contractorName === "—") return null;
  const match = (contractorsList || []).find((c) => {
    const cName = c.company_name || c.companyName || c.subContractorName || c.subcontractor_name || c.name || "";
    return (
      cName.toLowerCase().trim() === String(contractorName).toLowerCase().trim() ||
      cName.toLowerCase().includes(String(contractorName).toLowerCase().trim()) ||
      String(contractorName).toLowerCase().includes(cName.toLowerCase().trim())
    );
  });
  return match?.logo || match?.logo_url || match?.company_logo || match?.logoFile || null;
};

const getInitials = (n) => {
  if (!n) return "??";
  let clean = String(n).replace(/[^a-zA-Z0-9\s]/g, "").trim();
  const words = clean.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return "??";
  if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
  return (words[0][0] + (words[1] ? words[1][0] : "")).toUpperCase();
};

const getAvatarColor = (name) => {
  const colors = ["#0284C7", "#0D9488", "#D97706", "#7C3AED", "#DB2777", "#4F46E5"];
  let hash = 0;
  for (let i = 0; i < (name || "").length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

const ContractorBadge = ({ name, contractorsList, size = 24 }) => {
  const [imgError, setImgError] = useState(false);
  if (!name || name === "-") return <span style={{ color: "var(--text-muted)" }}>—</span>;
  const rawLogo = findContractorLogo(name, contractorsList);
  const logoUrl = getLogoUrl(rawLogo);
  const color = getAvatarColor(name);
  const initials = getInitials(name);
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 8, maxWidth: 180 }}>
      {logoUrl && !imgError ? (
        <div style={{
          width: size, height: size, borderRadius: 5, flexShrink: 0,
          background: "#ffffff", border: "1px solid var(--border-color)",
          display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: 2
        }}>
          <img
            src={logoUrl}
            alt={name}
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
            onError={() => setImgError(true)}
          />
        </div>
      ) : (
        <div style={{
          width: size, height: size, borderRadius: 5, flexShrink: 0,
          background: `${color}22`, color: color, border: `1px solid ${color}44`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: Math.max(9, Math.floor(size * 0.42)), fontWeight: 700, letterSpacing: "0.3px"
        }}>
          {initials}
        </div>
      )}
      <span style={{
        fontWeight: 500, color: "var(--text-main)", whiteSpace: "nowrap",
        overflow: "hidden", textOverflow: "ellipsis", fontSize: "0.78rem"
      }} title={name}>{name}</span>
    </div>
  );
};

export default function SCList() {
  const navigate = useNavigate();
  const [spotChecks, setSpotChecks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const savedFilters = useMemo(() => {
    try {
      const raw = sessionStorage.getItem("sc_list_filters");
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.error("Error reading saved SC list filters", err);
    }
    return null;
  }, []);

  const [filter, setFilter] = useState(() => ({
    q: savedFilters?.q || '',
    compliance: Array.isArray(savedFilters?.compliance) ? savedFilters.compliance : (savedFilters?.compliance ? [savedFilters.compliance] : []),
    building: Array.isArray(savedFilters?.building) ? savedFilters.building : (savedFilters?.building ? [savedFilters.building] : []),
    company: Array.isArray(savedFilters?.company) ? savedFilters.company : (savedFilters?.company ? [savedFilters.company] : []),
    activity: Array.isArray(savedFilters?.activity) ? savedFilters.activity : [],
    location: Array.isArray(savedFilters?.location) ? savedFilters.location : [],
    inspector: Array.isArray(savedFilters?.inspector) ? savedFilters.inspector : []
  }));

  // Sync active filters to sessionStorage for seamless return navigation
  useEffect(() => {
    try {
      sessionStorage.setItem("sc_list_filters", JSON.stringify(filter));
    } catch (e) {}
  }, [filter]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  // Dropdown option lists
  const [buildingsList, setBuildingsList] = useState([]);
  const [contractorsList, setContractorsList] = useState([]);
  const [inspectorsList, setInspectorsList] = useState([]);

  // Load dropdown data once on mount
  useEffect(() => {
    const loadDropdowns = async () => {
      try {
        const [bRes, cRes, iRes] = await Promise.all([
          getBuildings(1, 1000),
          getContractors(1, 1000).catch(() => ({ data: [] })),
          spotCheckService.getSpotCheckInspectors().catch(() => [])
        ]);
        const rawB = bRes?.data?.rows || bRes?.data || bRes || [];
        setBuildingsList(Array.isArray(rawB) ? rawB : []);
        const rawC = cRes?.data?.rows || cRes?.data || cRes?.subContractors || cRes || [];
        let cList = Array.isArray(rawC) ? [...rawC] : [];
        const hasNne = cList.some(c => String(c.subContractorName || c.company_name || c.name || '').toUpperCase().includes('NNE'));
        if (!hasNne) cList.push({ id: 'NNE', subContractorName: 'NNE', name: 'NNE' });
        setContractorsList(cList);
        const rawI = Array.isArray(iRes) ? iRes : (iRes?.data || []);
        setInspectorsList(Array.isArray(rawI) ? rawI : []);
      } catch (err) {
        console.error('Failed to load filter dropdowns', err);
      }
    };
    loadDropdowns();
  }, []);

  const currentUser = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  }, []);

  const modCtx = React.useMemo(() => getModuleUserContext("spot-checks", currentUser), [currentUser]);
  const isContractor = modCtx.isContractor;
  const isDepartment = modCtx.isDepartment;
  const isAdmin = modCtx.isAdmin;
  const isObserver = modCtx.isObserver;
  const isReadOnly = isContractor || isObserver;
  const contractorId = modCtx.contractorId;

  const myContractor = React.useMemo(() => {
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

  const fetchSpotChecks = useCallback(async () => {
    setIsLoading(true);
    try {
      let activeContractor = undefined;
      if (isContractor) {
        activeContractor = myContractorName || undefined;
      } else if (Array.isArray(filter.company) && filter.company.length > 0) {
        activeContractor = filter.company.join(",");
      } else if (typeof filter.company === 'string' && filter.company.trim()) {
        activeContractor = filter.company.trim();
      }

      let activeBuilding = undefined;
      if (Array.isArray(filter.building) && filter.building.length > 0) {
        activeBuilding = filter.building.join(",");
      } else if (typeof filter.building === 'string' && filter.building.trim()) {
        activeBuilding = filter.building.trim();
      }

      let activeCompliance = undefined;
      if (Array.isArray(filter.compliance) && filter.compliance.length > 0) {
        activeCompliance = filter.compliance.join(",");
      } else if (typeof filter.compliance === 'string' && filter.compliance.trim()) {
        activeCompliance = filter.compliance.trim();
      }

      let activeInspector = undefined;
      if (Array.isArray(filter.inspector) && filter.inspector.length > 0) {
        activeInspector = filter.inspector.join(",");
      } else if (typeof filter.inspector === 'string' && filter.inspector.trim()) {
        activeInspector = filter.inspector.trim();
      }

      const data = await spotCheckService.getSpotChecks({
        page,
        limit,
        q: filter.q || undefined,
        compliance: activeCompliance,
        inspector: activeInspector,
        contractor: activeContractor,
        contractorId: isContractor ? (contractorId || undefined) : undefined,
        userRole: isContractor ? "CONTRACTOR" : (isDepartment ? "DEPARTMENT" : undefined),
        building: activeBuilding,
      });

      setSpotChecks(data.spotChecks || []);
      setTotalPages(data.totalPages || 1);
      setTotalRecords(data.total || 0);
    } catch (err) {
      console.error("Failed to load spot checks list", err);
      showError("Failed to load spot checks list");
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, filter, isContractor, isDepartment, contractorId, myContractorName]);

  useEffect(() => {
    fetchSpotChecks();
  }, [fetchSpotChecks]);

  useEffect(() => {
    const onSynced = () => fetchSpotChecks();
    window.addEventListener("beam-offline-sync-complete", onSynced);
    return () => window.removeEventListener("beam-offline-sync-complete", onSynced);
  }, [fetchSpotChecks]);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!isAdmin) {
      showError("Only Admins and Superadmins have permission to delete spot checks.");
      return;
    }

    const confirmRes = await showDeleteConfirm(`Are you sure you want to delete Spot Check #${id}? This action cannot be undone.`);
    if (confirmRes && confirmRes.isConfirmed) {
      try {
        setIsDeleting(true);
        await spotCheckService.deleteSpotCheck(id);
        showDeleteSuccess("Spot check deleted successfully");
        await fetchSpotChecks();
      } catch (err) {
        console.error("Failed to delete spot check:", err);
        showError(err?.response?.data?.message || "Failed to delete spot check.");
      } finally {
        setIsDeleting(false);
      }
    }
  };

  const handleDownloadPdf = async (r, e) => {
    e.stopPropagation();
    if (!r || downloadingId === r.id) return;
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
    setDownloadingId(r.id);
    try {
      await spotCheckService.downloadSpotCheckPdf(r.id, `${r.spotCheckRef || `SC-${r.id}`}_HSE_Spot_Check.pdf`, includeAttachments);
      showSuccess("PDF export downloaded successfully");
    } catch (err) {
      console.error('Failed to download spot check PDF:', err);
      showError("Failed to export PDF directly. Opening browser preview...");
      const pdfUrl = spotCheckService.getPdfUrl(r.id, includeAttachments);
      window.open(pdfUrl, '_blank');
    } finally {
      setDownloadingId(null);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    } catch {
      return dateStr;
    }
  };

  const uniqueActivities = useMemo(() => {
    const set = new Set();
    spotChecks.forEach(s => { if (s.activityName) set.add(s.activityName); });
    return Array.from(set).map(a => ({ label: a, value: a }));
  }, [spotChecks]);

  const uniqueLocations = useMemo(() => {
    const set = new Set();
    spotChecks.forEach(s => { if (s.location) set.add(s.location); });
    return Array.from(set).map(l => ({ label: l, value: l }));
  }, [spotChecks]);

  const uniqueInspectors = useMemo(() => {
    if (Array.isArray(inspectorsList) && inspectorsList.length > 0) {
      return inspectorsList.map(i =>
        typeof i === "string"
          ? { label: i, value: i }
          : { label: i.label || i.value || i.name, value: i.value || i.label || i.name }
      ).filter(i => i.label && i.value);
    }
    const set = new Set();
    spotChecks.forEach(s => {
      const name = s.inspectorName || s.createdByUserName;
      if (name) set.add(name);
    });
    return Array.from(set).map(i => ({ label: i, value: i }));
  }, [inspectorsList, spotChecks]);

  const buildingOptions = useMemo(() => {
    return buildingsList.map(b => ({
      label: b.building_name || b.name,
      value: b.building_name || b.name
    }));
  }, [buildingsList]);

  const contractorOptions = useMemo(() => {
    return contractorsList.map((c, i) => {
      const name = c.subContractorName || c.company_name || c.contractor_name || c.name || `Contractor ${c.id || i}`;
      return { label: name, value: name };
    });
  }, [contractorsList]);

  const complianceOptions = [
    { label: "Compliant (PASS)", value: "Yes" },
    { label: "Non-Compliant (FAIL)", value: "No" }
  ];

  const displayedSpotChecks = useMemo(() => {
    return spotChecks.filter(r => {
      if (filter.q) {
        const str = `${r.spotCheckRef || ''} ${r.activityName || ''} ${r.location || ''} ${r.buildingName || ''} ${r.companyInvolved || ''} ${r.inspectorName || ''} ${r.createdByUserName || ''}`.toLowerCase();
        if (!str.includes(filter.q.toLowerCase())) return false;
      }
      if (Array.isArray(filter.compliance) && filter.compliance.length > 0) {
        const isComp = r.chk3_2 === 'Yes' ? 'Yes' : (r.chk3_2 === 'No' ? 'No' : 'Pending');
        if (!filter.compliance.includes(isComp) && !filter.compliance.includes(r.chk3_2)) return false;
      }
      if (Array.isArray(filter.building) && filter.building.length > 0) {
        const b = r.buildingName || '';
        if (!filter.building.includes(b)) return false;
      }
      if (Array.isArray(filter.company) && filter.company.length > 0) {
        const comp = r.companyInvolved || '';
        if (!filter.company.some(c => comp.toLowerCase().includes(c.toLowerCase()))) return false;
      }
      if (Array.isArray(filter.activity) && filter.activity.length > 0) {
        if (!filter.activity.includes(r.activityName)) return false;
      }
      if (Array.isArray(filter.location) && filter.location.length > 0) {
        if (!filter.location.includes(r.location)) return false;
      }
      if (Array.isArray(filter.inspector) && filter.inspector.length > 0) {
        const insp = r.inspectorName || r.createdByUserName || '';
        if (!filter.inspector.includes(insp)) return false;
      }
      return true;
    });
  }, [spotChecks, filter]);

  return (
    <div className="sc-dashboard-container">
      <div className="dash-hero">
        <div className="dash-hero-l">
          <div>
            <h1>Spot Checks List</h1>
            <p>View all spot checks, compliance results, and PTW verifications</p>
          </div>
        </div>
        <div>
          {!isReadOnly && (
            <button className="mod-btn-primary" onClick={() => navigate('/spot-checks/create')}>+ New Spot Check</button>
          )}
        </div>
      </div>

      <div className="panel dash-tablecard">
        <div className="dd-filters" style={{ flexWrap: 'wrap', gap: '8px' }}>
          {/* Text search */}
          <input
            className="df-input"
            style={{ flex: '1 1 260px', minWidth: 200 }}
            placeholder="Search Reference, Activity, Inspector..."
            value={filter.q}
            onChange={e => {
              setFilter({ ...filter, q: e.target.value });
              setPage(1);
            }}
          />

          {/* Building dropdown */}
          <select
            className="df-input"
            style={{ flex: '0 1 200px', minWidth: 160 }}
            value={Array.isArray(filter.building) ? (filter.building[0] || "") : filter.building}
            onChange={e => {
              setFilter(prev => ({ ...prev, building: e.target.value ? [e.target.value] : [] }));
              setPage(1);
            }}
          >
            <option value="">All Buildings</option>
            {buildingsList.map(b => (
              <option key={b.build_id || b.id} value={b.building_name || b.name}>
                {b.building_name || b.name}
              </option>
            ))}
          </select>

          {/* Company / Contractor dropdown */}
          {!isContractor ? (
            <select
              className="df-input"
              style={{ flex: '0 1 200px', minWidth: 160 }}
              value={Array.isArray(filter.company) ? (filter.company[0] || "") : filter.company}
              onChange={e => {
                setFilter(prev => ({ ...prev, company: e.target.value ? [e.target.value] : [] }));
                setPage(1);
              }}
            >
              <option value="">All Companies</option>
              {contractorsList.map((c, i) => {
                const name = c.subContractorName || c.company_name || c.contractor_name || c.name || `Contractor ${c.id || i}`;
                return <option key={c.id || i} value={name}>{name}</option>;
              })}
            </select>
          ) : (
            <div
              className="df-input"
              style={{ flex: '0 1 200px', minWidth: 160, display: 'flex', alignItems: 'center', background: 'var(--bg-muted, #f8fafc)', color: 'var(--text-main, #334155)', fontWeight: 600, fontSize: '13px', padding: '0 10px', borderRadius: 6, border: '1px solid var(--border-color, #e2e8f0)' }}
            >
              {myContractorName || 'My Contractor'}
            </div>
          )}

          {/* Compliance dropdown */}
          <select
            className="df-input"
            style={{ flex: '0 1 180px', minWidth: 150 }}
            value={Array.isArray(filter.compliance) ? (filter.compliance[0] || "") : filter.compliance}
            onChange={e => {
              setFilter(prev => ({ ...prev, compliance: e.target.value ? [e.target.value] : [] }));
              setPage(1);
            }}
          >
            <option value="">All Compliance</option>
            <option value="Yes">Compliant (PASS)</option>
            <option value="No">Non-Compliant (FAIL)</option>
          </select>

          {/* Clear all filters */}
          {(filter.q || (Array.isArray(filter.building) && filter.building.length > 0) || (Array.isArray(filter.company) && filter.company.length > 0) || (Array.isArray(filter.compliance) && filter.compliance.length > 0) || (Array.isArray(filter.activity) && filter.activity.length > 0) || (Array.isArray(filter.location) && filter.location.length > 0) || (Array.isArray(filter.inspector) && filter.inspector.length > 0)) && (
            <button
              type="button"
              style={{
                flex: '0 0 auto',
                padding: '0 14px',
                height: '36px',
                border: '1px solid var(--border-color, #e2e8f0)',
                borderRadius: '6px',
                background: 'transparent',
                color: 'var(--text-muted, #64748b)',
                cursor: 'pointer',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                whiteSpace: 'nowrap'
              }}
              onClick={() => {
                setFilter({ q: '', compliance: [], building: [], company: [], activity: [], location: [], inspector: [] });
                setPage(1);
                try { sessionStorage.removeItem("sc_list_filters"); } catch (e) {}
              }}
            >
              <i className="ti ti-x" style={{ fontSize: 13 }}></i> Clear
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Activity / Task</th>
                <th>Building / Level</th>
                <th>Location</th>
                <th>Company Involved</th>
                <th>Inspector</th>
                <th>Date</th>
                <th style={{ minWidth: 140, width: 140, position: "sticky", right: 120, zIndex: 20, background: "var(--bg-card, #fff)", borderLeft: "1px solid var(--border-color)", boxShadow: "-4px 0 12px rgba(0,0,0,0.02)" }}>Compliance</th>
                <th style={{ minWidth: 120, width: 120, textAlign: "center", position: "sticky", right: 0, zIndex: 21, background: "var(--bg-card, #fff)", borderLeft: "1px solid var(--border-color)" }}>Actions</th>
              </tr>
              <tr style={{ background: "var(--bg-card, #fff)" }}>
                <th></th>
                <th></th>
                <th>
                  <TableMultiSelectFilter
                    options={buildingOptions}
                    selected={Array.isArray(filter.building) ? filter.building : (filter.building ? [filter.building] : [])}
                    onChange={vals => { setFilter(prev => ({ ...prev, building: vals })); setPage(1); }}
                    placeholder="All"
                  />
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={uniqueLocations}
                    selected={Array.isArray(filter.location) ? filter.location : []}
                    onChange={vals => { setFilter(prev => ({ ...prev, location: vals })); setPage(1); }}
                    placeholder="All"
                  />
                </th>
                <th>
                  {isContractor ? (
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted)" }}>{myContractorName || "Contractor"}</span>
                  ) : (
                    <TableMultiSelectFilter
                      options={contractorOptions}
                      selected={Array.isArray(filter.company) ? filter.company : (filter.company ? [filter.company] : [])}
                      onChange={vals => { setFilter(prev => ({ ...prev, company: vals })); setPage(1); }}
                      placeholder="All"
                    />
                  )}
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={uniqueInspectors}
                    selected={Array.isArray(filter.inspector) ? filter.inspector : (filter.inspector ? [filter.inspector] : [])}
                    onChange={vals => { setFilter(prev => ({ ...prev, inspector: vals })); setPage(1); }}
                    placeholder="All"
                  />
                </th>
                <th></th>
                <th style={{ minWidth: 140, width: 140, position: "sticky", right: 120, zIndex: 20, background: "var(--bg-card, #fff)", borderLeft: "1px solid var(--border-color)", boxShadow: "-4px 0 12px rgba(0,0,0,0.02)" }}>
                  <TableMultiSelectFilter
                    options={complianceOptions}
                    selected={Array.isArray(filter.compliance) ? filter.compliance : (filter.compliance ? [filter.compliance] : [])}
                    onChange={vals => { setFilter(prev => ({ ...prev, compliance: vals })); setPage(1); }}
                    placeholder="All"
                    align="right"
                  />
                </th>
                <th style={{ minWidth: 120, width: 120, textAlign: "center", position: "sticky", right: 0, zIndex: 21, background: "var(--bg-card, #fff)", borderLeft: "1px solid var(--border-color)" }}>
                  {(filter.q || (Array.isArray(filter.compliance) && filter.compliance.length > 0) || (Array.isArray(filter.building) && filter.building.length > 0) || (Array.isArray(filter.company) && filter.company.length > 0) || (Array.isArray(filter.location) && filter.location.length > 0) || (Array.isArray(filter.inspector) && filter.inspector.length > 0)) && (
                    <button
                      type="button"
                      className="mod-btn-outline"
                      style={{ padding: "2px 8px", fontSize: "11px", height: "24px" }}
                      title="Clear all filters"
                      onClick={() => {
                        setFilter({ q: '', compliance: [], building: [], company: [], activity: [], location: [], inspector: [] });
                        setPage(1);
                        try { sessionStorage.removeItem("sc_list_filters"); } catch (e) {}
                      }}
                    >
                      Reset
                    </button>
                  )}
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    <i className="ti ti-loader ti-spin" style={{ marginRight: 8 }}></i> Loading spot checks...
                  </td>
                </tr>
              ) : displayedSpotChecks.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No spot checks found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                displayedSpotChecks.map((r) => {
                  const isCompliant = r.chk3_2 === 'Yes';
                  const displayId = r.spotCheckRef || `SC-${r.id}`;
                  const locationText = r.location || "-";

                  return (
                    <tr key={r.id} onClick={() => navigate(`/spot-checks/${r.id}`)} style={{ cursor: 'pointer' }}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                          <span style={{ 
                            background: isCompliant ? '#22c55e' : (r.chk3_2 === 'No' ? '#ef4444' : '#f59e0b'), 
                            width: '10px', 
                            height: '10px', 
                            minWidth: '10px',
                            minHeight: '10px',
                            maxWidth: '10px',
                            maxHeight: '10px',
                            flexShrink: 0,
                            borderRadius: '50%', 
                            marginRight: '8px',
                            display: 'inline-block'
                          }}></span>
                          <span style={{ color: '#0ea5e9', fontWeight: 600, whiteSpace: 'nowrap' }}>{displayId}</span>
                          {r.status === 'DRAFT' && (
                            <span style={{ marginLeft: 6, fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: 'rgba(217, 119, 6, 0.14)', color: '#b45309', border: '1px solid rgba(217, 119, 6, 0.35)' }}>DRAFT</span>
                          )}
                        </div>
                      </td>
                      <td><b>{r.activityName || "HSE Inspection"}</b></td>
                      <td>{r.buildingName ? `${r.buildingName} ${r.floorLevel ? `(${r.floorLevel})` : ''}` : (r.floorLevel || "-")}</td>
                      <td style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={locationText}>
                        {locationText}
                      </td>
                      <td style={{ maxWidth: 200 }}>
                        <ContractorBadge name={r.companyInvolved || "-"} contractorsList={contractorsList} size={24} />
                        {r.subContractor && (
                          <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                            Sub: {r.subContractor}
                          </div>
                        )}
                      </td>
                      <td>{r.inspectorName || r.createdByUserName || "-"}</td>
                      <td>{formatDate(r.date || r.createdTime)}</td>
                      <td
                        style={{
                          position: "sticky",
                          right: 120,
                          zIndex: 2,
                          background: "var(--bg-card, #fff)",
                          borderLeft: "1px solid var(--border-color)",
                          boxShadow: "-4px 0 12px rgba(0,0,0,0.02)",
                          whiteSpace: "nowrap",
                          minWidth: 140,
                          width: 140
                        }}
                      >
                        <span className={`badge ${isCompliant ? 'badge-success' : 'badge-danger'}`} style={{
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: 500,
                          backgroundColor: isCompliant ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          color: isCompliant ? '#16a34a' : '#ef4444'
                        }}>
                          {isCompliant ? 'Compliant' : (r.chk3_2 === 'No' ? 'Non-Compliant' : 'Pending')}
                        </span>
                        {r.safetyIssueRef && (
                          <div style={{ marginTop: '3px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {String(r.safetyIssueRef)
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .map((ref) => (
                                <span
                                  key={ref}
                                  style={{
                                    fontSize: '11px',
                                    color: '#b91c1c',
                                    background: 'rgba(239, 68, 68, 0.08)',
                                    padding: '1px 5px',
                                    borderRadius: '3px',
                                    fontWeight: 600,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    cursor: 'pointer'
                                  }}
                                  title={`View Safety Observation ${ref}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/safety-observations/details/${ref}`);
                                  }}
                                >
                                  <i className="ti ti-eye" style={{ fontSize: '10px' }}></i> {ref}
                                </span>
                              ))}
                          </div>
                        )}
                      </td>
                      <td
                        style={{
                          position: "sticky",
                          right: 0,
                          zIndex: 3,
                          background: "var(--bg-card, #fff)",
                          borderLeft: "1px solid var(--border-color)",
                          textAlign: "center",
                          whiteSpace: "nowrap",
                          minWidth: 120,
                          width: 120
                        }}
                        onClick={e => e.stopPropagation()}
                      >
                        {/* View Button */}
                        <button
                          type="button"
                          style={{
                            border: "1px solid rgba(99, 102, 241, 0.3)",
                            color: "#6366f1",
                            background: "rgba(99, 102, 241, 0.06)",
                            width: "32px",
                            height: "32px",
                            borderRadius: "6px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            padding: 0,
                            fontSize: "15px",
                            marginRight: "6px",
                            transition: "all 0.15s ease-in-out"
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#6366f1";
                            e.currentTarget.style.color = "#ffffff";
                            e.currentTarget.style.borderColor = "#6366f1";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "rgba(99, 102, 241, 0.06)";
                            e.currentTarget.style.color = "#6366f1";
                            e.currentTarget.style.borderColor = "rgba(99, 102, 241, 0.3)";
                          }}
                          title="View Spot Check"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/spot-checks/${r.id}`);
                          }}
                        >
                          <i className="ti ti-eye"></i>
                        </button>
                        {/* Download PDF Button */}
                        <button
                          type="button"
                          className="mod-btn-icon"
                          style={{
                            border: "1px solid rgba(14, 165, 233, 0.3)",
                            color: "#0ea5e9",
                            background: "rgba(14, 165, 233, 0.06)",
                            width: "32px",
                            height: "32px",
                            borderRadius: "6px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            padding: 0,
                            fontSize: "15px",
                            marginRight: isAdmin && !isReadOnly ? "6px" : "0",
                            transition: "all 0.15s ease-in-out"
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#0ea5e9";
                            e.currentTarget.style.color = "#ffffff";
                            e.currentTarget.style.borderColor = "#0ea5e9";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "rgba(14, 165, 233, 0.06)";
                            e.currentTarget.style.color = "#0ea5e9";
                            e.currentTarget.style.borderColor = "rgba(14, 165, 233, 0.3)";
                          }}
                          title={downloadingId === r.id ? "Downloading PDF..." : "Download PDF"}
                          onClick={(e) => handleDownloadPdf(r, e)}
                          disabled={downloadingId === r.id}
                        >
                          <i className={downloadingId === r.id ? "ti ti-loader ti-spin" : "ti ti-download"}></i>
                        </button>
                        {isAdmin && !isReadOnly && (
                          <button
                            type="button"
                            className="mod-btn-icon-danger"
                            style={{
                              border: "1px solid rgba(239, 68, 68, 0.3)",
                              color: "#ef4444",
                              background: "rgba(239, 68, 68, 0.06)",
                              width: "32px",
                              height: "32px",
                              borderRadius: "6px",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                              padding: 0,
                              fontSize: "15px",
                              transition: "all 0.15s ease-in-out"
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = "#ef4444";
                              e.currentTarget.style.color = "#ffffff";
                              e.currentTarget.style.borderColor = "#ef4444";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = "rgba(239, 68, 68, 0.06)";
                              e.currentTarget.style.color = "#ef4444";
                              e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.3)";
                            }}
                            title="Delete spot check"
                            onClick={(e) => handleDelete(e, r.id)}
                            disabled={isDeleting}
                          >
                            <i className="ti ti-trash"></i>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination Bar ── */}
        {!isLoading && totalRecords > 0 && (
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "16px 20px",
            borderTop: "1px solid var(--border-color, #e2e8f0)",
            flexWrap: "wrap",
            gap: "12px"
          }}>
            <div style={{ fontSize: "13px", color: "var(--text-muted, #64748b)" }}>
              Showing {Math.min((page - 1) * limit + 1, totalRecords)} to {Math.min(page * limit, totalRecords)} of {totalRecords} spot checks
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <select
                className="df-input"
                style={{ width: "auto", padding: "4px 8px", fontSize: "13px" }}
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>

              <button
                type="button"
                className="mod-btn-outline"
                style={{ padding: "4px 12px", fontSize: "13px", height: "32px" }}
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                ← Prev
              </button>

              <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-main, #334155)" }}>
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                className="mod-btn-outline"
                style={{ padding: "4px 12px", fontSize: "13px", height: "32px" }}
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
