import React, { useState, useEffect, useRef } from "react";
import ReactDOM from "react-dom";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import { createHeadsUp } from "../../../services/incidentService";
import "../../../styles/module-shared.css";
import "./IMList.css";
import FloorDrawing from "../../../pages/Request/FloorDrawing/FloorDrawing";
import { FLOOR_PDFS } from "../../../data/pdfMapping";
import { ZONE_MAPPING } from "../../../data/zones";
import { BUILDINGS } from "../../../data/buildings";
import { getBuildings, getRooms, getFloors, getContractors, getUserContactDetails, fetchCurrentUserContact } from "../../../services/authService";
import IncidentCategoryDropdown from "../components/IncidentCategoryDropdown";
import IncidentCategoryReferenceTable from "../components/IncidentCategoryReferenceTable";
import SeverityDropdown, { getCategorySeverityConfig } from "../components/SeverityDropdown";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import { parseCopenhagenDateTime } from "../../../utils/dateUtils";
import IncidentPhotoUploader from "../components/IncidentPhotoUploader";
import {
  SAFETY_CATEGORIES,
  getSafetySubcategories,
  formatSafetySubcategoryForSubmit,
} from "../../../data/safetyCategories";
import { enqueueOfflineSubmission } from "../../../utils/offlineLocalDb";
import { isAppOnline, isOfflineNetworkError } from "../../../utils/offlineSyncManager";

export const AnalogTimePicker = ({ initialTime, onSave, onCancel }) => {
  const [hour, setHour] = useState(12);
  const [minute, setMinute] = useState(0);
  const [mode, setMode] = useState("hour");

  useEffect(() => {
    if (initialTime) {
      const [h, m] = initialTime.split(":").map(Number);
      if (!isNaN(h)) setHour(h);
      if (!isNaN(m)) setMinute(m);
    }
  }, [initialTime]);

  const handleSave = (e) => {
    e.stopPropagation();
    const formattedHour = String(hour).padStart(2, "0");
    const formattedMinute = String(minute).padStart(2, "0");
    onSave(`${formattedHour}:${formattedMinute}`);
  };

  const size = 220;
  const radius = size / 2;
  const center = radius;

  const renderHourNumbers = () => {
    const items = [];
    for (let h = 1; h <= 12; h++) {
      const angle = ((h * 30 - 90) * Math.PI) / 180;
      const r = radius - 25;
      const x = center + r * Math.cos(angle);
      const y = center + r * Math.sin(angle);
      const isSelected = hour === h;
      items.push(
        <div key={`out-${h}`} onClick={(e) => { e.stopPropagation(); setHour(h); setMode("minute"); }} className={`time-dial-number ${isSelected ? "selected" : ""}`} style={{ left: `${x}px`, top: `${y}px` }}>
          {h}
        </div>
      );
    }
    for (let h = 13; h <= 24; h++) {
      const displayH = h === 24 ? 0 : h;
      const angle = (((h - 12) * 30 - 90) * Math.PI) / 180;
      const r = radius - 55;
      const x = center + r * Math.cos(angle);
      const y = center + r * Math.sin(angle);
      const isSelected = hour === displayH;
      items.push(
        <div key={`in-${h}`} onClick={(e) => { e.stopPropagation(); setHour(displayH); setMode("minute"); }} className={`time-dial-number inner ${isSelected ? "selected" : ""}`} style={{ left: `${x}px`, top: `${y}px` }}>
          {displayH === 0 ? "00" : displayH}
        </div>
      );
    }
    return items;
  };

  const renderMinuteNumbers = () => {
    const items = [];
    for (let m = 0; m < 60; m += 5) {
      const angle = ((m * 6 - 90) * Math.PI) / 180;
      const r = radius - 25;
      const x = center + r * Math.cos(angle);
      const y = center + r * Math.sin(angle);
      const isSelected = Math.round(minute / 5) * 5 === m;
      items.push(
        <div key={m} onClick={(e) => { e.stopPropagation(); setMinute(m); }} className={`time-dial-number ${isSelected ? "selected" : ""}`} style={{ left: `${x}px`, top: `${y}px` }}>
          {String(m).padStart(2, "0")}
        </div>
      );
    }
    return items;
  };

  let handAngle = 0;
  let handLength = radius - 25;
  if (mode === "hour") {
    const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    handAngle = h * 30 - 90;
    if (hour === 0 || hour > 12) {
      handLength = radius - 55;
    }
  } else {
    handAngle = minute * 6 - 90;
  }
  const handRad = (handAngle * Math.PI) / 180;
  const handX = center + handLength * Math.cos(handRad);
  const handY = center + handLength * Math.sin(handRad);

  return ReactDOM.createPortal(
    <div className="timekeeper-modal-overlay" onClick={(e) => { e.stopPropagation(); onCancel(); }}>
      <div className="timekeeper-modal-container custom-picker" onClick={(e) => e.stopPropagation()}>
        <div className="timekeeper-header">
          <div className="timekeeper-time-display">
            <span className={`timekeeper-time-unit ${mode === "hour" ? "active" : ""}`} onClick={(e) => { e.stopPropagation(); setMode("hour"); }}>
              {String(hour).padStart(2, "0")}
            </span>
            <span className="timekeeper-time-colon">:</span>
            <span className={`timekeeper-time-unit ${mode === "minute" ? "active" : ""}`} onClick={(e) => { e.stopPropagation(); setMode("minute"); }}>
              {String(minute).padStart(2, "0")}
            </span>
          </div>
        </div>
        <div className="timekeeper-dial-wrapper">
          <div className="timekeeper-dial" style={{ width: `${size}px`, height: `${size}px` }}>
            <svg className="timekeeper-hand-svg" width={size} height={size}>
              <line x1={center} y1={center} x2={handX} y2={handY} stroke="#0ea5e9" strokeWidth="2" />
              <circle cx={center} cy={center} r="4" fill="#0ea5e9" />
              <circle cx={handX} cy={handY} r="14" fill="rgba(14, 165, 233, 0.3)" />
              <circle cx={handX} cy={handY} r="4" fill="#0ea5e9" />
            </svg>
            {mode === "hour" ? renderHourNumbers() : renderMinuteNumbers()}
          </div>
        </div>
        <div className="timekeeper-modal-actions">
          <button type="button" className="timekeeper-modal-btn" onClick={(e) => { e.stopPropagation(); onCancel(); }}>Cancel</button>
          <button type="button" className="timekeeper-modal-btn" onClick={handleSave}>OK</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

const CreateIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" />
  </svg>
);

const SignaturePad = ({ value, onChange, onClear }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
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
    const { x, y } = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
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
          height: 280,
          background: "#f8fafc",
          touchAction: "none",
          overflow: "hidden"
        }}
      >
        {!value && <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", color: "var(--text-muted)", pointerEvents: "none", fontSize: 14 }}>Draw your signature here</div>}
        <canvas
          ref={canvasRef}
          width={800}
          height={280}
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

const severityOptions = [
  { level: 1, label: "1 - Insignificant", desc: "Small injury/bruises or no local damage" },
  { level: 2, label: "2 - Minor", desc: "Minor injury or small spill cleaned up immediately" },
  { level: 3, label: "3 - Moderate", desc: "Serious injury (no absence) or serious damage/major spills" },
  { level: 4, label: "4 - Critical", desc: "One or more injuries (permanent) or damage hard to reverse" },
  { level: 5, label: "5 - Catastrophic", desc: "One or more deaths or irreversible damage" }
];

const projects = [
  { id: "m3-south", name: "M3 South", buildings: ["Block A", "Block B", "Block C", "Level 3", "Block E"] },
  { id: "m3-north", name: "M3 North", buildings: ["Zone C", "South Yard", "Logistics Area", "Tank Farm", "Zone D"] },
  { id: "m3-infra", name: "M3 Infrastructure", buildings: ["Basement", "Workshop", "Block D", "Zone A", "Block F"] }
];


const incidentCategories = [
  "Near Miss", "No Treatment Injury", "First Aid Injury", "Medical Treatment Injury",
  "Restricted Work Injury", "Lost Time Injury", "Permanent Disability", "Fatality",
  "Occupational Illness", "Environmental Incident", "Property Damage"
];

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
  } catch {
    return {};
  }
};

const initialForm = {
  project: "M3 South", title: "", date: "", time: "", location: "", floor: "", specificLocation: "", contractor: "", subContractor: "",
  categories: [], safetyCategory: "", subcategory: "", customSubcategory: "", actual: "", potential: "", description: "", consequence: "",
  envSpillType: [], envSpillOther: "", envSpilledWhat: "", envCause: "", envQuantity: "", envSpecify: [], envSpecifyOther: "",
  immActions: [],
  gatekeeperInformed: null, gatekeeperName: "",
  noFurtherInvestigation: false,
  lateSubmissionReason: "",
  submitterName: getLoggedInUser(), submitterEmail: "", submitterPhone: "", signature: false
};

function IMCreate() {
  const navigate = useNavigate();
  const initialContact = getUserContactDetails();
  const [form, setForm] = useState(() => ({
    ...initialForm,
    submitterName: initialForm.submitterName && initialForm.submitterName !== "User" ? initialForm.submitterName : (initialContact.name || initialForm.submitterName),
    submitterEmail: initialContact.email || "",
    submitterPhone: initialContact.phone || "",
  }));
  const [userContact, setUserContact] = useState(initialContact);
  const submitterEditedRef = React.useRef({ name: false, email: false, phone: false });
  const [submitted, setSubmitted] = useState(false);
  const [submittedMode, setSubmittedMode] = useState("online");

  useEffect(() => {
    fetchCurrentUserContact().then(c => {
      if (c) {
        setUserContact(c);
        setForm(prev => ({
          ...prev,
          submitterName: (!submitterEditedRef.current.name && (c.name || prev.submitterName)) ? (c.name || prev.submitterName) : prev.submitterName,
          submitterEmail: !submitterEditedRef.current.email ? (c.email || "") : prev.submitterEmail,
          submitterPhone: !submitterEditedRef.current.phone ? (c.phone || "") : prev.submitterPhone,
        }));
      }
    });
  }, []);
  const [errors, setErrors] = useState({});
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempTime, setTempTime] = useState("");
  const [showActionTimePicker, setShowActionTimePicker] = useState(null);
  const [tempActionTime, setTempActionTime] = useState("");
  const [showDateHelp, setShowDateHelp] = useState(false);
  const [showTimeHelp, setShowTimeHelp] = useState(false);
  const [showConsequenceHelp, setShowConsequenceHelp] = useState(false);
  const [showImmActionsHelp, setShowImmActionsHelp] = useState(false);
  const [showCategoryReferenceTable, setShowCategoryReferenceTable] = useState(false);

  // Location Selection States
  const [building, setBuilding] = useState("");
  const [level, setLevel] = useState("");
  const [selectedRooms, setSelectedRooms] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [buildingsList, setBuildingsList] = useState([]);
  const [floorsList, setFloorsList] = useState([]);
  const [roomsList, setRoomsList] = useState([]);
  const [contractorsList, setContractorsList] = useState([]);
  const [isLoadingSelectors, setIsLoadingSelectors] = useState(true);
  const [roomStatusMap, setRoomStatusMap] = useState({});
  const [locationMapImage, setLocationMapImage] = useState(null);
  const [huPhotos, setHuPhotos] = useState([]);

  const currentUser = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const modCtx = getModuleUserContext("incident-management", currentUser);
  const rawRole = (modCtx.effectiveRole || localStorage.getItem("UserType") || currentUser?.role || "").toUpperCase();
  const isContractor = modCtx.isContractor;
  const isObserver = modCtx.isObserver;
  const isDepartment = modCtx.isDepartment;
  const isAdmin = modCtx.isAdmin;
  const contractorId = modCtx.contractorId;
  const departmentId = modCtx.departmentId;

  const myContractor = React.useMemo(() => {
    if (!isContractor) return null;
    return (
      contractorsList.find((c) =>
        (contractorId && (String(c.id) === String(contractorId) || String(c.subcontractor_id) === String(contractorId))) ||
        (currentUser?.subContractorName && (c.subContractorName === currentUser.subContractorName || c.company_name === currentUser.subContractorName)) ||
        (currentUser?.contractorName && (c.subContractorName === currentUser.contractorName || c.company_name === currentUser.contractorName)) ||
        (currentUser?.username && (c.username === currentUser.username || String(c.subContractorName || c.company_name || c.name || "").toLowerCase() === String(currentUser.username).toLowerCase()))
      ) || (contractorsList.length === 1 ? contractorsList[0] : null)
    );
  }, [isContractor, contractorsList, contractorId, currentUser]);

  const myContractorName =
    myContractor?.subContractorName ||
    myContractor?.company_name ||
    myContractor?.name ||
    currentUser?.subContractorName ||
    currentUser?.contractorName ||
    (contractorsList.some(c => c.subContractorName === currentUser?.companyName || c.company_name === currentUser?.companyName) ? (currentUser?.companyName || currentUser?.company_name) : "") ||
    "";

  const getHeadsUpSlaInfo = () => {
    if (!form.date) return { isLate: false, deadline: null, deadlineStr: "" };
    const timeStr = form.time || "00:00";
    const incDt = parseCopenhagenDateTime(form.date, timeStr) || new Date(`${form.date}T${timeStr}:00`);
    if (!incDt || isNaN(incDt.getTime())) return { isLate: false, deadline: null, deadlineStr: "" };
    const deadline = new Date(incDt.getTime() + 1 * 60 * 60 * 1000);
    const deadlineStr = deadline.toLocaleString("en-GB", {
      timeZone: "Europe/Copenhagen",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).replace(",", "");
    return {
      isLate: new Date().getTime() > deadline.getTime(),
      deadline,
      deadlineStr
    };
  };

  // Auto-set and lock contractor for contractor logins
  useEffect(() => {
    if (isContractor && myContractorName) {
      setForm((prev) => {
        if (prev.contractor !== myContractorName) {
          return { ...prev, contractor: myContractorName };
        }
        return prev;
      });
    }
  }, [isContractor, myContractorName]);

  useEffect(() => {
    const loadSelectors = async () => {
      try {
        const [buildingsRes, floorsRes, roomsRes, contractorsRes] = await Promise.all([
          getBuildings(1, 1000).catch(() => null),
          getFloors(1, 1000).catch(() => null),
          getRooms(1, 20000).catch(() => null),
          getContractors(1, 1000).catch(() => null)
        ]);
        const rawBuildings = buildingsRes?.data ?? [];
        const sortedBuildings = Array.isArray(rawBuildings)
          ? [...rawBuildings].sort((a, b) => (a.building_name || a.name || "").localeCompare(b.building_name || b.name || "", undefined, { numeric: true, sensitivity: 'base' }))
          : [];
        setBuildingsList(sortedBuildings);
        const rawFloors = floorsRes?.data?.rows ?? floorsRes?.data ?? floorsRes;
        setFloorsList(Array.isArray(rawFloors) ? rawFloors : []);
        const rawRooms = roomsRes?.data?.rows ?? roomsRes?.data ?? roomsRes;
        setRoomsList(Array.isArray(rawRooms) ? rawRooms : []);
        const rawContractors = contractorsRes?.data?.rows ?? contractorsRes?.data ?? contractorsRes;
        setContractorsList(Array.isArray(rawContractors) ? rawContractors : []);
      } catch (err) {
        console.error("Failed to load request form selector data", err);
      } finally {
        setIsLoadingSelectors(false);
      }
    };
    loadSelectors();
  }, []);

  const levels = building ? floorsList.filter(f => String(f.build_id) === String(building)).map(f => f.floor_name) : [];

  const selectedPdf = React.useMemo(() => {
    if (!building || !level) return "";
    const dbBuilding = buildingsList.find(b => String(b.build_id || b.id) === String(building));
    const bName = dbBuilding ? dbBuilding.building_name : "";
    if (!bName) return "";
    const staticB = BUILDINGS.find(item => item.name.toLowerCase().trim() === bName.toLowerCase().trim());
    const staticBuildingId = staticB ? staticB.id : "";
    if (!staticBuildingId) return "";
    const pdfsForBuilding = FLOOR_PDFS[staticBuildingId];
    if (!pdfsForBuilding) return "";
    if (pdfsForBuilding[level]) return pdfsForBuilding[level];
    const levelLower = level.toLowerCase().trim();
    const foundKey = Object.keys(pdfsForBuilding).find(k =>
      k.toLowerCase().trim().includes(levelLower) || levelLower.includes(k.toLowerCase().trim())
    );
    return foundKey ? pdfsForBuilding[foundKey] : "";
  }, [building, level, buildingsList]);

  const selectedZones = React.useMemo(() => {
    if (!level) return [];
    let zonesForLevel = ZONE_MAPPING[level] || [];
    if (zonesForLevel.length === 0) {
      const levelLower = level.toLowerCase().trim();
      const foundKey = Object.keys(ZONE_MAPPING).find(k =>
        k.toLowerCase().trim().includes(levelLower) || levelLower.includes(k.toLowerCase().trim())
      );
      if (foundKey) zonesForLevel = ZONE_MAPPING[foundKey];
    }
    return zonesForLevel;
  }, [level]);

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

    // Sync with form state for validation
    setForm(prev => ({
      ...prev,
      location: building,
      floor: level,
      specificLocation: formattedRooms
    }));
    if (errors.location) setErrors(prev => ({ ...prev, location: null }));
  };

  useEffect(() => {
    if (building && level) {
      setForm(prev => ({ ...prev, location: building, floor: level }));
      if (errors.location) setErrors(prev => ({ ...prev, location: null }));
    }
  }, [building, level]);

  const required = ["project", "title", "date", "time", "location", "floor", "specificLocation", "contractor"];
  const isEnv = form.categories.includes("Environmental Incident") || form.categories.some(c => c && c.toLowerCase().includes("environment"));

  const validate = () => {
    const errs = {};
    required.forEach(f => { if (!form[f]) errs[f] = "This field is required"; });
    if (form.categories.length === 0) errs.categories = "Select at least one category";
    if (!form.safetyCategory) errs.safetyCategory = "Safety Category is required";
    if (!form.subcategory) errs.subcategory = "Subcategory is required";
    if ((form.safetyCategory === "Other" || form.subcategory === "Please Fill") && !form.customSubcategory?.trim()) {
      errs.customSubcategory = "Please specify other safety category detail";
    }
    const currentCat = form.categories[0] || "";
    const sevConfig = getCategorySeverityConfig(currentCat, form.actual);
    const effActual = sevConfig.isActualFixed ? sevConfig.actualValue : form.actual;
    const effPotential = sevConfig.isPotentialFixed ? "N/A" : form.potential;

    if (!sevConfig.isActualNA && (!effActual || effActual === "N/A")) errs.actual = "Actual severity is required";
    if (!sevConfig.isPotentialFixed && (!effPotential || effPotential === "N/A")) errs.potential = "Potential severity is required";
    if (!form.description?.trim()) errs.description = "Description is required";
    if (!form.consequence?.trim()) errs.consequence = "Consequence is required";

    const sla = getHeadsUpSlaInfo();
    if (sla.isLate && !form.lateSubmissionReason?.trim()) {
      errs.lateSubmissionReason = "Reason for late submission is required because the 1-hour deadline has passed.";
    }

    form.immActions.forEach((act, idx) => {
      if (!act.action?.trim() || !act.responsible?.trim() || !act.date || !act.time) {
        if (!errs.immActions) errs.immActions = [];
        errs.immActions[idx] = {
          action: !act.action?.trim() ? "Action is required" : null,
          responsible: !act.responsible?.trim() ? "Responsible is required" : null,
          date: !act.date ? "Date is required" : null,
          time: !act.time ? "Time is required" : null,
        };
      }
    });

    if (isEnv) {
      if (!form.envSpillType || form.envSpillType.length === 0) {
        errs.envSpillType = "Select at least one type of spillage";
      } else if (form.envSpillType.includes("Other") && !form.envSpillOther?.trim()) {
        errs.envSpillOther = "Please specify other type of spillage";
      }
      if (!form.envSpilledWhat?.trim()) {
        errs.envSpilledWhat = "What has been spilled is required";
      }
      if (!form.envCause?.trim()) {
        errs.envCause = "Cause of spillage is required";
      }
      if (!form.envQuantity?.trim()) {
        errs.envQuantity = "Approximate quantity is required";
      }
      if (!form.envSpecify || form.envSpecify.length === 0) {
        errs.envSpecify = "Specify where the spillage entered";
      } else if (form.envSpecify.includes("Other") && !form.envSpecifyOther?.trim()) {
        errs.envSpecifyOther = "Please specify other entry location";
      }
    }

    return errs;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === "contractor" && isContractor) return;
    setForm(prev => {
      const next = { ...prev, [name]: type === "checkbox" ? checked : value };
      return next;
    });
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }));
  };

  const handleCategoryToggle = (cat) => {
    setForm(prev => {
      const newCats = prev.categories.includes(cat)
        ? prev.categories.filter(c => c !== cat)
        : [...prev.categories, cat];
      return { ...prev, categories: newCats };
    });
    if (errors.categories) setErrors(prev => ({ ...prev, categories: null }));
  };

  const handleEnvToggle = (field, val) => {
    setForm(prev => {
      const arr = prev[field] || [];
      const newArr = arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val];
      return { ...prev, [field]: newArr };
    });
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
    if (errors[`${field}Other`]) setErrors(prev => ({ ...prev, [`${field}Other`]: null }));
  };

  const addAction = () => setForm(prev => ({ ...prev, immActions: [...prev.immActions, { action: "", responsible: "", time: "", implemented: false }] }));
  const updateAction = (idx, field, val) => {
    setForm(prev => {
      const newActions = [...prev.immActions];
      newActions[idx][field] = val;
      return { ...prev, immActions: newActions };
    });
  };

  const submitHeadsUpForm = async (saveAsDraft = false) => {
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setIsLoadingSelectors(true); // Reusing for loading indicator
    try {
      const loggedUser = getLoggedInUserObj();
      const rawUid = loggedUser?.id ?? loggedUser?.userId;
      const resolvedUid = (rawUid !== undefined && rawUid !== null && rawUid !== "" && !isNaN(Number(rawUid))) ? Number(rawUid) : undefined;
      const sla = getHeadsUpSlaInfo();
      const submitCat = form.categories[0] || "";
      const submitSevConfig = getCategorySeverityConfig(submitCat, form.actual);
      const finalActual = submitSevConfig.isActualFixed ? submitSevConfig.actualValue : form.actual;
      const finalPotential = submitSevConfig.isPotentialFixed ? "N/A" : form.potential;
      const payload = {
        title: form.title,
        projectName: form.project,
        projectId: 1, // Dynamic if list exists
        incidentDate: form.date,
        incidentTime: form.time,
        buildingId: Number(building),
        buildingName: buildingsList.find(b => String(b.build_id) === String(building))?.building_name || "",
        origin: "Direct",
        floorLevel: level,
        specificLocation: form.specificLocation,
        contractorsInvolved: isContractor ? (myContractorName || form.contractor) : form.contractor,
        subContractor: form.subContractor ? form.subContractor.trim() : undefined,
        categories: form.categories,
        safetyCategory: form.safetyCategory ? form.safetyCategory.trim() : undefined,
        subcategory: form.safetyCategory
          ? (formatSafetySubcategoryForSubmit(form.safetyCategory, form.subcategory, form.customSubcategory) || undefined)
          : undefined,
        actualSeverity: finalActual && finalActual !== "N/A" ? Number(finalActual) : undefined,
        potentialSeverity: finalPotential && finalPotential !== "N/A" ? Number(finalPotential) : undefined,
        isHipo: Number(finalPotential) >= 4 || Number(finalActual) >= 4,
        descriptionWhatHappened: form.description,
        descriptionConsequence: form.consequence,
        isEnvironmental: isEnv,
        spillType: form.envSpillType.includes("Other") && form.envSpillOther ? [...form.envSpillType.filter(t => t !== "Other"), `Other: ${form.envSpillOther}`] : form.envSpillType,
        spillSubstance: form.envSpilledWhat,
        spillCause: form.envCause,
        spillQuantity: form.envQuantity,
        spillSystemEntered: form.envSpecify.includes("Other") && form.envSpecifyOther ? [...form.envSpecify.filter(s => s !== "Other"), `Other: ${form.envSpecifyOther}`] : form.envSpecify,
        immediateActions: form.immActions.map(a => ({
          action: a.action,
          responsible: a.responsible,
          timeImplemented: a.time,
          targetDate: form.date
        })),
        gatekeeperInformed: form.gatekeeperInformed,
        gatekeeperName: form.gatekeeperName,
        noFurtherInvestigation: form.noFurtherInvestigation || false,
        submittedBy: form.submitterName?.trim() || userContact.name || getLoggedInUser() || "User",
        submittedById: resolvedUid !== undefined ? resolvedUid : undefined,
        submittedByEmail: form.submitterEmail?.trim() || userContact.email || loggedUser?.email || undefined,
        submittedByPhone: form.submitterPhone?.trim() || userContact.phone || undefined,
        lateSubmissionReason: sla.isLate ? form.lateSubmissionReason?.trim() : undefined,
        signature: null,
        locationMapImage: locationMapImage || undefined,
        photos: huPhotos.length > 0 ? huPhotos.map(p => (typeof p === "object" && p?.data ? p.data : p)) : undefined,
        ...(saveAsDraft ? { saveAsDraft: true } : {}),
      };

      const queueOffline = async () => {
        await enqueueOfflineSubmission({
          module: "incidents",
          title: payload.title || "Incident Heads-Up",
          ownerUserId: resolvedUid !== undefined ? resolvedUid : null,
          ownerUserName: payload.submittedBy,
          ownerRole: loggedUser?.role || "DEPARTMENT",
          payload,
        });
        setSubmittedMode("offline");
        setSubmitted(true);
        setTimeout(() => navigate("/incident-management/list"), 1800);
      };

      if (!isAppOnline()) {
        await queueOffline();
        return;
      }

      try {
        await createHeadsUp(payload);
        setSubmittedMode(saveAsDraft ? "draft" : "online");
        setSubmitted(true);
        setTimeout(() => navigate("/incident-management/list"), 2000);
      } catch (apiErr) {
        if (isOfflineNetworkError(apiErr)) {
          await queueOffline();
          return;
        }
        throw apiErr;
      }
    } catch (err) {
      console.error("Failed to submit Heads-Up Notification", err);
      setErrors({ api: "Failed to submit. Please try again." });
    } finally {
      setIsLoadingSelectors(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitHeadsUpForm(false);
  };

  if (submitted) {
    return (
      <div className="mod-page">
        <div className="mod-card" style={{ maxWidth: 480, margin: "60px auto", textAlign: "center", padding: "48px 32px" }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--color-safe-bg)", color: "var(--color-safe)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <h3 style={{ color: "var(--text-main)", margin: "0 0 8px 0" }}>
            {submittedMode === "offline"
              ? "Saved to Offline LocalDB"
              : submittedMode === "draft"
                ? "Heads-Up Draft Saved"
                : "Heads-Up Notification Submitted"}
          </h3>
          <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.9rem" }}>
            {submittedMode === "offline"
              ? "You are currently offline. This report is saved locally and will automatically sync as a private Draft once your connection is restored. Redirecting to list..."
              : submittedMode === "draft"
                ? "Saved privately as Draft. Only you can view or publish it to Heads-Up. Redirecting to list..."
                : "The incident has been reported. Redirecting to list..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mod-page">
      <PageHeader
        title="Report New Incident"
        subtitle="Heads-Up Notification"
        icon={<CreateIcon />}
        breadcrumbs={[{ label: "Home" }, { label: "Incident Management" }, { label: "Report Incident" }]}
        actions={
          <button className="mod-btn-outline" onClick={() => navigate("/incident-management/list")}>
            ← Back to List
          </button>
        }
      />

      <div className="mod-card">
        <div className="mod-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <h3 className="mod-card-title">1. Location & Identification <span style={{ color: "#DC2626" }}>*</span></h3>
            {errors.api && <div style={{ color: "#DC2626", marginTop: "8px", fontSize: "0.875rem" }}>{errors.api}</div>}
          </div>
          <div style={{ width: "100%", fontSize: "13px", color: "#b45309", background: "#fef3c7", border: "1px solid #fde68a", padding: "10px 16px", borderRadius: "8px", fontWeight: "600", display: "flex", overflow: "hidden", whiteSpace: "nowrap", marginTop: "8px" }}>
            <marquee scrollamount="5">⚠️ Must be completed within 1 hour of the incident occurrence.</marquee>
          </div>
        </div>
        <div className="mod-card-body">
          <form onSubmit={handleSubmit}>
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>

              {/* 1. Project Details */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px", marginBottom: "16px" }}>
                  1. Project Details <span style={{ color: "#DC2626" }}>*</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Project Name <span style={{ color: "#DC2626" }}>*</span></label>
                    <input name="project" type="text" className="mod-form-input" value={form.project} readOnly style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.8 }} />
                    {errors.project && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.project}</span>}
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Title <span style={{ color: "#DC2626" }}>*</span></label>
                    <input name="title" type="text" className="mod-form-input" value={form.title} onChange={handleChange} placeholder="Enter title" />
                    {errors.title && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.title}</span>}
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>DATE OF INCIDENT / OCCURRENCE (YYYY-MM-DD) <span style={{ color: "#DC2626" }}>*</span></span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setShowDateHelp(prev => !prev);
                        }}
                        title={showDateHelp ? "Hide date guidance" : "Click to view date guidance"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "transparent",
                          border: "none",
                          color: showDateHelp ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: 0,
                          flexShrink: 0,
                          transition: "color 0.15s ease"
                        }}
                        aria-label="Date guidance"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill={showDateHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </button>
                    </label>
                    {showDateHelp && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", lineHeight: "1.4" }}>
                        Enter the date when the incident <strong style={{ color: "var(--text-main)" }}>actually occurred</strong>, not the date when the incident report is being created or registered in the system.
                      </div>
                    )}
                    <input name="date" type="date" className="mod-form-input" value={form.date} onChange={handleChange} placeholder="Select date" />
                    {errors.date && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.date}</span>}
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span>TIME OF INCIDENT / OCCURRENCE (24HR) <span style={{ color: "#DC2626" }}>*</span></span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setShowTimeHelp(prev => !prev);
                        }}
                        title={showTimeHelp ? "Hide time guidance" : "Click to view time guidance"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "transparent",
                          border: "none",
                          color: showTimeHelp ? "#2563eb" : "#64748b",
                          cursor: "pointer",
                          padding: 0,
                          flexShrink: 0,
                          transition: "color 0.15s ease"
                        }}
                        aria-label="Time guidance"
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill={showTimeHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="16" x2="12" y2="12" />
                          <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                      </button>
                    </label>
                    {showTimeHelp && (
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", lineHeight: "1.4" }}>
                        Enter the time when the incident <strong style={{ color: "var(--text-main)" }}>actually occurred</strong>, not the time when the incident report is being created or registered in the system.
                      </div>
                    )}
                    <input name="time" type="text" readOnly className="mod-form-input" value={form.time} onClick={() => { setTempTime(form.time || "12:00"); setShowTimePicker(true); }} placeholder="Select time" style={{ cursor: "pointer" }} />
                    {errors.time && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.time}</span>}
                  </div>

                  <div className="mod-form-group">
                    <label className="mod-form-label">Location/Building <span style={{ color: "#DC2626" }}>*</span></label>
                    <select
                      className="mod-form-select"
                      value={building}
                      onChange={(e) => {
                        setBuilding(e.target.value);
                        setLevel("");
                        setSelectedRooms([]);
                        setSelectedZone(null);
                      }}
                    >
                      <option value="">Select Building</option>
                      {[...buildingsList].sort((a, b) => (a.building_name || a.name || "").localeCompare(b.building_name || b.name || "", undefined, { numeric: true, sensitivity: 'base' })).map((item) => (
                        <option key={item.build_id} value={item.build_id}>
                          {item.building_name}
                        </option>
                      ))}
                    </select>
                    {errors.location && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.location}</span>}
                  </div>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Floor/Level <span style={{ color: "#DC2626" }}>*</span></label>
                    <select
                      className="mod-form-select"
                      value={level}
                      disabled={!building}
                      onChange={(e) => {
                        setLevel(e.target.value);
                        setSelectedRooms([]);
                        setSelectedZone(null);
                      }}
                    >
                      <option value="">Select Level</option>
                      {levels.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    {errors.floor && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.floor}</span>}
                  </div>
                  <div className="mod-form-group full-width">
                    {selectedPdf && (
                      <div style={{ position: "relative", marginTop: "16px", border: "1px solid var(--border-color)", borderRadius: "8px", overflow: "hidden", minHeight: "400px" }}>
                        <FloorDrawing
                          pdf={selectedPdf}
                          zones={selectedZones}
                          level={level}
                          selectedRooms={selectedRooms}
                          onRoomsSelected={handleRoomsSelected}
                          roomStatusMap={roomStatusMap}
                          onMapSnapshot={setLocationMapImage}
                        />
                      </div>
                    )}
                    <label className="mod-form-label" style={{ marginTop: "16px" }}>Specific location / Rooms (Auto-filled from drawing) <span style={{ color: "#DC2626" }}>*</span></label>
                    <input name="specificLocation" type="text" className="mod-form-input" value={form.specificLocation} readOnly style={{ backgroundColor: "rgba(255,255,255,0.05)", cursor: "not-allowed", opacity: 0.7 }} />
                    {errors.specificLocation && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.specificLocation}</span>}
                  </div>
                  <div className="mod-form-group full-width">
                    <label className="mod-form-label">
                      Contractor(s) involved <span style={{ color: "#DC2626" }}>*</span> {isContractor && <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 400 }}>(Locked to your company)</span>}
                    </label>
                    <select
                      name="contractor"
                      className="mod-form-select"
                      value={isContractor ? (myContractorName || form.contractor) : form.contractor}
                      onChange={handleChange}
                      disabled={isContractor}
                      style={isContractor ? { backgroundColor: "var(--bg-body, rgba(255,255,255,0.05))", cursor: "not-allowed", opacity: 0.85 } : {}}
                    >
                      {!isContractor && <option value="">Select...</option>}
                      {contractorsList.map((c) => {
                        const val = c.subContractorName || c.company_name || c.name;
                        return (
                          <option key={c.id || c.subcontractor_id || c._id} value={val}>
                            {val}
                          </option>
                        );
                      })}
                      {isContractor && myContractorName && !contractorsList.some((c) => (c.subContractorName || c.company_name || c.name) === myContractorName) && (
                        <option value={myContractorName}>{myContractorName}</option>
                      )}
                    </select>
                    {isContractor && (
                      <span style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px", display: "block" }}>
                        Contractor locked to your company: <strong>{myContractorName || form.contractor}</strong>
                      </span>
                    )}
                  </div>
                  <div className="mod-form-group full-width">
                    <label className="mod-form-label">
                      Sub Contractor <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 400 }}>(Optional)</span>
                    </label>
                    <input
                      name="subContractor"
                      type="text"
                      className="mod-form-input"
                      placeholder="e.g. Subcontractor company name"
                      value={form.subContractor || ""}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>

              {/* 2. Incident Records */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span>2. Incident Records <span style={{ color: "#DC2626" }}>*</span></span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowCategoryReferenceTable(prev => !prev);
                    }}
                    title={showCategoryReferenceTable ? "Hide Incident Category definitions" : "Click to view Incident Management Practice definitions table"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "transparent",
                      border: "none",
                      color: showCategoryReferenceTable ? "#2563eb" : "#64748b",
                      cursor: "pointer",
                      padding: 0,
                      flexShrink: 0,
                      transition: "color 0.15s ease"
                    }}
                    aria-label="Incident Management Practice definitions"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill={showCategoryReferenceTable ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                  </button>
                </div>

                {showCategoryReferenceTable && (
                  <IncidentCategoryReferenceTable onClose={() => setShowCategoryReferenceTable(false)} />
                )}

                <div className="mod-form-group">
                  <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>Incident Category <span style={{ color: "#DC2626" }}>*</span></span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowCategoryReferenceTable(prev => !prev);
                      }}
                      title={showCategoryReferenceTable ? "Hide Incident Category definitions" : "Click to view Incident Management Practice definitions table"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "transparent",
                        border: "none",
                        color: showCategoryReferenceTable ? "#2563eb" : "#64748b",
                        cursor: "pointer",
                        padding: 0,
                        flexShrink: 0,
                        transition: "color 0.15s ease"
                      }}
                      aria-label="Incident Management Practice definitions"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill={showCategoryReferenceTable ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                    </button>
                  </label>
                  <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "8px" }}>The categorisation may change following the incident investigation or if the incident develops further over time.</div>
                  <IncidentCategoryDropdown
                    options={incidentCategories}
                    value={form.categories[0] || ""}
                    onChange={(val) => {
                      const config = getCategorySeverityConfig(val, form.actual);
                      setForm(prev => {
                        let nextActual = config.isActualFixed ? config.actualValue : (prev.actual === "N/A" ? "" : prev.actual);
                        let nextPotential = config.isPotentialFixed ? "N/A" : (prev.potential === "N/A" ? "" : prev.potential);
                        if (nextPotential && nextPotential !== "N/A" && !config.allowedPotentialLevels.includes(Number(nextPotential))) {
                          nextPotential = "";
                        }
                        return {
                          ...prev,
                          categories: val ? [val] : [],
                          actual: nextActual,
                          potential: nextPotential
                        };
                      });
                      if (errors.categories) setErrors(prev => ({ ...prev, categories: null }));
                      if (errors.actual) setErrors(prev => ({ ...prev, actual: null }));
                      if (errors.potential) setErrors(prev => ({ ...prev, potential: null }));
                    }}
                    placeholder="Select Incident Category..."
                    hasError={!!errors.categories}
                  />
                  {errors.categories && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.categories}</span>}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "16px" }}>
                  <div className="mod-form-group">
                    <label className="mod-form-label">Safety Category <span style={{ color: "#DC2626" }}>*</span></label>
                    <select
                      className="mod-form-select"
                      style={errors.safetyCategory ? { borderColor: "#DC2626" } : undefined}
                      value={form.safetyCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm(prev => ({
                          ...prev,
                          safetyCategory: val,
                          subcategory: val === "Other" ? "Please Fill" : "",
                          customSubcategory: "",
                        }));
                        setErrors(prev => ({ ...prev, safetyCategory: null, subcategory: null, customSubcategory: null }));
                      }}
                    >
                      <option value="">-- Select category --</option>
                      {SAFETY_CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    {errors.safetyCategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{errors.safetyCategory}</span>}
                  </div>

                  <div className="mod-form-group">
                    <label className="mod-form-label">Subcategory <span style={{ color: "#DC2626" }}>*</span></label>
                    <select
                      className="mod-form-select"
                      style={errors.subcategory ? { borderColor: "#DC2626" } : undefined}
                      value={form.subcategory}
                      disabled={!form.safetyCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm(prev => ({
                          ...prev,
                          subcategory: val,
                          customSubcategory: val === "Please Fill" ? prev.customSubcategory : "",
                        }));
                        setErrors(prev => ({ ...prev, subcategory: null, customSubcategory: null }));
                      }}
                    >
                      <option value="">-- Select subcategory --</option>
                      {getSafetySubcategories(form.safetyCategory).map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {errors.subcategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{errors.subcategory}</span>}
                  </div>
                </div>

                {(form.safetyCategory === "Other" || form.subcategory === "Please Fill") && (
                  <div className="mod-form-group" style={{ marginTop: "12px" }}>
                    <label className="mod-form-label">Specify Other Detail <span style={{ color: "#DC2626" }}>*</span></label>
                    <input
                      type="text"
                      className="mod-form-input"
                      style={errors.customSubcategory ? { borderColor: "#DC2626" } : undefined}
                      placeholder="Enter custom safety category detail..."
                      value={form.customSubcategory}
                      onChange={(e) => {
                        setForm(prev => ({ ...prev, customSubcategory: e.target.value }));
                        if (errors.customSubcategory) setErrors(prev => ({ ...prev, customSubcategory: null }));
                      }}
                    />
                    {errors.customSubcategory && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>{errors.customSubcategory}</span>}
                  </div>
                )}

                {(() => {
                  const currentCat = form.categories[0] || "";
                  const sevConfig = getCategorySeverityConfig(currentCat, form.actual);
                  const effectiveActual = sevConfig.isActualFixed ? sevConfig.actualValue : form.actual;
                  const effectivePotential = sevConfig.isPotentialFixed ? "N/A" : form.potential;

                  return (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "16px" }}>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Actual severity level & rating <span style={{ color: "#DC2626" }}>*</span></label>
                        <SeverityDropdown
                          id="actual-severity-dropdown"
                          value={effectiveActual}
                          onChange={(val) => {
                            const newConfig = getCategorySeverityConfig(currentCat, val);
                            setForm(prev => {
                              let nextPot = newConfig.isPotentialFixed ? "N/A" : (prev.potential === "N/A" ? "" : prev.potential);
                              if (nextPot && nextPot !== "N/A" && !newConfig.allowedPotentialLevels.includes(Number(nextPot))) {
                                nextPot = "";
                              }
                              return {
                                ...prev,
                                actual: val,
                                potential: nextPot
                              };
                            });
                            if (errors.actual) setErrors(prev => ({ ...prev, actual: null }));
                            if (newConfig.isPotentialFixed && errors.potential) setErrors(prev => ({ ...prev, potential: null }));
                          }}
                          disabled={sevConfig.isActualFixed}
                          allowedLevels={sevConfig.allowedActualLevels}
                          placeholder="Use the severity table from Risk Matrix..."
                          hasError={!!errors.actual}
                        />
                        <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                          what actually happened
                          {sevConfig.noteActual && (
                            <span style={{ color: "#DC2626", fontWeight: 600, marginLeft: "6px" }}>• {sevConfig.noteActual}</span>
                          )}
                        </div>
                        {errors.actual && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.actual}</span>}
                      </div>

                      <div className="mod-form-group">
                        <label className="mod-form-label">Potential severity level & rating <span style={{ color: "#DC2626" }}>*</span></label>
                        <SeverityDropdown
                          id="potential-severity-dropdown"
                          value={effectivePotential}
                          onChange={(val) => {
                            setForm(prev => ({ ...prev, potential: val }));
                            if (errors.potential) setErrors(prev => ({ ...prev, potential: null }));
                          }}
                          disabled={sevConfig.isPotentialFixed}
                          allowedLevels={sevConfig.allowedPotentialLevels}
                          placeholder="What could realistically have happened..."
                          hasError={!!errors.potential}
                        />
                        <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "4px" }}>
                          what could realistically have happened under slightly different circumstances
                          {sevConfig.notePotential && (
                            <span style={{ color: "#DC2626", fontWeight: 600, marginLeft: "6px" }}>• {sevConfig.notePotential}</span>
                          )}
                        </div>
                        {errors.potential && <span style={{ fontSize: "0.75rem", color: "#DC2626" }}>{errors.potential}</span>}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 3. Incident Description */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px", marginBottom: "16px" }}>
                  3. Incident Description <span style={{ color: "#DC2626" }}>*</span>
                </div>
                <div className="mod-form-group full-width" style={{ marginBottom: "16px" }}>
                  <label className="mod-form-label">Description of what happened? <span style={{ color: "#DC2626" }}>*</span></label>
                  <textarea name="description" className="mod-form-textarea" value={form.description} onChange={handleChange} rows={4} placeholder="Describe the incident in detail"></textarea>
                  {errors.description && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.description}</span>}
                </div>
                <div className="mod-form-group full-width">
                  <label className="mod-form-label" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>What is the consequence of this incident? <span style={{ color: "#DC2626" }}>*</span></span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowConsequenceHelp(prev => !prev);
                      }}
                      title={showConsequenceHelp ? "Hide consequence guidance" : "Click to view consequence guidance"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "transparent",
                        border: "none",
                        color: showConsequenceHelp ? "#2563eb" : "#64748b",
                        cursor: "pointer",
                        padding: 0,
                        flexShrink: 0,
                        transition: "color 0.15s ease"
                      }}
                      aria-label="Consequence guidance"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill={showConsequenceHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                    </button>
                  </label>
                  {showConsequenceHelp && (
                    <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", lineHeight: "1.4" }}>
                      write the consequence that best reflects what <strong style={{ color: "var(--text-main)" }}>actually happened</strong>, considering the actual injury/health, environmental, property/equipment, or operational impact. Do not consider what could have happened, as this is assessed separately under Potential Severity.
                    </div>
                  )}
                  <textarea name="consequence" className="mod-form-textarea" value={form.consequence} onChange={handleChange} rows={3}></textarea>
                  {errors.consequence && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.consequence}</span>}
                </div>
              </div>

              {/* 4. Environmental Incident Details */}
              {isEnv && (
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--color-caution)", borderBottom: "1px solid var(--color-caution-bg)", paddingBottom: "8px", marginBottom: "16px" }}>
                    4. Environmental Incident Details <span style={{ color: "#DC2626" }}>*</span>
                  </div>
                  <div style={{ background: "var(--color-caution-bg)", border: "1px solid rgba(217,119,6,0.3)", borderRadius: "8px", padding: "16px" }}>
                    <div className="mod-form-group" style={{ marginBottom: "16px" }}>
                      <label className="mod-form-label">Type of Spillage <span style={{ color: "#DC2626" }}>*</span></label>
                      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "8px" }}>
                        {["Oil and hydrocarbon spills", "Chemical Spill", "Paint Spill", "Other"].map(opt => (
                          <label key={opt} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                            <input type="checkbox" checked={form.envSpillType.includes(opt)} onChange={() => handleEnvToggle("envSpillType", opt)} /> {opt}
                          </label>
                        ))}
                      </div>
                      {errors.envSpillType && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginBottom: "4px" }}>{errors.envSpillType}</span>}
                      {form.envSpillType.includes("Other") && (
                        <>
                          <input name="envSpillOther" type="text" className="mod-form-input" placeholder="Specify other type of spillage..." value={form.envSpillOther} onChange={handleChange} />
                          {errors.envSpillOther && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginTop: "4px" }}>{errors.envSpillOther}</span>}
                        </>
                      )}
                    </div>
                    <div className="mod-form-group full-width" style={{ marginBottom: "16px" }}>
                      <label className="mod-form-label">What has been spilled: <span style={{ color: "#DC2626" }}>*</span></label>
                      <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px" }}>Include the chemical name from the SDS, if available at the time of reporting</div>
                      <textarea name="envSpilledWhat" className="mod-form-textarea" value={form.envSpilledWhat} onChange={handleChange} rows={2} placeholder="What was spilled?"></textarea>
                      {errors.envSpilledWhat && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginTop: "4px" }}>{errors.envSpilledWhat}</span>}
                    </div>
                    <div className="grid-2" style={{ gap: "16px", marginBottom: "16px" }}>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Cause of Spillage: <span style={{ color: "#DC2626" }}>*</span></label>
                        <input name="envCause" type="text" className="mod-form-input" value={form.envCause} onChange={handleChange} placeholder="Enter cause of spillage" />
                        {errors.envCause && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginTop: "4px" }}>{errors.envCause}</span>}
                      </div>
                      <div className="mod-form-group">
                        <label className="mod-form-label">Approximate quantity of spillage (Liter /Kg): <span style={{ color: "#DC2626" }}>*</span></label>
                        <input name="envQuantity" type="text" className="mod-form-input" value={form.envQuantity} onChange={handleChange} placeholder="e.g. 50 Liters" />
                        {errors.envQuantity && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginTop: "4px" }}>{errors.envQuantity}</span>}
                      </div>
                    </div>
                    <div className="mod-form-group">
                      <label className="mod-form-label">Specify if the spillage enter the rainwater system, process wastewater system, soil, asphalt etc. <span style={{ color: "#DC2626" }}>*</span></label>
                      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "8px", marginBottom: "8px" }}>
                        {["Rainwater", "Process", "Soil", "Other"].map(opt => (
                          <label key={opt} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                            <input type="checkbox" checked={form.envSpecify.includes(opt)} onChange={() => handleEnvToggle("envSpecify", opt)} /> {opt}
                          </label>
                        ))}
                      </div>
                      {errors.envSpecify && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginBottom: "4px" }}>{errors.envSpecify}</span>}
                      {form.envSpecify.includes("Other") && (
                        <>
                          <input name="envSpecifyOther" type="text" className="mod-form-input" placeholder="Specify other entry location..." value={form.envSpecifyOther} onChange={handleChange} style={{ marginTop: "8px" }} />
                          {errors.envSpecifyOther && <span style={{ fontSize: "0.75rem", color: "#DC2626", display: "block", marginTop: "4px" }}>{errors.envSpecifyOther}</span>}
                        </>
                      )}
                    </div>

                    <div className="grid-2" style={{ gap: "16px", marginTop: "24px", paddingTop: "16px", borderTop: "1px dashed rgba(217,119,6,0.3)" }}>
                      <div className="mod-form-group">
                        <label className="mod-form-label" style={{ color: "#92400e", fontWeight: 700, textTransform: "uppercase", fontSize: "11px" }}>HAS THE GATEKEEPER BEEN INFORMED?</label>
                        <div style={{ display: "flex", gap: "16px", marginTop: "8px" }}>
                          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                            <input type="radio" name="gatekeeperInformed" checked={form.gatekeeperInformed === true} onChange={() => setForm(prev => ({ ...prev, gatekeeperInformed: true }))} /> Yes
                          </label>
                          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                            <input type="radio" name="gatekeeperInformed" checked={form.gatekeeperInformed === false} onChange={() => setForm(prev => ({ ...prev, gatekeeperInformed: false }))} /> No
                          </label>
                        </div>
                      </div>
                      {form.gatekeeperInformed === true && (
                        <div className="mod-form-group">
                          <label className="mod-form-label" style={{ color: "#92400e", fontWeight: 700, textTransform: "uppercase", fontSize: "11px" }}>NAME OF PERSON CONTACTED GATEKEEPER:</label>
                          <input name="gatekeeperName" type="text" className="mod-form-input" value={form.gatekeeperName} onChange={handleChange} placeholder="Enter name" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 5. Immediate Actions Taken */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px", marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>{isEnv ? "5" : "4"}. Immediate Actions Taken <span style={{ color: "#DC2626" }}>*</span></span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowImmActionsHelp(prev => !prev);
                      }}
                      title={showImmActionsHelp ? "Hide immediate actions guidance" : "Click to view immediate actions guidance"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "transparent",
                        border: "none",
                        color: showImmActionsHelp ? "#2563eb" : "#64748b",
                        cursor: "pointer",
                        padding: 0,
                        flexShrink: 0,
                        transition: "color 0.15s ease"
                      }}
                      aria-label="Immediate actions guidance"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill={showImmActionsHelp ? "rgba(37, 99, 235, 0.1)" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                    </button>
                  </span>
                  <button type="button" className="mod-btn-outline" onClick={addAction} style={{ padding: "4px 12px", fontSize: "12px", fontWeight: 600 }}>+ Add Action</button>
                </div>
                {showImmActionsHelp && (
                  <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "12px", lineHeight: "1.4" }}>
                    Describe the <strong style={{ color: "var(--text-main)" }}>immediate actions taken after the incident</strong> to control the situation, make the area safe, and prevent further consequences, such as stopping work, providing first aid, isolating the area/equipment, or containing a spill. Do not include long-term corrective or preventive actions identified during the investigation.
                  </div>
                )}

                {form.immActions.length === 0 ? (
                  <div style={{ fontStyle: "italic", color: "var(--text-muted)", padding: "12px", background: "#f8fafc", borderRadius: "6px" }}>No immediate actions added.</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {form.immActions.map((act, i) => (
                      <div key={i} style={{ border: "1px solid var(--border-color)", borderRadius: "8px", padding: "16px", background: "var(--bg-card)" }}>
                        <div className="grid-2" style={{ gap: "16px", marginBottom: "12px" }}>
                          <div className="mod-form-group">
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: "11px", fontWeight: 700 }}>Action <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="text" className="mod-form-input" value={act.action} onChange={e => updateAction(i, "action", e.target.value)} placeholder="Describe action" />
                            {errors.immActions?.[i]?.action && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.immActions[i].action}</span>}
                          </div>
                          <div className="mod-form-group">
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: "11px", fontWeight: 700 }}>Responsible <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="text" className="mod-form-input" value={act.responsible} onChange={e => updateAction(i, "responsible", e.target.value)} placeholder="Person responsible" />
                            {errors.immActions?.[i]?.responsible && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.immActions[i].responsible}</span>}
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
                          <div className="mod-form-group" style={{ flex: "1 1 120px" }}>
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: "11px", fontWeight: 700 }}>Date <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="date" className="mod-form-input" value={act.date || ""} onChange={e => updateAction(i, "date", e.target.value)} placeholder="Select date" />
                            {errors.immActions?.[i]?.date && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.immActions[i].date}</span>}
                          </div>
                          <div className="mod-form-group" style={{ flex: "1 1 120px" }}>
                            <label className="mod-form-label" style={{ textTransform: "uppercase", fontSize: "11px", fontWeight: 700 }}>Time Implemented <span style={{ color: "#DC2626" }}>*</span></label>
                            <input type="text" readOnly className="mod-form-input" value={act.time} onClick={() => { setTempActionTime(act.time || "12:00"); setShowActionTimePicker(i); }} placeholder="Select time" style={{ cursor: "pointer" }} />
                            {errors.immActions?.[i]?.time && <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px" }}>{errors.immActions[i].time}</span>}
                          </div>
                          <button type="button" style={{ padding: "6px 12px", border: "1px solid #fca5a5", background: "var(--bg-card)", color: "#dc2626", borderRadius: "6px", fontSize: "12px", cursor: "pointer", height: "36px" }} onClick={() => setForm(prev => ({ ...prev, immActions: prev.immActions.filter((_, idx) => idx !== i) }))}>Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Incident Photos & Attachments */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px", marginBottom: "12px" }}>
                  {isEnv ? "6" : "5"}. Photos &amp; Attachments from Incident Location{" "}
                  <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-muted)" }}>(Optional)</span>
                </div>
                <IncidentPhotoUploader photos={huPhotos} onChange={setHuPhotos} />
              </div>

              {/* Submitter & Contact Details */}
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px", marginBottom: "16px" }}>
                  {isEnv ? "7" : "6"}. Submitter & Contact Details
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "16px" }}>
                  <div className="mod-form-group" style={{ marginBottom: 0 }}>
                    <label className="mod-form-label">Submitted By (Name) <span style={{ color: "#DC2626" }}>*</span></label>
                    <input
                      name="submitterName"
                      type="text"
                      className="mod-form-input"
                      value={form.submitterName || userContact.name}
                      readOnly
                      disabled
                      placeholder="Enter your full name"
                      style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                    />
                  </div>
                  <div className="mod-form-group" style={{ marginBottom: 0 }}>
                    <label className="mod-form-label">Email Address</label>
                    <input
                      name="submitterEmail"
                      type="email"
                      className="mod-form-input"
                      value={form.submitterEmail || "—"}
                      readOnly
                      disabled
                      style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                    />
                  </div>
                  <div className="mod-form-group" style={{ marginBottom: 0 }}>
                    <label className="mod-form-label">Contact Number</label>
                    <input
                      name="submitterPhone"
                      type="text"
                      className="mod-form-input"
                      value={form.submitterPhone || "—"}
                      readOnly
                      disabled
                      style={{ backgroundColor: "var(--bg-dark)", cursor: "not-allowed", color: "var(--text-muted)", opacity: 0.85 }}
                    />
                  </div>
                </div>
              </div>

              {/* Late Submission Reason (Displayed if 1-hour deadline is exceeded) */}
              {getHeadsUpSlaInfo().isLate && (
                <div style={{
                  marginTop: 20,
                  background: "#fff1f2",
                  border: "1px solid #fecdd3",
                  borderLeft: "4px solid #e11d48",
                  borderRadius: "8px",
                  padding: "16px 20px"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#9f1239", fontWeight: 700, fontSize: "14px", marginBottom: "6px" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                    <span>1-Hour Deadline Exceeded (Deadline was {getHeadsUpSlaInfo().deadlineStr})</span>
                  </div>
                  <div style={{ fontSize: "13px", color: "#475569", marginBottom: "12px" }}>
                    This Heads-Up Notification is being submitted after the required 1-hour SLA deadline. Please provide a mandatory reason for filling out the form late. An email will also be sent to the user who submits the incident.
                  </div>
                  <div className="mod-form-group full-width" style={{ marginBottom: 0 }}>
                    <label className="mod-form-label" style={{ fontWeight: 600, color: "#1e293b" }}>
                      Reason for Late Submission <span style={{ color: "#DC2626" }}>*</span>
                    </label>
                    <textarea
                      name="lateSubmissionReason"
                      rows="3"
                      className="mod-form-textarea"
                      placeholder="Please specify why this Heads-Up Notification is being submitted after the 1-hour deadline..."
                      value={form.lateSubmissionReason || ""}
                      onChange={(e) => {
                        setForm(prev => ({ ...prev, lateSubmissionReason: e.target.value }));
                        if (errors.lateSubmissionReason) setErrors(prev => ({ ...prev, lateSubmissionReason: null }));
                      }}
                      style={errors.lateSubmissionReason ? { borderColor: "#DC2626" } : {}}
                    />
                    {errors.lateSubmissionReason && (
                      <span style={{ fontSize: "0.75rem", color: "#DC2626", marginTop: "4px", display: "block" }}>
                        {errors.lateSubmissionReason}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="mod-form-actions" style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--border-color)", display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                <button type="button" className="mod-btn-outline" onClick={() => navigate("/incident-management/list")}>Cancel</button>
                <button
                  type="button"
                  className="mod-btn-outline"
                  onClick={() => submitHeadsUpForm(true)}
                  style={{ borderColor: "#d97706", color: "#b45309" }}
                >
                  Save as Draft
                </button>
                <button type="submit" className="mod-btn-primary im-btn-primary" style={{ background: "#1e293b" }}>Submit Heads-Up Notification</button>
              </div>
            </div>
          </form>
          {showTimePicker && (
            <AnalogTimePicker
              initialTime={tempTime}
              onSave={(val) => {
                handleChange({ target: { name: "time", value: val } });
                setShowTimePicker(false);
              }}
              onCancel={() => setShowTimePicker(false)}
            />
          )}
          {showActionTimePicker !== null && (
            <AnalogTimePicker
              initialTime={tempActionTime}
              onSave={(val) => {
                updateAction(showActionTimePicker, "time", val);
                setShowActionTimePicker(null);
              }}
              onCancel={() => setShowActionTimePicker(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default IMCreate;
