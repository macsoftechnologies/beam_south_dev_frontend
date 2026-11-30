import React, { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getIncidents, getIncidentStats } from "../../../services/incidentService";
import { getBuildings, getContractors } from "../../../services/authService";
import { generateIncidentStatsPdf } from "../utils/incidentStatsPdfGenerator";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import "./IMDashboard.css";
import BodyMap from "../../../components/BodyMap/BodyMap";
import TableMultiSelectFilter from "../../../components/common/TableMultiSelectFilter/TableMultiSelectFilter";

/* ── Icons ── */
const Icons = {
  alert: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>,
  activity: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>,
  todo: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="6" height="6" rx="1" /><path d="m3 17 2 2 4-4" /><path d="M13 6h8" /><path d="M13 12h8" /><path d="M13 18h8" /></svg>,
  zap: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" /></svg>,
  check: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>,
  filter: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>,
  export: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></svg>,
  download: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>,
};

/* ── Utils ── */
const hexA = (hex, a) => {
  if (!hex) return `rgba(161,165,179,${a})`;
  const h = hex.replace('#', '');
  return `rgba(${parseInt(h.substr(0, 2), 16) || 0},${parseInt(h.substr(2, 2), 16) || 0},${parseInt(h.substr(4, 2), 16) || 0},${a})`;
};

const sevHex = (s) => {
  const m = { CRITICAL: '#8F1B32', HIGH: '#E32B50', MEDIUM: '#C07D10', LOW: '#7BBE97' };
  return m[s?.toUpperCase()] || '#A1A5B3';
};

export const HEADS_UP_INCIDENT_CATEGORIES = [
  "Near Miss",
  "No Treatment Injury",
  "First Aid Injury",
  "Medical Treatment Injury",
  "Restricted Work Injury",
  "Lost Time Injury",
  "Loss Time Injury",
  "Permanent Disability",
  "Fatality",
  "Occupational Illness",
  "Environmental Incident",
  "Property Damage"
];

export const resolveHeadsUpCategory = (rawCategories) => {
  let list = [];
  if (Array.isArray(rawCategories)) {
    list = rawCategories;
  } else if (typeof rawCategories === "string") {
    try {
      const parsed = JSON.parse(rawCategories);
      list = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      list = [rawCategories];
    }
  }

  const cleaned = list.filter(Boolean).map(c => String(c).trim());
  if (cleaned.length === 0) return "Near Miss";

  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("fatal")) return "Fatality";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("permanent") || low.includes("disability")) return "Permanent Disability";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("lost time") || low.includes("loss time") || low === "lti") return "Lost Time Injury";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("restricted work") || low === "rwi") return "Restricted Work Injury";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("medical treatment") || low === "mti") return "Medical Treatment Injury";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("first aid") || low === "fai") return "First Aid Injury";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("no treatment")) return "No Treatment Injury";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("occupational illness") || low.includes("illness")) return "Occupational Illness";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("environmental") || low.includes("environ") || low.includes("spill")) return "Environmental Incident";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("property")) return "Property Damage";
  }
  for (const c of cleaned) {
    const low = c.toLowerCase();
    if (low.includes("near miss") || low === "nearmiss") return "Near Miss";
  }

  return "Near Miss";
};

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

const getDateRangeBounds = (rangeKey) => {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  if (rangeKey === "week") {
    const day = today.getDay();
    const diff = (day === 0 ? -6 : 1) - day; // Monday
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    return { startDate: monday.toISOString().split("T")[0], endDate: todayStr };
  }
  if (rangeKey === "30d") {
    const d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return { startDate: d.toISOString().split("T")[0], endDate: todayStr };
  }
  if (rangeKey === "90d") {
    const d = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    return { startDate: d.toISOString().split("T")[0], endDate: todayStr };
  }
  if (rangeKey === "year") {
    const yearStart = `${today.getFullYear()}-01-01`;
    return { startDate: yearStart, endDate: todayStr };
  }
  if (rangeKey === "13m") {
    const d = new Date(Date.now() - 395 * 24 * 60 * 60 * 1000);
    return { startDate: d.toISOString().split("T")[0], endDate: todayStr };
  }
  return { startDate: "", endDate: "" };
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

/* ── Components ── */
const StatCard = ({ label, value, sub, icon: Icon, accent, valColor, throb }) => (
  <div className={`stat ${throb || ''}`} style={{ '--stat-accent': accent, '--stat-icon-bg': hexA(accent, 0.10), '--stat-value-col': valColor || 'var(--text-main)' }}>
    <div className="stat-top">
      <span className="stat-label">{label}</span>
      <span className="stat-icon"><Icon /></span>
    </div>
    <div className="stat-value">{value}</div>
    <div className="stat-sub">{sub}</div>
  </div>
);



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
    <div ref={dropdownRef} className="im-multi-select-container">
      <button
        type="button"
        className={`im-multi-select-trigger ${selected.length > 0 ? "active" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        title={selected.length > 0 ? selected.join(", ") : placeholder}
      >
        <span className="im-multi-select-text">
          {triggerLabel}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          {selected.length > 0 && (
            <span
              className="im-multi-select-clear"
              onClick={handleClear}
              title="Clear selection"
            >
              &times;
            </span>
          )}
          <svg
            className={`im-multi-select-chevron ${isOpen ? "open" : ""}`}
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
        <div className="im-multi-select-menu">
          <div className="im-multi-select-search-box">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="im-multi-select-search-input"
              placeholder={searchPlaceholder}
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
            />
            {search && (
              <span className="im-multi-select-search-clear" onClick={() => setSearch("")}>&times;</span>
            )}
          </div>

          <div className="im-multi-select-actions">
            <button
              type="button"
              className="im-multi-select-action-btn"
              onClick={handleSelectAll}
            >
              {filteredOptions.length > 0 && filteredOptions.every(o => selected.includes(o.value))
                ? "Deselect All"
                : "Select All"}
            </button>
            {selected.length > 0 && (
              <button
                type="button"
                className="im-multi-select-action-btn danger"
                onClick={handleClear}
              >
                Clear ({selected.length})
              </button>
            )}
          </div>

          <div className="im-multi-select-list">
            {filteredOptions.length === 0 ? (
              <div className="im-multi-select-empty">No options found</div>
            ) : (
              filteredOptions.map(opt => {
                const isChecked = selected.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    className={`im-multi-select-item ${isChecked ? "selected" : ""}`}
                    onClick={() => toggleOption(opt.value)}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => { }}
                      className="im-multi-select-checkbox"
                    />
                    {showLogos && (
                      <ContractorLogo
                        logoVal={opt.logo || findContractorLogo(opt.value, contractorsList)}
                        name={opt.label}
                        size={20}
                      />
                    )}
                    <span className="im-multi-select-item-label" title={opt.label}>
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

/* ── Body Parts Helpers ── */
export const extractBodyPartStrings = (inc) => {
  if (!inc) return [];
  const result = [];
  const process = (val) => {
    if (!val) return;
    if (typeof val === 'string') {
      try {
        const parsed = JSON.parse(val);
        process(parsed);
      } catch (e) {
        val.split(',').forEach(s => {
          if (s.trim()) result.push(s.trim());
        });
      }
    } else if (Array.isArray(val)) {
      val.forEach(item => process(item));
    } else if (typeof val === 'object') {
      if (Array.isArray(val.selections)) {
        process(val.selections);
      } else {
        const pName = val.part || val.name || val.bodyPart || val.label;
        const pSide = val.side ? ` (${val.side})` : (val.hand ? ` (${val.hand})` : '');
        if (pName) {
          result.push(`${pName}${pSide}`.trim());
        }
      }
    }
  };

  process(inc.bodyPartsInjured);
  process(inc.initialReport?.bodyPartsInjured);
  process(inc.initialReportData?.bodyPartsInjured);
  process(inc.bodyParts);
  process(inc.injuredBodyParts);
  process(inc.bodyPart);

  return Array.from(new Set(result));
};

export const mapBodyPartStrToStandard = (pStr) => {
  const str = String(pStr || '').toLowerCase();
  const matched = new Set();

  if (str.includes('head') || str.includes('cranium')) matched.add('Head');
  if (str.includes('facial') || str.includes('face') || str.includes('eye') || str.includes('teeth')) matched.add('Facial area');
  if (str.includes('neck')) matched.add('Neck');
  if (str.includes('chest') || str.includes('ribs') || str.includes('torso')) matched.add('Chest');
  if (str.includes('pelvis') || str.includes('abdomen')) matched.add('Lower Abdomen');

  if (str.includes('shoulder')) {
    if (str.includes('(r)') || str.includes('right')) matched.add('R. Shoulder');
    else matched.add('L. Shoulder');
  }
  if (str.includes('arm') || str.includes('elbow') || str.includes('forearm')) {
    if (str.includes('(r)') || str.includes('right')) matched.add('R. Forearm');
    else matched.add('L. Forearm');
  }
  if (str.includes('hand') || str.includes('finger') || str.includes('wrist')) {
    if (str.includes('(r)') || str.includes('right')) matched.add('R. Hand');
    else matched.add('L. Hand');
  }
  if (str.includes('leg') || str.includes('knee') || str.includes('thigh') || str.includes('calf')) {
    if (str.includes('(r)') || str.includes('right')) matched.add('R. Leg');
    else matched.add('L. Leg');
  }
  if (str.includes('foot') || str.includes('toe') || str.includes('ankle')) {
    if (str.includes('(r)') || str.includes('right')) matched.add('R. Foot');
    else matched.add('L. Foot');
  }

  if (str.includes('back') || str.includes('spine')) {
    if (str.includes('lower')) {
      matched.add('Lower Back');
    } else if (str.includes('upper')) {
      matched.add('Upper Back');
    } else {
      matched.add('Upper Back');
      matched.add('Lower Back');
    }
  }
  if (str.includes('ear')) {
    if (str.includes('(r)') || str.includes('right')) matched.add('R. Ear');
    else matched.add('L. Ear');
  }

  return Array.from(matched);
};

export const matchesBodyPart = (inc, targetPart) => {
  if (!targetPart) return true;
  const partsList = extractBodyPartStrings(inc);
  if (partsList.length === 0) return false;

  for (const pStr of partsList) {
    const stdParts = mapBodyPartStrToStandard(pStr);
    if (stdParts.includes(targetPart)) return true;

    const rawLower = pStr.toLowerCase();
    const isLeft = targetPart.startsWith('L.');
    const isRight = targetPart.startsWith('R.');
    const baseTarget = targetPart.replace(/^[LR]\.\s*/i, '').toLowerCase();

    if (rawLower.includes(baseTarget)) {
      if (isLeft && (rawLower.includes('(r)') || rawLower.includes('right'))) {
        continue;
      }
      if (isRight && (rawLower.includes('(l)') || rawLower.includes('left'))) {
        continue;
      }
      return true;
    }
  }
  return false;
};

export const getIncidentStandardParts = (inc) => {
  const partsList = extractBodyPartStrings(inc);
  const stdSet = new Set();
  partsList.forEach(p => {
    const mapped = mapBodyPartStrToStandard(p);
    if (mapped.length > 0) {
      mapped.forEach(m => stdSet.add(m));
    } else {
      stdSet.add(p);
    }
  });
  return Array.from(stdSet);
};

const IM_DASHBOARD_FILTERS_KEY = "im_dashboard_filters";

const getSavedIMDashboardFilters = () => {
  try {
    const raw = sessionStorage.getItem(IM_DASHBOARD_FILTERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading saved IM dashboard filters", err);
  }
  return null;
};

/* ── Main Dashboard ── */
export default function IMDashboard() {
  const navigate = useNavigate();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  const savedFilters = useMemo(() => getSavedIMDashboardFilters(), []);

  // Filter States
  const [stageFilter, setStageFilter] = useState(() => savedFilters?.stageFilter || 'all');
  const [selectedCategory, setSelectedCategory] = useState(() => savedFilters?.selectedCategory ?? null);
  const [selectedBodyPart, setSelectedBodyPart] = useState(() => savedFilters?.selectedBodyPart ?? null);
  const [selectedBuildings, setSelectedBuildings] = useState(() => Array.isArray(savedFilters?.selectedBuildings) ? savedFilters.selectedBuildings : []);
  const [selectedContractors, setSelectedContractors] = useState(() => Array.isArray(savedFilters?.selectedContractors) ? savedFilters.selectedContractors : []);
  const [selectedDateRange, setSelectedDateRange] = useState(() => savedFilters?.selectedDateRange || '13m');
  const [tableCategoryFilter, setTableCategoryFilter] = useState(() => Array.isArray(savedFilters?.tableCategoryFilter) ? savedFilters.tableCategoryFilter : []);
  const [tableSeverityFilter, setTableSeverityFilter] = useState(() => Array.isArray(savedFilters?.tableSeverityFilter) ? savedFilters.tableSeverityFilter : []);
  const [tableStageFilter, setTableStageFilter] = useState(() => Array.isArray(savedFilters?.tableStageFilter) ? savedFilters.tableStageFilter : []);
  const [tableContractorFilter, setTableContractorFilter] = useState(() => Array.isArray(savedFilters?.tableContractorFilter) ? savedFilters.tableContractorFilter : []);
  const [startDate, setStartDate] = useState(() => savedFilters?.startDate || getDateRangeBounds(savedFilters?.selectedDateRange || '13m').startDate);
  const [endDate, setEndDate] = useState(() => savedFilters?.endDate || getDateRangeBounds(savedFilters?.selectedDateRange || '13m').endDate);
  const tableRef = useRef(null);

  // Sync active filters to sessionStorage for seamless return navigation
  useEffect(() => {
    try {
      const toSave = {
        stageFilter,
        selectedCategory,
        selectedBodyPart,
        selectedBuildings,
        selectedContractors,
        selectedDateRange,
        tableCategoryFilter,
        tableSeverityFilter,
        tableStageFilter,
        tableContractorFilter,
        startDate,
        endDate
      };
      sessionStorage.setItem(IM_DASHBOARD_FILTERS_KEY, JSON.stringify(toSave));
    } catch (err) {
      console.error("Error saving IM dashboard filters", err);
    }
  }, [stageFilter, selectedCategory, selectedBodyPart, selectedBuildings, selectedContractors, selectedDateRange, tableCategoryFilter, tableSeverityFilter, tableStageFilter, tableContractorFilter, startDate, endDate]);

  const handleBodyPartClick = (partName) => {
    if (selectedBodyPart === partName) {
      setSelectedBodyPart(null);
    } else {
      setSelectedBodyPart(partName);
      setTimeout(() => {
        if (tableRef.current) {
          tableRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  };

  const handleRangeChange = (range) => {
    setSelectedDateRange(range);
    if (range === 'custom') {
      // Keep existing custom dates
    } else {
      const bounds = getDateRangeBounds(range);
      setStartDate(bounds.startDate);
      setEndDate(bounds.endDate);
    }
  };

  const handleStartDateChange = (val) => {
    setStartDate(val);
    setSelectedDateRange('custom');
  };

  const handleEndDateChange = (val) => {
    setEndDate(val);
    setSelectedDateRange('custom');
  };

  // Master Data Selector Lists
  const [buildingsList, setBuildingsList] = useState([]);
  const [contractorsList, setContractorsList] = useState([]);

  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const modCtx = getModuleUserContext("incident-management", currentUser);
  const rawRole = (modCtx.effectiveRole || localStorage.getItem("UserType") || currentUser?.role || "").toUpperCase();
  const isObserver = modCtx.isObserver;
  const isAdmin = modCtx.isAdmin;
  const isContractor = modCtx.isContractor;
  const isDepartment = modCtx.isDepartment;
  const contractorId = modCtx.contractorId;
  const departmentId = modCtx.departmentId;
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const myContractor = useMemo(() => {
    if (!isContractor) return null;
    return (
      contractorsList.find(c =>
        (contractorId && (String(c.id) === String(contractorId) || String(c.subcontractor_id) === String(contractorId))) ||
        (currentUser?.subContractorName && (c.subContractorName === currentUser.subContractorName || c.company_name === currentUser.subContractorName)) ||
        (currentUser?.contractorName && (c.subContractorName === currentUser.contractorName || c.company_name === currentUser.contractorName)) ||
        (currentUser?.username && c.username === currentUser.username)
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

  // Fetch Master Data (Buildings & Contractors API)
  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const [bRes, cRes] = await Promise.all([
          getBuildings(1, 1000),
          getContractors(1, 1000),
        ]);
        const rawB = bRes?.data?.rows || bRes?.data || bRes || [];
        setBuildingsList(Array.isArray(rawB) ? rawB : []);

        const rawC = cRes?.data?.rows || cRes?.data || cRes?.subContractors || cRes || [];
        setContractorsList(Array.isArray(rawC) ? rawC : []);
      } catch (err) {
        console.error("Failed to load master dropdown data for dashboard:", err);
      }
    };
    fetchMasterData();
  }, []);

  const [serverStats, setServerStats] = useState(null);

  const buildingOptions = useMemo(() => {
    const names = new Set();
    (buildingsList || []).forEach((b, idx) => {
      const bName = b?.name || b?.buildingName || b?.building_name || (typeof b === 'string' ? b : `Building #${idx + 1}`);
      if (bName && String(bName).trim()) {
        names.add(String(bName).trim());
      }
    });
    return Array.from(names).sort().map(name => ({ label: name, value: name }));
  }, [buildingsList]);

  const contractorOptions = useMemo(() => {
    const map = new Map();
    (contractorsList || []).forEach((c, idx) => {
      const cName = c?.company_name || c?.companyName || c?.subContractorName || c?.subcontractor_name || c?.name || (typeof c === 'string' ? c : `Contractor #${idx + 1}`);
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

  // Fetch Incidents & Aggregated Stats from API with Filters
  useEffect(() => {
    const loadIncidents = async () => {
      try {
        setLoading(true);
        const params = {};
        if (isContractor) {
          params.userRole = "CONTRACTOR";
          if (contractorId) params.contractorId = contractorId;
          if (myContractorName) params.contractor = myContractorName;
        } else if (selectedContractors.length > 0) {
          params.contractor = selectedContractors.join(',');
        }
        if (selectedBuildings.length > 0) {
          params.building = selectedBuildings.join(',');
        }
        if (selectedDateRange) params.dateRange = selectedDateRange;
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;

        // Fetch aggregated backend stats (blazing fast, optimized for lakhs of records)
        // and fetch recent paginated incidents for table display
        const [statsRes, incRes] = await Promise.all([
          getIncidentStats(params).catch(() => null),
          getIncidents({ ...params, limit: 100 }),
        ]);

        if (statsRes) {
          setServerStats(statsRes);
        }

        let list = Array.isArray(incRes) ? incRes : (incRes?.data || []);
        setIncidents(list);
      } catch (e) {
        console.error("Failed to load dashboard incidents data", e);
      } finally {
        setLoading(false);
      }
    };
    loadIncidents();
  }, [selectedBuildings, selectedContractors, selectedDateRange, startDate, endDate, isContractor, contractorId, myContractorName]);

  const displayedIncidents = useMemo(() => {
    return incidents.filter(i => {
      if (selectedBuildings.length > 0) {
        const bName = String(i.buildingName || i.building || '').toLowerCase();
        const match = selectedBuildings.some(sb => bName.includes(sb.toLowerCase()) || sb.toLowerCase().includes(bName));
        if (!match) return false;
      }
      if (!isContractor && selectedContractors.length > 0) {
        const cInvolved = String(i.contractorsInvolved || i.contractor || '').toLowerCase();
        const match = selectedContractors.some(sc => cInvolved.includes(sc.toLowerCase()));
        if (!match) return false;
      }
      return true;
    });
  }, [incidents, selectedBuildings, selectedContractors, isContractor]);

  /* Calculate Dynamic LTI Streak */
  const ltiStreak = useMemo(() => {
    const ltiIncidents = displayedIncidents.filter(i => {
      const catsStr = Array.isArray(i.categories) ? i.categories.join(' ') : '';
      const cat = (catsStr + ' ' + (i.category || i.classification || i.type || '')).toLowerCase();
      return cat.includes('lost time') || cat.includes('lti');
    }).sort((a, b) => new Date(b.incidentDate || b.date || b.createdAt) - new Date(a.incidentDate || a.date || a.createdAt));

    if (ltiIncidents.length > 0) {
      const latestLti = ltiIncidents[0];
      const ltiDate = new Date(latestLti.incidentDate || latestLti.date || latestLti.createdAt);
      const today = new Date();
      const diffTime = Math.abs(today - ltiDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      const formattedDate = ltiDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      return {
        current: diffDays,
        best: Math.max(diffDays, 214),
        target: 365,
        lastLtiDate: formattedDate
      };
    }

    return { current: 157, best: 214, target: 365, lastLtiDate: '17 Jun 2026' };
  }, [displayedIncidents]);

  /* Aggregations */
  const agg = useMemo(() => {
    let closed = 0, active = 0, lti = 0, needsAction = 0;
    const sevCount = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    const typeCountMap = {};
    const pipeCount = { 'Heads-Up': 0, 'Initial': 0, 'Investigation': 0, 'Closed': 0 };

    const getSev = (r) => {
      let w = String(r.actualSeverity || r.potentialSeverity || r.severity || '').toLowerCase();
      if (w.includes('crit') || w === '4' || w === '5') return 'CRITICAL';
      if (w.includes('high') || w === '3') return 'HIGH';
      if (w.includes('med') || w === '2') return 'MEDIUM';
      return 'LOW';
    };

    displayedIncidents.forEach(r => {
      const isClosed = r.status === 'closed' || r.status === 'Closed' || r.pipeline === 'Closed' || r.stage === 'CLOSED';
      if (isClosed) closed++; else active++;
      const ty = resolveHeadsUpCategory(r.categories || r.category || r.classification || r.type);
      if (/Lost Time|Loss Time|LTI/i.test(ty)) lti++;
      if (!isClosed) needsAction++;

      sevCount[getSev(r)]++;
      typeCountMap[ty] = (typeCountMap[ty] || 0) + 1;

      let pk = r.pipeline || r.stage || 'HEADS_UP';
      if (pk === 'INITIAL_REPORT' || pk === 'Initial') pk = 'Initial';
      else if (pk === 'INVESTIGATION' || pk === 'Investigation') pk = 'Investigation';
      else if (pk === 'CLOSED' || pk === 'Closed') pk = 'Closed';
      else pk = 'Heads-Up';

      pipeCount[pk] = (pipeCount[pk] || 0) + 1;
    });

    const categoryColorMap = {
      "Medical Treatment Injury": "#E8663A",
      "First Aid Injury": "#583C66",
      "Near Miss": "#C07D10",
      "Environmental Incident": "#2D9E5A",
      "Occupational Illness": "#6366F1",
      "Property Damage": "#A1A5B3",
      "Lost Time Injury": "#E32B50",
      "Loss Time Injury": "#E32B50",
      "Restricted Work Injury": "#8F1B32",
      "No Treatment Injury": "#64748B",
      "Permanent Disability": "#991B1B",
      "Fatality": "#450A0A"
    };

    const typeList = Object.keys(typeCountMap)
      .filter(key => typeCountMap[key] > 0)
      .map(key => ({
        type: key,
        count: typeCountMap[key],
        color: categoryColorMap[key] || '#131E40'
      }))
      .sort((a, b) => b.count - a.count);

    if (typeList.length === 0) {
      typeList.push(
        { type: 'Near Miss', count: 0, color: '#C07D10' },
        { type: 'First Aid Injury', count: 0, color: '#583C66' },
        { type: 'Medical Treatment Injury', count: 0, color: '#E8663A' },
        { type: 'Environmental Incident', count: 0, color: '#2D9E5A' },
        { type: 'Lost Time Injury', count: 0, color: '#E32B50' }
      );
    }

    if (serverStats?.kpis && !isContractor) {
      return {
        total: serverStats.kpis.total,
        active: serverStats.kpis.active,
        closed: serverStats.kpis.closed,
        lti: 0,
        needsAction: serverStats.kpis.needsAction,
        severity: serverStats.severity.map(s => ({ level: s.level, count: s.count, color: sevHex(s.level) })),
        types: serverStats.types,
        typesTotal: serverStats.types.reduce((acc, curr) => acc + curr.count, 0),
        pipeline: serverStats.pipeline,
      };
    }

    return {
      total: displayedIncidents.length, active, closed, lti, needsAction,
      severity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(k => ({ level: k, count: sevCount[k], color: sevHex(k) })),
      types: typeList,
      typesTotal: typeList.reduce((acc, curr) => acc + curr.count, 0),
      pipeline: [
        { key: 'HEADS_UP', label: 'Heads-Up', count: pipeCount['Heads-Up'], color: '#C07D10' },
        { key: 'INITIAL_REPORT', label: 'Initial', count: pipeCount['Initial'], color: '#E32B50' },
        { key: 'INVESTIGATION', label: 'Investigation', count: pipeCount['Investigation'], color: 'var(--accent-primary, #3B82F6)' },
        { key: 'CLOSED', label: 'Closed', count: pipeCount['Closed'], color: '#A1A5B3' }
      ]
    };
  }, [displayedIncidents, serverStats, isContractor]);

  /* Aggregate Affected Body Parts dynamically from API data */
  const { frontParts, backParts, bodyPartsSummary } = useMemo(() => {
    const frontMap = {};
    const backMap = {};

    displayedIncidents.forEach(inc => {
      const partsList = extractBodyPartStrings(inc);
      partsList.forEach(pStr => {
        const stdParts = mapBodyPartStrToStandard(pStr);
        stdParts.forEach(part => {
          if (['Head', 'Facial area', 'Neck', 'Chest', 'Lower Abdomen', 'R. Shoulder', 'L. Shoulder', 'R. Forearm', 'L. Forearm', 'R. Hand', 'L. Hand', 'R. Leg', 'L. Leg', 'R. Foot', 'L. Foot'].includes(part)) {
            frontMap[part] = (frontMap[part] || 0) + 1;
          }
          if (['Head', 'Neck', 'R. Ear', 'L. Ear', 'Upper Back', 'Lower Back', 'R. Shoulder', 'L. Shoulder', 'R. Forearm', 'L. Forearm', 'R. Hand', 'L. Hand', 'R. Leg', 'L. Leg', 'R. Foot', 'L. Foot'].includes(part)) {
            backMap[part] = (backMap[part] || 0) + 1;
          }
        });
      });
    });

    const defaultFrontZero = [
      { part: 'R. Hand', count: 0 },
      { part: 'L. Forearm', count: 0 },
      { part: 'Lower Abdomen', count: 0 },
      { part: 'Head', count: 0 },
      { part: 'Chest', count: 0 }
    ];

    const defaultBackZero = [
      { part: 'Lower Back', count: 0 },
      { part: 'Upper Back', count: 0 },
      { part: 'Neck', count: 0 },
      { part: 'R. Forearm', count: 0 },
      { part: 'L. Forearm', count: 0 }
    ];

    // If server provides non-zero bodyParts stats and no active local filters, use server stats
    const hasLocalFilters = selectedBuildings.length > 0 || selectedContractors.length > 0 || Boolean(selectedDateRange);
    if (serverStats?.bodyParts && !isContractor && !hasLocalFilters && (serverStats.bodyParts.summary?.total > 0 || serverStats.bodyParts.front?.length > 0)) {
      const frontRes = serverStats.bodyParts.front || [];
      const backRes = serverStats.bodyParts.back || [];
      const summary = serverStats.bodyParts.summary || {};
      return {
        frontParts: frontRes.length > 0 ? frontRes : defaultFrontZero,
        backParts: backRes.length > 0 ? backRes : defaultBackZero,
        bodyPartsSummary: {
          totalPartsCount: summary.total || 0,
          highCount: summary.high || 0,
          medCount: summary.medium || 0,
          lowCount: summary.low || 0,
        }
      };
    }

    const frontRes = Object.keys(frontMap).map(k => ({ part: k, count: frontMap[k] })).sort((a, b) => b.count - a.count);
    const backRes = Object.keys(backMap).map(k => ({ part: k, count: backMap[k] })).sort((a, b) => b.count - a.count);

    const finalFront = frontRes.length > 0 ? frontRes : defaultFrontZero;
    const finalBack = backRes.length > 0 ? backRes : defaultBackZero;

    const allParts = [...frontRes, ...backRes];
    const totalPartsCount = allParts.reduce((acc, curr) => acc + curr.count, 0);
    const highCount = allParts.filter(p => p.count >= 5).length;
    const medCount = allParts.filter(p => p.count >= 3 && p.count < 5).length;
    const lowCount = allParts.filter(p => p.count >= 1 && p.count < 3).length;

    return {
      frontParts: finalFront,
      backParts: finalBack,
      bodyPartsSummary: { totalPartsCount, highCount, medCount, lowCount }
    };
  }, [displayedIncidents, serverStats, isContractor, selectedBuildings, selectedContractors, selectedDateRange]);

  const maxT = Math.max(...agg.types.map(x => x.count)) || 1;
  const maxB = Math.max(...frontParts.map(x => x.count), ...backParts.map(x => x.count), 6);

  /* Filter Incidents for Table */
  const filteredIncidents = useMemo(() => {
    return displayedIncidents.filter(r => {
      // Stage filter
      if (stageFilter && stageFilter !== 'all') {
        const isClosed = r.status === 'closed' || r.status === 'Closed' || r.pipeline === 'Closed' || r.stage === 'CLOSED';
        const logs = r.reopenLogs || r.reopenedLogs || r.reopenHistory || [];
        const isReopened = !isClosed && (r.reopened || r.isReopened || logs.length > 0 || r.stage === 'REOPENED');

        if (stageFilter === 'OPEN' || stageFilter === 'active' || stageFilter === 'open') {
          if (isClosed) return false;
        } else if (stageFilter === 'CLOSED' || stageFilter === 'Closed') {
          if (!isClosed) return false;
        } else if (stageFilter === 'REOPENED' || stageFilter === 'Reopened') {
          if (!isReopened) return false;
        } else if (stageFilter === 'HEADS_UP' || stageFilter === 'Heads-Up') {
          if (isClosed) return false;
          const s = r.pipeline || r.stage || 'Heads-Up';
          if (s !== 'HEADS_UP' && s !== 'Heads-Up') return false;
        } else if (stageFilter === 'INITIAL_REPORT' || stageFilter === 'Initial') {
          if (isClosed) return false;
          const s = r.pipeline || r.stage || '';
          if (s !== 'INITIAL_REPORT' && s !== 'INITIAL' && s !== 'Initial') return false;
        } else if (stageFilter === 'INVESTIGATION' || stageFilter === 'Investigation') {
          if (isClosed) return false;
          const s = r.pipeline || r.stage || '';
          if (s !== 'INVESTIGATION' && s !== 'Investigation') return false;
        } else {
          const s = r.pipeline || r.stage || '';
          if (s !== stageFilter) return false;
        }
      }

      // Body Part filter
      if (selectedBodyPart) {
        if (!matchesBodyPart(r, selectedBodyPart)) return false;
      }

      // Category filter
      if (selectedCategory) {
        const cat = resolveHeadsUpCategory(r.categories || r.category || r.classification || r.type);
        if (cat !== selectedCategory) return false;
      }

      // Table Category Multi-select Filter
      if (tableCategoryFilter.length > 0) {
        const cat = resolveHeadsUpCategory(r.categories || r.category || r.classification || r.type);
        if (!tableCategoryFilter.includes(cat)) return false;
      }

      // Table Severity Multi-select Filter
      if (tableSeverityFilter.length > 0) {
        const s = String(r.actualSeverity || r.potentialSeverity || r.severity || '').toLowerCase();
        let sev = 'LOW';
        if (s.includes('crit') || s === '4' || s === '5') sev = 'CRITICAL';
        else if (s.includes('high') || s === '3') sev = 'HIGH';
        else if (s.includes('med') || s === '2') sev = 'MEDIUM';
        if (!tableSeverityFilter.includes(sev)) return false;
      }

      // Table Stage Multi-select Filter
      if (tableStageFilter.length > 0) {
        const isClosed = r.status === 'closed' || r.status === 'Closed' || r.pipeline === 'Closed' || r.stage === 'CLOSED';
        const logs = r.reopenLogs || r.reopenedLogs || r.reopenHistory || [];
        const isReopened = !isClosed && (r.reopened || r.isReopened || logs.length > 0 || r.stage === 'REOPENED');
        const rawStage = r.pipeline || r.stage || 'Heads-Up';

        const matchesAnyStage = tableStageFilter.some(sf => {
          if (sf === 'OPEN') return !isClosed;
          if (sf === 'CLOSED') return isClosed;
          if (sf === 'REOPENED') return isReopened;
          if (sf === 'HEADS_UP') return !isClosed && (rawStage === 'HEADS_UP' || rawStage === 'Heads-Up');
          if (sf === 'INITIAL_REPORT') return !isClosed && (rawStage === 'INITIAL_REPORT' || rawStage === 'INITIAL' || rawStage === 'Initial');
          if (sf === 'INVESTIGATION') return !isClosed && (rawStage === 'INVESTIGATION' || rawStage === 'Investigation');
          return rawStage.toUpperCase() === sf.toUpperCase();
        });
        if (!matchesAnyStage) return false;
      }

      // Table Contractor Multi-select Filter
      if (tableContractorFilter.length > 0) {
        const cName = String(r.contractorsInvolved || r.contractor || "Unassigned").trim();
        const matchesContractor = tableContractorFilter.some(selectedC => {
          return cName.toLowerCase() === selectedC.toLowerCase() ||
                 cName.toLowerCase().includes(selectedC.toLowerCase()) ||
                 selectedC.toLowerCase().includes(cName.toLowerCase());
        });
        if (!matchesContractor) return false;
      }

      return true;
    });
  }, [displayedIncidents, stageFilter, selectedCategory, selectedBodyPart, tableCategoryFilter, tableSeverityFilter, tableStageFilter, tableContractorFilter]);

  /* Generate and Download PDF Stats */
  const handleDownloadPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      await generateIncidentStatsPdf({
        agg,
        filters: {
          selectedBuildings,
          selectedContractors,
          selectedBuilding: selectedBuildings.join(', '),
          selectedContractor: selectedContractors.join(', '),
          selectedDateRange,
          startDate,
          endDate
        },
        bodyParts: {
          frontParts,
          backParts,
          bodyPartsSummary
        },
        currentUser
      });
    } catch (err) {
      console.error("Failed to generate PDF", err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="im-dashboard-container">
      {/* ── Hero ── */}
      <div className="dash-hero">
        <div className="dash-hero-l">
          <div className="dash-hero-icon"><Icons.alert /></div>
          <div>
            <h1>Incident Analytics</h1>
            <p>Severity, investigation pipeline & injury analysis</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Icons.download /> {isGeneratingPdf ? "Generating PDF..." : "Download PDF"}
            </button>
          )}
          <button className="mod-btn-primary" onClick={() => navigate("/incident-management/create")}>+ Report Incident</button>
        </div>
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
        <select value={selectedDateRange} onChange={e => handleRangeChange(e.target.value)}>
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
        />

        <span className="dfl">To</span>
        <input
          type="date"
          className="dash-filter-date"
          value={endDate}
          onChange={e => handleEndDateChange(e.target.value)}
          title="To Date"
        />

        {(selectedBuildings.length > 0 || selectedContractors.length > 0 || selectedBodyPart || (selectedDateRange && selectedDateRange !== '13m') || (selectedDateRange === 'custom' && (startDate || endDate))) && (
          <button
            type="button"
            className="btn btn-outline"
            style={{ borderColor: 'transparent', color: '#E32B50', padding: '6px 12px', background: 'rgba(227, 43, 80, 0.05)' }}
            onClick={() => {
              setSelectedBuildings([]);
              setSelectedContractors([]);
              setSelectedBodyPart(null);
              setSelectedDateRange("13m");
              const bounds = getDateRangeBounds("13m");
              setStartDate(bounds.startDate);
              setEndDate(bounds.endDate);
            }}
            title="Clear all filters"
          >
            Clear
          </button>
        )}
      </div>

      {/* ── KPIs ── */}
      <div className="dash-kpis">
        <StatCard label="Total Incidents" value={agg.total} icon={Icons.alert} sub={`${agg.active} active`} accent="#131E40" />
        <StatCard label="Active" value={agg.active} icon={Icons.activity} sub="in progress" accent="#E32B50" valColor="#E32B50" throb={agg.active > 0 ? 'throb-red' : ''} />
        <StatCard label="Needs Action" value={agg.needsAction} icon={Icons.todo} sub="open items" accent="#C07D10" valColor="#C07D10" throb={agg.needsAction > 0 ? 'throb-amber' : ''} />
        <StatCard label="Closed" value={agg.closed} icon={Icons.check} sub="resolved" accent="#7BBE97" valColor="#7BBE97" />
      </div>

      {/* ── Pipeline ── */}
      <div className="panel">
        <div className="panel-head">
          <span className="panel-title">Investigation Pipeline</span>
          <span className="panel-sub">Click a stage to filter the table below &middot; <span className="chip-badge">{agg.total} total</span></span>
        </div>
        <div className="panel-body">
          <div className="pipe-flow">
            {agg.pipeline.map(s => {
              const safeColor = s.color === '#131E40' ? 'var(--accent-primary, #3B82F6)' : s.color;
              const cardKey = s.key || (s.label === 'Heads-Up' ? 'HEADS_UP' : s.label === 'Initial' ? 'INITIAL_REPORT' : s.label === 'Investigation' ? 'INVESTIGATION' : s.label === 'Closed' ? 'CLOSED' : s.label);
              const isCardActive = stageFilter === cardKey || stageFilter === s.label;
              return (
                <div key={s.label} className={`pstage ${isCardActive ? 'active' : ''}`} onClick={() => setStageFilter(isCardActive ? 'all' : cardKey)}>
                  <span className="pdot" style={{ background: safeColor }} />
                  <div>
                    <div className="pl">{s.label}</div>
                    <div className="pc" style={{ color: safeColor }}>{s.count}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Incident Categories & Severity Breakdown ── */}
      <div className="dash-row c2-wide">
        <div className="panel">
          <div className="panel-head">
            <span className="panel-title">Incident Categories</span>
            <span className="chip-badge">{agg.typesTotal} total</span>
          </div>
          <div className="panel-body">
            {agg.types.map(x => {
              const isSelected = selectedCategory === x.type;
              return (
                <div
                  className={`nbar ${isSelected ? 'active' : ''}`}
                  key={x.type}
                  onClick={() => setSelectedCategory(prev => prev === x.type ? null : x.type)}
                  style={{
                    cursor: 'pointer',
                    padding: '6px 8px',
                    borderRadius: '8px',
                    background: isSelected ? 'rgba(59, 130, 246, 0.08)' : 'transparent',
                    border: isSelected ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid transparent',
                    transition: 'all 0.15s ease'
                  }}
                  title={`Click to filter table by ${x.type}`}
                >
                  <div className="nbar-top">
                    <span className="nbar-label">
                      <span className="hbar-sw" style={{ background: x.color }} />
                      <span style={{ fontWeight: isSelected ? 700 : 500, color: isSelected ? 'var(--accent-primary, #3b82f6)' : undefined }}>
                        {x.type}
                      </span>
                    </span>
                    <span className="nbar-val" style={{ color: x.color, fontWeight: 700 }}>{x.count}</span>
                  </div>
                  <div className="nbar-track">
                    <div className="nbar-fill" style={{ width: `${(x.count / maxT) * 100}%`, background: x.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><span className="panel-title">Severity Breakdown</span></div>
          <div className="panel-body">
            <div className="mini-grid">
              {agg.severity.map(s => (
                <div key={s.level} className="mini" style={{ '--mini-bg': hexA(s.color, 0.08), borderColor: hexA(s.color, 0.35) }}>
                  <div className="mini-lbl" style={{ color: s.color }}>{s.level}</div>
                  <div className="mini-val" style={{ color: s.color }}>{s.count}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Body Parts ── */}
      <div className="bp-container panel">
        <div className="bp-header">
          <div className="bp-title-group">
            <span className="bp-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
            </span>
            <div>
              <h2 className="bp-title">Body Parts – Incident Summary</h2>
              <p className="bp-subtitle">Overview of affected body parts &middot; Click any tracking bar to view matching incidents</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {selectedBodyPart && (
              <div className="bp-active-filter-alert">
                <span>Selected: <strong>{selectedBodyPart}</strong></span>
                <button
                  type="button"
                  className="bp-scroll-btn"
                  onClick={() => tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  title="Scroll to incident records"
                >
                  View Incidents ↓
                </button>
                <button
                  type="button"
                  className="bp-clear-sm-btn"
                  onClick={() => setSelectedBodyPart(null)}
                  title="Clear selection"
                >
                  ✕
                </button>
              </div>
            )}
            <div className="bp-legend-gradient">
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Fewer</span>
              <div className="bp-grad-bar"></div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>More</span>
            </div>
          </div>
        </div>

        <div className="bp-grid">
          {/* Front View */}
          <div className="bp-card">
            <div className="bp-card-head">
              <span style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', color: '#3B82F6', fontWeight: 600 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                Front View
              </span>
            </div>
            <div className="bp-card-body">
              <div className="bp-figure">
                <BodyMap
                  data={frontParts}
                  view="front"
                  selectedPart={selectedBodyPart}
                  onSelectPart={handleBodyPartClick}
                />
              </div>
              <div className="bp-list">
                {frontParts.map((b, i) => {
                  const col = b.count >= 5 ? '#E32B50' : b.count >= 3 ? '#C07D10' : '#7BBE97';
                  const isSelected = selectedBodyPart === b.part;
                  return (
                    <div
                      className={`rank-row ${isSelected ? 'selected-part' : ''}`}
                      key={b.part}
                      onClick={() => handleBodyPartClick(b.part)}
                      title={`Click to filter incidents by ${b.part}`}
                      role="button"
                      tabIndex={0}
                    >
                      <span className="rank-num">{i + 1}</span>
                      <div className="rank-main">
                        <div className="rank-name" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>{b.part}</span>
                          {isSelected && <span className="rank-selected-tag">Active Filter</span>}
                        </div>
                        <div className="nbar-track" style={{ marginTop: '5px' }}>
                          <div className="nbar-fill" style={{ width: `${(b.count / maxB) * 100}%`, background: col }} />
                        </div>
                      </div>
                      <span className="rank-val" style={{ color: col }}>{b.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="bp-legend-dots">
              <span><span className="dot" style={{ background: '#7BBE97' }} /> 1 - 2 <small>Low</small></span>
              <span><span className="dot" style={{ background: '#C07D10' }} /> 3 - 4 <small>Medium</small></span>
              <span><span className="dot" style={{ background: '#E32B50' }} /> 5 or more <small>High</small></span>
            </div>
          </div>

          {/* Back View */}
          <div className="bp-card">
            <div className="bp-card-head">
              <span style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', color: '#3B82F6', fontWeight: 600 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                Back View
              </span>
            </div>
            <div className="bp-card-body">
              <div className="bp-figure">
                <BodyMap
                  data={backParts}
                  view="back"
                  selectedPart={selectedBodyPart}
                  onSelectPart={handleBodyPartClick}
                />
              </div>
              <div className="bp-list">
                {backParts.map((b, i) => {
                  const col = b.count >= 5 ? '#E32B50' : b.count >= 3 ? '#C07D10' : '#7BBE97';
                  const isSelected = selectedBodyPart === b.part;
                  return (
                    <div
                      className={`rank-row ${isSelected ? 'selected-part' : ''}`}
                      key={b.part}
                      onClick={() => handleBodyPartClick(b.part)}
                      title={`Click to filter incidents by ${b.part}`}
                      role="button"
                      tabIndex={0}
                    >
                      <span className="rank-num">{i + 1}</span>
                      <div className="rank-main">
                        <div className="rank-name" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>{b.part}</span>
                          {isSelected && <span className="rank-selected-tag">Active Filter</span>}
                        </div>
                        <div className="nbar-track" style={{ marginTop: '5px' }}>
                          <div className="nbar-fill" style={{ width: `${(b.count / maxB) * 100}%`, background: col }} />
                        </div>
                      </div>
                      <span className="rank-val" style={{ color: col }}>{b.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="bp-legend-dots">
              <span><span className="dot" style={{ background: '#7BBE97' }} /> 1 - 2 <small>Low</small></span>
              <span><span className="dot" style={{ background: '#C07D10' }} /> 3 - 4 <small>Medium</small></span>
              <span><span className="dot" style={{ background: '#E32B50' }} /> 5 or more <small>High</small></span>
            </div>
          </div>
        </div>

        {/* Summary Row */}
        <div className="bp-summary-row">
          <div className="bp-sum-card bp-sum-main">
            <div className="bp-sum-icon"><Icons.todo /></div>
            <div>
              <div className="bp-sum-lbl">Total Affected Body Parts</div>
              <div className="bp-sum-val" style={{ color: '#3B82F6' }}>{bodyPartsSummary.totalPartsCount}</div>
            </div>
          </div>
          <div className="bp-sum-card">
            <div className="bp-sum-dot"><span style={{ background: '#E32B50' }} /></div>
            <div>
              <div className="bp-sum-lbl" style={{ color: '#E32B50' }}>High (5 or more)</div>
              <div className="bp-sum-val" style={{ color: '#E32B50' }}>{bodyPartsSummary.highCount}</div>
            </div>
          </div>
          <div className="bp-sum-card">
            <div className="bp-sum-dot"><span style={{ background: '#C07D10' }} /></div>
            <div>
              <div className="bp-sum-lbl" style={{ color: '#C07D10' }}>Medium (3 - 4)</div>
              <div className="bp-sum-val" style={{ color: '#C07D10' }}>{bodyPartsSummary.medCount}</div>
            </div>
          </div>
          <div className="bp-sum-card">
            <div className="bp-sum-dot"><span style={{ background: '#7BBE97' }} /></div>
            <div>
              <div className="bp-sum-lbl" style={{ color: '#7BBE97' }}>Low (1 - 2)</div>
              <div className="bp-sum-val" style={{ color: '#7BBE97' }}>{bodyPartsSummary.lowCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Incidents Table ── */}
      <div ref={tableRef} className="panel dash-tablecard">
        <div className="panel-head" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="panel-title">Incidents ({filteredIncidents.length})</span>
            {selectedBodyPart && (
              <span className="bp-filter-pill">
                <span>Body Part: <strong>{selectedBodyPart}</strong></span>
                <button
                  type="button"
                  className="bp-clear-btn"
                  onClick={() => setSelectedBodyPart(null)}
                  title="Clear body part filter"
                >
                  ✕
                </button>
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {selectedCategory && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: 'transparent', color: '#E8663A', padding: '6px 12px', background: 'rgba(232, 102, 58, 0.08)', height: '32px', fontSize: '12px', fontWeight: 600 }}
                onClick={() => setSelectedCategory(null)}
                title="Clear incident category filter"
              >
                Clear Category: {selectedCategory} ✕
              </button>
            )}
            {selectedBodyPart && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: 'transparent', color: '#3B82F6', padding: '6px 12px', background: 'rgba(59, 130, 246, 0.08)', height: '32px', fontSize: '12px' }}
                onClick={() => setSelectedBodyPart(null)}
                title="Clear body part filter"
              >
                Clear Body Part
              </button>
            )}
            {stageFilter !== 'all' && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ borderColor: 'transparent', color: '#E32B50', padding: '6px 12px', background: 'rgba(227, 43, 80, 0.05)', height: '32px' }}
                onClick={() => setStageFilter('all')}
                title="Clear stage filter"
              >
                Clear Stage
              </button>
            )}
          </div>
        </div>
        <div className="table-wrap">
          {loading ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading analytics data...</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Ref.No</th>
                  <th>Title</th>
                  <th>Date</th>
                  <th>Incident Category</th>
                  <th>Injured Body Parts</th>
                  <th>Severity</th>
                  <th>Stage</th>
                  <th>Contractor</th>
                </tr>
                <tr style={{ background: "var(--bg-card)" }}>
                  <th></th>
                  <th></th>
                  <th></th>
                  <th>
                    <TableMultiSelectFilter
                      options={HEADS_UP_INCIDENT_CATEGORIES.map(c => ({ label: c, value: c }))}
                      selected={tableCategoryFilter}
                      onChange={setTableCategoryFilter}
                      placeholder="All"
                    />
                  </th>
                  <th></th>
                  <th>
                    <TableMultiSelectFilter
                      options={[
                        { label: "Critical", value: "CRITICAL" },
                        { label: "High", value: "HIGH" },
                        { label: "Medium", value: "MEDIUM" },
                        { label: "Low", value: "LOW" },
                      ]}
                      selected={tableSeverityFilter}
                      onChange={setTableSeverityFilter}
                      placeholder="All"
                    />
                  </th>
                  <th>
                    <TableMultiSelectFilter
                      options={[
                        { label: "Open", value: "OPEN" },
                        { label: "Heads-Up (1h)", value: "HEADS_UP" },
                        { label: "Initial Report (24h)", value: "INITIAL_REPORT" },
                        { label: "Investigation (7d)", value: "INVESTIGATION" },
                        { label: "Closed", value: "CLOSED" },
                        { label: "Reopened", value: "REOPENED" }
                      ]}
                      selected={tableStageFilter}
                      onChange={setTableStageFilter}
                      placeholder="All"
                    />
                  </th>
                  <th>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <TableMultiSelectFilter
                          options={contractorOptions}
                          selected={tableContractorFilter}
                          onChange={setTableContractorFilter}
                          placeholder="All"
                          align="right"
                        />
                      </div>
                      {(tableCategoryFilter.length > 0 || tableSeverityFilter.length > 0 || tableStageFilter.length > 0 || tableContractorFilter.length > 0) && (
                        <button
                          type="button"
                          className="mod-btn-outline"
                          style={{ padding: "2px 8px", fontSize: "11px", height: "26px", whiteSpace: "nowrap" }}
                          title="Clear table filters"
                          onClick={() => {
                            setTableCategoryFilter([]);
                            setTableSeverityFilter([]);
                            setTableStageFilter([]);
                            setTableContractorFilter([]);
                          }}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredIncidents.length > 0 ? filteredIncidents.map(r => {
                  const s = String(r.actualSeverity || r.potentialSeverity || r.severity || '').toLowerCase();
                  let sev = 'LOW';
                  if (s.includes('crit') || s === '4' || s === '5') sev = 'CRITICAL';
                  else if (s.includes('high') || s === '3') sev = 'HIGH';
                  else if (s.includes('med') || s === '2') sev = 'MEDIUM';

                  const stage = r.pipeline || r.stage || 'Heads-Up';
                  const stageColor = stage.includes('Head') ? '#C07D10' : stage.includes('Init') ? '#E32B50' : stage.includes('Invest') ? '#131E40' : '#A1A5B3';
                  const incidentParts = getIncidentStandardParts(r);

                  return (
                    <tr key={r.id || Math.random()} style={{ cursor: 'pointer' }} onClick={() => navigate(`/incident-management/details/${r.id}`)}>
                      <td className="code">{r.caseNumber || (r.id ? `INC-2026-${String(r.id).padStart(4, '0')}` : '—')}</td>
                      <td style={{ fontWeight: 600, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.title || ''}>
                        {r.title || '—'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateStr(r.incidentDate || r.date || r.createdAt)}</td>
                      <td>{resolveHeadsUpCategory(r.categories || r.category || r.classification || r.type)}</td>
                      <td>
                        {incidentParts && incidentParts.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '240px' }}>
                            {incidentParts.map((pt, pIdx) => {
                              const isMatch = selectedBodyPart === pt;
                              return (
                                <span
                                  key={pIdx}
                                  style={{
                                    display: 'inline-block',
                                    fontSize: '11px',
                                    padding: '2px 7px',
                                    borderRadius: '6px',
                                    fontWeight: isMatch ? '700' : '500',
                                    background: isMatch ? 'rgba(59, 130, 246, 0.18)' : 'var(--bg-dark, #F3F4F6)',
                                    color: isMatch ? '#2563EB' : 'var(--text-muted, #4B5563)',
                                    border: isMatch ? '1px solid #3B82F6' : '1px solid transparent'
                                  }}
                                >
                                  {pt}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                        )}
                      </td>
                      <td><span className="sev-badge" style={{ background: hexA(sevHex(sev), 0.14), color: sevHex(sev) }}>{sev}</span></td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: stageColor }} />
                          {stage}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                          <ContractorLogo
                            logoVal={findContractorLogo(r.contractorsInvolved || r.contractor, contractorsList)}
                            name={r.contractorsInvolved || r.contractor || "Unassigned"}
                            size={24}
                          />
                          <span>{r.contractorsInvolved || r.contractor || "—"}</span>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan="8" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>No incidents match the criteria.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
