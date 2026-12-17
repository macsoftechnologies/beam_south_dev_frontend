import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SAFETY_CATEGORIES, SO_RISK_LEVELS, SO_STATUSES } from "../data/observations";
import observationService from "../../../services/observationService";
import { getBuildings, getContractors } from "../../../services/authService";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import { generateObservationStatsPdf } from "../utils/observationStatsPdfGenerator";
import TableMultiSelectFilter from "../../../components/common/TableMultiSelectFilter/TableMultiSelectFilter";
import "./SODashboard.css";

// ── Icons ──
const Icons = {
  eye: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/></svg>,
  calendar: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>,
  activity: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>,
  layers: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>,
  target: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  clock: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  up: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/></svg>,
  down: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/></svg>,
  download: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
};

// ── Date Range Bounds Helper ──
const getDateRangeBounds = (rangeKey) => {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  if (rangeKey === 'week') {
    const diff = (today.getDay() === 0 ? -6 : 1) - today.getDay();
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    return { startDate: monday.toISOString().split('T')[0], endDate: todayStr };
  }
  if (rangeKey === '30d') { const d = new Date(Date.now() - 30 * 864e5); return { startDate: d.toISOString().split('T')[0], endDate: todayStr }; }
  if (rangeKey === '90d') { const d = new Date(Date.now() - 90 * 864e5); return { startDate: d.toISOString().split('T')[0], endDate: todayStr }; }
  if (rangeKey === 'year') { return { startDate: `${today.getFullYear()}-01-01`, endDate: todayStr }; }
  if (rangeKey === '13m') { const d = new Date(Date.now() - 395 * 864e5); return { startDate: d.toISOString().split('T')[0], endDate: todayStr }; }
  return { startDate: '', endDate: '' };
};

// ── Helpers ──
const formatDateStr = (dateVal) => {
  if (!dateVal) return "—";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) {
      const str = String(dateVal).trim();
      return str.includes("T") ? str.split("T")[0] : str.slice(0, 10);
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  } catch (e) {
    return String(dateVal).split("T")[0] || "—";
  }
};

const parseDate = (str) => {
  if (!str) return new Date();
  const parts = String(str).split(', ');
  if (parts.length < 2) return new Date(str);
  const [day, month, year] = parts[0].split(' ');
  const months = { Jan:0, Feb:1, Mar:2, Apr:3, May:4, Jun:5, Jul:6, Aug:7, Sep:8, Oct:9, Nov:10, Dec:11 };
  return new Date(year, months[month] || 0, day);
};

const diffDays = (d1, d2) => Math.floor((d1 - d2) / (1000 * 60 * 60 * 24));
const pctChange = (cur, prev) => (prev === 0 && cur === 0) ? null : (prev > 0 ? Math.round((cur - prev) / prev * 100) : (cur > 0 ? 100 : 0));

const TrendPill = ({ pct, goodIsDown = false }) => {
  if (pct === null || pct === undefined) return <span className="trend flat"><Icons.activity /> --</span>;
  if (pct === 0) return <span className="trend flat"><Icons.activity /> 0%</span>;
  const isDown = pct < 0;
  const good = goodIsDown ? isDown : !isDown;
  const cls = (isDown ? 'down-' : 'up-') + (good ? 'good' : 'bad');
  return (
    <span className={`trend ${cls}`}>
      <span style={{width: 14, height: 14}}>{isDown ? <Icons.down /> : <Icons.up />}</span>
      {pct > 0 ? '+' : ''}{pct}%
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

const StatCard = ({ label, value, sub, foot, accent = "#131E40", valColor, icon }) => {
  const Icon = Icons[icon];
  return (
    <div className="stat" style={{ '--stat-accent': accent, '--stat-icon-bg': `${accent}1A`, '--stat-value-col': valColor || 'var(--text-main)' }}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className="stat-icon">{Icon && <Icon />}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
      {foot && <div className="stat-foot">{foot}</div>}
    </div>
  );
};

// ── Data Processing ──
const processSOData = (data) => {
  const now = new Date();
  
  let thisWeek = 0, lastWeek = 0, thisMonth = 0, lastMonth = 0;
  const contractorMap = {};
  const catMap = {};
  const riskMap = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  let safe = 0, unsafe = 0, needsAttentionOpen = 0, needsAttentionClosed = 0;
  const weeklyCounts = [0, 0, 0, 0, 0, 0, 0, 0];

  (data || []).forEach(obs => {
    const dateStr = obs.date || obs.createdTime || obs.incidentDate;
    const d = parseDate(dateStr);
    const days = diffDays(now, d);
    
    if (days >= 0 && days < 7) thisWeek++;
    if (days >= 7 && days < 14) lastWeek++;
    if (days >= 0 && days < 30) thisMonth++;
    if (days >= 30 && days < 60) lastMonth++;
    
    const wIdx = Math.floor(days / 7);
    if (wIdx >= 0 && wIdx < 8) weeklyCounts[7 - wIdx]++;

    const isPositive = obs.obsType === "Positive" || obs.observationType === "POSITIVE";
    if (isPositive) safe++;
    else {
      unsafe++;
      if (String(obs.status || "").toUpperCase() === "CLOSED") needsAttentionClosed++;
      else needsAttentionOpen++;
    }

    const contractorName = obs.contractor || obs.assignedContractorName || 'Unassigned';
    if (!contractorMap[contractorName]) contractorMap[contractorName] = { id: contractorName, thisWeek: 0, lastWeek: 0, total: 0 };
    contractorMap[contractorName].total++;
    if (days >= 0 && days < 7) contractorMap[contractorName].thisWeek++;
    if (days >= 7 && days < 14) contractorMap[contractorName].lastWeek++;

    const catName = obs.category || obs.safetyCategory || 'General';
    catMap[catName] = (catMap[catName] || { total: 0, safe: 0, unsafe: 0, unsafeOpen: 0, unsafeClosed: 0 });
    catMap[catName].total++;
    if (isPositive) catMap[catName].safe++;
    else {
      catMap[catName].unsafe++;
      if (String(obs.status || "").toUpperCase() === "CLOSED") catMap[catName].unsafeClosed++;
      else catMap[catName].unsafeOpen++;
    }
    
    const rawRisk = String(obs.riskLevel || obs.risk || obs.severity || obs.actualSeverity || '').toUpperCase().trim();
    let rLevel = 'Low';
    if (rawRisk.includes('CRIT') || rawRisk === 'VERY HIGH') rLevel = 'Critical';
    else if (rawRisk === 'HIGH') rLevel = 'High';
    else if (rawRisk === 'MEDIUM' || rawRisk === 'MODERATE') rLevel = 'Medium';
    else if (rawRisk === 'LOW' || rawRisk === 'VERY LOW') rLevel = 'Low';
    else if (obs.riskLevel) rLevel = 'Medium';
    riskMap[rLevel] = (riskMap[rLevel] || 0) + 1;
  });

  const weeklyTrend = weeklyCounts.map((c, i) => ({ label: i === 7 ? 'This wk' : `Wk ${8-i}`, count: c }));
  const weeklyAvg = weeklyCounts.reduce((a, b) => a + b, 0) / 8;
  
  const contractorKPIs = Object.values(contractorMap).map(c => {
    c.target = 5;
    c.weeklyAvg = c.total / 8;
    return c;
  }).sort((a, b) => b.thisWeek - a.thisWeek);

  const categories = Object.keys(catMap).map(k => ({ name: k, count: catMap[k].total, safe: catMap[k].safe, unsafe: catMap[k].unsafe, unsafeOpen: catMap[k].unsafeOpen, unsafeClosed: catMap[k].unsafeClosed })).sort((a, b) => b.count - a.count);
  const severity = [
    { level: 'Critical', count: riskMap['Critical'] || 0, color: '#8F1B32' },
    { level: 'High', count: riskMap['High'] || 0, color: '#E32B50' },
    { level: 'Medium', count: riskMap['Medium'] || 0, color: '#C07D10' },
    { level: 'Low', count: riskMap['Low'] || 0, color: '#7BBE97' },
  ];
  const total = (data || []).length;
  const meetingKPI = contractorKPIs.filter(c => c.thisWeek >= c.target).length;
  const kpiCompliance = contractorKPIs.length > 0 ? Math.round((meetingKPI / contractorKPIs.length) * 100) : 0;

  const bodyParts = [
    { part: 'R. Hand', count: 0 }, { part: 'L. Forearm', count: 0 },
    { part: 'Lower Back', count: 0 }, { part: 'R. Foot', count: 0 },
    { part: 'Head', count: 0 }
  ];

  return {
    total, thisWeek, lastWeek, thisMonth, lastMonth, weeklyAvg,
    kpiCompliance, meetingKPI, totalContractors: contractorKPIs.length,
    contractorKPIs, categories, weeklyTrend, safe, unsafe, needsAttentionOpen, needsAttentionClosed, severity, bodyParts
  };
};

const MultiSelectFilter = ({
  options = [],
  selected = [],
  onChange,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  showLogos = false,
  contractorsList = []
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase().trim();
    return options.filter(opt => String(opt.label || opt.value || opt).toLowerCase().includes(q));
  }, [options, search]);

  const toggleOption = (val) => {
    if (selected.includes(val)) {
      onChange(selected.filter(v => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const handleSelectAll = () => {
    if (filteredOptions.length === 0) return;
    const allFilteredVals = filteredOptions.map(o => o.value);
    const areAllSelected = allFilteredVals.every(v => selected.includes(v));
    if (areAllSelected) {
      onChange(selected.filter(v => !allFilteredVals.includes(v)));
    } else {
      const newSel = Array.from(new Set([...selected, ...allFilteredVals]));
      onChange(newSel);
    }
  };

  const handleClear = (e) => {
    e?.stopPropagation?.();
    onChange([]);
  };

  const triggerLabel = useMemo(() => {
    if (selected.length === 0) return placeholder;
    if (selected.length === 1) return selected[0];
    return `${selected.length} Selected`;
  }, [selected, placeholder]);

  return (
    <div ref={dropdownRef} className="so-multi-select-container">
      <button
        type="button"
        className={`so-multi-select-trigger ${selected.length > 0 ? "active" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        title={selected.length > 0 ? selected.join(", ") : placeholder}
      >
        <span className="so-multi-select-text">
          {triggerLabel}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          {selected.length > 0 && (
            <span
              className="so-multi-select-clear"
              onClick={handleClear}
              title="Clear selection"
            >
              &times;
            </span>
          )}
          <svg
            className={`so-multi-select-chevron ${isOpen ? "open" : ""}`}
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div className="so-multi-select-menu">
          <div className="so-multi-select-search-box">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="so-multi-select-search-input"
              placeholder={searchPlaceholder}
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
            />
            {search && (
              <span className="so-multi-select-search-clear" onClick={() => setSearch("")}>&times;</span>
            )}
          </div>

          <div className="so-multi-select-actions">
            <button
              type="button"
              className="so-multi-select-action-btn"
              onClick={handleSelectAll}
            >
              {filteredOptions.length > 0 && filteredOptions.every(o => selected.includes(o.value))
                ? "Deselect All"
                : "Select All"}
            </button>
            {selected.length > 0 && (
              <button
                type="button"
                className="so-multi-select-action-btn danger"
                onClick={handleClear}
              >
                Clear ({selected.length})
              </button>
            )}
          </div>

          <div className="so-multi-select-list">
            {filteredOptions.length === 0 ? (
              <div className="so-multi-select-empty">No options found</div>
            ) : (
              filteredOptions.map(opt => {
                const isChecked = selected.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    className={`so-multi-select-item ${isChecked ? "selected" : ""}`}
                    onClick={() => toggleOption(opt.value)}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      className="so-multi-select-checkbox"
                    />
                    {showLogos && (
                      <ContractorLogo
                        logoVal={opt.logo || findContractorLogo(opt.value, contractorsList)}
                        name={opt.label}
                        size={20}
                      />
                    )}
                    <span className="so-multi-select-item-label" title={opt.label}>
                      {opt.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const DASHBOARD_FILTERS_KEY = "so_dashboard_filters";

const getSavedDashboardFilters = () => {
  try {
    const raw = sessionStorage.getItem(DASHBOARD_FILTERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading saved dashboard filters", err);
  }
  return null;
};

export default function SODashboard() {
  const navigate = useNavigate();
  const savedFilters = useMemo(() => getSavedDashboardFilters(), []);

  const [filter, setFilter] = useState(() => {
    const sf = savedFilters?.filter || {};
    return {
      q: sf.q || '',
      site: Array.isArray(sf.site) ? sf.site : (sf.site ? [sf.site] : []),
      contractor: Array.isArray(sf.contractor) ? sf.contractor : (sf.contractor ? [sf.contractor] : []),
      category: Array.isArray(sf.category) ? sf.category : (sf.category ? [sf.category] : []),
      type: Array.isArray(sf.type) ? sf.type : (sf.type ? [sf.type] : []),
      status: Array.isArray(sf.status) ? sf.status : (sf.status ? [sf.status] : [])
    };
  });

  // Filter States
  const [selectedBuildings, setSelectedBuildings] = useState(() => Array.isArray(savedFilters?.selectedBuildings) ? savedFilters.selectedBuildings : []);
  const [selectedContractors, setSelectedContractors] = useState(() => Array.isArray(savedFilters?.selectedContractors) ? savedFilters.selectedContractors : []);
  const [selectedRange, setSelectedRange] = useState(() => savedFilters?.selectedRange || '13m');
  const [startDate, setStartDate] = useState(() => savedFilters?.startDate || getDateRangeBounds(savedFilters?.selectedRange || '13m').startDate);
  const [endDate, setEndDate] = useState(() => savedFilters?.endDate || getDateRangeBounds(savedFilters?.selectedRange || '13m').endDate);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Sync active filters to sessionStorage for seamless return navigation
  useEffect(() => {
    const toSave = {
      selectedBuildings,
      selectedContractors,
      selectedRange,
      startDate,
      endDate,
      filter
    };
    try {
      sessionStorage.setItem(DASHBOARD_FILTERS_KEY, JSON.stringify(toSave));
    } catch (err) {
      console.error("Error saving dashboard filters", err);
    }
  }, [selectedBuildings, selectedContractors, selectedRange, startDate, endDate, filter]);

  const handleResetFilters = () => {
    const bounds = getDateRangeBounds('13m');
    setSelectedBuildings([]);
    setSelectedContractors([]);
    setSelectedRange('13m');
    setStartDate(bounds.startDate);
    setEndDate(bounds.endDate);
    setFilter({ q: '', site: [], contractor: [], category: [], type: [], status: [] });
    try {
      sessionStorage.removeItem(DASHBOARD_FILTERS_KEY);
    } catch (err) {}
  };

  const handleRangeChange = (range) => {
    setSelectedRange(range);
    if (range !== 'custom') {
      const bounds = getDateRangeBounds(range);
      setStartDate(bounds.startDate);
      setEndDate(bounds.endDate);
    }
  };
  const handleStartDateChange = (val) => { setStartDate(val); setSelectedRange('custom'); };
  const handleEndDateChange = (val) => { setEndDate(val); setSelectedRange('custom'); };

  // Master Dropdowns Data
  const [buildingsList, setBuildingsList] = useState([]);
  const [contractorsList, setContractorsList] = useState([]);

  const buildingOptions = useMemo(() => {
    const names = new Set();
    (buildingsList || []).forEach((b, idx) => {
      const bName = b?.name || b?.buildingName || b?.building_name || (typeof b === 'string' ? b : `Building #${idx+1}`);
      if (bName && String(bName).trim()) {
        names.add(String(bName).trim());
      }
    });
    return Array.from(names).sort().map(name => ({ label: name, value: name }));
  }, [buildingsList]);

  const contractorOptions = useMemo(() => {
    const map = new Map();
    (contractorsList || []).forEach((c, idx) => {
      const cName = c?.company_name || c?.companyName || c?.subContractorName || c?.subcontractor_name || c?.name || (typeof c === 'string' ? c : `Contractor #${idx+1}`);
      const trimmed = String(cName || '').trim();
      if (trimmed && !map.has(trimmed)) {
        map.set(trimmed, {
          label: trimmed,
          value: trimmed,
          logo: c?.logo || c?.logo_url || c?.company_logo || c?.logoFile || null
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [contractorsList]);

  // Live Data States
  const [serverStats, setServerStats] = useState(null);
  const [observationsList, setObservationsList] = useState([]);
  const [loading, setLoading] = useState(true);

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const modCtx = useMemo(() => getModuleUserContext("safety-observations", currentUser), [currentUser]);
  const isContractor = modCtx.isContractor;
  const isDepartment = modCtx.isDepartment;
  const isAdmin = modCtx.isAdmin;
  const isObserver = modCtx.isObserver;
  const isReadOnly = isObserver;
  const contractorId = modCtx.contractorId;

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

  // Fetch Master Selector Data (Buildings & Contractors)
  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const [bRes, cRes] = await Promise.all([
          getBuildings(1, 1000),
          getContractors(1, 1000)
        ]);
        const rawB = bRes?.data?.rows || bRes?.data || bRes || [];
        setBuildingsList(Array.isArray(rawB) ? rawB : []);

        const rawC = cRes?.data?.rows || cRes?.data || cRes?.subContractors || cRes || [];
        setContractorsList(Array.isArray(rawC) ? rawC : []);
      } catch (err) {
        console.error("Failed to load master dropdowns for SO Dashboard:", err);
      }
    };
    fetchMasterData();
  }, []);

  // Fetch Stats API + List API in Parallel
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const params = {};
        if (isContractor) {
          params.userRole = "CONTRACTOR";
          if (contractorId) params.contractorId = contractorId;
          if (myContractorName) params.contractor = myContractorName;
        } else {
          if (isDepartment) params.userRole = "DEPARTMENT";
          if (selectedContractors.length > 0) {
            params.contractor = selectedContractors.join(',');
          }
        }
        if (selectedBuildings.length > 0) params.building = selectedBuildings.join(',');
        if (selectedRange && selectedRange !== 'custom') params.range = selectedRange;
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;

        const [statsRes, listRes] = await Promise.all([
          observationService.getObservationStats(params).catch(() => null),
          observationService.getObservations({ ...params, limit: 1000 }).catch(() => null)
        ]);

        if (statsRes) setServerStats(statsRes);

        const rawList = Array.isArray(listRes) ? listRes : (listRes?.data || []);
        const filteredRaw = rawList.filter((o) => {
          if (selectedBuildings.length > 0) {
            const bName = String(o.buildingName || o.building || "").toLowerCase();
            if (!selectedBuildings.some((b) => bName.includes(b.toLowerCase()))) return false;
          }
          if (!isContractor && selectedContractors.length > 0) {
            const cName = String(o.assignedContractorName || o.contractor || "").toLowerCase();
            if (!selectedContractors.some((c) => cName.includes(c.toLowerCase()))) return false;
          }
          if (startDate || endDate) {
            const rawDate = o.observationDate || (o.createdTime ? new Date(o.createdTime).toISOString().split("T")[0] : "");
            const dStr = rawDate ? String(rawDate).slice(0, 10) : "";
            if (startDate && (!dStr || dStr < startDate)) return false;
            if (endDate && (!dStr || dStr > endDate)) return false;
          }
          return true;
        });
        setObservationsList(filteredRaw);
      } catch (err) {
        console.error("Failed to load SO Dashboard data:", err);
        setObservationsList([]);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [selectedBuildings, selectedContractors, selectedRange, startDate, endDate, isContractor, contractorId, myContractorName, isDepartment]);

  const agg = useMemo(() => {
    if (serverStats?.total !== undefined && !isContractor) {
      const hasCatSplit = Array.isArray(serverStats.categories) && serverStats.categories.every(c => c.unsafeOpen !== undefined && c.unsafeClosed !== undefined);
      if (hasCatSplit || observationsList.length === 0) {
        return serverStats;
      }
      const localCategories = processSOData(observationsList).categories;
      const localMap = new Map(localCategories.map(c => [c.name, c]));
      return {
        ...serverStats,
        categories: (serverStats.categories || []).map(c => {
          const localCat = localMap.get(c.name);
          return localCat ? { ...c, unsafeOpen: localCat.unsafeOpen, unsafeClosed: localCat.unsafeClosed } : c;
        }),
      };
    }
    const source = isContractor
      ? observationsList.filter(o => {
          if (contractorId && (String(o.assignedContractorId) === String(contractorId) || String(o.createdByContractorId) === String(contractorId))) return true;
          if (myContractorName && o.assignedContractorName && o.assignedContractorName.toLowerCase().includes(myContractorName.toLowerCase())) return true;
          if (myContractorName && o.contractor && o.contractor.toLowerCase().includes(myContractorName.toLowerCase())) return true;
          return false;
        })
      : observationsList;
    return processSOData(source);
  }, [observationsList, serverStats, isContractor, contractorId, myContractorName]);

  const filteredDeepDive = useMemo(() => {
    let source = observationsList;
    if (isContractor) {
      source = source.filter(o => {
        if (contractorId && (String(o.assignedContractorId) === String(contractorId) || String(o.createdByContractorId) === String(contractorId))) return true;
        if (myContractorName && o.assignedContractorName && o.assignedContractorName.toLowerCase().includes(myContractorName.toLowerCase())) return true;
        if (myContractorName && o.contractor && o.contractor.toLowerCase().includes(myContractorName.toLowerCase())) return true;
        if (currentUser?.id && (String(o.createdByUserId) === String(currentUser.id) || String(o.createdById) === String(currentUser.id))) return true;
        return false;
      });
    }
    return source.filter(r => {
      const numStr = r.observationNumber || r.id || '';
      const subjStr = r.subject || r.title || r.description || '';
      if (filter.q && !(subjStr + ' ' + numStr).toLowerCase().includes(filter.q.toLowerCase())) return false;
      if (filter.number && !String(numStr).toLowerCase().includes(filter.number.toLowerCase())) return false;
      const bName = r.buildingName || r.building || '';
      if (Array.isArray(filter.site) ? filter.site.length > 0 && !filter.site.includes(bName) : filter.site && bName !== filter.site) return false;
      const cName = r.contractor || r.assignedContractorName || '';
      if (Array.isArray(filter.contractor) ? filter.contractor.length > 0 && !filter.contractor.includes(cName) : filter.contractor && cName !== filter.contractor) return false;
      if (filter.subject && !String(subjStr).toLowerCase().includes(filter.subject.toLowerCase())) return false;
      const cat = r.safetyCategory || r.category || '';
      if (Array.isArray(filter.category) ? filter.category.length > 0 && !filter.category.includes(cat) : filter.category && cat !== filter.category) return false;
      if (Array.isArray(filter.status) ? filter.status.length > 0 && !filter.status.map(s => s.toUpperCase()).includes(String(r.status || 'OPEN').toUpperCase()) : filter.status && String(r.status || 'OPEN').toUpperCase() !== String(filter.status).toUpperCase()) return false;
      if (Array.isArray(filter.type) ? filter.type.length > 0 : filter.type) {
        const types = Array.isArray(filter.type) ? filter.type : [filter.type];
        const matchesType = types.some(t => {
          const isPos = r.observationType === 'POSITIVE' || r.obsType === 'Positive';
          return t.toLowerCase() === 'positive' ? isPos : !isPos;
        });
        if (!matchesType) return false;
      }
      if (filter.created) {
        const dStr = r.observationDate || (r.date ? new Date(r.date).toISOString().split("T")[0] : "");
        if (!dStr.includes(filter.created)) return false;
      }
      return true;
    }).sort((a, b) => parseDate(b.date || b.createdTime) - parseDate(a.date || a.createdTime));
  }, [observationsList, filter, isContractor, contractorId, myContractorName, currentUser?.id]);

  const maxW = Math.max(...(agg.weeklyTrend || []).map(w => w.count)) || 1;
  const maxC = Math.max(...(agg.categories || []).map(c => c.count)) || 1;
  const maxS = Math.max(...(agg.severity || []).map(s => s.count)) || 1;

  const totalSU = (agg.safe || 0) + (agg.unsafe || 0);
  const safePct = totalSU > 0 ? Math.round(((agg.safe || 0) / totalSU) * 100) : 0;
  const needsTotal = agg.unsafe || 0;
  const needsOpenCount = agg.needsAttentionOpen !== undefined ? agg.needsAttentionOpen : needsTotal;
  const needsClosedCount = agg.needsAttentionClosed !== undefined ? agg.needsAttentionClosed : 0;
  const needsOpenOfTotalPct = totalSU > 0 ? Math.round((needsOpenCount / totalSU) * 100) : 0;
  const needsClosedOfTotalPct = totalSU > 0 ? Math.round((needsClosedCount / totalSU) * 100) : 0;
  const suRadius = 42;
  const suCircum = 2 * Math.PI * suRadius;
  const safeLen = totalSU > 0 ? (suCircum * (agg.safe || 0)) / totalSU : 0;
  const openLen = totalSU > 0 ? (suCircum * needsOpenCount) / totalSU : 0;
  const closedLen = totalSU > 0 ? (suCircum * needsClosedCount) / totalSU : 0;

  // ── Contractor-wise Stats (Type & Status breakdown) ──
  const contractorStats = useMemo(() => {
    const src = observationsList;
    const map = {};
    src.forEach(obs => {
      const cName = obs.assignedContractorName || obs.contractor || 'Unassigned';
      if (!map[cName]) map[cName] = { name: cName, total: 0, positive: 0, needsAttention: 0, needsAttentionOpen: 0, needsAttentionClosed: 0, open: 0, assigned: 0, accepted: 0, resolved: 0, closed: 0, rejected: 0, escalated: 0 };
      map[cName].total++;
      const isPos = obs.observationType === 'POSITIVE' || obs.obsType === 'Positive';
      const st = String(obs.status || 'OPEN').toUpperCase();
      if (isPos) map[cName].positive++;
      else {
        map[cName].needsAttention++;
        if (st === 'CLOSED') map[cName].needsAttentionClosed++;
        else map[cName].needsAttentionOpen++;
      }
      if (st === 'OPEN') map[cName].open++;
      else if (st === 'ASSIGNED') map[cName].assigned++;
      else if (st === 'ACCEPTED') map[cName].accepted++;
      else if (st === 'RESOLVED') map[cName].resolved++;
      else if (st === 'CLOSED') map[cName].closed++;
      else if (st === 'REJECTED') map[cName].rejected++;
      else if (st === 'ESCALATED') map[cName].escalated++;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [observationsList]);

  // ── PDF Download Handler ──
  const handleDownloadPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      await generateObservationStatsPdf({
        agg,
        filters: {
          selectedRange,
          startDate,
          endDate,
          selectedContractor: selectedContractors.join(', '),
          selectedBuilding: selectedBuildings.join(', '),
          selectedContractors,
          selectedBuildings,
        },
        contractorStats,
        currentUser,
      });
    } catch (err) {
      console.error('Failed to generate SO stats PDF:', err);
      alert('PDF generation failed. Please try again.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Export CSV Function for Deep Dive Table
  const handleExportCsv = () => {
    const dataToExport = filteredDeepDive.length > 0 ? filteredDeepDive : (observationsList || []);
    if (!dataToExport || dataToExport.length === 0) return;

    const headers = [
      "Number",
      "Site / Building",
      "Contractor",
      "Subject",
      "Category",
      "Type",
      "Status",
      "Created Date"
    ];

    const formatCsvField = (val, isDate = false) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      if (isDate && str && str !== '—') {
        return `="${str}"`;
      }
      return `"${str}"`;
    };

    const rows = dataToExport.map(r => {
      const numStr = r.observationNumber || r.id || '—';
      const bName = r.buildingName || r.building || '—';
      const cName = r.assignedContractorName || r.contractor || '—';
      const subj = r.subject || r.title || r.description || '—';
      const cat = r.safetyCategory || r.category || '—';
      const isPos = r.observationType === 'POSITIVE' || r.obsType === 'Positive';
      const typeStr = isPos ? 'Positive' : 'Needs Attention';
      const statusStr = String(r.status || 'OPEN').toUpperCase();
      const formattedDate = formatDateStr(r.createdTime || r.createdAt || r.date);

      return [
        formatCsvField(numStr),
        formatCsvField(bName),
        formatCsvField(cName),
        formatCsvField(subj),
        formatCsvField(cat),
        formatCsvField(typeStr),
        formatCsvField(statusStr),
        formatCsvField(formattedDate, true)
      ].join(",");
    });

    const csvString = "\uFEFF" + [headers.map(formatCsvField).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const timestamp = new Date().toISOString().split("T")[0];
    link.setAttribute("download", `Safety_Observations_Report_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="so-dashboard-container">
      {/* ── Hero ── */}
      <div className="dash-hero">
        <div className="dash-hero-l">
          <div className="dash-hero-icon"><Icons.eye /></div>
          <div>
            <h1>Observation Analytics</h1>
            <p>Safety observations analytics &middot; type, status &amp; contractor breakdown</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', fontSize: 13 }}
          >
            <Icons.download /> {isGeneratingPdf ? 'Generating...' : 'Download PDF'}
          </button>
          {!isReadOnly && (
            <button className="mod-btn-primary" onClick={() => navigate("/safety-observations/create")}>+ New Observation</button>
          )}
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="dash-kpis">
        <StatCard label="Total Observations" value={agg.total || 0} accent="#583C66" valColor="#583C66" icon="layers" sub="all time" />
        <StatCard label="This Week" value={agg.thisWeek || 0} accent="#131E40" icon="eye" sub="observations logged" foot={<><TrendPill pct={pctChange(agg.thisWeek || 0, agg.lastWeek || 0)} /> <span style={{marginLeft: 4, color:'var(--text-muted)'}}>vs last week</span></>} />
        <StatCard label="This Month" value={agg.thisMonth || 0} accent="#131E40" icon="calendar" sub="month to date" foot={<><TrendPill pct={pctChange(agg.thisMonth || 0, agg.lastMonth || 0)} /> <span style={{marginLeft: 4, color:'var(--text-muted)'}}>vs last month</span></>} />
        <StatCard label="Weekly Average" value={Number(agg.weeklyAvg || 0).toFixed(1)} accent="#7BBE97" valColor="#7BBE97" icon="activity" sub="over last 8 weeks" />
        <StatCard label="Last Week" value={agg.lastWeek || 0} accent="#8A8F9F" icon="clock" sub="complete week total" />
      </div>

      {/* ── Filters ── */}
      <div className="dash-filters">
        <span className="dfl">Buildings</span>
        <MultiSelectFilter
          options={buildingOptions}
          selected={selectedBuildings}
          onChange={setSelectedBuildings}
          placeholder="All Buildings"
          searchPlaceholder="Search buildings..."
        />

        {!isContractor && (
          <>
            <span className="dfl">Contractors</span>
            <MultiSelectFilter
              options={contractorOptions}
              selected={selectedContractors}
              onChange={setSelectedContractors}
              placeholder="All Contractors"
              searchPlaceholder="Search contractors..."
              showLogos={true}
              contractorsList={contractorsList}
            />
          </>
        )}

        <span className="dfl">Range</span>
        <select value={selectedRange} onChange={e => handleRangeChange(e.target.value)}>
          <option value="all">All Time</option>
          <option value="week">This Week</option>
          <option value="30d">Last 30 Days</option>
          <option value="90d">Last 90 Days</option>
          <option value="year">This Year</option>
          <option value="13m">Last 13 Months</option>
          <option value="custom">Custom Range</option>
        </select>

        <span className="dfl">From</span>
        <input
          type="date"
          className="dash-filter-date"
          value={startDate}
          onChange={e => handleStartDateChange(e.target.value)}
          title="From Date"
          style={{ padding: '4px 8px', border: '1px solid var(--border-color)', borderRadius: 6, fontSize: '0.75rem', background: 'var(--bg-main)', color: 'var(--text-main)', height: 28 }}
        />

        <span className="dfl">To</span>
        <input
          type="date"
          className="dash-filter-date"
          value={endDate}
          onChange={e => handleEndDateChange(e.target.value)}
          title="To Date"
          style={{ padding: '4px 8px', border: '1px solid var(--border-color)', borderRadius: 6, fontSize: '0.75rem', background: 'var(--bg-main)', color: 'var(--text-main)', height: 28 }}
        />

        {(selectedBuildings.length > 0 || selectedContractors.length > 0 || (selectedRange && selectedRange !== '13m') || (selectedRange === 'custom' && (startDate || endDate)) || Boolean(filter.q || filter.contractor || filter.status || filter.type)) && (
          <button
            type="button"
            className="btn btn-outline"
            style={{
              borderColor: 'rgba(227, 43, 80, 0.2)',
              color: '#E32B50',
              padding: '2px 8px',
              fontSize: '0.7rem',
              height: '24px',
              lineHeight: '20px',
              borderRadius: '4px',
              background: 'rgba(227, 43, 80, 0.06)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              cursor: 'pointer'
            }}
            onClick={handleResetFilters}
            title="Reset all filters"
          >
            &times; Reset
          </button>
        )}
      </div>

      {/* ── Statistics Panels (Observation Status & Contractor Statistics) ── */}
      {!isContractor && (
        <div className="dash-row c2">

          {/* Panel 1 — Overall Status Distribution */}
          <div className="so-stat-panel">
            <div className="panel-head-flex">
              <div className="panel-head-left">
                <div className="panel-head-icon" style={{ background: 'rgba(88,60,102,0.1)', color: '#583C66' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div className="panel-head-title-wrap">
                  <h3 className="panel-head-title">Observation Status</h3>
                  <p className="panel-head-sub">Overall status distribution across all observations</p>
                </div>
              </div>
              <span className="chip-badge">{agg.total || 0} Total</span>
            </div>
            <div className="panel-body" style={{ padding: '20px 16px' }}>
              {loading ? (
                <div className="so-stat-empty">Loading status data...</div>
              ) : (() => {
                const totalObs = agg.total || observationsList.length || 0;
                const allStatuses = [
                  { key: 'open',      label: 'Open',      cls: 'status-open',     count: contractorStats.reduce((s, c) => s + c.open, 0),      icon: '○' },
                  { key: 'assigned',  label: 'Assigned',  cls: 'status-assigned', count: contractorStats.reduce((s, c) => s + c.assigned, 0),  icon: '→' },
                  { key: 'accepted',  label: 'Accepted',  cls: 'status-resolved', count: contractorStats.reduce((s, c) => s + c.accepted, 0),  icon: '✓' },
                  { key: 'resolved',  label: 'Resolved',  cls: 'status-resolved', count: contractorStats.reduce((s, c) => s + c.resolved, 0),  icon: '✓' },
                  { key: 'closed',    label: 'Closed',    cls: 'status-closed',   count: contractorStats.reduce((s, c) => s + c.closed, 0),    icon: '✔' },
                  { key: 'rejected',  label: 'Rejected',  cls: 'status-open',     count: contractorStats.reduce((s, c) => s + (c.rejected || 0), 0), icon: '✕' },
                  { key: 'escalated', label: 'Escalated', cls: 'status-assigned', count: contractorStats.reduce((s, c) => s + (c.escalated || 0), 0), icon: '↑' },
                ].filter(s => s.count > 0);
                const maxCount = Math.max(...allStatuses.map(s => s.count), 1);
                const statusColors = {
                  'status-open': '#60A5FA',
                  'status-assigned': '#A78BFA',
                  'status-resolved': '#FBBF24',
                  'status-closed': '#34D399',
                };
                return allStatuses.length === 0 ? (
                  <div className="so-stat-empty">No status data recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {allStatuses.map(st => {
                      const pct = Math.round((st.count / (totalObs || maxCount)) * 100);
                      const barColor = statusColors[st.cls] || '#8A8F9F';
                      return (
                        <div key={st.key}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span className={`so-ent-badge ${st.cls}`} style={{ minWidth: 76, justifyContent: 'center' }}>{st.label}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-main)' }}>{st.count}</span>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', minWidth: 36, textAlign: 'right' }}>{pct}%</span>
                            </div>
                          </div>
                          <div className="so-ent-progress" style={{ height: 8 }}>
                            <div className="so-ent-progress-bar" style={{ width: `${pct}%`, background: barColor }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Panel 2 — Contractor Statistics */}
          <div className="so-stat-panel">
            <div className="panel-head-flex">
              <div className="panel-head-left">
                <div className="panel-head-icon" style={{ background: 'rgba(2,132,199,0.1)', color: '#0284C7' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </div>
                <div className="panel-head-title-wrap">
                  <h3 className="panel-head-title">Contractor Statistics</h3>
                  <p className="panel-head-sub">Observation volume &amp; type by contractor</p>
                </div>
              </div>
              <span className="chip-badge">{contractorStats.length} Contractors</span>
            </div>
            <div className="so-panel-table-wrap">
              {loading ? (
                <div className="so-stat-empty">Loading contractor statistics...</div>
              ) : contractorStats.length === 0 ? (
                <div className="so-stat-empty">No contractor data recorded yet.</div>
              ) : (
                <table className="so-ent-table">
                  <thead>
                    <tr>
                      <th>Contractor</th>
                      <th style={{ textAlign: 'center' }}>Total</th>
                      <th style={{ textAlign: 'center' }}>Type Breakdown</th>
                      <th style={{ textAlign: 'right', minWidth: 120 }}>Positive Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contractorStats.map((cs) => {
                      const posRate = cs.total > 0 ? Math.round((cs.positive / cs.total) * 100) : 0;
                      const rateColor = posRate >= 60 ? '#34D399' : posRate >= 40 ? '#FBBF24' : '#F87171';
                      return (
                        <tr key={cs.name}>
                          <td>
                            <div className="so-ent-entity">
                              <ContractorLogo logoVal={findContractorLogo(cs.name, contractorsList)} name={cs.name} size={28} />
                              <span className="so-ent-name" title={cs.name}>{cs.name}</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className="so-ent-count">{cs.total}</span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div className="so-ent-badges">
                              <span className="so-ent-badge pass" title={`${cs.positive} Positive`}>
                                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                                {cs.positive}
                              </span>
                              <span className="so-ent-badge fail" title={`${cs.needsAttention} Needs Attention`}>
                                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                {cs.needsAttention}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="so-ent-rate-wrap">
                              <div className="so-ent-progress">
                                <div className="so-ent-progress-bar" style={{ width: `${posRate}%`, background: rateColor }} />
                              </div>
                              <span className="so-ent-rate-pct" style={{ color: rateColor }}>{posRate}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ── Mid Row: Observations by Category & Weekly Observation Trend (2-Column Grid) ── */}
      <div className="dash-row c2">
        <div className="panel">
          <div className="panel-head">
            <span className="panel-title">Observations by Category</span>
            <span className="chip-badge">{agg.total || 0} total</span>
          </div>
          <div className="panel-body">
            {(agg.categories || []).slice(0, 8).map((c, i) => {
              const pal = ['#131E40','#E32B50','#7BBE97','#C07D10','#8F1B32','#583C66','#82274E','#C49F85'];
              const col = pal[i % pal.length];
              return (
                <div key={c.name} className="nbar">
                  <div className="nbar-top">
                    <span className="nbar-label"><span className="hbar-sw" style={{ background: col }}></span>{c.name}</span>
                    <span className="nbar-val" style={{ color: col }}>{c.count}</span>
                  </div>
                  <div className="nbar-track">
                    <div className="nbar-fill" style={{ width: `${(c.count / maxC) * 100}%`, background: col }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <span className="panel-title">Weekly Observation Trend</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{Number(agg.weeklyAvg || 0).toFixed(1)}/wk avg</span>
          </div>
          <div className="panel-body">
            <div className="vbars">
              {(agg.weeklyTrend || []).map((w, i) => {
                const h = maxW > 0 ? Math.max((w.count / maxW) * 90, 6) : 6;
                const isCur = i === (agg.weeklyTrend || []).length - 1;
                return (
                  <div key={i} className="vb">
                    <span className="vnum" style={{ color: isCur ? '#131E40' : 'var(--text-muted)' }}>{w.count}</span>
                    <div className="vbar" style={{ height: h, background: isCur ? '#131E40' : '#C4B79A' }}></div>
                    <span className="vlbl">{w.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Mid Row: Positive vs Needs Attention & Observation Severity Distribution ── */}
      <div className="dash-row c2">
        <div className="panel">
          <div className="panel-head">
            <span className="panel-title">Positive vs Needs Attention</span>
            <span className="chip-badge">{totalSU} total</span>
          </div>
          <div className="panel-body">
            <div className="donut-wrap">
              <svg width="118" height="118" viewBox="0 0 118 118" style={{ flexShrink: 0 }}>
                <circle cx="59" cy="59" r={suRadius} fill="none" stroke="#E5E7EB" strokeWidth="15" />
                {closedLen > 0 && (
                  <circle cx="59" cy="59" r={suRadius} fill="none" stroke="#3B82F6" strokeWidth="15" strokeDasharray={`${closedLen} ${suCircum}`} strokeDashoffset={-(safeLen + openLen)} transform="rotate(-90 59 59)" />
                )}
                {openLen > 0 && (
                  <circle cx="59" cy="59" r={suRadius} fill="none" stroke="#E32B50" strokeWidth="15" strokeDasharray={`${openLen} ${suCircum}`} strokeDashoffset={-safeLen} transform="rotate(-90 59 59)" />
                )}
                {safeLen > 0 && (
                  <circle cx="59" cy="59" r={suRadius} fill="none" stroke="#7BBE97" strokeWidth="15" strokeDasharray={`${safeLen} ${suCircum}`} transform="rotate(-90 59 59)" strokeLinecap="round" />
                )}
                <text x="59" y="56" textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--text-main)">{safePct}%</text>
                <text x="59" y="72" textAnchor="middle" fontSize="9" fill="var(--text-muted)" letterSpacing="1">POSITIVE</text>
              </svg>
              <div className="donut-legend">
                <div className="dl"><span className="dl-l"><span className="dl-sw" style={{ background: '#7BBE97' }}></span>Positive</span><span style={{ color: '#7BBE97' }}>{agg.safe || 0} ({safePct}%)</span></div>
                <div className="dl"><span className="dl-l"><span className="dl-sw" style={{ background: '#E32B50' }}></span>Needs Attention (Opened)</span><span style={{ color: '#E32B50' }}>{needsOpenCount} ({needsOpenOfTotalPct}%)</span></div>
                <div className="dl"><span className="dl-l"><span className="dl-sw" style={{ background: '#3B82F6' }}></span>Needs Attention (Closed)</span><span style={{ color: '#3B82F6' }}>{needsClosedCount} ({needsClosedOfTotalPct}%)</span></div>
                <div className="dl" style={{ marginTop: 8 }}><span className="dl-l" style={{ color: 'var(--text-muted)' }}>Total observations</span><span>{totalSU}</span></div>
              </div>
            </div>
            
            <div style={{ marginTop: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12, marginBottom: 10, flexWrap: 'wrap', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#7BBE97', display: 'inline-block' }}></span>Positive</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#E32B50', display: 'inline-block' }}></span>Opened (Needs Attention)</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#3B82F6', display: 'inline-block' }}></span>Closed (Needs Attention)</span>
              </div>
              {(agg.categories || []).slice(0, 6).map(cat => {
                const openCnt = cat.unsafeOpen !== undefined ? cat.unsafeOpen : (cat.unsafe || 0);
                const closedCnt = cat.unsafeClosed !== undefined ? cat.unsafeClosed : 0;
                const sp = cat.count > 0 ? (cat.safe / cat.count) * 100 : 0;
                const op = cat.count > 0 ? (openCnt / cat.count) * 100 : 0;
                const cp = cat.count > 0 ? (closedCnt / cat.count) * 100 : 0;
                return (
                  <div key={cat.name} className="su-catrow">
                    <span className="name">{cat.name}</span>
                    <div className="stack">
                      {cat.safe > 0 && <span className="seg" style={{ width: `${sp}%`, background: '#7BBE97' }} title={`Positive: ${cat.safe}`}>{cat.safe}</span>}
                      {openCnt > 0 && <span className="seg" style={{ width: `${op}%`, background: '#E32B50' }} title={`Opened (Needs Attention): ${openCnt}`}>{openCnt}</span>}
                      {closedCnt > 0 && <span className="seg" style={{ width: `${cp}%`, background: '#3B82F6' }} title={`Closed (Needs Attention): ${closedCnt}`}>{closedCnt}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <span className="panel-title">Observation Severity Distribution</span>
            <span className="chip-badge">{(agg.severity || []).reduce((sum, s) => sum + s.count, 0)} total</span>
          </div>
          <div className="panel-body">
            <div className="vbars">
              {(agg.severity || []).map((s, i) => {
                const h = maxS > 0 ? Math.max((s.count / maxS) * 90, 6) : 6;
                const col = s.color || ['#8F1B32','#E32B50','#C07D10','#7BBE97'][i % 4];
                return (
                  <div key={s.level} className="vb">
                    <span className="vnum" style={{ color: col }}>{s.count}</span>
                    <div className="vbar" style={{ height: h, background: col }}></div>
                    <span className="vlbl">{s.level}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Deep Dive Table ── */}
      <div className="panel dash-tablecard">
        <div className="panel-head">
          <span className="panel-title">Deep Dive Observations ({filteredDeepDive.length})</span>
          <button className="mod-btn-outline" style={{ padding: '6px 12px', fontSize: 12 }} onClick={handleExportCsv}>Export CSV</button>
        </div>
        <div className="dd-filters">
          <input className="df-input" style={{ flex: 1 }} placeholder="Search subject / number..." value={filter.q} onChange={e => setFilter({ ...filter, q: e.target.value })} />
          <select className="df-input" value={filter.contractor} onChange={e => setFilter({ ...filter, contractor: e.target.value })}>
            <option value="">All Contractors</option>
            {contractorsList.map((c, idx) => {
              const cName = c.company_name || c.companyName || c.subContractorName || c.subcontractor_name || c.name || (typeof c === 'string' ? c : `Contractor #${idx+1}`);
              return <option key={idx} value={cName}>{cName}</option>;
            })}
          </select>
          <select className="df-input" value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })}>
            <option value="">All Statuses</option>
            {SO_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="df-input" value={filter.type} onChange={e => setFilter({ ...filter, type: e.target.value })}>
            <option value="">All Types</option>
            <option value="Positive">Positive</option>
            <option value="Needs Attention">Needs Attention</option>
          </select>
        </div>
        <div className="table-wrap">
          {loading ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading analytics data...</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Subject</th>
                  <th>Site</th>
                  <th>Contractor</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
                <tr style={{ background: "var(--bg-card)" }}>
                  <th></th>
                  <th></th>
                  <th>
                    <TableMultiSelectFilter
                      options={buildingOptions}
                      selected={Array.isArray(filter.site) ? filter.site : (filter.site ? [filter.site] : [])}
                      onChange={vals => setFilter(prev => ({ ...prev, site: vals }))}
                      placeholder="All"
                    />
                  </th>
                  <th>
                    <TableMultiSelectFilter
                      options={contractorOptions}
                      selected={Array.isArray(filter.contractor) ? filter.contractor : (filter.contractor ? [filter.contractor] : [])}
                      onChange={vals => setFilter(prev => ({ ...prev, contractor: vals }))}
                      placeholder="All"
                    />
                  </th>
                  <th>
                    <TableMultiSelectFilter
                      options={SAFETY_CATEGORIES}
                      selected={Array.isArray(filter.category) ? filter.category : (filter.category ? [filter.category] : [])}
                      onChange={vals => setFilter(prev => ({ ...prev, category: vals }))}
                      placeholder="All"
                    />
                  </th>
                  <th>
                    <TableMultiSelectFilter
                      options={[
                        { label: "Positive", value: "Positive" },
                        { label: "Needs Attention", value: "Needs Attention" }
                      ]}
                      selected={Array.isArray(filter.type) ? filter.type : (filter.type ? [filter.type] : [])}
                      onChange={vals => setFilter(prev => ({ ...prev, type: vals }))}
                      placeholder="All"
                    />
                  </th>
                  <th>
                    <TableMultiSelectFilter
                      options={SO_STATUSES}
                      selected={Array.isArray(filter.status) ? filter.status : (filter.status ? [filter.status] : [])}
                      onChange={vals => setFilter(prev => ({ ...prev, status: vals }))}
                      placeholder="All"
                      align="right"
                    />
                  </th>
                  <th style={{ textAlign: "center" }}>
                    {(filter.q || (filter.site && filter.site.length > 0) || (filter.contractor && filter.contractor.length > 0) || (filter.category && filter.category.length > 0) || (filter.type && filter.type.length > 0) || (filter.status && filter.status.length > 0)) && (
                      <button
                        type="button"
                        className="mod-btn-outline"
                        style={{ padding: "2px 8px", fontSize: "11px", height: "24px" }}
                        title="Clear filters"
                        onClick={() => setFilter(prev => ({ ...prev, q: '', site: [], contractor: [], category: [], type: [], status: [] }))}
                      >
                        Reset
                      </button>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDeepDive.map(r => {
                  const numStr = r.observationNumber || r.id;
                  const bName = r.buildingName || r.building || '—';
                  const cName = r.assignedContractorName || r.contractor || '—';
                  const subj = r.subject || r.title || r.description || '—';
                  const cat = r.safetyCategory || r.category || '—';
                  const isPos = r.observationType === 'POSITIVE' || r.obsType === 'Positive';
                  const st = String(r.status || 'OPEN').toUpperCase();

                  const getStatusBadgeClass = (statusStr) => {
                    switch (statusStr) {
                      case 'CLOSED':
                        return 'badge-green';
                      case 'REJECTED':
                      case 'ESCALATED':
                        return 'badge-red';
                      case 'ASSIGNED':
                        return 'badge-purple';
                      case 'RESOLVED':
                      case 'ACCEPTED':
                      case 'IN_PROGRESS':
                        return 'badge-orange';
                      case 'OPEN':
                      default:
                        return 'badge-blue';
                    }
                  };

                  return (
                    <tr key={r.id || Math.random()} style={{ cursor: 'pointer' }} onClick={() => navigate(`/safety-observations/details/${r.id}`)}>
                      <td><b>{numStr}</b></td>
                      <td style={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={subj}>{subj}</td>
                      <td>{bName}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <ContractorLogo
                            logoVal={findContractorLogo(cName, contractorsList)}
                            name={cName}
                            size={24}
                          />
                          <span>{cName}</span>
                        </div>
                      </td>
                      <td>{cat}</td>
                      <td>{isPos ? <span className="badge badge-green">Positive</span> : <span className="badge badge-red">Needs Attention</span>}</td>
                      <td><span className={`badge ${getStatusBadgeClass(st)}`}>{st}</span></td>
                      <td>{formatDateStr(r.createdTime || r.createdAt || r.date)}</td>
                    </tr>
                  );
                })}
                {filteredDeepDive.length === 0 && <tr><td colSpan="8" style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No observations match the filter.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
