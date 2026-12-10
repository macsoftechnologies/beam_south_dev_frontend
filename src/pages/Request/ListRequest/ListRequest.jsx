import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import ReactDOM from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { LOGO_MAP } from "../../../config/logos";
import { FaEdit, FaEye, FaCopy, FaTrash, FaPlus, FaFilter, FaHistory, FaCheck, FaTimes, FaEllipsisV, FaSearch, FaColumns, FaUndo } from "react-icons/fa";
import Swal from "sweetalert2";

const AnalogTimePicker = ({ initialTime, onSave, onCancel }) => {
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
        <div
          key={`out-${h}`}
          onClick={(e) => {
            e.stopPropagation();
            setHour(h);
            setMode("minute");
          }}
          className={`time-dial-number ${isSelected ? "selected" : ""}`}
          style={{ left: `${x}px`, top: `${y}px` }}
        >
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
        <div
          key={`in-${h}`}
          onClick={(e) => {
            e.stopPropagation();
            setHour(displayH);
            setMode("minute");
          }}
          className={`time-dial-number inner ${isSelected ? "selected" : ""}`}
          style={{ left: `${x}px`, top: `${y}px` }}
        >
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
        <div
          key={m}
          onClick={(e) => {
            e.stopPropagation();
            setMinute(m);
          }}
          className={`time-dial-number ${isSelected ? "selected" : ""}`}
          style={{ left: `${x}px`, top: `${y}px` }}
        >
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
    <div
      className="timekeeper-modal-overlay"
      onClick={(e) => {
        e.stopPropagation();
        onCancel();
      }}
    >
      <div className="timekeeper-modal-container custom-picker" onClick={(e) => e.stopPropagation()}>
        <div className="timekeeper-header">
          <div className="timekeeper-time-display">
            <span
              className={`timekeeper-time-unit ${mode === "hour" ? "active" : ""}`}
              onClick={(e) => { e.stopPropagation(); setMode("hour"); }}
            >
              {String(hour).padStart(2, "0")}
            </span>
            <span className="timekeeper-time-colon">:</span>
            <span
              className={`timekeeper-time-unit ${mode === "minute" ? "active" : ""}`}
              onClick={(e) => { e.stopPropagation(); setMode("minute"); }}
            >
              {String(minute).padStart(2, "0")}
            </span>
          </div>
        </div>

        <div className="timekeeper-dial-wrapper">
          <div className="timekeeper-dial" style={{ width: `${size}px`, height: `${size}px` }}>
            <svg className="timekeeper-hand-svg" width={size} height={size}>
              <line
                x1={center}
                y1={center}
                x2={handX}
                y2={handY}
                stroke="#0ea5e9"
                strokeWidth="2"
              />
              <circle cx={center} cy={center} r="4" fill="#0ea5e9" />
              <circle cx={handX} cy={handY} r="14" fill="rgba(14, 165, 233, 0.3)" />
              <circle cx={handX} cy={handY} r="4" fill="#0ea5e9" />
            </svg>
            {mode === "hour" ? renderHourNumbers() : renderMinuteNumbers()}
          </div>
        </div>

        <div className="timekeeper-modal-actions">
          <button type="button" className="timekeeper-modal-btn" onClick={(e) => { e.stopPropagation(); onCancel(); }}>
            Cancel
          </button>
          <button type="button" className="timekeeper-modal-btn" onClick={handleSave}>
            OK
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
import {
  getContractors,
  getActivities,
  getBuildings,
  getFloors,
  getZones,
  getRooms,
  getUser,
  getPrecautions,
  getElectricalWorks,
  getMechanicalWorks
} from "../../../services/authService";
import {
  searchRequests,
  deleteRequest,
  deleteSelectedRequests,
  updateListStatusRequest,
  updateListReqstSafety,
  updateListReqstTime,
  addListReqstNote,
  getRequestsLogs,
  createByCount,
  getRequestById,
  updateRequest
} from "../../../services/requestService";
import { API_BASE_URL } from "../../../services/api";
import { showSuccess, showError, showDeleteConfirm, showDeleteSuccess } from "../../../components/common/Toast/Toast";
import { validateUploadFiles } from "../../../utils/fileUploadValidation";
import Table from "../../../components/common/Table/Table";
import Modal from "../../../components/common/Modal/Modal";
import "./ListRequest.css";
import "../../styles/pages.css";
import "../../../forms/styles/forms.css";
import { ZONE_MAPPING } from "../../../data/zones";
import { getDenmarkTimeISOString, formatToDenmarkDateTime } from "../../../utils/dateUtils";
import { getModuleUserContext, parseModuleAccess, isUserAdmin, getEffectiveRoleForModule } from "../../../utils/modulePermissions";

const getTodayDateString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Helper to convert yyyy-mm-dd date to dd-mm-yyyy format
const formatDateToDDMMYYYY = (dateStr) => {
  if (!dateStr || dateStr === "—") return "—";
  const dateOnly = String(dateStr).split(/[ T]/)[0];
  const match = dateOnly.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  return dateStr;
};

// Helper to pass long string values directly to Table component (where CSS handles ellipsis)
const trimLongValue = (value) => {
  if (!value || value === "—") return "—";
  return String(value);
};

// Helper to resolve zone name from building, floor/level, and rooms data
const resolveZoneNameFromRooms = (row) => {
  // 1. If the request already has a valid zone name from the database, use it
  let dbZoneName = "";
  if (typeof row.zone_name === "string" && row.zone_name.trim().length > 0 && row.zone_name !== "—") {
    dbZoneName = row.zone_name.trim();
  } else if (typeof row.zone === "string" && row.zone.trim().length > 0 && row.zone !== "—") {
    dbZoneName = row.zone.trim();
  } else if (row.zone && typeof row.zone === "object" && typeof row.zone.zone === "string") {
    dbZoneName = row.zone.zone;
  }
  if (dbZoneName && dbZoneName !== "—") {
    return dbZoneName;
  }

  // 2. Otherwise, look up from ZONE_MAPPING by matching room names or room IDs
  const roomStr = row.room_names || row.Room_Nos;
  if (!roomStr) return "—";

  const roomsToMatch = String(roomStr).split(",").map(r => r.trim().toLowerCase());

  const levelKey = row.Room_Type || "";
  let zonesToSearch = [];

  if (levelKey) {
    const levelLower = levelKey.toLowerCase().trim();
    const foundKey = Object.keys(ZONE_MAPPING).find(k =>
      k.toLowerCase().trim().includes(levelLower) || levelLower.includes(k.toLowerCase().trim())
    );
    if (foundKey) {
      zonesToSearch = ZONE_MAPPING[foundKey] || [];
    }
  }

  if (zonesToSearch.length === 0) {
    zonesToSearch = Object.values(ZONE_MAPPING).flat();
  }

  // Find a zoneGroup that contains a room with matching name or ID
  for (const zoneGroup of zonesToSearch) {
    if (zoneGroup.rooms) {
      for (const room of zoneGroup.rooms) {
        const roomName = (typeof room === "object" ? room.name : room) || "";
        const roomId = (typeof room === "object" ? room.id : "") || "";
        if (
          roomsToMatch.includes(roomName.toLowerCase().trim()) ||
          (roomId && roomsToMatch.includes(String(roomId).toLowerCase().trim()))
        ) {
          return zoneGroup.name || "—";
        }
      }
    }
  }

  return "—";
};

// Helper to resolve Type of Work (Electrical Works, Mechanical Works) from request
const resolveTypeOfWork = (row) => {
  if (!row) return "—";
  if (row.work_type) return row.work_type;
  if (row.Work_Type) return row.Work_Type;
  const hasElec = (row.electrical_works && row.electrical_works.length > 0 && row.electrical_works !== "N/A" && row.electrical_works !== "0") ||
                  row.power_on === 1 || row.power_on === "1";
  const hasMech = (row.mechanical_works && row.mechanical_works.length > 0 && row.mechanical_works !== "N/A" && row.mechanical_works !== "0") ||
                  row.pressurization === 1 || row.pressurization === "1";
  if (hasElec && hasMech) return "Electrical Works, Mechanical Works";
  if (hasElec) return "Electrical Works";
  if (hasMech) return "Mechanical Works";
  return "—";
};

// Helper to resolve zone objects array [{ Zone_Id: number, zone: string }] from DB zonesList/roomsList & ZONE_MAPPING for copy request
const resolveZoneObjectsFromRequest = (row, zonesList = [], roomsList = []) => {
  if (!row) return [];

  const matchedZoneMap = new Map();
  const targetBuildingId = row.Building_Id ? Number(row.Building_Id) : (row.building_id ? Number(row.building_id) : null);

  // 1. PRIORITISE database Zone_Id / zone object / zone_name already on row
  const rowZoneIds = [];
  if (row.Zone_Id) {
    String(row.Zone_Id).split(',').forEach(idStr => {
      const num = Number(idStr.trim());
      if (!isNaN(num) && num > 0) rowZoneIds.push(num);
    });
  } else if (Array.isArray(row.zone)) {
    row.zone.forEach(zItem => {
      const zId = Number(typeof zItem === 'object' ? (zItem.Zone_Id ?? zItem.zone_id ?? zItem.id) : zItem);
      if (!isNaN(zId) && zId > 0) rowZoneIds.push(zId);
    });
  } else if (row.zone && typeof row.zone === 'object') {
    const zId = Number(row.zone.id ?? row.zone.Zone_Id ?? row.zone.zone_id);
    if (!isNaN(zId) && zId > 0) rowZoneIds.push(zId);
  }

  rowZoneIds.forEach(zId => {
    const dbZone = zonesList.find(z => 
      String(z.id ?? z.zoneStatusId) === String(zId) &&
      (!targetBuildingId || Number(z.building_id || z.build_id) === targetBuildingId)
    );
    const zName = dbZone ? (dbZone.zone || dbZone.zone_name) : null;
    if (zName) {
      matchedZoneMap.set(zName.toLowerCase().trim(), { Zone_Id: zId, zone: String(zName) });
    }
  });

  const explicitZoneName = typeof row.zone_name === "string" && row.zone_name.trim().length > 0 && row.zone_name !== "—"
    ? row.zone_name.trim()
    : (typeof row.zone === "string" && row.zone.trim().length > 0 && row.zone !== "—" ? row.zone.trim() : "");

  if (explicitZoneName) {
    explicitZoneName.split(',').forEach(zStr => {
      const nameClean = zStr.trim();
      if (nameClean && !matchedZoneMap.has(nameClean.toLowerCase())) {
        const dbZone = zonesList.find(z => 
          (z.zone || z.zone_name || "").toLowerCase().trim() === nameClean.toLowerCase() &&
          (!targetBuildingId || Number(z.building_id || z.build_id) === targetBuildingId)
        );
        const zId = dbZone ? Number(dbZone.id ?? dbZone.zoneStatusId) : null;
        if (zId) {
          matchedZoneMap.set(nameClean.toLowerCase(), { Zone_Id: zId, zone: nameClean });
        }
      }
    });
  }

  // 2. If no zone resolved yet from row.Zone_Id, match room IDs / names in DB roomsList (strictly filtered by Building & Floor)
  if (matchedZoneMap.size === 0) {
    const roomStr = row.room_names || row.Room_Nos || row.Room_Name || "";
    const roomsToMatch = String(roomStr)
      .split(",")
      .map(r => r.trim().toLowerCase())
      .filter(Boolean);

    const targetBuildingId = row.Building_Id || row.building_id;
    const targetFloorId = row.Floor_Id || row.fl_id || row.floor_id;

    if (roomsToMatch.length > 0 && roomsList.length > 0) {
      roomsToMatch.forEach(rToken => {
        // Try matching room_id first filtered by Building & Floor
        let matchedRoom = roomsList.find(r =>
          String(r.room_id ?? r.id) === rToken &&
          (targetFloorId ? String(r.fl_id || r.floor_id) === String(targetFloorId) : true) &&
          (targetBuildingId ? String(r.building_id) === String(targetBuildingId) : true)
        );
        // Try matching room_name filtered by Building & Floor
        if (!matchedRoom) {
          matchedRoom = roomsList.find(r =>
            (r.room_name || "").toLowerCase().trim() === rToken &&
            (targetFloorId ? String(r.fl_id || r.floor_id) === String(targetFloorId) : true) &&
            (targetBuildingId ? String(r.building_id) === String(targetBuildingId) : true)
          );
        }
        // Fallback with building filter only
        if (!matchedRoom && targetBuildingId) {
          matchedRoom = roomsList.find(r =>
            ((r.room_name || "").toLowerCase().trim() === rToken || String(r.room_id ?? r.id) === rToken) &&
            String(r.building_id) === String(targetBuildingId)
          );
        }
        // General fallback
        if (!matchedRoom) {
          matchedRoom = roomsList.find(r =>
            (r.room_name || "").toLowerCase().trim() === rToken || String(r.room_id ?? r.id) === rToken
          );
        }

        if (matchedRoom && matchedRoom.zone_id) {
          const zId = Number(matchedRoom.zone_id);
          const dbZone = zonesList.find(z => String(z.id ?? z.zoneStatusId) === String(zId));
          const zName = dbZone ? (dbZone.zone || dbZone.zone_name) : (matchedRoom.zone_name || "");
          if (zName) {
            matchedZoneMap.set(zName.toLowerCase().trim(), { Zone_Id: zId, zone: String(zName) });
          }
        }
      });
    }
  }

  // 3. Resolve canonical zone names from ZONE_MAPPING using room names
  if (matchedZoneMap.size === 0) {
    const roomStr = row.room_names || row.Room_Nos || row.Room_Name || "";
    const roomsToMatch = String(roomStr)
      .split(",")
      .map(r => r.trim().toLowerCase())
      .filter(Boolean);

    const levelKey = row.Room_Type || "";
    let zonesToSearch = [];

    if (levelKey) {
      const levelLower = String(levelKey).toLowerCase().trim().replace(/\s+/g, '');
      const foundKey = Object.keys(ZONE_MAPPING).find(k => {
        const kClean = k.toLowerCase().trim().replace(/\s+/g, '');
        return kClean.includes(levelLower) || levelLower.includes(kClean);
      });
      if (foundKey) {
        zonesToSearch = ZONE_MAPPING[foundKey] || [];
      }
    }

    if (zonesToSearch.length === 0) {
      const bName = (row.building_name || "").toLowerCase().trim();
      const bPrefix = bName ? bName.split(/\s+/)[0] : "";
      const relevantKeys = Object.keys(ZONE_MAPPING).filter(k => {
        const kLower = k.toLowerCase().trim();
        if (bPrefix && kLower.startsWith(bPrefix)) return true;
        if (bName && kLower.includes(bName)) return true;
        return false;
      });
      if (relevantKeys.length > 0) {
        zonesToSearch = relevantKeys.flatMap(k => ZONE_MAPPING[k] || []);
      }
    }

    const mappingZoneNames = [];
    if (roomsToMatch.length > 0) {
      for (const zoneGroup of zonesToSearch) {
        if (zoneGroup.rooms) {
          for (const room of zoneGroup.rooms) {
            const roomName = (typeof room === "object" ? room.name : room) || "";
            const roomId = (typeof room === "object" ? room.id : "") || "";
            if (
              roomsToMatch.includes(roomName.toLowerCase().trim()) ||
              (roomId && roomsToMatch.includes(String(roomId).toLowerCase().trim()))
            ) {
              if (zoneGroup.name && !mappingZoneNames.includes(zoneGroup.name)) {
                mappingZoneNames.push(zoneGroup.name);
              }
            }
          }
        }
      }
    }

    mappingZoneNames.forEach(mappingName => {
      const key = mappingName.toLowerCase().trim();
      if (!matchedZoneMap.has(key)) {
        const dbZone = zonesList.find(z => 
          (z.zone || z.zone_name || "").toLowerCase().trim() === key &&
          (!targetBuildingId || Number(z.building_id || z.build_id) === targetBuildingId)
        );
        if (dbZone) {
          const zId = Number(dbZone.id ?? dbZone.zoneStatusId);
          matchedZoneMap.set(key, { Zone_Id: zId, zone: dbZone.zone || dbZone.zone_name || mappingName });
        }
      }
    });
  }

  // 4. Final fallback
  if (matchedZoneMap.size === 0 && zonesList.length > 0) {
    const bId = row.Building_Id ? Number(row.Building_Id) : null;
    const fId = row.Floor_Id ? Number(row.Floor_Id) : null;
    const matchedDbZone = zonesList.find(z =>
      (fId ? Number(z.floor_id) === fId : true) &&
      (bId ? Number(z.build_id || z.building_id) === bId : true)
    ) || zonesList[0];

    if (matchedDbZone) {
      const zId = Number(matchedDbZone.id ?? matchedDbZone.zoneStatusId);
      const zName = matchedDbZone.zone || matchedDbZone.zone_name || "Zone";
      matchedZoneMap.set(zName.toLowerCase().trim(), { Zone_Id: zId, zone: String(zName) });
    }
  }

  const primaryZoneId = row.Zone_Id
    ? Number(row.Zone_Id)
    : (row.zone?.id ? Number(row.zone.id) : 0);

  const zoneObjects = Array.from(matchedZoneMap.values());

  if (zoneObjects.length === 0) {
    zoneObjects.push({
      Zone_Id: typeof primaryZoneId === "number" && !isNaN(primaryZoneId) ? primaryZoneId : 0,
      zone: String(row.zone_name || row.zone || "Zone")
    });
  }

  return zoneObjects;
};

const STATUS_OPTIONS = [
  "Draft",
  "Hold",
  "Pre-Approved",
  "Approved",
  "Rejected",
  "Opened",
  "Cancelled",
  "Closed",
  "Auto-Cancelled"
];

const HRA_LIST = [
  { key: "Hot_work", label: "Hot Work", icon: "HotWorks.png", image: LOGO_MAP["HotWorks.png"] },
  { key: "working_on_electrical_system", label: "Electrical Systems", icon: "ElectricalSystems.png", image: LOGO_MAP["ElectricalSystems.png"] },
  { key: "working_hazardious_substen", label: "Hazardous Substances", icon: "substanceChemical.png", image: LOGO_MAP["substanceChemical.png"] },
  { key: "pressure_testing_of_equipment", label: "Testing Equipment", icon: "testingequipment.png", image: LOGO_MAP["testingequipment.png"] },
  { key: "working_at_height", label: "Working at Height", icon: "WorkingAtHight.png", image: LOGO_MAP["WorkingAtHight.png"] },
  { key: "working_confined_spaces", label: "Confined Space", icon: "ConfinedSpace.png", image: LOGO_MAP["ConfinedSpace.png"] },
  { key: "excavation_works", label: "Excavation Works", icon: "ExcavationWorks.png", image: LOGO_MAP["ExcavationWorks.png"] },
  { key: "using_cranes_or_lifting", label: "Cranes & Lifting", icon: "Craneslifting.png", image: LOGO_MAP["Craneslifting.png"] },
  { key: "power_on", label: "Electrical Works", icon: "electrical_works.png", image: LOGO_MAP["electrical_works.png"] },
  { key: "pressurization", label: "Mechanical Works", icon: "mechanical1.png", image: LOGO_MAP["mechanical1.png"] }
];

const MultiSelectDropdown = ({ options, selectedValues, onChange, placeholder, disabled, hasNone = false, searchPlaceholder = "Search contractor..." }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const handleCheckboxChange = (val, checked) => {
    if (val === "none") {
      onChange(checked ? ["none"] : []);
      return;
    }

    let newSelected = selectedValues.filter(v => v !== "none");
    if (checked) {
      newSelected.push(val);
    } else {
      newSelected = newSelected.filter(v => v !== val);
    }
    onChange(newSelected);
  };

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase();
    return options.filter(opt => {
      if (opt.zones) {
        return opt.zones.some(z => {
          const l = typeof z === "object" ? (z.name ?? z.label ?? z) : z;
          return String(l).toLowerCase().includes(q);
        });
      }
      const label = opt.subContractorName || opt.building_name || opt.floor_name || opt.zone || opt.label || opt.name || opt;
      return String(label).toLowerCase().includes(q);
    });
  }, [options, searchQuery]);

  let displayText = placeholder;
  if (selectedValues.length > 0) {
    if (selectedValues.includes("none")) {
      displayText = "None";
    } else if (selectedValues.length === 1) {
      const allOpts = [];
      options.forEach(opt => {
        if (opt.zones) {
          opt.zones.forEach(z => {
            if (typeof z === "object") {
              allOpts.push({ value: String(z.id ?? z.value ?? z), label: z.name ?? z.label ?? z });
            } else {
              allOpts.push({ value: z, label: z });
            }
          });
        } else {
          allOpts.push(opt);
        }
      });

      const opt = allOpts.find(o => {
        const oVal = String(o?.value ?? o?.key ?? o?.id ?? o?.build_id ?? o);
        return oVal === String(selectedValues[0]);
      });
      if (opt) {
        displayText = opt.label || opt.building_name || opt.floor_name || opt.subContractorName || opt.zone || opt.value || opt.key || opt;
      }
    } else {
      const selectedLabels = [];
      const allOpts = [];
      options.forEach(opt => {
        if (opt.zones) {
          opt.zones.forEach(z => {
            if (typeof z === "object") {
              allOpts.push({ value: String(z.id ?? z.value ?? z), label: z.name ?? z.label ?? z });
            } else {
              allOpts.push({ value: z, label: z });
            }
          });
        } else {
          allOpts.push(opt);
        }
      });

      selectedValues.forEach(val => {
        const opt = allOpts.find(o => {
          const oVal = String(o?.value ?? o?.key ?? o?.id ?? o?.build_id ?? o);
          return oVal === String(val);
        });
        if (opt) {
          selectedLabels.push(opt.label || opt.building_name || opt.floor_name || opt.subContractorName || opt.zone || opt.value || opt.key || opt);
        }
      });

      if (selectedLabels.length > 0) {
        displayText = selectedLabels.join(", ");
      }
    }
  }

  return (
    <div ref={containerRef} className="custom-multiselect-container" style={{ position: "relative", width: "100%" }}>
      <div
        className="df-input"
        onClick={handleToggle}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          cursor: disabled ? "not-allowed" : "pointer",
          userSelect: "none",
          paddingRight: "14px",
          opacity: disabled ? 0.6 : 1,
          color: displayText === placeholder ? "var(--text-muted, #9ca3af)" : "var(--text-main, #f9fafb)"
        }}
      >
        <span style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          maxWidth: "calc(100% - 24px)"
        }}>
          {displayText}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#9CA3AF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease"
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>

      {isOpen && (
        <div
          className="custom-multiselect-dropdown"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            width: "100%",
            maxHeight: "260px",
            overflowY: "auto",
            backgroundColor: "var(--bg-card, #111827)",
            border: "1.5px solid var(--border-color, #374151)",
            borderRadius: "12px",
            zIndex: 9999,
            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)",
            padding: "6px 0"
          }}
        >
          {/* Search bar inside dropdown */}
          <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-color, #374151)", position: "sticky", top: 0, backgroundColor: "var(--bg-card, #111827)", zIndex: 10, display: "flex", gap: "6px" }}>
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              style={{
                flex: 1,
                padding: "6px 10px",
                fontSize: "13px",
                borderRadius: "6px",
                border: "1px solid var(--border-color, #374151)",
                backgroundColor: "rgba(255, 255, 255, 0.05)",
                color: "var(--text-main, #f9fafb)",
                outline: "none"
              }}
            />
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              style={{
                padding: "6px 10px",
                backgroundColor: "var(--primary-color, #3b82f6)",
                border: "none",
                borderRadius: "6px",
                color: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <FaSearch size={12} />
            </button>
          </div>
          {hasNone && (
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "10px 16px",
                cursor: "pointer",
                transition: "background-color 0.2s",
                color: "var(--text-main, #f9fafb)",
                backgroundColor: selectedValues.includes("none") ? "rgba(255, 255, 255, 0.05)" : "transparent",
                fontSize: "14px",
                userSelect: "none"
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.08)"}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = selectedValues.includes("none") ? "rgba(255, 255, 255, 0.05)" : "transparent"}
            >
              <input
                type="checkbox"
                checked={selectedValues.includes("none")}
                onChange={(e) => handleCheckboxChange("none", e.target.checked)}
                style={{ width: "16px", height: "16px", cursor: "pointer", accentColor: "var(--accent, #00e5a0)" }}
              />
              <span>None</span>
            </label>
          )}

          {filteredOptions.map((opt, idx) => {
            // Support grouped zones/rooms
            if (opt.zones) {
              return (
                <div key={idx}>
                  <div style={{
                    padding: "8px 16px 4px 16px",
                    color: "var(--text-muted, #9ca3af)",
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    backgroundColor: "rgba(255, 255, 255, 0.02)",
                    borderTop: idx > 0 ? "1px solid var(--border-color, #374151)" : "none"
                  }}>
                    {opt.floorName}
                  </div>
                  {opt.zones.map((z, zIdx) => {
                    const zVal = String(typeof z === "object" ? (z.id ?? z.value ?? z) : z);
                    const zLabel = typeof z === "object" ? (z.name ?? z.label ?? z) : z;
                    const isChecked = selectedValues.includes(zVal);

                    return (
                      <label
                        key={zIdx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "10px 24px",
                          cursor: "pointer",
                          transition: "background-color 0.2s",
                          color: "var(--text-main, #f9fafb)",
                          backgroundColor: isChecked ? "rgba(255, 255, 255, 0.05)" : "transparent",
                          fontSize: "14px",
                          userSelect: "none"
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.08)"}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = isChecked ? "rgba(255, 255, 255, 0.05)" : "transparent"}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => handleCheckboxChange(zVal, e.target.checked)}
                          style={{
                            width: "16px",
                            height: "16px",
                            cursor: "pointer",
                            accentColor: "var(--accent, #00e5a0)",
                            borderRadius: "4px"
                          }}
                        />
                        <span>{zLabel}</span>
                      </label>
                    );
                  })}
                </div>
              );
            }

            const val = String(opt.value ?? opt.key ?? opt.id ?? opt.build_id ?? opt);
            const displayLabel = opt.label || opt.building_name || opt.floor_name || opt.subContractorName || opt;
            const isChecked = selectedValues.includes(val);
            const imgUrl = opt.image || (opt.icon ? LOGO_MAP[opt.icon] : null);

            return (
              <label
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "10px 16px",
                  cursor: "pointer",
                  transition: "background-color 0.2s",
                  color: "var(--text-main, #f9fafb)",
                  backgroundColor: isChecked ? "rgba(255, 255, 255, 0.05)" : "transparent",
                  fontSize: "14px",
                  userSelect: "none"
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.08)"}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = isChecked ? "rgba(255, 255, 255, 0.05)" : "transparent"}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => handleCheckboxChange(val, e.target.checked)}
                  style={{
                    width: "16px",
                    height: "16px",
                    cursor: "pointer",
                    accentColor: "var(--accent, #00e5a0)",
                    borderRadius: "4px"
                  }}
                />
                {imgUrl && (
                  <img
                    src={imgUrl}
                    alt={displayLabel}
                    style={{
                      width: "22px",
                      height: "22px",
                      objectFit: "contain",
                      borderRadius: "4px",
                      flexShrink: 0
                    }}
                  />
                )}
                <span>{displayLabel}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─── Electrical Works Dropdown with Panel & System Numbers Filtering ─────────
const ElectricalWorksDropdown = ({
  options = [],
  selectedValues = [],
  onChange,
  placeholder = "Select Electrical Works",
  disabled = false,
  searchPlaceholder = "Search panel or system number..."
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all"); // "all" | "panel" | "system"
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const handleCheckboxChange = (val, checked) => {
    let newSelected = (selectedValues || []).filter(v => v !== "none");
    if (checked) {
      if (!newSelected.includes(val)) {
        newSelected = [...newSelected, val];
      }
    } else {
      newSelected = newSelected.filter(v => v !== val);
    }
    onChange(newSelected);
  };

  const isPanel = useCallback((item) => {
    const m = (item?.module || item?.moduleNumber || "").trim().toLowerCase();
    return m.includes("panel");
  }, []);

  const isSystem = useCallback((item) => {
    const m = (item?.module || item?.moduleNumber || "").trim().toLowerCase();
    return m.includes("system");
  }, []);

  const panelItems = useMemo(() => options.filter(isPanel), [options, isPanel]);
  const systemItems = useMemo(() => options.filter(isSystem), [options, isSystem]);
  const otherItems = useMemo(() => options.filter(item => !isPanel(item) && !isSystem(item)), [options, isPanel, isSystem]);

  const filterBySearch = useCallback((items) => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase().trim();
    return items.filter(item => {
      const label = item.electrical_works || item.electricalWork || item.name || `Work ${item.id}`;
      return String(label).toLowerCase().includes(q);
    });
  }, [searchQuery]);

  const filteredPanels = useMemo(() => filterBySearch(panelItems), [filterBySearch, panelItems]);
  const filteredSystems = useMemo(() => filterBySearch(systemItems), [filterBySearch, systemItems]);
  const filteredOthers = useMemo(() => filterBySearch(otherItems), [filterBySearch, otherItems]);

  const totalFilteredCount = useMemo(() => {
    if (categoryFilter === "panel") return filteredPanels.length;
    if (categoryFilter === "system") return filteredSystems.length;
    return filteredPanels.length + filteredSystems.length + filteredOthers.length;
  }, [categoryFilter, filteredPanels, filteredSystems, filteredOthers]);

  // Selected counts
  const selectedPanelCount = useMemo(() => {
    return panelItems.filter(item => (selectedValues || []).includes(String(item.id))).length;
  }, [panelItems, selectedValues]);

  const selectedSystemCount = useMemo(() => {
    return systemItems.filter(item => (selectedValues || []).includes(String(item.id))).length;
  }, [systemItems, selectedValues]);

  // Display text
  let displayText = placeholder;
  if (selectedValues && selectedValues.length > 0) {
    const names = selectedValues.map(val => {
      const item = options.find(o => String(o.id) === String(val));
      return item ? (item.electrical_works || item.electricalWork || item.name || `ID ${val}`) : val;
    }).filter(Boolean);

    if (names.length > 0) {
      displayText = names.join(", ");
    }
  }

  const renderItem = (item) => {
    const val = String(item.id);
    const label = item.electrical_works || item.electricalWork || item.name || `Work ${item.id}`;
    const isChecked = (selectedValues || []).includes(val);
    const itemIsPanel = isPanel(item);
    const itemIsSystem = isSystem(item);

    return (
      <label
        key={item.id}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "10px 16px",
          cursor: "pointer",
          transition: "background-color 0.2s",
          color: "var(--text-main, #f9fafb)",
          backgroundColor: isChecked ? "rgba(255, 255, 255, 0.05)" : "transparent",
          fontSize: "14px",
          userSelect: "none"
        }}
        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.08)"}
        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = isChecked ? "rgba(255, 255, 255, 0.05)" : "transparent"}
      >
        <input
          type="checkbox"
          checked={isChecked}
          onChange={(e) => handleCheckboxChange(val, e.target.checked)}
          style={{
            width: "16px",
            height: "16px",
            cursor: "pointer",
            accentColor: "var(--accent, #00e5a0)",
            borderRadius: "4px"
          }}
        />
        <span style={{ flex: 1 }}>{label}</span>
        <span
          style={{
            fontSize: "11px",
            padding: "2px 8px",
            borderRadius: "4px",
            backgroundColor: itemIsPanel ? "rgba(59, 130, 246, 0.15)" : itemIsSystem ? "rgba(16, 185, 129, 0.15)" : "rgba(255, 255, 255, 0.08)",
            color: itemIsPanel ? "#60a5fa" : itemIsSystem ? "#34d399" : "var(--text-muted, #9ca3af)",
            fontWeight: 500
          }}
        >
          {itemIsPanel ? "Panel" : itemIsSystem ? "System" : (item.module || "Other")}
        </span>
      </label>
    );
  };

  return (
    <div ref={containerRef} className="custom-multiselect-container" style={{ position: "relative", width: "100%" }}>
      {/* Trigger Button */}
      <div
        className="df-input"
        onClick={handleToggle}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          cursor: disabled ? "not-allowed" : "pointer",
          userSelect: "none",
          paddingRight: "14px",
          opacity: disabled ? 0.6 : 1,
          color: displayText === placeholder ? "var(--text-muted, #9ca3af)" : "var(--text-main, #f9fafb)"
        }}
      >
        <span style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          maxWidth: "calc(100% - 24px)"
        }}>
          {displayText}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#9CA3AF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease"
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className="custom-multiselect-dropdown"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            width: "100%",
            maxHeight: "340px",
            overflowY: "auto",
            backgroundColor: "var(--bg-card, #111827)",
            border: "1.5px solid var(--border-color, #374151)",
            borderRadius: "12px",
            zIndex: 9999,
            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)",
            padding: "6px 0"
          }}
        >
          {/* Search & Category Filter Header inside dropdown */}
          <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border-color, #374151)", position: "sticky", top: 0, backgroundColor: "var(--bg-card, #111827)", zIndex: 10 }}>
            <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
              <input
                type="text"
                placeholder={categoryFilter === "panel" ? "Search panel numbers..." : categoryFilter === "system" ? "Search system numbers..." : searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                style={{
                  flex: 1,
                  padding: "6px 10px",
                  fontSize: "13px",
                  borderRadius: "6px",
                  border: "1px solid var(--border-color, #374151)",
                  backgroundColor: "rgba(255, 255, 255, 0.05)",
                  color: "var(--text-main, #f9fafb)",
                  outline: "none"
                }}
              />
              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                style={{
                  padding: "6px 10px",
                  backgroundColor: "var(--primary-color, #3b82f6)",
                  border: "none",
                  borderRadius: "6px",
                  color: "#fff",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <FaSearch size={12} />
              </button>
            </div>

            {/* Category Filter Tabs: All | Panel Numbers | System Numbers */}
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setCategoryFilter("all"); }}
                style={{
                  flex: 1,
                  padding: "5px 8px",
                  fontSize: "12px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  border: categoryFilter === "all" ? "1px solid #3b82f6" : "1px solid var(--border-color, #374151)",
                  backgroundColor: categoryFilter === "all" ? "rgba(59, 130, 246, 0.2)" : "rgba(255, 255, 255, 0.04)",
                  color: categoryFilter === "all" ? "#60a5fa" : "var(--text-muted, #9ca3af)",
                  fontWeight: categoryFilter === "all" ? 600 : 400,
                  transition: "all 0.15s ease",
                  textAlign: "center"
                }}
              >
                All ({options.length})
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setCategoryFilter("panel"); }}
                style={{
                  flex: 1,
                  padding: "5px 8px",
                  fontSize: "12px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  border: categoryFilter === "panel" ? "1px solid #3b82f6" : "1px solid var(--border-color, #374151)",
                  backgroundColor: categoryFilter === "panel" ? "rgba(59, 130, 246, 0.2)" : "rgba(255, 255, 255, 0.04)",
                  color: categoryFilter === "panel" ? "#60a5fa" : "var(--text-muted, #9ca3af)",
                  fontWeight: categoryFilter === "panel" ? 600 : 400,
                  transition: "all 0.15s ease",
                  textAlign: "center"
                }}
              >
                Panel Numbers {selectedPanelCount > 0 ? `(${selectedPanelCount}/${panelItems.length})` : `(${panelItems.length})`}
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setCategoryFilter("system"); }}
                style={{
                  flex: 1,
                  padding: "5px 8px",
                  fontSize: "12px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  border: categoryFilter === "system" ? "1px solid #10b981" : "1px solid var(--border-color, #374151)",
                  backgroundColor: categoryFilter === "system" ? "rgba(16, 185, 129, 0.2)" : "rgba(255, 255, 255, 0.04)",
                  color: categoryFilter === "system" ? "#34d399" : "var(--text-muted, #9ca3af)",
                  fontWeight: categoryFilter === "system" ? 600 : 400,
                  transition: "all 0.15s ease",
                  textAlign: "center"
                }}
              >
                System Numbers {selectedSystemCount > 0 ? `(${selectedSystemCount}/${systemItems.length})` : `(${systemItems.length})`}
              </button>
            </div>

            {/* Quick action bar */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px", paddingTop: "6px", borderTop: "1px dashed var(--border-color, #374151)", fontSize: "11px" }}>
              <span style={{ color: "var(--text-muted, #9ca3af)" }}>
                {categoryFilter === "panel" ? "Showing Panel Numbers" : categoryFilter === "system" ? "Showing System Numbers" : "Showing All Categories"}
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const currentItems = categoryFilter === "panel" ? filteredPanels : categoryFilter === "system" ? filteredSystems : [...filteredPanels, ...filteredSystems, ...filteredOthers];
                    const currentIds = currentItems.map(x => String(x.id));
                    const newSelected = Array.from(new Set([...(selectedValues || []), ...currentIds]));
                    onChange(newSelected);
                  }}
                  style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", padding: 0, fontSize: "11px", fontWeight: 600 }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const currentItems = categoryFilter === "panel" ? filteredPanels : categoryFilter === "system" ? filteredSystems : [...filteredPanels, ...filteredSystems, ...filteredOthers];
                    const currentIds = currentItems.map(x => String(x.id));
                    const newSelected = (selectedValues || []).filter(v => !currentIds.includes(String(v)));
                    onChange(newSelected);
                  }}
                  style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", padding: 0, fontSize: "11px", fontWeight: 600 }}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          {/* Items List */}
          {totalFilteredCount === 0 ? (
            <div style={{ padding: "16px", textAlign: "center", color: "var(--text-muted, #9ca3af)", fontSize: "13px" }}>
              No electrical works found
            </div>
          ) : (
            <>
              {/* If "panel" filter is selected */}
              {categoryFilter === "panel" && filteredPanels.map(renderItem)}

              {/* If "system" filter is selected */}
              {categoryFilter === "system" && filteredSystems.map(renderItem)}

              {/* If "all" filter is selected: show grouped sections */}
              {categoryFilter === "all" && (
                <>
                  {filteredPanels.length > 0 && (
                    <div>
                      <div style={{
                        padding: "8px 16px 4px 16px",
                        color: "var(--text-muted, #9ca3af)",
                        fontSize: "11px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        backgroundColor: "rgba(255, 255, 255, 0.02)",
                        display: "flex",
                        justifyContent: "space-between"
                      }}>
                        <span>Panel Numbers</span>
                        <span>{filteredPanels.length}</span>
                      </div>
                      {filteredPanels.map(renderItem)}
                    </div>
                  )}

                  {filteredSystems.length > 0 && (
                    <div>
                      <div style={{
                        padding: "8px 16px 4px 16px",
                        color: "var(--text-muted, #9ca3af)",
                        fontSize: "11px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        backgroundColor: "rgba(255, 255, 255, 0.02)",
                        borderTop: filteredPanels.length > 0 ? "1px solid var(--border-color, #374151)" : "none",
                        display: "flex",
                        justifyContent: "space-between"
                      }}>
                        <span>System Numbers</span>
                        <span>{filteredSystems.length}</span>
                      </div>
                      {filteredSystems.map(renderItem)}
                    </div>
                  )}

                  {filteredOthers.length > 0 && (
                    <div>
                      <div style={{
                        padding: "8px 16px 4px 16px",
                        color: "var(--text-muted, #9ca3af)",
                        fontSize: "11px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                        backgroundColor: "rgba(255, 255, 255, 0.02)",
                        borderTop: "1px solid var(--border-color, #374151)",
                        display: "flex",
                        justifyContent: "space-between"
                      }}>
                        <span>Other Electrical Works</span>
                        <span>{filteredOthers.length}</span>
                      </div>
                      {filteredOthers.map(renderItem)}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

const isTodayDate = (dateVal) => {
  if (!dateVal) return false;

  let year, month, day;
  const str = String(dateVal).trim();

  if (str.includes("T")) {
    const part = str.split("T")[0];
    const parts = part.split("-");
    if (parts.length === 3) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      day = parseInt(parts[2], 10);
    }
  } else if (str.includes("-")) {
    const parts = str.split("-");
    if (parts[0].length === 4) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      day = parseInt(parts[2], 10);
    } else if (parts[2] && parts[2].length === 4) {
      day = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      year = parseInt(parts[2], 10);
    }
  } else if (str.includes("/")) {
    const parts = str.split("/");
    if (parts[0].length === 4) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      day = parseInt(parts[2], 10);
    } else if (parts[2] && parts[2].length === 4) {
      day = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      year = parseInt(parts[2], 10);
    }
  }

  if (!year || !month || !day || isNaN(year) || isNaN(month) || isNaN(day)) {
    const d = new Date(dateVal);
    if (!isNaN(d.getTime())) {
      year = d.getFullYear();
      month = d.getMonth() + 1;
      day = d.getDate();
    } else {
      return false;
    }
  }

  const today = new Date();
  return (
    today.getFullYear() === year &&
    today.getMonth() + 1 === month &&
    today.getDate() === day
  );
};

const ALL_COLUMNS_CONFIG = [
  { id: "PermitNo", label: "Permit Number" },
  { id: "copiedFromCell", label: "Copied From" },
  { id: "hraCell", label: "HRA'S" },
  { id: "permit_under", label: "Permit Under" },
  { id: "Request_Date", label: "Request Date" },
  { id: "permit_type", label: "Permit Type" },
  { id: "work_type", label: "Type of Work" },
  { id: "Activity", label: "Activity" },
  { id: "contractorName", label: "Contractor" },
  { id: "buildingName", label: "Building" },
  { id: "Room_Type", label: "Level" },
  { id: "zone", label: "Zone" },
  { id: "rooms", label: "Rooms" },
  { id: "Working_Date", label: "Working Date" },
  { id: "timeCell", label: "Time" },
  { id: "nightShiftCell", label: "Working After Midnight" },
  { id: "newEndTimeCell", label: "New End Time" },
  { id: "statusCell", label: "Status" },
  { id: "operationsCell", label: "Operations" }
];

const STORAGE_KEY_VISIBLE_COLUMNS = "beam_list_request_visible_columns";

const ListRequest = () => {
  const navigate = useNavigate();
  const currentUser = useMemo(() => getUser(), []);
  const ptwModuleCtx = useMemo(() => getModuleUserContext("permit-to-work", currentUser), [currentUser]);
  const userContractorId = useMemo(() => {
    if (ptwModuleCtx.contractorId) return String(ptwModuleCtx.contractorId);
    const rawSubId =
      currentUser?.subContId !== undefined && currentUser?.subContId !== null ? currentUser.subContId :
      currentUser?.subcontractor_id !== undefined && currentUser?.subcontractor_id !== null ? currentUser.subcontractor_id :
      currentUser?.subContractorId !== undefined && currentUser?.subContractorId !== null ? currentUser.subContractorId :
      null;
    if (rawSubId) return String(rawSubId);
    if (ptwModuleCtx.isContractor && currentUser?.typeId && !currentUser?.departId) {
      return String(currentUser.typeId);
    }
    return "";
  }, [currentUser, ptwModuleCtx]);
  const location = useLocation();

  // Column Visibility States
  const [visibleColumns, setVisibleColumns] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_VISIBLE_COLUMNS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error("Failed to load saved column preferences", e);
    }
    return ALL_COLUMNS_CONFIG.map(col => col.id);
  });

  const [colDropdownOpen, setColDropdownOpen] = useState(false);
  const [columnSearch, setColumnSearch] = useState("");
  const colDropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (colDropdownRef.current && !colDropdownRef.current.contains(e.target)) {
        setColDropdownOpen(false);
      }
    };
    if (colDropdownOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [colDropdownOpen]);

  const handleToggleColumn = (colId) => {
    setVisibleColumns((prev) => {
      let next;
      if (prev.includes(colId)) {
        if (prev.length <= 1) {
          showError("At least one column must remain visible in the table.");
          return prev;
        }
        next = prev.filter(id => id !== colId);
        const colDef = ALL_COLUMNS_CONFIG.find(c => c.id === colId);
        showSuccess(`Column "${colDef?.label || colId}" removed from table.`);
      } else {
        const allIds = ALL_COLUMNS_CONFIG.map(c => c.id);
        next = allIds.filter(id => prev.includes(id) || id === colId);
        const colDef = ALL_COLUMNS_CONFIG.find(c => c.id === colId);
        showSuccess(`Column "${colDef?.label || colId}" displayed in table.`);
      }
      try {
        localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const handleRemoveColumn = (colId) => {
    handleToggleColumn(colId);
  };

  const handleShowAllColumns = () => {
    const allIds = ALL_COLUMNS_CONFIG.map(c => c.id);
    setVisibleColumns(allIds);
    try {
      localStorage.setItem(STORAGE_KEY_VISIBLE_COLUMNS, JSON.stringify(allIds));
    } catch (e) {}
    showSuccess("All columns restored.");
  };

  const handleResetColumns = () => {
    const allIds = ALL_COLUMNS_CONFIG.map(c => c.id);
    setVisibleColumns(allIds);
    try {
      localStorage.removeItem(STORAGE_KEY_VISIBLE_COLUMNS);
    } catch (e) {}
    showSuccess("Reset columns to default.");
  };

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const qPermitNo = queryParams.get("permitNo") || queryParams.get("permit_no") || queryParams.get("search");

    if (location.state || qPermitNo) {
      const stateObj = location.state || {};
      const { status, fromDate, toDate, permitNo, permit_no, search, keyword } = stateObj;
      const targetPermit = permitNo || permit_no || search || keyword || qPermitNo;

      setSearchFilters(prev => {
        const updated = { ...prev };
        if (status) {
          updated.statuses = Array.isArray(status) ? status : [status];
        }
        if (fromDate !== undefined) {
          updated.fromDate = fromDate;
        }
        if (toDate !== undefined) {
          updated.toDate = toDate;
        }
        if (targetPermit !== undefined && targetPermit !== null && targetPermit !== "") {
          updated.permitNo = String(targetPermit).trim();
        }
        return updated;
      });
      // Clear location state so they don't persist on page reload
      window.history.replaceState({}, document.title);
    }
  }, [location.state, location.search]);

const STORAGE_KEY_FILTERS = "beam_list_request_filters";
const STORAGE_KEY_PAGE = "beam_list_request_page";

const getInitialSearchFilters = () => {
  const saved = sessionStorage.getItem(STORAGE_KEY_FILTERS);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") {
        return {
          keyword: "",
          permitNo: "",
          contractors: [],
          statuses: [],
          buildings: [],
          levels: [],
          areas: [],
          zones: [],
          hras: [],
          permitType: "",
          permitUnder: "",
          panelNumbers: [],
          systemNumbers: [],
          otherElectricalWorks: [],
          electricalWorks: [],
          mechanicalWorks: [],
          fromDate: "",
          toDate: "",
          startTimeFrom: "",
          startTimeTo: "",
          endTimeFrom: "",
          endTimeTo: "",
          nightShift: "",
          newDate: "",
          newEndTime: "",
          typeOfActivityId: "",
          ...parsed,
          panelNumbers: parsed.panelNumbers || [],
          systemNumbers: parsed.systemNumbers || [],
          otherElectricalWorks: parsed.otherElectricalWorks || [],
          electricalWorks: parsed.electricalWorks || [],
          mechanicalWorks: parsed.mechanicalWorks || [],
        };
      }
    } catch (e) {
      console.error("Failed to parse saved search filters", e);
    }
  }
  return {
    keyword: "",
    permitNo: "",
    contractors: [],
    statuses: [],
    buildings: [],
    levels: [],
    areas: [],
    zones: [],
    hras: [],
    permitType: "",
    permitUnder: "",
    panelNumbers: [],
    systemNumbers: [],
    otherElectricalWorks: [],
    electricalWorks: [],
    mechanicalWorks: [],
    fromDate: "",
    toDate: "",
    startTimeFrom: "",
    startTimeTo: "",
    endTimeFrom: "",
    endTimeTo: "",
    nightShift: "",
    newDate: "",
    newEndTime: "",
    typeOfActivityId: ""
  };
};

const getInitialPage = () => {
  const savedPage = sessionStorage.getItem(STORAGE_KEY_PAGE);
  if (savedPage) {
    const p = parseInt(savedPage, 10);
    if (!isNaN(p) && p > 0) return p;
  }
  return 1;
};

  // ─── Component States ──────────────────────────────────────────────────────
  const [requests, setRequests] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(getInitialPage);
  const [limit, setLimit] = useState(30);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loadingEditId, setLoadingEditId] = useState(null);

  // Dropdown options (from dynamic databases)
  const [contractors, setContractors] = useState([]);
  const [activitiesList, setActivitiesList] = useState([]);
  const [buildingsList, setBuildingsList] = useState([]);
  const [floorsList, setFloorsList] = useState([]);
  const [zonesList, setZonesList] = useState([]);
  const [roomsList, setRoomsList] = useState([]);

  // Collapsible filters card
  const [filtersOpen, setFiltersOpen] = useState(true);

  // Search Filter form state
  const [searchFilters, setSearchFilters] = useState(getInitialSearchFilters);

  // Modal Control States
  const [activeModal, setActiveModal] = useState(null); // 'status', 'time', 'safety', 'notes', 'logs', 'copy'
  const [modalTarget, setModalTarget] = useState(null); // Single request object or array of requests
  const [modalStatus, setModalStatus] = useState(""); // Open, Close, Rejected, Approved etc

  // Status Change Dialog Form inputs
  const [initials, setInitials] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [closeNote, setCloseNote] = useState("");
  const [closeReason, setCloseReason] = useState("");
  const [submitStatusOverride, setSubmitStatusOverride] = useState(null);
  const [closingImageFiles, setClosingImageFiles] = useState([]);

  // Hotwork status change states
  const [openActionType, setOpenActionType] = useState("Open");
  const [approveActionType, setApproveActionType] = useState("Approve");
  const [lowRiskHotwork, setLowRiskHotwork] = useState(0);
  const [highRiskHotwork, setHighRiskHotwork] = useState(0);
  const [hotWorkChecklistFilled, setHotWorkChecklistFilled] = useState(0);
  const [fireGuardPresent, setFireGuardPresent] = useState(0);
  const [hHeatSource, setHHeatSource] = useState("");
  const [hWorkplaceCheck, setHWorkplaceCheck] = useState("");
  const [hFireDetectors, setHFireDetectors] = useState("");
  const [hStartTime, setHStartTime] = useState("");
  const [hEndTime, setHEndTime] = useState("");

  // Bulk operation form inputs
  const [bulkTime, setBulkTime] = useState({ startTime: "", endTime: "", nightShift: false, newEndTime: "" });
  const [bulkSafety, setBulkSafety] = useState([]);
  const [precautionsList, setPrecautionsList] = useState([]);
  const [isPrecautionsDropdownOpen, setIsPrecautionsDropdownOpen] = useState(false);
  const precautionsDropdownRef = useRef(null);
  const [bulkDropdownOpen, setBulkDropdownOpen] = useState(false);
  const bulkDropdownRef = useRef(null);
  const [bulkNote, setBulkNote] = useState("");
  const [activeTimePicker, setActiveTimePicker] = useState(null); // "startFrom" | "startTo" | "endFrom" | "endTo" | null
  const [showSearchNewEndPicker, setShowSearchNewEndPicker] = useState(false);
  const [showBulkStartPicker, setShowBulkStartPicker] = useState(false);
  const [showBulkEndPicker, setShowBulkEndPicker] = useState(false);
  const [showBulkNewEndPicker, setShowBulkNewEndPicker] = useState(false);
  const [showHStartPicker, setShowHStartPicker] = useState(false);
  const [showHEndPicker, setShowHEndPicker] = useState(false);
  const [showCopyStartPicker, setShowCopyStartPicker] = useState(false);
  const [showCopyEndPicker, setShowCopyEndPicker] = useState(false);
  const [showCopyNewEndPicker, setShowCopyNewEndPicker] = useState(false);
  const [logsData, setLogsData] = useState([]);
  const [copyDates, setCopyDates] = useState({ from: "", to: "", startTime: "", endTime: "", nightShift: false, newEndTime: "" });
  const [electricalWorksList, setElectricalWorksList] = useState([]);
  const [mechanicalWorksList, setMechanicalWorksList] = useState([]);

  // Check operator credentials (with multi-role support for permit-to-work)
  const userRoles = useMemo(() => {
    if (isUserAdmin(currentUser)) {
      return ["admin"];
    }
    const parsedMap = parseModuleAccess(currentUser?.moduleAccess);
    const ptwRole = parsedMap["permit-to-work"];
    let effectiveRole = null;
    try {
      effectiveRole = getEffectiveRoleForModule("permit-to-work", currentUser);
    } catch {
      // fallback
    }
    const allRoleStrings = [
      effectiveRole,
      ptwRole,
      currentUser?.role,
      currentUser?.userType,
      currentUser?.user_type,
      localStorage.getItem("primaryUserType"),
      localStorage.getItem("UserType")
    ].filter(Boolean);

    const rolesSet = new Set();
    allRoleStrings.forEach(val => {
      if (typeof val === "string") {
        val.split(",").forEach(r => {
          const trimmed = r.trim().toLowerCase();
          if (trimmed) rolesSet.add(trimmed);
        });
      } else if (Array.isArray(val)) {
        val.forEach(r => {
          const trimmed = String(r).trim().toLowerCase();
          if (trimmed) rolesSet.add(trimmed);
        });
      }
    });
    return Array.from(rolesSet);
  }, [currentUser]);

  const activeRole = (localStorage.getItem("UserType") || "").toLowerCase().trim();
  const isObserver = activeRole ? activeRole.includes("observer") : (userRoles.includes("observer") && !userRoles.some(r => ["admin", "superadmin", "department", "department1"].includes(r)));
  const isAdmin = !isObserver && (activeRole ? (activeRole.includes("admin") || activeRole.includes("superadmin")) : (userRoles.some(r => ["admin", "superadmin"].includes(r)) || isUserAdmin(currentUser)));
  const isDept = !isObserver && !isAdmin && (activeRole ? (activeRole.includes("department") || activeRole.includes("conm") || activeRole.includes("hse")) && !activeRole.includes("department1") : userRoles.some(r => ["department", "operator", "conm", "hse"].includes(r)));
  const isDept1 = !isObserver && !isAdmin && (activeRole ? (activeRole.includes("department1") || activeRole.includes("c&q") || activeRole.includes("comm")) : userRoles.some(r => ["department1", "operator1", "c&q", "comm"].includes(r)));
  const isMultiDept = !isObserver && !isAdmin && ((isDept && isDept1) || activeRole.includes("multi_dept") || userRoles.includes("multi_dept"));
  const isSubcontractor = !isObserver && !isAdmin && !isDept && !isDept1 && (activeRole ? (activeRole.includes("subcontractor") || activeRole.includes("contractor")) : (userRoles.includes("subcontractor") || userRoles.includes("contractor") || userRoles.includes("sub_contractor") || userRoles.includes("sub-contractor")));
  const canBulkAction = !isObserver && (isAdmin || isDept || isDept1 || isMultiDept);

  const checkIfHideCheckbox = useCallback((row) => {
    // Observers and Subcontractors have no bulk permit management / selection rights
    if (isObserver || isSubcontractor) return true;
    if (!row) return true;

    // Normalization of fields (safely defaulting to "Construction" if empty, matching backend & database)
    const pUnder = (row.permit_under || row.permitUnder || "Construction").toString().trim().toLowerCase();
    const pType = (row.permit_type || row.permitType || "Construction").toString().trim().toLowerCase();
    const status = (row.Request_status || row.request_status || row.requestStatus || "").toString().trim().toLowerCase();

    // Terminal statuses & draft cannot be approved, pre-approved, rejected, or bulk edited by departments
    const isTerminalOrDraft = ["closed", "cancelled", "auto-cancelled", "auto cancelled", "rejected", "draft"].includes(status);
    if (isTerminalOrDraft) {
      // SuperAdmin / Admin can select terminal rows for bulk deletion
      return !isAdmin;
    }

    // Admin and Multi-Department (holding both Department & Department1) have access to all active permits
    if (isAdmin || isMultiDept) return false;

    // 1. Pure Construction permit (Construction under Construction)
    if (pUnder === "construction" && pType === "construction") {
      // Accessible ONLY by Department (ConM)
      return !isDept;
    }

    // 2. Pure Commissioning permit (Commissioning under Commissioning)
    if (pUnder === "commissioning" && pType === "commissioning") {
      // Accessible ONLY by Department1 (C&Q / COMM)
      return !isDept1;
    }

    // 3. Mixed: Construction permit under Commissioning
    if (pUnder === "commissioning" && pType === "construction") {
      // Both CoMM and ConM can reject at Hold, Pre-Approved, Approved, Opened (as per BEAM Rejection Flow)
      if (status === "hold" || status === "pre-approved" || status === "approved" || status === "opened") {
        return !(isDept || isDept1);
      }
      return !(isDept || isDept1);
    }

    // 4. Mixed: Commissioning permit under Construction
    if (pUnder === "construction" && pType === "commissioning") {
      // Both CoMM and ConM can reject at Hold, Pre-Approved, Approved, Opened (as per BEAM Rejection Flow)
      if (status === "hold" || status === "pre-approved" || status === "approved" || status === "opened") {
        return !(isDept || isDept1);
      }
      return !(isDept || isDept1);
    }

    // Fallback: Check if user's role matches either stream
    if (isDept) {
      const involvesConstruction = pUnder === "construction" || pType === "construction";
      return !involvesConstruction;
    }
    if (isDept1) {
      const involvesCommissioning = pUnder === "commissioning" || pType === "commissioning";
      return !involvesCommissioning;
    }

    return true;
  }, [isAdmin, isDept, isDept1, isMultiDept, isObserver, isSubcontractor]);

  // ─── Fetch Selector Lists ──────────────────────────────────────────────────
  useEffect(() => {
    const fetchSelectors = async () => {
      try {
        const [subRes, actRes, buildRes, floorRes, zoneRes, roomRes, precautionsRes, eleRes, mechRes] = await Promise.all([
          getContractors(1, 1000),
          getActivities(1, 1000),
          getBuildings(1, 1000),
          getFloors(1, 1000),
          getZones(1, 10000),
          getRooms(1, 10000),
          getPrecautions(1, 1000),
          getElectricalWorks(1, 1000),
          getMechanicalWorks(1, 1000)
        ]);
        const rawContractors = subRes?.data?.rows ?? subRes?.data ?? subRes ?? [];
        const loadedContractors = rawContractors
          .slice()
          .sort((a, b) => (a.subContractorName || "").localeCompare(b.subContractorName || "", undefined, { sensitivity: "base" }));
        setContractors(loadedContractors);
        if (isSubcontractor) {
          const defaultSubId = userContractorId ? String(userContractorId) : (loadedContractors.length > 0 ? String(loadedContractors[0].id) : "");
          if (defaultSubId) {
            setSearchFilters(prev => {
              if (prev.contractors.length === 1 && prev.contractors[0] === defaultSubId) return prev;
              return { ...prev, contractors: [defaultSubId] };
            });
          }
        }
        setActivitiesList(actRes?.data?.rows ?? actRes?.data ?? actRes ?? []);
        setBuildingsList(buildRes?.data ?? []);
        setFloorsList(floorRes?.data ?? []);
        setZonesList(zoneRes?.data ?? []);
        setRoomsList(roomRes?.data?.rows ?? roomRes?.data ?? roomRes ?? []);
        setPrecautionsList(precautionsRes?.data?.rows ?? precautionsRes?.data ?? precautionsRes ?? []);
        setElectricalWorksList(eleRes?.data?.rows ?? eleRes?.data ?? eleRes ?? []);
        setMechanicalWorksList(mechRes?.data?.rows ?? mechRes?.data ?? mechRes ?? []);
      } catch (err) {
        console.error("Failed to load selectors lists", err);
      }
    };
    fetchSelectors();
  }, []);

  // Default subcontractor filter if current user is a contractor
  useEffect(() => {
    if (isSubcontractor && userContractorId) {
      const subIdStr = String(userContractorId);
      setSearchFilters(prev => {
        if (prev.contractors.length === 1 && prev.contractors[0] === subIdStr) return prev;
        return {
          ...prev,
          contractors: [subIdStr]
        };
      });
    }
  }, [isSubcontractor, userContractorId]);

  // Handle click outside for precautions dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (precautionsDropdownRef.current && !precautionsDropdownRef.current.contains(event.target)) {
        setIsPrecautionsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Handle click outside for bulk edit dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (bulkDropdownRef.current && !bulkDropdownRef.current.contains(event.target)) {
        setBulkDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Filter levels based on selected buildings
  const filteredLevels = useMemo(() => {
    if (searchFilters.buildings.length === 0) return floorsList;
    return floorsList.filter(f => searchFilters.buildings.includes(String(f.build_id)));
  }, [searchFilters.buildings, floorsList]);

  // Filter zones based on selected levels/floors (and buildings)
  const filteredZones = useMemo(() => {
    let zonesToFilter = zonesList;

    if (searchFilters.buildings && searchFilters.buildings.length > 0) {
      const selectedBuildingIds = searchFilters.buildings.map(Number);
      zonesToFilter = zonesToFilter.filter(z =>
        z.building_id !== undefined && z.building_id !== null && selectedBuildingIds.includes(Number(z.building_id))
      );
    }

    if (searchFilters.levels && searchFilters.levels.length > 0) {
      const isLevelMatch = (filterLevel, targetName) => {
        if (!filterLevel || !targetName) return false;
        const fl = String(filterLevel).trim().toLowerCase();
        const tn = String(targetName).trim().toLowerCase();
        if (fl === tn || fl.endsWith(tn) || tn.endsWith(fl)) return true;
        const baseFl = fl.replace(/^(?:[a-z0-9]+\s*[-:]?\s*)/i, '').trim();
        const baseTn = tn.replace(/^(?:[a-z0-9]+\s*[-:]?\s*)/i, '').trim();
        return baseFl.length > 0 && baseFl === baseTn;
      };

      const matchedFloorIds = floorsList
        .filter(f => searchFilters.levels.some(l => isLevelMatch(l, f.floor_name)))
        .map(f => Number(f.fl_id));

      const zoneIdsFromRooms = roomsList
        .filter(r => matchedFloorIds.includes(Number(r.fl_id)))
        .map(r => Number(r.zone_id))
        .filter(Boolean);

      zonesToFilter = zonesToFilter.filter(z => {
        const matchDirectFloorId = z.floor_id !== undefined && z.floor_id !== null && matchedFloorIds.includes(Number(z.floor_id));
        const matchDirectLevelName = z.level !== undefined && z.level !== null && searchFilters.levels.some(l => isLevelMatch(l, z.level));
        const matchViaRooms = zoneIdsFromRooms.includes(Number(z.id));
        return matchDirectFloorId || matchDirectLevelName || matchViaRooms;
      });
    }

    const seenNames = new Set();
    const result = [];
    zonesToFilter.forEach(z => {
      if (z.zone && !seenNames.has(z.zone)) {
        seenNames.add(z.zone);
        result.push(z);
      }
    });

    return result;
  }, [zonesList, floorsList, roomsList, searchFilters.buildings, searchFilters.levels]);

  // Filter rooms based on selected levels/floors and zones, and group them by zone names
  const filteredRooms = useMemo(() => {
    let roomsToGroup = roomsList;

    if (searchFilters.buildings && searchFilters.buildings.length > 0) {
      roomsToGroup = roomsToGroup.filter(r => searchFilters.buildings.includes(String(r.building_id)));
    }

    if (searchFilters.levels && searchFilters.levels.length > 0) {
      const isLevelMatch = (filterLevel, targetName) => {
        if (!filterLevel || !targetName) return false;
        const fl = String(filterLevel).trim().toLowerCase();
        const tn = String(targetName).trim().toLowerCase();
        if (fl === tn || fl.endsWith(tn) || tn.endsWith(fl)) return true;
        const baseFl = fl.replace(/^(?:[a-z0-9]+\s*[-:]?\s*)/i, '').trim();
        const baseTn = tn.replace(/^(?:[a-z0-9]+\s*[-:]?\s*)/i, '').trim();
        return baseFl.length > 0 && baseFl === baseTn;
      };

      const matchedFloorIds = floorsList
        .filter(f => searchFilters.levels.some(l => isLevelMatch(l, f.floor_name)))
        .map(f => f.fl_id);
      roomsToGroup = roomsToGroup.filter(r => matchedFloorIds.includes(r.fl_id));
    }

    if (searchFilters.zones && searchFilters.zones.length > 0) {
      const selectedZoneNamesOrIds = searchFilters.zones.map(z => String(z).trim().toLowerCase());
      const matchedZoneIds = zonesList
        .filter(z =>
          selectedZoneNamesOrIds.includes(String(z.id).trim().toLowerCase()) ||
          selectedZoneNamesOrIds.includes(String(z.zone).trim().toLowerCase())
        )
        .map(z => String(z.id));

      roomsToGroup = roomsToGroup.filter(r => {
        const roomZoneId = String(r.zone_id || '').trim().toLowerCase();
        const roomZoneName = String(r.zone_name || r.zone || '').trim().toLowerCase();
        return (
          (r.zone_id && matchedZoneIds.includes(String(r.zone_id))) ||
          selectedZoneNamesOrIds.includes(roomZoneId) ||
          (roomZoneName && selectedZoneNamesOrIds.includes(roomZoneName))
        );
      });
    }

    const groupMap = {};

    roomsToGroup.forEach(r => {
      const zoneObj = zonesList.find(z => String(z.id) === String(r.zone_id));
      const zoneName = zoneObj ? zoneObj.zone : "Other Areas";
      if (!groupMap[zoneName]) {
        groupMap[zoneName] = [];
      }
      groupMap[zoneName].push({
        id: r.room_id,
        name: r.room_name
      });
    });

    return Object.keys(groupMap).map(zoneName => ({
      floorName: zoneName,
      zones: groupMap[zoneName]
    }));
  }, [roomsList, zonesList, floorsList, searchFilters.buildings, searchFilters.levels, searchFilters.zones]);

  // Migration for any legacy saved filters with panelNumbers or systemNumbers into unified electricalWorks
  useEffect(() => {
    if (
      (searchFilters.panelNumbers && searchFilters.panelNumbers.length > 0) ||
      (searchFilters.systemNumbers && searchFilters.systemNumbers.length > 0) ||
      (searchFilters.otherElectricalWorks && searchFilters.otherElectricalWorks.length > 0)
    ) {
      setSearchFilters(prev => ({
        ...prev,
        electricalWorks: Array.from(new Set([
          ...(prev.electricalWorks || []),
          ...(prev.panelNumbers || []),
          ...(prev.systemNumbers || []),
          ...(prev.otherElectricalWorks || [])
        ])),
        panelNumbers: [],
        systemNumbers: [],
        otherElectricalWorks: []
      }));
    }
  }, []);

  const electricalWorksOptions = useMemo(() => {
    return electricalWorksList.map(item => ({
      value: String(item.id),
      label: item.electrical_works || item.electricalWork || item.name || `Electrical Work ${item.id}`
    }));
  }, [electricalWorksList]);

  const mechanicalWorksOptions = useMemo(() => {
    return mechanicalWorksList.map(item => ({
      value: String(item.id),
      label: item.mechanical_works || item.mechanicalWork || item.name || `Mechanical Work ${item.id}`
    }));
  }, [mechanicalWorksList]);

  // ─── Fetch List Data ──────────────────────────────────────────────────────
  const fetchRequests = useCallback(async (page = 1) => {
    if (searchFilters.fromDate && searchFilters.toDate) {
      const fromVal = new Date(searchFilters.fromDate);
      const toVal = new Date(searchFilters.toDate);
      if (toVal < fromVal) {
        showError("To Date cannot be earlier than From Date.");
        return;
      }
    }
    if (searchFilters.startTimeFrom && searchFilters.startTimeTo && searchFilters.startTimeTo < searchFilters.startTimeFrom) {
      showError("Start Time To cannot be earlier than Start Time From.");
      return;
    }
    if (searchFilters.endTimeFrom && searchFilters.endTimeTo && searchFilters.endTimeTo < searchFilters.endTimeFrom) {
      showError("End Time To cannot be earlier than End Time From.");
      return;
    }

    setIsLoading(true);
    try {
      const combinedElectricalWorks = Array.from(new Set([
        ...(searchFilters.panelNumbers || []),
        ...(searchFilters.systemNumbers || []),
        ...(searchFilters.otherElectricalWorks || []),
        ...(searchFilters.electricalWorks || [])
      ])).filter(Boolean);

      const payload = {
        Activity: searchFilters.keyword || null,
        PermitNo: searchFilters.permitNo || null,
        Sub_Contractor_Id: searchFilters.contractors.length > 0 ? searchFilters.contractors.join(",") : null,
        Request_status: searchFilters.statuses.length > 0 ? searchFilters.statuses.join(",") : null,
        Building_Id: searchFilters.buildings.length > 0 ? searchFilters.buildings.join(",") : null,
        Room_Type: searchFilters.levels.length > 0 ? searchFilters.levels.join(",") : null,
        Room_Nos: searchFilters.areas.length > 0 ? searchFilters.areas.join(",") : null,
        zoneIds: zonesList.filter(z => searchFilters.zones && searchFilters.zones.includes(z.zone)).map(z => z.id).length > 0
          ? zonesList.filter(z => searchFilters.zones && searchFilters.zones.includes(z.zone)).map(z => z.id)
          : null,
        zone: searchFilters.zones && searchFilters.zones.length > 0 ? searchFilters.zones.join(",") : null,
        permit_type: searchFilters.permitType || "",
        permit_under: searchFilters.permitUnder || "",
        electrical_works: (isAdmin || isDept1 || isMultiDept) && combinedElectricalWorks.length > 0 ? combinedElectricalWorks.join(",") : null,
        mechanical_works: (isAdmin || isDept1 || isMultiDept) && searchFilters.mechanicalWorks && searchFilters.mechanicalWorks.length > 0 ? searchFilters.mechanicalWorks.join(",") : null,
        night_shift: searchFilters.nightShift || "",
        new_date: searchFilters.newDate || "",
        new_end_time: searchFilters.newEndTime ? (searchFilters.newEndTime.length === 5 ? `${searchFilters.newEndTime}:00` : searchFilters.newEndTime) : "",
        fromDate: searchFilters.fromDate || "",
        toDate: searchFilters.toDate || "",
        Start_Time_From: searchFilters.startTimeFrom ? `${searchFilters.startTimeFrom}:00` : "",
        Start_Time_To: searchFilters.startTimeTo ? `${searchFilters.startTimeTo}:00` : "",
        End_Time_From: searchFilters.endTimeFrom ? `${searchFilters.endTimeFrom}:00` : "",
        End_Time_To: searchFilters.endTimeTo ? `${searchFilters.endTimeTo}:00` : "",
        Type_Of_Activity_Id: searchFilters.typeOfActivityId || null,
        Site_Id: 5,
        Page: page,
        End: limit
      };

      const hrasList = searchFilters.hras || [];
      if (hrasList.includes("none")) {
        payload.hras = 0;
      } else if (hrasList.length > 0) {
        payload.hras = 1;
        hrasList.forEach(key => {
          payload[key] = 1;
        });
      }

      const res = await searchRequests(payload);
      let rows = [];
      let count = 0;
      if (res && res.data) {
        if (Array.isArray(res.data) && res.data.length > 0 && res.data[0] && Array.isArray(res.data[0].data)) {
          rows = res.data[0].data;
        } else if (Array.isArray(res.data)) {
          rows = res.data;
        } else if (res.data.rows) {
          rows = res.data.rows;
        }
        count = res.data[1]?.count ?? res.total ?? rows.length;
      } else if (Array.isArray(res)) {
        if (res.length > 0 && res[0] && Array.isArray(res[0].data)) {
          rows = res[0].data;
        } else {
          rows = res;
        }
        count = res[1]?.count ?? res.total ?? rows.length;
      }

      setRequests(rows);
      setTotalCount(Number(count));
      setSelectedIds([]); // reset selection
    } catch (err) {
      showError("Failed to fetch permit requests.");
    } finally {
      setIsLoading(false);
    }
  }, [searchFilters, limit]);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY_FILTERS, JSON.stringify(searchFilters));
  }, [searchFilters]);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY_PAGE, String(currentPage));
  }, [currentPage]);

  const isFirstFilterRender = useRef(true);
  useEffect(() => {
    if (isFirstFilterRender.current) {
      isFirstFilterRender.current = false;
      return;
    }
    setCurrentPage(1);
  }, [searchFilters]);

  useEffect(() => {
    fetchRequests(currentPage);
  }, [currentPage, fetchRequests]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchRequests(1);
  };

  const handleResetFilters = () => {
    sessionStorage.removeItem(STORAGE_KEY_FILTERS);
    sessionStorage.removeItem(STORAGE_KEY_PAGE);
    setSearchFilters({
      keyword: "",
      permitNo: "",
      contractors: isSubcontractor && userContractorId ? [String(userContractorId)] : [],
      statuses: [],
      buildings: [],
      levels: [],
      areas: [],
      zones: [],
      hras: [],
      permitType: "",
      permitUnder: "",
      panelNumbers: [],
      systemNumbers: [],
      otherElectricalWorks: [],
      electricalWorks: [],
      mechanicalWorks: [],
      fromDate: "",
      toDate: "",
      startTimeFrom: "",
      startTimeTo: "",
      endTimeFrom: "",
      endTimeTo: "",
      nightShift: "",
      newDate: "",
      newEndTime: "",
      typeOfActivityId: ""
    });
    setCurrentPage(1);
  };

  // ─── Select Handling ───────────────────────────────────────────────────────
  const handleSelectAll = (checked) => {
    const selectableRequests = requests.filter(r => !checkIfHideCheckbox(r));
    const selectableIds = selectableRequests.map(r => r.id);
    if (checked) {
      setSelectedIds(prev => Array.from(new Set([...prev, ...selectableIds])));
    } else {
      const selectableSet = new Set(selectableIds);
      setSelectedIds(prev => prev.filter(id => !selectableSet.has(id)));
    }
  };

  const handleSelectRow = (checked, id) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(item => item !== id));
    }
  };

  // ─── Actions ───────────────────────────────────────────────────────────────

  // Fetch full request details then navigate to edit form
  const handleEditClick = async (row) => {
    setLoadingEditId(row.id);
    try {
      const res = await getRequestById(row.id);
      const fullRequest = res?.data ?? res;
      navigate("/new-request", { state: { editRequest: fullRequest } });
    } catch (err) {
      showError("Failed to load request details for editing.");
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleRowDelete = async (row) => {
    const confirm = await showDeleteConfirm();
    if (!confirm.isConfirmed) return;
    try {
      await deleteRequest(row.id);
      showDeleteSuccess();
      fetchRequests(currentPage);
    } catch {
      showError("Delete failed");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirm = await showDeleteConfirm();
    if (!confirm.isConfirmed) return;
    try {
      await deleteSelectedRequests({ ids: selectedIds });
      showSuccess("Selected requests deleted successfully");
      fetchRequests(currentPage);
    } catch {
      showError("Delete failed");
    }
  };

  // View Logs Modal
  const handleViewLogs = async (row) => {
    try {
      const res = await getRequestsLogs(row.id);
      setLogsData(res?.data || []);
      setModalTarget(row);
      setActiveModal("logs");
    } catch {
      showError("Failed to fetch request history logs.");
    }
  };

  // Status transitions triggering dialogs
  const getSigningRoleDescription = (row, status) => {
    if (!row) return "";
    const permitType = row.permit_type || "";
    const permitUnder = row.permit_under || "";

    if (status === "Opened") {
      return "Supervisor/CONM (Open Permit)";
    }

    if (status === "Pre-Approved") {
      if (permitType === "Construction" && permitUnder === "Commissioning") {
        return "CONM (Pre-Approval)";
      }
      if (permitType === "Commissioning" && permitUnder === "Construction") {
        return "COMM (Pre-Approval)";
      }
    }

    if (status === "Approved") {
      if (permitType === "Commissioning" && permitUnder === "Commissioning") {
        return "COMM (Approval)";
      }
      if (permitType === "Construction" && permitUnder === "Construction") {
        return "CONM (Approval)";
      }
      if (permitType === "Construction" && permitUnder === "Commissioning") {
        return "COMM (Final Approval)";
      }
      if (permitType === "Commissioning" && permitUnder === "Construction") {
        return "CONM (Final Approval)";
      }
    }

    return currentUser?.role || "";
  };

  const canUserApprove = (row, status) => {
    if (isAdmin || isMultiDept) return true;
    if (!row) return false;
    const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
    const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();

    if (status === "Pre-Approved") {
      if (pType === "construction" && pUnder === "commissioning") {
        return isDept;
      }
      if (pType === "commissioning" && pUnder === "construction") {
        return isDept1;
      }
      return false;
    }

    if (status === "Approved") {
      if (pType === "commissioning" && pUnder === "commissioning") {
        return isDept1;
      }
      if (pType === "construction" && pUnder === "construction") {
        return isDept;
      }
      if (pType === "construction" && pUnder === "commissioning") {
        return isDept1;
      }
      if (pType === "commissioning" && pUnder === "construction") {
        return isDept;
      }
      return false;
    }

    return false;
  };

  const canUserReject = (row, targetStatus = modalStatus) => {
    if (isAdmin || isMultiDept) return true;
    if (!row) return false;
    const permitType = (row.permit_type || row.permitType || "").trim();
    const permitUnder = (row.permit_under || row.permitUnder || "").trim();

    const isBothConstruction = (permitUnder === "Construction" && permitType === "Construction");
    const isBothCommissioning = (permitUnder === "Commissioning" && permitType === "Commissioning");
    const isMixed =
      (permitUnder === "Construction" && permitType === "Commissioning") ||
      (permitUnder === "Commissioning" && permitType === "Construction");

    if (isBothConstruction) {
      return isDept;
    }
    if (isBothCommissioning) {
      return isDept1;
    }
    if (isMixed) {
      return isDept || isDept1;
    }
    return isDept || isDept1;
  };

  const canUserOpen = (row) => {
    if (isAdmin || isMultiDept || isSubcontractor) return true;
    if (!row) return false;
    const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
    const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();

    const isBothConstruction = (pUnder === "construction" && pType === "construction");
    const isBothCommissioning = (pUnder === "commissioning" && pType === "commissioning");
    const isMixed =
      (pUnder === "construction" && pType === "commissioning") ||
      (pUnder === "commissioning" && pType === "construction");

    if (isBothConstruction) return isDept;
    if (isBothCommissioning) return isDept1;
    if (isMixed) return isDept || isDept1;

    return isDept || isDept1;
  };

  const canUserClose = (row) => {
    if (isAdmin || isMultiDept || isSubcontractor) return true;
    if (!row) return false;
    const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
    const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();

    const isBothConstruction = (pUnder === "construction" && pType === "construction");
    const isBothCommissioning = (pUnder === "commissioning" && pType === "commissioning");
    const isMixed =
      (pUnder === "construction" && pType === "commissioning") ||
      (pUnder === "commissioning" && pType === "construction");

    if (isBothConstruction) return isDept;
    if (isBothCommissioning) return isDept1;
    if (isMixed) return isDept || isDept1;

    return isDept || isDept1;
  };

  const getPermitZoneStatusChangeInfo = useCallback((row) => {
    if (!row) {
      return {
        isChanged: false,
        currentStatuses: [],
        currentStatusLabels: [],
        permitUnderLabel: "",
      };
    }

    const statusLabelMap = {
      UC: "Construction",
      C: "Commissioning",
      HO: "Hand Over",
    };

    const permitUnderRaw = (row.permit_under || row.permitUnder || "").toString().trim();
    const permitUnderNorm = permitUnderRaw.toLowerCase();
    const expectedZoneStatus =
      permitUnderNorm === "commissioning"
        ? "C"
        : permitUnderNorm === "construction"
          ? "UC"
          : null;

    const matchedZones = [];
    const seenIds = new Set();
    const tryAddZone = (z) => {
      if (!z) return;
      const zId = String(z.id ?? z.zoneStatusId ?? "");
      if (!zId || seenIds.has(zId)) return;
      seenIds.add(zId);
      matchedZones.push(z);
    };

    const rowBuildingId = row.Building_Id ?? row.building_id;
    const rawZoneId = row.Zone_Id ?? row.zone_id;

    // 1. Match directly by Zone_Id
    if (rawZoneId !== undefined && rawZoneId !== null && String(rawZoneId).trim() !== "") {
      const ids = String(rawZoneId)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      ids.forEach((idStr) => {
        let match = zonesList.find(
          (z) =>
            String(z.id ?? z.zoneStatusId) === idStr &&
            (!rowBuildingId || !z.building_id || String(z.building_id) === String(rowBuildingId))
        );
        if (!match) {
          match = zonesList.find((z) => String(z.id ?? z.zoneStatusId) === idStr);
        }
        tryAddZone(match);
      });
    }

    // 2. Fallback: match via Room_Nos -> roomsList -> zone_id
    if (matchedZones.length === 0 && roomsList.length > 0 && zonesList.length > 0) {
      const rawRooms = row.Room_Nos ?? row.room_nos ?? row.room_names ?? "";
      const roomTokens = String(rawRooms)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (roomTokens.length > 0) {
        const lowerTokens = new Set(roomTokens.map((t) => t.toLowerCase()));
        roomsList.forEach((r) => {
          const bMatch = !rowBuildingId || !r.building_id || String(r.building_id) === String(rowBuildingId);
          if (!bMatch) return;
          const rId = String(r.room_id ?? r.id ?? "").toLowerCase();
          const rName = String(r.room_name ?? r.roomName ?? "").trim().toLowerCase();
          if (lowerTokens.has(rId) || lowerTokens.has(rName)) {
            const zMatch = zonesList.find((z) => String(z.id ?? z.zoneStatusId) === String(r.zone_id));
            tryAddZone(zMatch);
          }
        });
      }
    }

    // 3. Fallback: match via zone_name / zone string within the same building
    if (matchedZones.length === 0 && zonesList.length > 0) {
      const rawZoneNames =
        typeof row.zone_name === "string" && row.zone_name.trim()
          ? row.zone_name
          : typeof row.zone === "string" && row.zone.trim()
            ? row.zone
            : "";
      if (rawZoneNames && rawZoneNames !== "—") {
        const nameTokens = rawZoneNames
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        nameTokens.forEach((zNameLower) => {
          const zMatch = zonesList.find(
            (z) =>
              String(z.zone ?? z.zone_name ?? "").trim().toLowerCase() === zNameLower &&
              (!rowBuildingId || !z.building_id || String(z.building_id) === String(rowBuildingId))
          );
          tryAddZone(zMatch);
        });
      }
    }

    let uniqueStatuses = [];
    if (matchedZones.length > 0) {
      uniqueStatuses = Array.from(
        new Set(
          matchedZones
            .map((z) => (z.status || "").toString().toUpperCase().trim())
            .filter(Boolean)
        )
      );
    } else if (row.current_zone_status) {
      uniqueStatuses = Array.from(
        new Set(
          String(row.current_zone_status)
            .split(",")
            .map((s) => s.toUpperCase().trim())
            .filter(Boolean)
        )
      );
    }

    const hasHO = uniqueStatuses.includes("HO");
    const hasMixed = uniqueStatuses.length > 1;
    const hasMismatch =
      expectedZoneStatus !== null &&
      uniqueStatuses.length === 1 &&
      uniqueStatuses[0] !== expectedZoneStatus;

    const isChanged =
      uniqueStatuses.length > 0
        ? hasHO || hasMixed || hasMismatch
        : Boolean(row.is_zone_status_changed);

    return {
      isChanged,
      currentStatuses: uniqueStatuses,
      currentStatusLabels: uniqueStatuses.map((s) => statusLabelMap[s] || s),
      permitUnderLabel: permitUnderRaw || "Original Status",
    };
  }, [zonesList, roomsList]);

  const proceedWithStatusChange = (row, status) => {
    const currentStatus = row?.Request_status || row?.request_status || "";
    const workingDateVal = row?.Working_Date || row?.workingDate || row?.working_date || "";

    const isWorkingDateToday = isTodayDate(workingDateVal);
    const canApproveThis = canUserApprove(row, status);

    setModalTarget(row);
    setModalStatus(status);
    setSubmitStatusOverride(null);
    setInitials("");
    setRejectReason("");
    setCancelReason("");
    setCloseNote("");
    setCloseReason("");
    setClosingImageFiles([]);
    setOpenActionType(isWorkingDateToday ? "Open" : "Cancel");
    setApproveActionType(canApproveThis ? "Approve" : "Reject");
    setLowRiskHotwork(0);
    setHighRiskHotwork(0);
    setHotWorkChecklistFilled(0);
    setFireGuardPresent(0);
    setHHeatSource("");
    setHWorkplaceCheck("");
    setHFireDetectors("");
    setHStartTime("");
    setHEndTime("");
    setShowHStartPicker(false);
    setShowHEndPicker(false);
    setActiveModal("status");
  };

  // Status transitions triggering dialogs
  const handleStatusTransition = async (row, status) => {
    const currentStatus = row?.Request_status || row?.request_status || "";
    const workingDateVal = row?.Working_Date || row?.workingDate || row?.working_date || "";

    const permitType = row.permit_type || "";
    const permitUnder = row.permit_under || "";

    // Zone status change protection when closing an Opened permit:
    // Restrict non-admin users and allow only Admin to close with a close reason.
    if (status === "Closed" && currentStatus.toLowerCase().trim() === "opened") {
      const zoneChangeInfo = getPermitZoneStatusChangeInfo(row);
      if (zoneChangeInfo.isChanged) {
        if (!isAdmin) {
          const statusText =
            zoneChangeInfo.currentStatusLabels.length > 0
              ? ` (${zoneChangeInfo.currentStatusLabels.join(", ")})`
              : "";
          return showError(
            `Cannot close this permit because the zone status has changed${statusText} from ${zoneChangeInfo.permitUnderLabel}. Only an Admin can close this permit with a close reason.`
          );
        }
        proceedWithStatusChange(row, "Closed");
        return;
      }
    }

    // Role based validations for Pre-Approved, Approved, Opened, and Rejected transitions
    if (!isAdmin && !isMultiDept && !isSubcontractor) {
      if (status === "Pre-Approved" || status === "Approved") {
        const canApproveThis = canUserApprove(row, status);
        const canRejectThis = canUserReject(row, status);

        if (!canApproveThis && !canRejectThis) {
          if (status === "Pre-Approved") {
            return showError("You do not have permission to pre-approve or reject this permit.");
          }
          if (status === "Approved") {
            return showError("You do not have permission to approve or reject this permit.");
          }
        }
      }

      if (status === "Opened") {
        if (!canUserOpen(row)) {
          const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
          const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();
          if (pUnder === "construction" && pType === "construction") {
            return showError("Only CONM role can open Construction-only permits.");
          }
          if (pUnder === "commissioning" && pType === "commissioning") {
            return showError("Only COMM role can open Commissioning-only permits.");
          }
          return showError("You do not have permission to open this permit.");
        }
      }

      if (status === "Closed") {
        if (!canUserClose(row)) {
          const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
          const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();
          if (pUnder === "construction" && pType === "construction") {
            return showError("Only CONM role can close Construction-only permits.");
          }
          if (pUnder === "commissioning" && pType === "commissioning") {
            return showError("Only COMM role can close Commissioning-only permits.");
          }
          return showError("You do not have permission to close this permit.");
        }
      }

      if (status === "Rejected") {
        if (!canUserReject(row)) {
          const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
          const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();
          if (pUnder === "construction" && pType === "construction") {
            return showError("Only CONM role can reject Construction-only permits.");
          }
          if (pUnder === "commissioning" && pType === "commissioning") {
            return showError("Only COMM role can reject Commissioning-only permits.");
          }
          return showError("You do not have permission to reject this permit.");
        }
      }
    }

    // Check if there are existing permits with the same room/area and working date
    const roomNosStr = row.Room_Nos || row.room_nos || "";
    const splitingAreas = roomNosStr ? String(roomNosStr).split(",") : [];
    const formattedArea = splitingAreas
      .filter(val => val !== null && val !== undefined && val !== "")
      .map(val => `${val}`.trim())
      .join("|");

    const workingDateStr = row.Working_Date || row.workingDate || "";
    const formattedDate = workingDateStr ? String(workingDateStr).split("T")[0] : "";

    const buildingIdClean = row.Building_Id || row.building_id;
    const subconIdClean = row.Sub_Contractor_Id || row.sub_contractor_id;
    const activityIdClean = row.Type_Of_Activity_Id || row.type_of_activity_id;
    const roomTypeClean = (row.Room_Type || row.room_type || "").replace(/'/g, "").trim();

    const searchCheckRequest = {
      Room_Type: roomTypeClean,
      fromDate: formattedDate,
      toDate: formattedDate,
      Page: 1,
      End: 5,
      Site_Id: 5,
      Request_status: "Hold,Pre-Approved,Approved,Opened",
      area: formattedArea || roomNosStr,
      Room_Nos: roomNosStr
    };

    if (buildingIdClean && !isNaN(Number(String(buildingIdClean).replace(/'/g, "").trim()))) {
      searchCheckRequest.Building_Id = Number(String(buildingIdClean).replace(/'/g, "").trim());
    }
    if (subconIdClean && !isNaN(Number(String(subconIdClean).replace(/'/g, "").trim()))) {
      searchCheckRequest.Sub_Contractor_Id = Number(String(subconIdClean).replace(/'/g, "").trim());
    }
    if (activityIdClean && !isNaN(Number(String(activityIdClean).replace(/'/g, "").trim()))) {
      searchCheckRequest.Type_Of_Activity_Id = Number(String(activityIdClean).replace(/'/g, "").trim());
    }

    try {
      const res = await searchRequests(searchCheckRequest);
      let responseData = res?.data ?? res;
      let foundList = [];
      if (Array.isArray(responseData)) {
        if (responseData[0] && Array.isArray(responseData[0].data)) {
          foundList = responseData[0].data;
        } else {
          foundList = responseData;
        }
      } else if (responseData?.rows) {
        foundList = responseData.rows;
      }

      // Filter out current request
      const duplicatePermits = foundList.filter(item => String(item.id) !== String(row.id));

      if (duplicatePermits.length > 0) {
        const result = await Swal.fire({
          title: "Duplicate Permit Found",
          text: "A permit already exists for this room and working date. Do you want to continue?",
          icon: "warning",
          showCancelButton: true,
          confirmButtonText: "Continue",
          cancelButtonText: "Cancel",
          confirmButtonColor: "#3b82f6",
          cancelButtonColor: "#6b7280"
        });

        if (result.isConfirmed) {
          proceedWithStatusChange(row, status);
        }
      } else {
        proceedWithStatusChange(row, status);
      }
    } catch (err) {
      console.error("Error checking duplicate permit", err);
      proceedWithStatusChange(row, status);
    }
  };

  const promptApprovedAction = async (row) => {
    const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
    const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();
    const isBothConstruction = (pUnder === "construction" && pType === "construction");
    const isBothCommissioning = (pUnder === "commissioning" && pType === "commissioning");
    const isMixed =
      (pUnder === "construction" && pType === "commissioning") ||
      (pUnder === "commissioning" && pType === "construction");

    if (!isAdmin && !isMultiDept && !isSubcontractor) {
      if (isBothConstruction && !isDept) {
        return showError("Only CONM role can open or reject Construction-only permits.");
      }
      if (isBothCommissioning && !isDept1) {
        return showError("Only COMM role can open or reject Commissioning-only permits.");
      }
      if (isMixed && !isDept && !isDept1) {
        return showError("Only CONM or COMM role can open or reject this permit.");
      }
    }

    const result = await Swal.fire({
      title: "Approved Permit Action",
      text: `Select an action to perform on Permit ${row.PermitNo ? '#' + row.PermitNo : '#' + row.id}`,
      icon: "question",
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: "Open Permit",
      confirmButtonColor: "#10b981",
      denyButtonText: "Reject Permit",
      denyButtonColor: "#ef4444",
      cancelButtonText: "Cancel",
      cancelButtonColor: "#6b7280"
    });

    if (result.isConfirmed) {
      handleStatusTransition(row, "Opened");
    } else if (result.isDenied) {
      handleStatusTransition(row, "Rejected");
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!modalTarget) return;

    let nextStatus = submitStatusOverride || modalStatus;
    if ((modalStatus === "Pre-Approved" || modalStatus === "Approved") && approveActionType === "Reject") {
      nextStatus = "Rejected";
    }
    if (modalStatus === "Opened" && openActionType === "Cancel") {
      nextStatus = "Cancelled";
    }

    const payload = {
      userId: currentUser?.id || 1,
      Request_status: nextStatus,
      createdTime: getDenmarkTimeISOString()
    };

    if (nextStatus === "Rejected") {
      if (!rejectReason.trim()) return showError("Please specify rejection reason.");
      payload.reject_reason = rejectReason.trim();

      if (!isAdmin && !isMultiDept && !isSubcontractor) {
        const permitType = (modalTarget.permit_type || modalTarget.permitType || "").trim();
        const permitUnder = (modalTarget.permit_under || modalTarget.permitUnder || "").trim();
        const isBothConstruction = (permitUnder === "Construction" && permitType === "Construction");
        const isBothCommissioning = (permitUnder === "Commissioning" && permitType === "Commissioning");
        const isMixed =
          (permitUnder === "Construction" && permitType === "Commissioning") ||
          (permitUnder === "Commissioning" && permitType === "Construction");

        const curStatus = modalTarget?.Request_status || modalTarget?.request_status || "";
        if (curStatus === "Approved" || curStatus === "Pre-Approved" || curStatus === "Hold") {
          if (isBothConstruction && !isDept) {
            return showError("Only CONM role can reject Construction-only permits.");
          }
          if (isBothCommissioning && !isDept1) {
            return showError("Only COMM role can reject Commissioning-only permits.");
          }
          if (isMixed && !isDept && !isDept1) {
            return showError("Only CONM or COMM role can reject this permit.");
          }
        }
      }
    } else if (nextStatus === "Cancelled") {
      if (!cancelReason.trim()) return showError("Please specify cancel reason.");
      payload.cancel_reason = cancelReason.trim();
    } else if (nextStatus === "Opened") {
      if (!isAdmin && !isMultiDept && !canUserOpen(modalTarget)) {
        const pType = (modalTarget.permit_type || modalTarget.permitType || "").trim().toLowerCase();
        const pUnder = (modalTarget.permit_under || modalTarget.permitUnder || "").trim().toLowerCase();
        if (pUnder === "construction" && pType === "construction") {
          return showError("Only CONM role can open Construction-only permits.");
        }
        if (pUnder === "commissioning" && pType === "commissioning") {
          return showError("Only COMM role can open Commissioning-only permits.");
        }
        return showError("You do not have permission to open this permit.");
      }
      if (modalStatus === "Opened") {
        const workingDateVal = modalTarget?.Working_Date || modalTarget?.workingDate || modalTarget?.working_date || "";
        if (!isTodayDate(workingDateVal)) {
          return showError("Permits can only be opened on their active Working Date. You can only cancel this permit.");
        }
        if (!initials.trim()) return showError("Supervisor Full Name / Phone Number is required.");
        payload.ConM_initials1 = initials.trim();
        if (modalTarget.Hot_work === 1) {
          if (Number(lowRiskHotwork) !== 1 && Number(highRiskHotwork) !== 1) {
            return showError("Please select either Low Risk or High Risk for the Hot Work permit.");
          }
          if (Number(highRiskHotwork) === 1) {
            if (Number(hotWorkChecklistFilled) !== 1 || Number(fireGuardPresent) !== 1) {
              return showError("High Risk Hot Work permits require both checklist to be filled and fire guard to be present.");
            }
          }
          payload.low_risk_hotwork = Number(lowRiskHotwork);
          payload.high_risk_hotwork = Number(highRiskHotwork);
          payload.hot_work_checklist_filled = Number(hotWorkChecklistFilled);
          payload.fire_guard_present = Number(fireGuardPresent);
        }
      } else {
        payload.ConM_initials1 = modalTarget.ConM_initials1 || "";
      }
    } else if (nextStatus === "Closed") {
      const targetCurStatus = (modalTarget?.Request_status || modalTarget?.request_status || "").toLowerCase().trim();
      const targetZoneChangeInfo =
        targetCurStatus === "opened"
          ? getPermitZoneStatusChangeInfo(modalTarget)
          : { isChanged: false, currentStatusLabels: [], permitUnderLabel: "" };

      if (targetZoneChangeInfo.isChanged) {
        if (!isAdmin) {
          const statusText =
            targetZoneChangeInfo.currentStatusLabels.length > 0
              ? ` (${targetZoneChangeInfo.currentStatusLabels.join(", ")})`
              : "";
          return showError(
            `Cannot close this permit because the zone status has changed${statusText} from ${targetZoneChangeInfo.permitUnderLabel}. Only an Admin can close this permit with a close reason.`
          );
        }
        if (!closeReason.trim()) {
          return showError("Please enter a close reason for closing this permit after zone status change.");
        }
        payload.close_reason = closeReason.trim();
        if (closeNote.trim()) {
          payload.close_note = closeNote.trim();
        }
      } else {
        if (!isAdmin && !isMultiDept && !isSubcontractor && !canUserClose(modalTarget)) {
          const pType = (modalTarget.permit_type || modalTarget.permitType || "").trim().toLowerCase();
          const pUnder = (modalTarget.permit_under || modalTarget.permitUnder || "").trim().toLowerCase();
          if (pUnder === "construction" && pType === "construction") {
            return showError("Only CONM role can close Construction-only permits.");
          }
          if (pUnder === "commissioning" && pType === "commissioning") {
            return showError("Only COMM role can close Commissioning-only permits.");
          }
          return showError("You do not have permission to close this permit.");
        }
        if (!closeNote.trim()) return showError("Please enter closing notes / remarks.");
        payload.close_note = closeNote.trim();
        if (modalTarget.Hot_work === 1) {
          if (hHeatSource === "" || hHeatSource === null || hHeatSource === undefined) {
            return showError("Please inspect the work area for smoldering materials or residual heat.");
          }
          if (hWorkplaceCheck === "" || hWorkplaceCheck === null || hWorkplaceCheck === undefined) {
            return showError("Please confirm if all tools and equipment have been removed.");
          }
          if (hFireDetectors === "" || hFireDetectors === null || hFireDetectors === undefined) {
            return showError("Please confirm if the area has been cleaned and restored.");
          }
          if (!hStartTime || !hEndTime) {
            return showError("Please specify check start and end times.");
          }
          payload.h_heat_source = String(hHeatSource);
          payload.h_workplace_check = String(hWorkplaceCheck);
          payload.h_fire_detectors = String(hFireDetectors);
          payload.h_start_time = hStartTime;
          payload.h_end_time = hEndTime;
        }
      }
    } else if (nextStatus === "Pre-Approved" || nextStatus === "Approved") {
      if (!initials.trim()) return showError("Initials signature is required.");
      const permitType = (modalTarget.permit_type || modalTarget.permitType || "").trim().toLowerCase();
      const permitUnder = (modalTarget.permit_under || modalTarget.permitUnder || "").trim().toLowerCase();

      if (nextStatus === "Pre-Approved") {
        if (permitType === "construction" && permitUnder === "commissioning") {
          payload.ConM_initials = initials.trim();
        } else if (permitType === "commissioning" && permitUnder === "construction") {
          payload.CoMM_initials = initials.trim();
        }
      } else if (nextStatus === "Approved") {
        if (permitType === "commissioning" && permitUnder === "commissioning") {
          payload.CoMM_initials = initials.trim();
        } else if (permitType === "construction" && permitUnder === "construction") {
          payload.ConM_initials = initials.trim();
        } else if (permitType === "construction" && permitUnder === "commissioning") {
          payload.CoMM_initials = initials.trim();
        } else if (permitType === "commissioning" && permitUnder === "construction") {
          payload.ConM_initials = initials.trim();
        }
      }
    }

    try {
      const formData = new FormData();
      for (const [key, value] of Object.entries(payload)) {
        if (value !== null && value !== undefined) {
          formData.append(key, String(value));
        }
      }
      if (closingImageFiles && closingImageFiles.length > 0) {
        closingImageFiles.forEach((imgObj) => {
          formData.append("images[]", imgObj.file);
        });
      }
      await updateRequest(modalTarget.id, formData);
      showSuccess(`Status changed to ${nextStatus} successfully`);
      setActiveModal(null);
      fetchRequests(currentPage);
    } catch (err) {
      const backendMsg = err?.response?.data?.message;
      const errMsg = Array.isArray(backendMsg)
        ? backendMsg.join(", ")
        : (typeof backendMsg === "string" ? backendMsg : null) || err?.message || "Status update failed";
      showError(errMsg);
    }
  };

  // Bulk Actions
  const validateBulkAction = () => {
    if (selectedIds.length === 0) return false;
    const restrictedStatuses = ["cancelled", "auto-cancelled", "auto cancelled", "closed", "rejected"];
    const hasRestricted = requests
      .filter((r) => selectedIds.includes(r.id))
      .some((r) => {
        const status = (r.Request_status || r.requestStatus || "").toLowerCase();
        return restrictedStatuses.includes(status);
      });

    if (hasRestricted) {
      showError("Bulk operations are not allowed on Cancelled, Auto-Cancelled, Closed, or Rejected permits.");
      return false;
    }
    return true;
  };

  const handleBulkStatusChange = (status) => {
    if (!validateBulkAction()) return;
    const targetRequests = requests.filter(r => selectedIds.includes(r.id));

    if (status === "Opened") {
      const invalidApproved = targetRequests.find(
        r => (r.Request_status === "Approved" || r.request_status === "Approved") &&
          !isTodayDate(r.Working_Date || r.workingDate || r.working_date)
      );

      if (invalidApproved) {
        return showError("Status change to Opened is restricted for Approved permits when working date is not today.");
      }

      if (!isAdmin && !isMultiDept && !isSubcontractor) {
        for (const r of targetRequests) {
          if (!canUserOpen(r)) {
            return showError(`Permit #${r.PermitNo || r.id}: You do not have permission to open this permit.`);
          }
        }
      }
    }

    if ((status === "Pre-Approved" || status === "Approved") && !isAdmin && !isMultiDept) {
      for (const r of targetRequests) {
        if (!canUserApprove(r, status)) {
          return showError(`Permit #${r.PermitNo || r.id}: You do not have permission to ${status === "Pre-Approved" ? "pre-approve" : "approve"} this permit.`);
        }
      }
    }

    if (status === "Closed" && !isAdmin && !isMultiDept && !isSubcontractor) {
      for (const r of targetRequests) {
        if (!canUserClose(r)) {
          const pType = (r.permit_type || r.permitType || "").trim().toLowerCase();
          const pUnder = (r.permit_under || r.permitUnder || "").trim().toLowerCase();
          if (pUnder === "construction" && pType === "construction") {
            return showError(`Permit #${r.PermitNo || r.id}: Only CONM role can close Construction-only permits.`);
          }
          if (pUnder === "commissioning" && pType === "commissioning") {
            return showError(`Permit #${r.PermitNo || r.id}: Only COMM role can close Commissioning-only permits.`);
          }
          return showError(`Permit #${r.PermitNo || r.id}: You do not have permission to close this permit.`);
        }
      }
    }

    if (status === "Rejected" && !isAdmin) {
      for (const r of targetRequests) {
        const curStatus = (r.Request_status || r.request_status || "");
        if (curStatus === "Approved" || curStatus === "Pre-Approved" || curStatus === "Hold") {
          const pType = (r.permit_type || r.permitType || "").trim();
          const pUnder = (r.permit_under || r.permitUnder || "").trim();
          const isBothConst = (pUnder === "Construction" && pType === "Construction");
          const isBothComm = (pUnder === "Commissioning" && pType === "Commissioning");
          const isMixed =
            (pUnder === "Construction" && pType === "Commissioning") ||
            (pUnder === "Commissioning" && pType === "Construction");

          if (isBothConst && !isDept) {
            return showError(`Permit #${r.PermitNo || r.id}: Only CONM role can reject Construction-only permits.`);
          }
          if (isBothComm && !isDept1) {
            return showError(`Permit #${r.PermitNo || r.id}: Only COMM role can reject Commissioning-only permits.`);
          }
          if (isMixed && !isDept && !isDept1) {
            return showError(`Permit #${r.PermitNo || r.id}: Only CONM or COMM role can reject this permit.`);
          }
        }
      }
    }

    setModalTarget(targetRequests);
    setModalStatus(status);
    setInitials("");
    setRejectReason("");
    setActiveModal("status-bulk");
  };

  const handleBulkStatusSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      id: selectedIds.join(","),
      Request_status: modalStatus,
      userId: currentUser?.id || 1
    };

    if (modalStatus === "Rejected") {
      payload.reject_reason = rejectReason.trim();
    } else {
      if (initials.trim()) {
        payload.initials = initials.trim();
        if (modalStatus === "Opened") {
          payload.ConM_initials1 = initials.trim();
        }
      }
    }

    try {
      const result = await updateListStatusRequest(payload);
      if (result && result.failed && result.failed.length > 0) {
        Swal.fire({
          title: "Bulk Status Update Results",
          html: `<div style="text-align: left;">
            <p style="color: #22c55e; font-weight: bold; margin-bottom: 4px;">Successfully updated: ${result.successfulIds?.length || 0} permits</p>
            <p style="color: #ef4444; font-weight: bold; margin-top: 0;">Failed/Skipped: ${result.failed.length} permits</p>
            <hr style="border: 0; border-top: 1.5px solid #374151; margin: 12px 0;" />
            <div style="max-height: 200px; overflow-y: auto; font-size: 13px; color: #d1d5db; line-height: 1.5;">
              ${result.failed.map(f => `<p style="margin: 6px 0;"><strong>ID ${f.id}:</strong> ${f.error}</p>`).join("")}
            </div>
          </div>`,
          icon: "warning",
          confirmButtonText: "OK",
          confirmButtonColor: "#ca8a04",
          background: "#111827",
          color: "#ffffff"
        });
      } else {
        showSuccess(`Selected permits status changed to ${modalStatus} successfully`);
      }
      setActiveModal(null);
      fetchRequests(currentPage);
    } catch (err) {
      const backendMsg = err?.response?.data?.message;
      const errMsg = Array.isArray(backendMsg)
        ? backendMsg.join(", ")
        : (typeof backendMsg === "string" ? backendMsg : null) || err?.message || "Bulk status update failed";
      showError(errMsg);
    }
  };

  // Bulk Edit Dialogs
  const handleBulkTimeEdit = () => {
    if (!validateBulkAction()) return;
    setBulkTime({ startTime: "", endTime: "", nightShift: false, newEndTime: "" });
    setActiveModal("time");
  };

  const handleBulkTimeSubmit = async (e) => {
    e.preventDefault();

    const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

    // Validate input formats if they are entered
    if (bulkTime.startTime && !timeRegex.test(bulkTime.startTime)) {
      showError("Start time must be in 24-hour format (HH:MM).");
      return;
    }
    if (bulkTime.endTime && !timeRegex.test(bulkTime.endTime)) {
      showError("End time must be in 24-hour format (HH:MM).");
      return;
    }
    if (bulkTime.nightShift && bulkTime.newEndTime && !timeRegex.test(bulkTime.newEndTime)) {
      showError("New End time must be in 24-hour format (HH:MM).");
      return;
    }

    // Validate relationships between start and end times (if provided)
    if (bulkTime.startTime) {
      if (bulkTime.nightShift) {
        if (bulkTime.newEndTime) {
          if (bulkTime.newEndTime >= bulkTime.startTime) {
            showError("For working after midnight, new end time must be earlier than start time.");
            return;
          }
        }
      } else {
        if (bulkTime.endTime) {
          if (bulkTime.startTime >= bulkTime.endTime) {
            showError("Start time must be earlier than End time.");
            return;
          }
        }
      }
    }

    const payload = {
      id: selectedIds.join(","),
      Start_Time: bulkTime.startTime ? `${bulkTime.startTime}:00` : "",
      End_Time: bulkTime.endTime ? `${bulkTime.endTime}:00` : "",
      night_shift: bulkTime.nightShift ? 1 : 0,
      new_end_time: bulkTime.newEndTime ? `${bulkTime.newEndTime}:00` : "",
      logs: []
    };
    try {
      const result = await updateListReqstTime(payload);
      if (result && result.failed && result.failed.length > 0) {
        Swal.fire({
          title: "Bulk Time Update Results",
          html: `<div style="text-align: left;">
            <p style="color: #22c55e; font-weight: bold; margin-bottom: 4px;">Successfully updated: ${result.successfulIds?.length || 0} permits</p>
            <p style="color: #ef4444; font-weight: bold; margin-top: 0;">Failed/Skipped: ${result.failed.length} permits</p>
            <hr style="border: 0; border-top: 1.5px solid #374151; margin: 12px 0;" />
            <div style="max-height: 200px; overflow-y: auto; font-size: 13px; color: #d1d5db; line-height: 1.5;">
              ${result.failed.map(f => `<p style="margin: 6px 0;"><strong>ID ${f.id}:</strong> ${f.error}</p>`).join("")}
            </div>
          </div>`,
          icon: "warning",
          confirmButtonText: "OK",
          confirmButtonColor: "#ca8a04",
          background: "#111827",
          color: "#ffffff"
        });
      } else {
        showSuccess("Selected permits time/shift updated successfully");
      }
      setActiveModal(null);
      fetchRequests(currentPage);
    } catch {
      showError("Bulk time update failed");
    }
  };

  const handleBulkSafetyEdit = () => {
    if (!validateBulkAction()) return;
    setBulkSafety([]);
    setIsPrecautionsDropdownOpen(false);
    setActiveModal("safety");
  };

  const handleBulkSafetySubmit = async (e) => {
    e.preventDefault();
    const payload = {
      id: selectedIds.join(","),
      safety: bulkSafety.join(","),
      logs: []
    };
    try {
      await updateListReqstSafety(payload);
      showSuccess("Selected permits safety instructions updated successfully");
      setActiveModal(null);
      fetchRequests(currentPage);
    } catch (err) {
      const backendMsg = err?.response?.data?.message;
      const errMsg = Array.isArray(backendMsg)
        ? backendMsg.join(", ")
        : (typeof backendMsg === "string" ? backendMsg : null) || err?.message || "Bulk safety update failed";
      showError(errMsg);
    }
  };

  const handleBulkNotesEdit = () => {
    if (!validateBulkAction()) return;
    setBulkNote("");
    setActiveModal("notes");
  };

  const handleBulkNotesSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      request_id: selectedIds.join(","),
      permit_no: requests.filter(r => selectedIds.includes(r.id)).map(r => r.PermitNo).join(","),
      user_id: currentUser?.id || 1,
      username: currentUser?.displayName || currentUser?.username || "Operator",
      note: bulkNote.trim()
    };
    try {
      await addListReqstNote(payload);
      showSuccess("Selected permits note added successfully");
      setActiveModal(null);
      fetchRequests(currentPage);
    } catch {
      showError("Bulk notes submission failed");
    }
  };

  // Copy permit request to range
  const handleCopyTrigger = (row) => {
    setModalTarget(row);
    const isNight = row.night_shift === 1 || row.night_shift === true || row.night_shift === "1";
    const formatTimeHHMM = (t) => {
      if (!t) return "";
      const str = String(t).trim();
      return str.length >= 5 ? str.substring(0, 5) : str;
    };
    setCopyDates({
      from: "",
      to: "",
      startTime: formatTimeHHMM(row.Start_Time || row.start_time),
      endTime: isNight ? "23:59" : formatTimeHHMM(row.End_Time || row.end_time),
      nightShift: isNight,
      newEndTime: formatTimeHHMM(row.New_End_Time || row.new_end_time)
    });
    setShowCopyStartPicker(false);
    setShowCopyEndPicker(false);
    setShowCopyNewEndPicker(false);
    setActiveModal("copy");
  };

  const handleCopySubmit = async (e) => {
    e.preventDefault();
    if (!copyDates.from || !copyDates.to) return showError("Please select date range.");
    if (!copyDates.startTime) return showError("Please enter Start Time.");
    if (!copyDates.endTime) return showError("Please enter End Time.");
    if (copyDates.nightShift && !copyDates.newEndTime) return showError("Working after midnight requires a New End Time.");

    const oneDay = 24 * 60 * 60 * 1000;
    const fromVal = new Date(copyDates.from);
    const toVal = new Date(copyDates.to);

    if (toVal < fromVal) return showError("End date cannot be earlier than start date.");

    if (!copyDates.nightShift && copyDates.endTime < copyDates.startTime) {
      return showError("End Time cannot be earlier than Start Time for a day shift.");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (fromVal < today || toVal < today) {
      return showError("Dates cannot be in the past.");
    }
    const diffDays = Math.round(Math.abs((toVal - fromVal) / oneDay)) + 1;

    // Build zone array by matching room names against DB roomsList/zonesList & ZONE_MAPPING
    const zoneObjects = resolveZoneObjectsFromRequest(modalTarget, zonesList, roomsList);

    const payload = {
      userId: currentUser?.id || 1,
      Request_status: modalTarget.Request_status || "Pending",
      Room_Nos: modalTarget.Room_Nos,
      Room_Type: modalTarget.Room_Type,
      Site_Id: modalTarget.Site_Id ? Number(modalTarget.Site_Id) : 5,
      Start_Time: copyDates.startTime ? (copyDates.startTime.length === 5 ? `${copyDates.startTime}:00` : copyDates.startTime) : "",
      Sub_Contractor_Id: modalTarget.Sub_Contractor_Id ? Number(modalTarget.Sub_Contractor_Id) : null,
      Type_Of_Activity_Id: modalTarget.Type_Of_Activity_Id ? String(modalTarget.Type_Of_Activity_Id) : "",
      Assign_Start_Time: copyDates.startTime ? (copyDates.startTime.length === 5 ? `${copyDates.startTime}:00` : copyDates.startTime) : "",
      Assign_End_Time: copyDates.endTime ? (copyDates.endTime.length === 5 ? `${copyDates.endTime}:00` : copyDates.endTime) : "",
      Assign_Start_Date: copyDates.from,
      Assign_End_Date: copyDates.to,
      Building_Id: modalTarget.Building_Id ? Number(modalTarget.Building_Id) : null,
      Company_Name: modalTarget.Company_Name,
      End_Time: copyDates.endTime ? (copyDates.endTime.length === 5 ? `${copyDates.endTime}:00` : copyDates.endTime) : "",
      New_End_Time: copyDates.nightShift ? (copyDates.newEndTime ? (copyDates.newEndTime.length === 5 ? `${copyDates.newEndTime}:00` : copyDates.newEndTime) : undefined) : undefined,
      night_shift: copyDates.nightShift ? 1 : 0,
      Number_Of_Workers: modalTarget.Number_Of_Workers || undefined,
      Floor_Id: modalTarget.Floor_Id ? Number(modalTarget.Floor_Id) : null,
      Foreman: modalTarget.Foreman,
      Foreman_Phone_Number: modalTarget.Foreman_Phone_Number,
      PermitNo: modalTarget.PermitNo,
      count: diffDays,
      createdTime: getDenmarkTimeISOString(),
      zone: zoneObjects
    };

    try {
      await createByCount(payload);
      showSuccess("Permits copied successfully");
      setActiveModal(null);
      fetchRequests(currentPage);
} catch (err) {
  console.log("COPY ERR:", err, err?.response?.data);
  const backendMsg = err?.response?.data?.message;
  const errMsg = Array.isArray(backendMsg)
    ? backendMsg.join(", ")
    : (typeof backendMsg === "string" ? backendMsg : null) || err?.message || "Copy operation failed";
  showError(errMsg);
}
  };

  const selectableRequestsCount = useMemo(() => {
    return requests.filter(r => !checkIfHideCheckbox(r)).length;
  }, [requests, checkIfHideCheckbox]);

  // ─── Table Configuration ──────────────────────────────────────────────────
  const isOpsVisible = visibleColumns.includes("operationsCell");

  const rawColumns = [
    {
      header: !isObserver && !isSubcontractor && (
        <input
          type="checkbox"
          checked={
            selectableRequestsCount > 0 &&
            requests.filter(r => !checkIfHideCheckbox(r)).every(r => selectedIds.includes(r.id))
          }
          onChange={(e) => handleSelectAll(e.target.checked)}
        />
      ),
      accessor: "checkboxCell",
      className: "sticky-col-checkbox",
      style: { width: "40px", textAlign: "center" }
    },
    { header: "Permit Number", accessor: "PermitNo" },
    { header: "Copied From", accessor: "copiedFromCell" },
    { header: "HRA'S", accessor: "hraCell" },
    { header: "Permit Under", accessor: "permit_under" },
    { header: "Request Date", accessor: "Request_Date" },
    { header: "Permit Type", accessor: "permit_type" },
    { header: "Type of Work", accessor: "work_type" },
    { header: "Activity", accessor: "Activity" },
    { header: "Contractor", accessor: "contractorName" },
    { header: "Building", accessor: "buildingName" },
    { header: "Level", accessor: "Room_Type" },
    { header: "Zone", accessor: "zone" },
    { header: "Rooms", accessor: "rooms" },
    { header: "Working Date", accessor: "Working_Date" },
    { header: "Time", accessor: "timeCell" },
    { header: "Working After Midnight", accessor: "nightShiftCell" },
    { header: "New End Time", accessor: "newEndTimeCell" },
    {
      header: "Status",
      accessor: "statusCell",
      className: isOpsVisible ? "sticky-col-status" : "sticky-col-status sticky-col-status--at-edge",
      style: !isOpsVisible ? { right: 0 } : undefined
    },
    {
      header: "Operations",
      accessor: "operationsCell",
      className: "sticky-col-operations",
      style: { width: "180px", minWidth: "180px", maxWidth: "180px" }
    }
  ];

  const columns = useMemo(() => {
    return rawColumns.filter(col => {
      if (col.accessor === "checkboxCell") {
        if (isObserver || isSubcontractor) return false;
        return true;
      }
      return visibleColumns.includes(col.accessor);
    });
  }, [rawColumns, isObserver, isSubcontractor, visibleColumns]);

  const tableData = useMemo(() => {
    return requests.map((row) => {
      // Find contractor name
      const contrObj = contractors.find(c => String(c.id) === String(row.Sub_Contractor_Id));
      const contractorName = contrObj ? contrObj.subContractorName : (row.Company_Name || "—");

      // Find building name
      const buildObj = buildingsList.find(b => Number(b.build_id) === Number(row.Building_Id));
      const buildingName = buildObj ? buildObj.building_name : "—";

      // Find area (zone) name safely
      const zoneName = resolveZoneNameFromRooms(row);

      // Find Level (Room_Type) name safely
      const roomTypeCell = (row.Room_Type && typeof row.Room_Type === "object")
        ? (row.Room_Type.floor_name || row.Room_Type.name || "—")
        : (row.Room_Type || "—");

      // Formatted Start/End time
      const timeCell = (row.Start_Time && row.End_Time)
        ? `${row.Start_Time.slice(0, 5)} - ${row.End_Time.slice(0, 5)}`
        : "—";

      // Night Shift status
      const nightShiftCell = (row.night_shift === 1 || row.night_shift === "1") ? "Yes" : "No";

      // New End Time value
      const newEndTimeCell = row.new_end_time ? row.new_end_time.slice(0, 5) : "—";

      // HRA icons logic — only show logos for active HRAs (no black-and-white for inactive)
      const activeHras = HRA_LIST.filter(hra => row[hra.key] === 1 || row[hra.key] === "1" || row[hra.key] === true);
      const hraCell = (
        <div className="hra-icons-group">
          {activeHras.map((hra) => (
            <img
              key={hra.key}
              src={hra.image || LOGO_MAP[hra.icon]}
              alt={hra.label}
              className="hra-icon-thumb"
              title={hra.label}
            />
          ))}
          {activeHras.length === 0 && <span style={{ color: "#4b5563" }}>—</span>}
        </div>
      );

      const pUnder = (row.permit_under || row.permitUnder || "Construction").toString().trim().toLowerCase();
      const pType = (row.permit_type || row.permitType || "Construction").toString().trim().toLowerCase();
      const isDept1Commissioning = isDept1 && (pUnder === "commissioning" || pType === "commissioning");
      const isDeptConstruction = isDept && (pUnder === "construction" || pType === "construction");

      const isMultiDept = isDept && isDept1;

      const isEditable = (() => {
        if (isObserver) return false;
        const isStatusAllowed = row.Request_status !== "Cancelled" &&
          row.Request_status !== "Closed" &&
          row.Request_status !== "Rejected" &&
          row.Request_status !== "Auto-Cancelled" &&
          row.Request_status !== "Auto Cancelled" &&
          currentUser?.role !== "Observer";

        if (!isStatusAllowed) return false;
        if (isSubcontractor) {
          return row.Request_status === "Draft";
        }
        if (row.Request_status === "Opened") {
          if (!isAdmin && !isDept && !isDept1 && !isMultiDept) return false;
        }
        if (isAdmin || isMultiDept) return true;

        if (isDept) {
          return isDeptConstruction;
        }

        if (isDept1) {
          return isDept1Commissioning;
        }

        return false;
      })();

      const isDeletable = (() => {
        if (isObserver) return false;
        if (isDept || isDept1 || isMultiDept) return false;
        if (isAdmin) return true;

        return false;
      })();

      const isCopyable = (() => {
        if (isObserver || currentUser?.role === "Observer") return false;
        if (isAdmin || isSubcontractor || isMultiDept) return true;

        if (isDept) {
          return isDeptConstruction;
        }

        if (isDept1) {
          return isDept1Commissioning;
        }

        return false;
      })();

      // Status chip render
      const statusClass = `status-badge status-badge--${row.Request_status?.toLowerCase().replace(" ", "-")}`;

      const rowZoneChangeInfo =
        row.Request_status === "Opened"
          ? getPermitZoneStatusChangeInfo(row)
          : { isChanged: false, currentStatusLabels: [], permitUnderLabel: "" };

      const handleStatusClick = () => {
        if (isObserver) return;
        // If status is Draft, click opens edit form
        if (row.Request_status === "Draft") {
          if (isEditable) {
            handleEditClick(row);
          }
          return;
        }

        // Subcontractor opening or closing permit
        if (isSubcontractor) {
          if (row.Request_status === "Approved") {
            handleStatusTransition(row, "Opened");
          } else if (row.Request_status === "Opened") {
            handleStatusTransition(row, "Closed");
          }
        }
        // Operator approving/pre-approving
        else if (canBulkAction) {
          if (row.Request_status === "Hold") {
            const permitType = row.permit_type || "";
            const permitUnder = row.permit_under || "";
            // Matched configurations go directly to Approved
            if (
              (permitType === "Commissioning" && permitUnder === "Commissioning") ||
              (permitType === "Construction" && permitUnder === "Construction")
            ) {
              handleStatusTransition(row, "Approved");
            } else {
              // Mismatched configurations go to Pre-Approved first
              handleStatusTransition(row, "Pre-Approved");
            }
          } else if (row.Request_status === "Pre-Approved") {
            handleStatusTransition(row, "Approved");
          } else if (row.Request_status === "Approved") {
            promptApprovedAction(row);
          } else if (row.Request_status === "Opened") {
            if (rowZoneChangeInfo.isChanged) {
              if (!isAdmin) {
                const statusText =
                  rowZoneChangeInfo.currentStatusLabels.length > 0
                    ? ` (${rowZoneChangeInfo.currentStatusLabels.join(", ")})`
                    : "";
                return showError(
                  `Cannot close this permit because the zone status has changed${statusText} from ${rowZoneChangeInfo.permitUnderLabel}. Only an Admin can close this permit with a close reason.`
                );
              }
              handleStatusTransition(row, "Closed");
              return;
            }
            if (!canUserClose(row)) {
              const pType = (row.permit_type || row.permitType || "").trim().toLowerCase();
              const pUnder = (row.permit_under || row.permitUnder || "").trim().toLowerCase();
              if (pUnder === "construction" && pType === "construction") {
                return showError("Only CONM role can close Construction-only permits.");
              }
              if (pUnder === "commissioning" && pType === "commissioning") {
                return showError("Only COMM role can close Commissioning-only permits.");
              }
              return showError("You do not have permission to close this permit.");
            }
            handleStatusTransition(row, "Closed");
          }
        }
      };

      const statusTooltip =
        row.Request_status === "Opened" && rowZoneChangeInfo.isChanged
          ? isAdmin
            ? `Zone status changed (${rowZoneChangeInfo.currentStatusLabels.join(", ")}) — click to close as Admin with a close reason`
            : `Zone status changed (${rowZoneChangeInfo.currentStatusLabels.join(", ")}) — only Admin can close this permit`
          : undefined;

      const statusCell = (
        <span
          className={statusClass}
          onClick={isObserver ? undefined : handleStatusClick}
          style={{ cursor: isObserver ? "default" : "pointer" }}
          title={statusTooltip}
        >
          {row.Request_status}
        </span>
      );

      const isEditLoading = loadingEditId === row.id;

      const operationsCell = (
        <div className="list-operations-cell">
          {isEditable && (
            <button
              className="op-action-btn op-action-btn--edit"
              title="Edit Request"
              onClick={() => handleEditClick(row)}
              disabled={isEditLoading}
              style={{ opacity: isEditLoading ? 0.7 : 1, cursor: isEditLoading ? "not-allowed" : "pointer" }}
            >
              {isEditLoading ? <span className="spinner-mini" /> : <FaEdit />}
            </button>
          )}

          <a
            href={`${API_BASE_URL.replace(/\/$/, "")}/requests/permit-design/${row.PermitNo}`}
            target="_blank"
            rel="noreferrer"
            className="op-action-btn op-action-btn--view"
            title="View Details Drawing"
          >
            <FaEye />
          </a>

          {isCopyable && (
            <button
              className="op-action-btn op-action-btn--copy"
              title="Copy Request"
              onClick={() => handleCopyTrigger(row)}
            >
              <FaCopy />
            </button>
          )}

          {isDeletable && (
            <button
              className="op-action-btn op-action-btn--delete"
              title="Delete Request"
              onClick={() => handleRowDelete(row)}
            >
              <FaTrash />
            </button>
          )}

          {/* <button
            className="op-action-btn op-action-btn--history"
            title="History Logs"
            onClick={() => handleViewLogs(row)}
          >
            <FaHistory />
          </button> */}
        </div>
      );

      const copiedFromPermitNo = row.copied_from_permit_no || row.Copied_From_PermitNo || "";
      const copiedFromCell = copiedFromPermitNo ? (
        <a
          href={`${API_BASE_URL.replace(/\/$/, "")}/requests/permit-design/${copiedFromPermitNo}`}
          target="_blank"
          rel="noreferrer"
          title={`View original permit #${copiedFromPermitNo}`}
          style={{ color: "#ea580c", fontWeight: 600, textDecoration: "none" }}
        >
          #{copiedFromPermitNo}
        </a>
      ) : (
        <span style={{ color: "#64748b" }}>—</span>
      );

      const permitNoCell =
        !visibleColumns.includes("copiedFromCell") && copiedFromPermitNo ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span>{row.PermitNo}</span>
            <a
              href={`${API_BASE_URL.replace(/\/$/, "")}/requests/permit-design/${copiedFromPermitNo}`}
              target="_blank"
              rel="noreferrer"
              title={`Copied from permit #${copiedFromPermitNo}`}
              style={{ fontSize: "11px", color: "#ea580c", textDecoration: "none", fontWeight: 500 }}
            >
              from #{copiedFromPermitNo}
            </a>
          </div>
        ) : (
          row.PermitNo
        );

      return {
        ...row,
        PermitNo: permitNoCell,
        copiedFromCell,
        _rowClassName: selectedIds.includes(row.id) ? "row-selected" : "",
        checkboxCell: !checkIfHideCheckbox(row) ? (
          <input
            type="checkbox"
            checked={selectedIds.includes(row.id)}
            onChange={(e) => handleSelectRow(e.target.checked, row.id)}
          />
        ) : null,
        contractorName: trimLongValue(contractorName, 25),
        buildingName: trimLongValue(buildingName, 20),
        zone: trimLongValue(zoneName, 20),
        Room_Type: trimLongValue(roomTypeCell, 20),
        rooms: trimLongValue(row.room_names || row.Room_Nos, 25),
        Request_Date: formatDateToDDMMYYYY(row.Request_Date),
        Working_Date: formatDateToDDMMYYYY(row.Working_Date),
        Activity: trimLongValue(row.Activity, 30),
        work_type: resolveTypeOfWork(row),
        timeCell,
        nightShiftCell,
        newEndTimeCell,
        hraCell,
        statusCell,
        operationsCell
      };
    });
  }, [requests, selectedIds, visibleColumns, contractors, buildingsList, isSubcontractor, canBulkAction, isAdmin, currentUser, isDept, isDept1, isMultiDept, checkIfHideCheckbox, getPermitZoneStatusChangeInfo]);

  const modalZoneChangeInfo = useMemo(() => {
    if (
      modalStatus === "Closed" &&
      modalTarget &&
      !Array.isArray(modalTarget) &&
      (modalTarget.Request_status || modalTarget.request_status || "").toLowerCase().trim() === "opened"
    ) {
      return getPermitZoneStatusChangeInfo(modalTarget);
    }
    return {
      isChanged: false,
      currentStatuses: [],
      currentStatusLabels: [],
      permitUnderLabel: "",
    };
  }, [modalStatus, modalTarget, getPermitZoneStatusChangeInfo]);

  const isAdminZoneChangeClose = modalStatus === "Closed" && isAdmin && modalZoneChangeInfo.isChanged;

  const totalPages = Math.ceil(totalCount / limit);

  // ─── Render UI ────────────────────────────────────────────────────────────
  return (
    <div className="dept-page">
      {/* Page Header */}
      <div className="dept-page-header">
        <div className="dept-page-header__left">
          <h1 className="dept-page-title">Work Permits &amp; Requests</h1>
          <p className="dept-page-subtitle">Track, filter, sign, and manage all active safety work permits</p>
        </div>
        <div className="dept-page-header__right">
          <button
            className="filters-toggle-btn dept-filters-btn"
            onClick={() => setFiltersOpen(p => !p)}
          >
            <FaFilter />
            {filtersOpen ? "Hide Filters" : "Show Filters"}
          </button>
          {currentUser?.role !== "Observer" && (
            <button className="dept-add-btn" onClick={() => navigate("/new-request")}>
              <FaPlus style={{ marginRight: "6px" }} />
              New Permit Request
            </button>
          )}
        </div>
      </div>

      {/* Dynamic Search Filters Card */}
      {filtersOpen && (
        <div className="form-card filters-card-wrapper premium-form-container">
          <form
            onSubmit={handleSearchSubmit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearchSubmit(e);
              }
            }}
            className="df-form"
          >
            <div className="df-grid">
              {/* Row 1: Working Date range (From) | Working Date range (To) */}
              <div className="df-field">
                <label className="df-label">Working Date range (From)</label>
                <input
                  type="date"
                  className="df-input"
                  value={searchFilters.fromDate}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, fromDate: e.target.value }))}
                />
              </div>

              <div className="df-field">
                <label className="df-label">Working Date range (To)</label>
                <input
                  type="date"
                  className="df-input"
                  value={searchFilters.toDate}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, toDate: e.target.value }))}
                />
              </div>

              {/* Row 2: Building | Level / Floor */}
              <div className="df-field">
                <label className="df-label">Building</label>
                <MultiSelectDropdown
                  placeholder="Select Buildings"
                  options={buildingsList}
                  selectedValues={searchFilters.buildings}
                  onChange={(vals) => setSearchFilters(prev => ({ ...prev, buildings: vals, levels: [], areas: [] }))}
                />
              </div>

              <div className="df-field">
                <label className="df-label">Level / Floor</label>
                <MultiSelectDropdown
                  placeholder="Select Levels"
                  options={filteredLevels.map(f => f.floor_name)}
                  selectedValues={searchFilters.levels}
                  onChange={(vals) => setSearchFilters(prev => ({ ...prev, levels: vals, areas: [], zones: [] }))}
                />
              </div>

              {/* Row 3: Zones | Rooms */}
              <div className="df-field">
                <label className="df-label">Zones</label>
                <MultiSelectDropdown
                  placeholder="Select Zones"
                  options={filteredZones.map(z => z.zone)}
                  selectedValues={searchFilters.zones || []}
                  onChange={(vals) => setSearchFilters(prev => ({ ...prev, zones: vals, areas: [] }))}
                />
              </div>

              <div className="df-field">
                <label className="df-label">Rooms</label>
                <MultiSelectDropdown
                  placeholder="Select Rooms"
                  options={filteredRooms}
                  selectedValues={searchFilters.areas}
                  onChange={(vals) => setSearchFilters(prev => ({ ...prev, areas: vals }))}
                />
              </div>

              {/* Row 4: Contractor | Permit Status */}
              <div className="df-field">
                <label className="df-label">Contractor</label>
                {isSubcontractor ? (
                  <input
                    type="text"
                    className="df-input df-readonly"
                    value={contractors.length > 0 ? (contractors.find(c => String(c.id) === String(userContractorId))?.subContractorName || contractors[0]?.subContractorName) : "Loading..."}
                    readOnly
                  />
                ) : (
                  <MultiSelectDropdown
                    placeholder="Select Contractors"
                    options={contractors}
                    selectedValues={searchFilters.contractors}
                    onChange={(vals) => setSearchFilters(prev => ({ ...prev, contractors: vals }))}
                  />
                )}
              </div>

              <div className="df-field">
                <label className="df-label">Permit Status</label>
                <MultiSelectDropdown
                  placeholder="Select Statuses"
                  options={STATUS_OPTIONS}
                  selectedValues={searchFilters.statuses}
                  onChange={(vals) => setSearchFilters(prev => ({ ...prev, statuses: vals }))}
                />
              </div>

              {/* Row 5: Type of activity | Keyword (Activity) */}
              <div className="df-field">
                <label className="df-label">Type of activity</label>
                <select
                  className="df-select"
                  value={searchFilters.typeOfActivityId}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, typeOfActivityId: e.target.value }))}
                >
                  <option value="">All Activities</option>
                  {activitiesList.map(act => (
                    <option key={act.id} value={act.id}>{act.activityName}</option>
                  ))}
                </select>
              </div>

              <div className="df-field">
                <label className="df-label">Keyword (Activity)</label>
                <input
                  type="text"
                  className="df-input"
                  placeholder="e.g. Piping, welding..."
                  value={searchFilters.keyword}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, keyword: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchSubmit(e);
                    }
                  }}
                />
              </div>

              {/* Row 6: Start Time Range | End Time Range | Night Shift */}
              {[
                { key: "startTimeFrom", label: "Start Time From", pickerKey: "startFrom" },
                { key: "startTimeTo", label: "Start Time To", pickerKey: "startTo" },
                { key: "endTimeFrom", label: "End Time From", pickerKey: "endFrom" },
                { key: "endTimeTo", label: "End Time To", pickerKey: "endTo" },
              ].map(({ key, label, pickerKey }) => (
                <div className="df-field" key={key}>
                  <label className="df-label">{label}</label>
                  <div style={{ position: "relative", width: "100%" }}>
                    <input
                      type="text"
                      placeholder="00:00"
                      readOnly
                      className="df-input"
                      value={searchFilters[key] || ""}
                      onClick={() => setActiveTimePicker(pickerKey)}
                      style={{ cursor: 'pointer', paddingRight: searchFilters[key] ? "30px" : "12px" }}
                    />
                    {searchFilters[key] && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchFilters(prev => ({ ...prev, [key]: "" }));
                        }}
                        style={{
                          position: "absolute",
                          right: "10px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          color: "var(--text-muted, #9ca3af)",
                          cursor: "pointer",
                          fontSize: "14px",
                          padding: "4px"
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {activeTimePicker === pickerKey && (
                    <div className="timekeeper-modal-overlay" onClick={() => setActiveTimePicker(null)}>
                      <AnalogTimePicker
                        initialTime={searchFilters[key] || "12:00"}
                        onSave={(newTime) => {
                          setSearchFilters(prev => ({ ...prev, [key]: newTime }));
                          setActiveTimePicker(null);
                        }}
                        onCancel={() => setActiveTimePicker(null)}
                      />
                    </div>
                  )}
                </div>
              ))}

              <div className="df-field df-field--full" style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", height: "46px", paddingLeft: "12px", border: "1.5px solid var(--border-color, #374151)", borderRadius: "12px", backgroundColor: "var(--bg-card, #111827)" }}>
                  <input
                    type="checkbox"
                    id="listRequestNightShiftCheckbox"
                    checked={Boolean(searchFilters.nightShift === "1" || searchFilters.nightShift === 1 || searchFilters.nightShift === true)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSearchFilters(prev => ({
                        ...prev,
                        nightShift: checked ? "1" : "",
                        newDate: checked ? prev.newDate : "",
                        newEndTime: checked ? prev.newEndTime : ""
                      }));
                    }}
                    style={{ width: "16px", height: "16px", cursor: "pointer", accentColor: "var(--accent, #00e5a0)" }}
                  />
                  <label htmlFor="listRequestNightShiftCheckbox" className="df-label" style={{ margin: 0, cursor: "pointer", textTransform: "none", fontSize: "14px", fontWeight: "normal", color: "var(--text-main, #f9fafb)" }}>
                    Working after midnight? Yes
                  </label>
                </div>
              </div>

              {/* Conditional Working After Midnight Fields */}
              {(searchFilters.nightShift === "1" || searchFilters.nightShift === 1 || searchFilters.nightShift === true) && (
                <>
                  <div className="df-field">
                    <label className="df-label">New Date</label>
                    <input
                      type="date"
                      className="df-input"
                      value={searchFilters.newDate || ""}
                      onChange={(e) => setSearchFilters(prev => ({ ...prev, newDate: e.target.value }))}
                    />
                  </div>
                  <div className="df-field">
                    <label className="df-label">New End Time</label>
                    <div style={{ position: "relative", width: "100%" }}>
                      <input
                        type="text"
                        placeholder="00:00"
                        readOnly
                        className="df-input"
                        value={searchFilters.newEndTime || ""}
                        onClick={() => setShowSearchNewEndPicker(true)}
                        style={{ cursor: 'pointer', paddingRight: searchFilters.newEndTime ? "30px" : "12px" }}
                      />
                      {searchFilters.newEndTime && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSearchFilters(prev => ({ ...prev, newEndTime: "" }));
                          }}
                          style={{
                            position: "absolute",
                            right: "10px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            background: "none",
                            border: "none",
                            color: "var(--text-muted, #9ca3af)",
                            cursor: "pointer",
                            fontSize: "14px",
                            padding: "4px"
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {showSearchNewEndPicker && (
                      <div className="timekeeper-modal-overlay" onClick={() => setShowSearchNewEndPicker(false)}>
                        <AnalogTimePicker
                          initialTime={searchFilters.newEndTime || "12:00"}
                          onSave={(newTime) => {
                            setSearchFilters(prev => ({ ...prev, newEndTime: newTime }));
                            setShowSearchNewEndPicker(false);
                          }}
                          onCancel={() => setShowSearchNewEndPicker(false)}
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Row 7: Permit Under | Permit Type */}
              <div className="df-field">
                <label className="df-label">Permit Under</label>
                <select
                  className="df-select"
                  value={searchFilters.permitUnder}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, permitUnder: e.target.value }))}
                >
                  <option value="">All Areas</option>
                  <option value="Construction">Construction</option>
                  <option value="Commissioning">Commissioning</option>
                </select>
              </div>

              <div className="df-field">
                <label className="df-label">Permit Type</label>
                <select
                  className="df-select"
                  value={searchFilters.permitType}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, permitType: e.target.value }))}
                >
                  <option value="">All Types</option>
                  <option value="Construction">Construction</option>
                  <option value="Commissioning">Commissioning</option>
                </select>
              </div>

              {/* Row 8: Permit Number | HRA Checklists */}
              <div className="df-field">
                <label className="df-label">Permit Number</label>
                <input
                  type="text"
                  className="df-input"
                  placeholder="e.g. 82389714..."
                  value={searchFilters.permitNo}
                  onChange={(e) => setSearchFilters(prev => ({ ...prev, permitNo: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchSubmit(e);
                    }
                  }}
                />
              </div>

              <div className="df-field">
                <label className="df-label">HRA Checklists</label>
                <MultiSelectDropdown
                  placeholder="Select HRA Checklists"
                  options={HRA_LIST.map(h => ({ ...h, image: h.image || LOGO_MAP[h.icon] }))}
                  selectedValues={searchFilters.hras}
                  onChange={(vals) => setSearchFilters(prev => ({ ...prev, hras: vals }))}
                  hasNone={true}
                  isHra={true}
                />
              </div>

              {/* Row 9: Electrical Works | Mechanical Works (C&Q / Commissioning / Admin only) */}
              {(isAdmin || isDept1 || isMultiDept) && (
                <>
                  <div className="df-field">
                    <label className="df-label">Electrical Works</label>
                    <ElectricalWorksDropdown
                      options={electricalWorksList}
                      selectedValues={searchFilters.electricalWorks || []}
                      onChange={(vals) => setSearchFilters(prev => ({ ...prev, electricalWorks: vals }))}
                      placeholder="Select Electrical Works"
                      searchPlaceholder="Search panel or system number..."
                    />
                  </div>

                  <div className="df-field">
                    <label className="df-label">Mechanical Works</label>
                    <MultiSelectDropdown
                      placeholder="Select Mechanical Works"
                      searchPlaceholder="Search mechanical work..."
                      options={mechanicalWorksOptions}
                      selectedValues={searchFilters.mechanicalWorks || []}
                      onChange={(vals) => setSearchFilters(prev => ({ ...prev, mechanicalWorks: vals }))}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Action Buttons */}
            <div className="df-footer" style={{ justifyContent: "flex-end", marginTop: "24px" }}>
              <button
                type="button"
                className="df-btn df-btn--cancel"
                onClick={handleResetFilters}
              >
                Reset
              </button>
              <button
                type="submit"
                className="df-btn df-btn--submit"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Operations Toolbar Block */}
      {selectedIds.length > 0 && (
        <div className="bulk-actions-toolbar animate-slide-in">
          <div className="bat-info">
            <span className="bat-badge">{selectedIds.length}</span>
            <span>Permits selected for bulk actions:</span>
          </div>
          <div className="bat-buttons">
            {canBulkAction && (
              <>
                <button
                  className="bat-btn bat-btn--approve"
                  onClick={() => handleBulkStatusChange("Pre-Approved")}
                  title="Bulk Pre-Approve"
                >
                  <FaCheck style={{ marginRight: "6px" }} />
                  Pre-Approve
                </button>
                <button
                  className="bat-btn bat-btn--approve-final"
                  onClick={() => handleBulkStatusChange("Approved")}
                  title="Bulk Approve"
                >
                  <FaCheck style={{ marginRight: "6px" }} />
                  Approve
                </button>
                <button
                  className="bat-btn bat-btn--reject"
                  onClick={() => handleBulkStatusChange("Rejected")}
                  title="Bulk Reject"
                >
                  <FaTimes style={{ marginRight: "6px" }} />
                  Reject
                </button>

                {/* Operations Dropdown */}
                <div className="bulk-edit-dropdown-container" ref={bulkDropdownRef}>
                  <button
                    type="button"
                    className="bat-btn bat-btn--edit"
                    onClick={(e) => {
                      e.preventDefault();
                      setBulkDropdownOpen(prev => !prev);
                    }}
                  >
                    Bulk Edit Controls
                  </button>
                  {bulkDropdownOpen && (
                    <div className="bulk-edit-dropdown-menu" style={{ display: "block" }}>
                      <button
                        type="button"
                        onClick={() => {
                          handleBulkTimeEdit();
                          setBulkDropdownOpen(false);
                        }}
                      >
                        Shift &amp; Working Time
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleBulkSafetyEdit();
                          setBulkDropdownOpen(false);
                        }}
                      >
                        Safety Precautions
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleBulkNotesEdit();
                          setBulkDropdownOpen(false);
                        }}
                      >
                        Add Note
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {isAdmin && (
              <button
                className="bat-btn bat-btn--delete"
                onClick={handleBulkDelete}
                title="Bulk Delete Requests"
              >
                <FaTrash style={{ marginRight: "6px" }} />
                Delete Selected
              </button>
            )}

            <button
              className="bat-btn bat-btn--cancel"
              onClick={() => setSelectedIds([])}
            >
              Cancel Selection
            </button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="dept-table-card" style={{ marginTop: "16px" }}>
        <div className="table-toolbar-header">
          <div className="table-toolbar-header__left">
            <span className="table-toolbar-count">
              Total Permits: <strong>{totalCount}</strong>
            </span>
          </div>
          <div className="table-toolbar-header__right">
            {/* Columns Visibility Dropdown */}
            <div className="col-visibility-dropdown-container" ref={colDropdownRef}>
              <button
                type="button"
                className={`col-visibility-toggle-btn ${visibleColumns.length < ALL_COLUMNS_CONFIG.length ? "col-visibility-btn--active" : ""}`}
                onClick={() => setColDropdownOpen(p => !p)}
                title="Customize table columns"
              >
                <FaColumns />
                <span>Columns</span>
                <span className="col-visibility-count-badge">
                  {visibleColumns.length}/{ALL_COLUMNS_CONFIG.length}
                </span>
              </button>

              {colDropdownOpen && (
                <div className="col-visibility-menu">
                  <div className="col-visibility-header">
                    <div>
                      <div className="col-visibility-title">Customize Columns</div>
                      <div className="col-visibility-subtitle">
                        {visibleColumns.length} of {ALL_COLUMNS_CONFIG.length} columns displayed
                      </div>
                    </div>
                    <button
                      type="button"
                      className="col-visibility-close-btn"
                      onClick={() => setColDropdownOpen(false)}
                      title="Close"
                    >
                      <FaTimes />
                    </button>
                  </div>

                  <div className="col-visibility-actions">
                    <button
                      type="button"
                      className="col-vis-action-link"
                      onClick={handleShowAllColumns}
                    >
                      Show All
                    </button>
                    <button
                      type="button"
                      className="col-vis-action-link col-vis-action-link--reset"
                      onClick={handleResetColumns}
                    >
                      <FaUndo style={{ fontSize: "11px", marginRight: "4px" }} />
                      Reset
                    </button>
                  </div>

                  <div className="col-visibility-search">
                    <FaSearch className="col-vis-search-icon" />
                    <input
                      type="text"
                      className="col-vis-search-input"
                      placeholder="Search columns..."
                      value={columnSearch}
                      onChange={(e) => setColumnSearch(e.target.value)}
                    />
                    {columnSearch && (
                      <button
                        type="button"
                        className="col-vis-search-clear"
                        onClick={() => setColumnSearch("")}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="col-visibility-list">
                    {ALL_COLUMNS_CONFIG
                      .filter(c => c.label.toLowerCase().includes(columnSearch.toLowerCase().trim()))
                      .map((col) => {
                        const isChecked = visibleColumns.includes(col.id);
                        return (
                          <label
                            key={col.id}
                            className={`col-vis-item ${isChecked ? "col-vis-item--checked" : ""}`}
                          >
                            <input
                              type="checkbox"
                              className="col-vis-checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleColumn(col.id)}
                            />
                            <span className="col-vis-item-label">{col.label}</span>
                            <span className={`col-vis-status-tag ${isChecked ? "col-vis-status-tag--visible" : "col-vis-status-tag--hidden"}`}>
                              {isChecked ? "Visible" : "Hidden"}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <Table
          columns={columns}
          data={tableData}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          isLoading={isLoading}
        />
        {!isLoading && requests.length > 0 && (
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: "16px",
            paddingTop: "16px",
            borderTop: "1px solid var(--border-color, #374151)",
            color: "var(--text-muted, #9ca3af)",
            fontSize: "14px",
            fontWeight: 500
          }}>
            <div>
              Showing {requests.length} of <strong style={{ color: "var(--text-main, #f9fafb)", marginLeft: "4px", marginRight: "4px" }}>{totalCount}</strong> permits
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ fontSize: "13px", color: "var(--text-muted, #9ca3af)", fontWeight: 500 }}>Permits per page:</span>
              <div style={{
                display: "inline-flex",
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid var(--border-color, rgba(255, 255, 255, 0.12))",
                borderRadius: "8px",
                padding: "3px",
                gap: "4px"
              }}>
                {[30, 50].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setLimit(size);
                      setCurrentPage(1);
                    }}
                    style={{
                      border: "none",
                      background: limit === size ? "var(--primary-color, #3b82f6)" : "transparent",
                      color: limit === size ? "#ffffff" : "var(--text-muted, #9ca3af)",
                      padding: "4px 14px",
                      borderRadius: "6px",
                      fontSize: "13px",
                      fontWeight: limit === size ? "600" : "500",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                      boxShadow: limit === size ? "0 2px 8px rgba(59, 130, 246, 0.3)" : "none"
                    }}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Modals implementation ────────────────────────────────────────────── */}

      {/* Modal: Status Change */}
      <Modal
        open={activeModal === "status"}
        onClose={() => setActiveModal(null)}
        title={`Request Status Change: ${((modalStatus === "Pre-Approved" || modalStatus === "Approved") && approveActionType === "Reject") || modalStatus === "Rejected" ? "Rejected" : modalStatus}`}
        size="md"
        type={((modalStatus === "Pre-Approved" || modalStatus === "Approved") && approveActionType === "Reject") || modalStatus === "Rejected" ? "danger" : "default"}
        scrollable={true}
      >
        {modalTarget && (
          <form onSubmit={handleStatusSubmit} className="df-form">
            <div style={{ maxHeight: "50vh", overflowY: "auto", paddingRight: "8px", marginBottom: "16px" }}>
              <div style={{ marginBottom: "16px" }}>
                <p style={{ color: "var(--text-muted, inherit)", fontSize: "14px" }}>
                  Changing status of Permit No: <strong style={{ color: "var(--text-h, inherit)" }}>{modalTarget.PermitNo}</strong>
                </p>
              </div>

              {/* Opening Confirmation Declaration */}
              {modalStatus === "Opened" && openActionType === "Open" && (
                <div style={{
                  background: "rgba(59, 130, 246, 0.12)",
                  borderLeft: "4px solid #3b82f6",
                  padding: "12px 16px",
                  borderRadius: "6px",
                  marginBottom: "16px",
                  color: "var(--text-h, inherit)",
                  fontSize: "13px",
                  fontWeight: "500",
                  lineHeight: "1.5"
                }}>
                  I confirm that the permit is met with all conditions according to RAMS/SPA requirements and take responsibility for safe work execution.
                </div>
              )}

              {/* Closing Confirmation Declaration */}
              {modalStatus === "Closed" && isAdminZoneChangeClose && (
                <div style={{
                  background: "rgba(245, 158, 11, 0.14)",
                  borderLeft: "4px solid #f59e0b",
                  padding: "12px 16px",
                  borderRadius: "6px",
                  marginBottom: "16px",
                  color: "var(--text-h, inherit)",
                  fontSize: "13px",
                  fontWeight: "500",
                  lineHeight: "1.5"
                }}>
                  <div style={{ fontWeight: "700", marginBottom: "4px", color: "#f59e0b" }}>
                    Zone Status Changed — Admin Close Override
                  </div>
                  This permit was created under <strong>{modalZoneChangeInfo.permitUnderLabel}</strong>, but the zone status is now{" "}
                  <strong>{modalZoneChangeInfo.currentStatusLabels.join(", ") || "Changed"}</strong>. Regular users are restricted from closing this permit. Please enter a close reason below to close it as Admin.
                </div>
              )}

              {modalStatus === "Closed" && !isAdminZoneChangeClose && (
                <div style={{
                  background: "rgba(16, 185, 129, 0.12)",
                  borderLeft: "4px solid #10b981",
                  padding: "12px 16px",
                  borderRadius: "6px",
                  marginBottom: "16px",
                  color: "var(--text-h, inherit)",
                  fontSize: "13px",
                  fontWeight: "500",
                  lineHeight: "1.5"
                }}>
                  I confirm that the work activities under this permit are completed and the area has been made safe, clean and ensure that all post work conditions are fulfilled.
                </div>
              )}

              {/* Action choice if status is Pre-Approved or Approved */}
              {(modalStatus === "Pre-Approved" || modalStatus === "Approved") && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">Action to Take</label>
                  <select
                    className="df-select"
                    value={approveActionType}
                    onChange={(e) => {
                      setApproveActionType(e.target.value);
                      setSubmitStatusOverride(null);
                    }}
                  >
                    {canUserApprove(modalTarget, modalStatus) && (
                      <option value="Approve">
                        {modalStatus === "Pre-Approved" ? "Pre-Approve Permit" : "Approve Permit"}
                      </option>
                    )}
                    {canUserReject(modalTarget) && (
                      <option value="Reject">Reject Permit</option>
                    )}
                  </select>
                  {!canUserApprove(modalTarget, modalStatus) && canUserReject(modalTarget) && (
                    <p style={{ color: "#f59e0b", fontSize: "12px", marginTop: "6px" }}>
                      Note: You are not authorized to {modalStatus === "Pre-Approved" ? "pre-approve" : "final approve"} this permit, but you have authority to reject it.
                    </p>
                  )}
                </div>
              )}

              {/* Action choice if status is Opened */}
              {modalStatus === "Opened" && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">Action to Take</label>
                  <select
                    className="df-select"
                    value={openActionType}
                    onChange={(e) => {
                      const selectedAction = e.target.value;
                      const workingDateVal = modalTarget?.Working_Date || modalTarget?.workingDate || modalTarget?.working_date || "";
                      if (selectedAction === "Open" && !isTodayDate(workingDateVal)) {
                        showError("Permits can only be opened on their active Working Date.");
                        return;
                      }
                      setOpenActionType(selectedAction);
                    }}
                  >
                    <option value="Open" disabled={!isTodayDate(modalTarget?.Working_Date || modalTarget?.workingDate || modalTarget?.working_date || "")}>
                      Open Permit {!isTodayDate(modalTarget?.Working_Date || modalTarget?.workingDate || modalTarget?.working_date || "") ? "(Working date is not today)" : ""}
                    </option>
                    <option value="Cancel">Cancel Permit</option>
                  </select>
                  {!isTodayDate(modalTarget?.Working_Date || modalTarget?.workingDate || modalTarget?.working_date || "") && (
                    <p style={{ color: "#f59e0b", fontSize: "12px", marginTop: "6px" }}>
                      Note: Permit working date does not match today. Opening this permit is restricted, but you can cancel the permit.
                    </p>
                  )}
                </div>
              )}

              {/* Cancel reason if Action is Cancel */}
              {modalStatus === "Opened" && openActionType === "Cancel" && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">
                    Cancel Reason <span className="df-required">*</span>
                  </label>
                  <textarea
                    required
                    placeholder="Type cancellation reason..."
                    className="df-textarea"
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                </div>
              )}

              {/* Initials signature prompt */}
              {(((modalStatus === "Pre-Approved" || modalStatus === "Approved") && approveActionType === "Approve") || (modalStatus === "Opened" && openActionType === "Open")) && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">
                    {modalStatus === "Opened" ? "Supervisor Full Name / Phone Number" : "Initials Signature"} <span className="df-required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={modalStatus === "Opened" ? "Enter supervisor full name / phone number..." : "Enter your initials..."}
                    className="df-input"
                    value={initials}
                    onChange={(e) => setInitials(e.target.value)}
                  />
                </div>
              )}

              {/* Hot Work opening checklist */}
              {modalStatus === "Opened" && openActionType === "Open" && modalTarget.Hot_work === 1 && (
                <div style={{ border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", padding: "16px", background: "rgba(255,255,255,0.02)", marginBottom: "16px" }}>
                  <h4 style={{ color: "#00e5a0", fontSize: "13px", margin: "0 0 12px 0", textTransform: "uppercase", letterSpacing: "0.5px" }}>Hot Work Opening Checklist</h4>

                  <div className="df-field" style={{ marginBottom: "12px" }}>
                    <label className="df-label">Is it Low Risk Hot Work?</label>
                    <select
                      className="df-select"
                      value={lowRiskHotwork}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setLowRiskHotwork(val);
                        if (val === 1) {
                          setHighRiskHotwork(0);
                          setHotWorkChecklistFilled(0);
                          setFireGuardPresent(0);
                        }
                      }}
                    >
                      <option value={0}>No</option>
                      <option value={1}>Yes</option>
                    </select>
                  </div>

                  <div className="df-field" style={{ marginBottom: "12px" }}>
                    <label className="df-label">Is it High Risk Hot Work?</label>
                    <select
                      className="df-select"
                      value={highRiskHotwork}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setHighRiskHotwork(val);
                        if (val === 1) {
                          setLowRiskHotwork(0);
                        } else {
                          setHotWorkChecklistFilled(0);
                          setFireGuardPresent(0);
                        }
                      }}
                    >
                      <option value={0}>No</option>
                      <option value={1}>Yes</option>
                    </select>
                  </div>

                  {highRiskHotwork === 1 && (
                    <>
                      <div className="df-field" style={{ marginBottom: "12px" }}>
                        <label className="df-label">Hot Work Checklist Filled?</label>
                        <select
                          className="df-select"
                          value={hotWorkChecklistFilled}
                          onChange={(e) => setHotWorkChecklistFilled(Number(e.target.value))}
                        >
                          <option value={0}>No</option>
                          <option value={1}>Yes</option>
                        </select>
                      </div>

                      <div className="df-field" style={{ marginBottom: "12px" }}>
                        <label className="df-label">Fire Guard Present?</label>
                        <select
                          className="df-select"
                          value={fireGuardPresent}
                          onChange={(e) => setFireGuardPresent(Number(e.target.value))}
                        >
                          <option value={0}>No</option>
                          <option value={1}>Yes</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Rejection reason */}
              {(modalStatus === "Rejected" || ((modalStatus === "Pre-Approved" || modalStatus === "Approved") && approveActionType === "Reject")) && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">
                    Rejection Reason <span className="df-required">*</span>
                  </label>
                  <textarea
                    required
                    placeholder="Type rejection comments..."
                    className="df-textarea"
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                  />
                </div>
              )}

              {/* Admin Close Reason (when zone status changed) */}
              {isAdminZoneChangeClose && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">
                    Close Reason <span className="df-required">*</span>
                  </label>
                  <textarea
                    required
                    placeholder="Enter reason for closing this permit after zone status change..."
                    className="df-textarea"
                    rows={3}
                    value={closeReason}
                    onChange={(e) => setCloseReason(e.target.value)}
                  />
                </div>
              )}

              {/* Close Checklist note */}
              {modalStatus === "Closed" && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">
                    {isAdminZoneChangeClose ? (
                      <>Closing Notes / Remarks (Optional)</>
                    ) : (
                      <>
                        Closing Notes / Remarks <span className="df-required">*</span>
                      </>
                    )}
                  </label>
                  <textarea
                    placeholder="Enter comments on close-out checklists..."
                    className="df-textarea"
                    rows={3}
                    value={closeNote}
                    onChange={(e) => setCloseNote(e.target.value)}
                  />
                </div>
              )}

              {/* Close-Out Image upload */}
              {modalStatus === "Closed" && (
                <div className="df-field" style={{ marginBottom: "16px" }}>
                  <label className="df-label">Close-Out Pictures (Max 10 images, up to 25 MB per file)</label>
                  <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "12px" }}>
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        const { valid, errorMessage } = validateUploadFiles(files, {
                          existingCount: closingImageFiles.length,
                          maxFiles: 10,
                          maxFileSizeMB: 25,
                          label: "Permit Close-Out pictures",
                        });
                        if (!valid) {
                          showError(errorMessage);
                          e.target.value = "";
                          return;
                        }
                        const newFiles = files.map((file) => ({
                          file,
                          preview: URL.createObjectURL(file)
                        }));
                        setClosingImageFiles((prev) => [...prev, ...newFiles]);
                        e.target.value = "";
                      }}
                      id="close-image-upload"
                      style={{ display: "none" }}
                    />
                    <label
                      htmlFor="close-image-upload"
                      className="df-btn df-btn--secondary"
                      style={{ cursor: "pointer", margin: 0, padding: "8px 16px" }}
                    >
                      Add Image
                    </label>
                    {closingImageFiles.length > 0 && (
                      <span style={{ color: "#9ca3af", fontSize: "13px" }}>
                        {closingImageFiles.length} image{closingImageFiles.length > 1 ? "s" : ""} selected
                      </span>
                    )}
                  </div>
                  {closingImageFiles.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "12px" }}>
                      {closingImageFiles.map((img, index) => (
                        <div key={index} style={{ position: "relative", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)", width: "100px", height: "100px" }}>
                          <img src={img.preview} alt={`Preview ${index}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          <button
                            type="button"
                            onClick={() => {
                              setClosingImageFiles((prev) => prev.filter((_, i) => i !== index));
                            }}
                            style={{
                              position: "absolute",
                              top: "4px",
                              right: "4px",
                              background: "rgba(220, 38, 38, 0.9)",
                              color: "white",
                              border: "none",
                              borderRadius: "50%",
                              width: "20px",
                              height: "20px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "12px",
                              cursor: "pointer",
                              padding: 0,
                              lineHeight: 1
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Hot Work closing check list */}
              {modalStatus === "Closed" && !isAdminZoneChangeClose && modalTarget.Hot_work === 1 && (
                <div style={{ border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", padding: "16px", background: "rgba(255,255,255,0.02)", marginBottom: "16px" }}>
                  <h4 style={{ color: "#00e5a0", fontSize: "13px", margin: "0 0 12px 0", textTransform: "uppercase", letterSpacing: "0.5px" }}>Hot Work Closing Workplace Check</h4>

                  <div className="df-field" style={{ marginBottom: "12px" }}>
                    <label className="df-label">Has the work area been inspected for smoldering materials or residual heat? <span className="req-star">*</span></label>
                    <select
                      className="df-select"
                      value={hHeatSource}
                      onChange={(e) => setHHeatSource(e.target.value === "" ? "" : Number(e.target.value))}
                    >
                      <option value="">-- Select --</option>
                      <option value={1}>Yes</option>
                      <option value={0}>No</option>
                      <option value={2}>N/A</option>
                    </select>
                  </div>

                  <div className="df-field" style={{ marginBottom: "12px" }}>
                    <label className="df-label">Have all tools and hot work equipment been safely removed from the work area? <span className="req-star">*</span></label>
                    <select
                      className="df-select"
                      value={hWorkplaceCheck}
                      onChange={(e) => setHWorkplaceCheck(e.target.value === "" ? "" : Number(e.target.value))}
                    >
                      <option value="">-- Select --</option>
                      <option value={1}>Yes</option>
                      <option value={0}>No</option>
                      <option value={2}>N/A</option>
                    </select>
                  </div>

                  <div className="df-field" style={{ marginBottom: "12px" }}>
                    <label className="df-label">Has the area been cleaned and restored to its original safe condition? <span className="req-star">*</span></label>
                    <select
                      className="df-select"
                      value={hFireDetectors}
                      onChange={(e) => setHFireDetectors(e.target.value === "" ? "" : Number(e.target.value))}
                    >
                      <option value="">-- Select --</option>
                      <option value={1}>Yes</option>
                      <option value={0}>No</option>
                      <option value={2}>N/A</option>
                    </select>
                  </div>

                  <div className="df-grid" style={{ gap: "16px" }}>
                    <div className="df-field" style={{ marginBottom: "12px" }}>
                      <label className="df-label">1hr time : <span className="df-required">*</span></label>
                      <div style={{ position: "relative", width: "100%" }}>
                        <input
                          type="text"
                          placeholder="00:00"
                          readOnly
                          required
                          className="df-input"
                          value={hStartTime}
                          onClick={() => setShowHStartPicker(true)}
                          style={{ cursor: "pointer", paddingRight: hStartTime ? "30px" : "12px" }}
                        />
                        {hStartTime && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setHStartTime("");
                            }}
                            style={{
                              position: "absolute",
                              right: "10px",
                              top: "50%",
                              transform: "translateY(-50%)",
                              background: "none",
                              border: "none",
                              color: "var(--text-muted, #9ca3af)",
                              cursor: "pointer",
                              fontSize: "14px",
                              padding: "4px"
                            }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      {showHStartPicker && (
                        <div className="timekeeper-modal-overlay" onClick={() => setShowHStartPicker(false)}>
                          <AnalogTimePicker
                            initialTime={hStartTime || "12:00"}
                            onSave={(newTime) => {
                              setHStartTime(newTime);
                              setShowHStartPicker(false);
                            }}
                            onCancel={() => setShowHStartPicker(false)}
                          />
                        </div>
                      )}
                    </div>
                    <div className="df-field" style={{ marginBottom: "12px" }}>
                      <label className="df-label">3hrs time : <span className="df-required">*</span></label>
                      <div style={{ position: "relative", width: "100%" }}>
                        <input
                          type="text"
                          placeholder="00:00"
                          readOnly
                          required
                          className="df-input"
                          value={hEndTime}
                          onClick={() => setShowHEndPicker(true)}
                          style={{ cursor: "pointer", paddingRight: hEndTime ? "30px" : "12px" }}
                        />
                        {hEndTime && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setHEndTime("");
                            }}
                            style={{
                              position: "absolute",
                              right: "10px",
                              top: "50%",
                              transform: "translateY(-50%)",
                              background: "none",
                              border: "none",
                              color: "var(--text-muted, #9ca3af)",
                              cursor: "pointer",
                              fontSize: "14px",
                              padding: "4px"
                            }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      {showHEndPicker && (
                        <div className="timekeeper-modal-overlay" onClick={() => setShowHEndPicker(false)}>
                          <AnalogTimePicker
                            initialTime={hEndTime || "12:00"}
                            onSave={(newTime) => {
                              setHEndTime(newTime);
                              setShowHEndPicker(false);
                            }}
                            onCancel={() => setShowHEndPicker(false)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="df-footer">
              <button type="button" className="df-btn df-btn--cancel" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              {modalStatus === "Closed" ? (
                <>
                  {!isAdminZoneChangeClose && (
                    <button
                      type="submit"
                      className="df-btn df-btn--secondary"
                      onClick={() => setSubmitStatusOverride("Opened")}
                    >
                      Update Status
                    </button>
                  )}
                  <button
                    type="submit"
                    className="df-btn df-btn--submit"
                    onClick={() => setSubmitStatusOverride("Closed")}
                  >
                    {isAdminZoneChangeClose ? "Close Permit (Admin Override)" : "Close Permit"}
                  </button>
                </>
              ) : (((modalStatus === "Pre-Approved" || modalStatus === "Approved") && approveActionType === "Reject") || modalStatus === "Rejected") ? (
                <button
                  type="submit"
                  className="df-btn"
                  style={{
                    backgroundColor: "#ef4444",
                    borderColor: "#ef4444",
                    color: "#ffffff",
                    fontWeight: "600"
                  }}
                >
                  Reject Permit
                </button>
              ) : (
                <button type="submit" className="df-btn df-btn--submit">
                  Confirm Status Transition
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Bulk Status Change */}
      <Modal
        open={activeModal === "status-bulk"}
        onClose={() => setActiveModal(null)}
        title={`Bulk Status Change to: ${modalStatus}`}
        size="md"
        type="warning"
      >
        <form onSubmit={handleBulkStatusSubmit} className="df-form">
          <div style={{ marginBottom: "16px" }}>
            <p style={{ color: "#d1d5db" }}>
              Updating status of <strong style={{ color: "#fff" }}>{selectedIds.length}</strong> selected requests.
            </p>
          </div>

          {(modalStatus === "Pre-Approved" || modalStatus === "Approved") && (
            <div className="df-field" style={{ marginBottom: "16px" }}>
              <label className="df-label">
                Initials Signature <span className="df-required">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Enter your initials..."
                className="df-input"
                value={initials}
                onChange={(e) => setInitials(e.target.value)}
              />
            </div>
          )}

          {modalStatus === "Rejected" && (
            <div className="df-field" style={{ marginBottom: "16px" }}>
              <label className="df-label">
                Rejection Reason <span className="df-required">*</span>
              </label>
              <textarea
                required
                placeholder="Type rejection comments..."
                className="df-textarea"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
          )}

          <div className="df-footer">
            <button type="button" className="df-btn df-btn--cancel" onClick={() => setActiveModal(null)}>
              Cancel
            </button>
            <button type="submit" className="df-btn df-btn--submit">
              Apply Status to All
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Time Edit */}
      <Modal
        open={activeModal === "time"}
        onClose={() => setActiveModal(null)}
        title="Bulk Shift &amp; Working Time Edit"
        size="md"
      >
        <form onSubmit={handleBulkTimeSubmit} className="df-form">
          <div className="df-grid">
            <div className="df-field">
              <label className="df-label">Start Time</label>
              <input
                type="text"
                placeholder="00:00"
                readOnly
                className="df-input"
                value={bulkTime.startTime}
                onClick={() => setShowBulkStartPicker(true)}
                style={{ cursor: 'pointer' }}
              />
              {showBulkStartPicker && (
                <AnalogTimePicker
                  initialTime={bulkTime.startTime || "12:00"}
                  onSave={(newTime) => {
                    setBulkTime(p => ({ ...p, startTime: newTime }));
                    setShowBulkStartPicker(false);
                  }}
                  onCancel={() => setShowBulkStartPicker(false)}
                />
              )}
            </div>
            <div className="df-field">
              <label className="df-label">End Time</label>
              <input
                type="text"
                placeholder="00:00"
                readOnly
                className="df-input"
                value={bulkTime.endTime}
                onClick={() => {
                  if (!bulkTime.nightShift) setShowBulkEndPicker(true);
                }}
                disabled={bulkTime.nightShift}
                style={{ cursor: bulkTime.nightShift ? 'default' : 'pointer' }}
              />
              {!bulkTime.nightShift && showBulkEndPicker && (
                <AnalogTimePicker
                  initialTime={bulkTime.endTime || "12:00"}
                  onSave={(newTime) => {
                    setBulkTime(p => ({ ...p, endTime: newTime }));
                    setShowBulkEndPicker(false);
                  }}
                  onCancel={() => setShowBulkEndPicker(false)}
                />
              )}
            </div>
          </div>
          <div className="df-grid" style={{ marginTop: "16px" }}>
            <div className="df-field night-shift-field" style={{ display: "flex", alignItems: "center", paddingTop: "24px" }}>
              <label className="checkbox-container" style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "#fff", cursor: "pointer", fontSize: "14px" }}>
                <input
                  type="checkbox"
                  checked={bulkTime.nightShift}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setBulkTime(p => ({
                      ...p,
                      nightShift: checked,
                      endTime: checked ? "23:59" : "",
                      newEndTime: checked ? p.newEndTime : ""
                    }));
                  }}
                />
                <span className="checkbox-label">Is this working after midnight?</span>
              </label>
            </div>
          </div>

          {bulkTime.nightShift && (
            <div className="df-grid night-shift-subform" style={{ marginTop: "16px" }}>
              <div className="df-field">
                <label className="df-label">New End Time (Working After Midnight)</label>
                <input
                  type="text"
                  placeholder="00:00"
                  readOnly
                  className="df-input"
                  value={bulkTime.newEndTime}
                  onClick={() => setShowBulkNewEndPicker(true)}
                  style={{ cursor: 'pointer' }}
                />
                {showBulkNewEndPicker && (
                  <AnalogTimePicker
                    initialTime={bulkTime.newEndTime || "12:00"}
                    onSave={(newTime) => {
                      setBulkTime(p => ({ ...p, newEndTime: newTime }));
                      setShowBulkNewEndPicker(false);
                    }}
                    onCancel={() => setShowBulkNewEndPicker(false)}
                  />
                )}
              </div>
            </div>
          )}

          <div className="df-footer" style={{ marginTop: "24px" }}>
            <button type="button" className="df-btn df-btn--cancel" onClick={() => setActiveModal(null)}>
              Cancel
            </button>
            <button type="submit" className="df-btn df-btn--submit">
              Update Times
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Safety Instructions Edit */}
      <Modal
        open={activeModal === "safety"}
        onClose={() => setActiveModal(null)}
        title="Bulk Edit Safety Precautions"
        size="md"
      >
        <form onSubmit={handleBulkSafetySubmit} className="df-form">
          <div ref={precautionsDropdownRef} className="df-field" style={{ position: "relative" }}>
            <label className="df-label">Safety Precautions</label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                className="df-input"
                style={{ cursor: "pointer", background: "rgba(255, 255, 255, 0.02)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                placeholder="Click to select safety precautions..."
                value={
                  bulkSafety?.length > 0
                    ? bulkSafety.map(id => precautionsList.find(x => String(x.id) === String(id))?.precaution || id).join(", ")
                    : ""
                }
                readOnly
                onClick={() => setIsPrecautionsDropdownOpen(prev => !prev)}
              />
              <span style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", color: "#9ca3af", pointerEvents: "none", fontSize: "10px" }}>
                ▼
              </span>
            </div>

            {isPrecautionsDropdownOpen && precautionsList.length > 0 && (
              <div className="zone-rooms-dropdown" style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: "8px", padding: "16px", marginTop: "8px", boxShadow: "var(--shadow-md)", position: "absolute", top: "100%", left: 0, width: "100%", zIndex: 100, maxHeight: "200px", overflowY: "auto" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {precautionsList.map((p) => {
                    const isChecked = bulkSafety.includes(String(p.id));
                    return (
                      <label key={p.id} className="custom-checkbox-label" style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          className="custom-checkbox-input"
                          checked={isChecked}
                          onChange={() => {
                            const current = bulkSafety || [];
                            const newValues = isChecked
                              ? current.filter(val => val !== String(p.id))
                              : [...current, String(p.id)];
                            setBulkSafety(newValues);
                          }}
                        />
                        <span>{p.precaution}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="df-footer" style={{ marginTop: "24px" }}>
            <button type="button" className="df-btn df-btn--cancel" onClick={() => setActiveModal(null)}>
              Cancel
            </button>
            <button type="submit" className="df-btn df-btn--submit">
              Save Safety Details
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Notes */}
      <Modal
        open={activeModal === "notes"}
        onClose={() => setActiveModal(null)}
        title="Add Notes to Selection"
        size="md"
      >
        <form onSubmit={handleBulkNotesSubmit} className="df-form">
          <div className="df-field">
            <label className="df-label">Note Comments</label>
            <textarea
              required
              rows={4}
              placeholder="Add comments to request note feeds..."
              className="df-textarea"
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
            />
          </div>

          <div className="df-footer" style={{ marginTop: "24px" }}>
            <button type="button" className="df-btn df-btn--cancel" onClick={() => setActiveModal(null)}>
              Cancel
            </button>
            <button type="submit" className="df-btn df-btn--submit">
              Save Note
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Copy permit range */}
      <Modal
        open={activeModal === "copy"}
        onClose={() => setActiveModal(null)}
        title="Copy Request to Consecutive Dates"
        size="md"
        scrollable={true}
      >
        {modalTarget && (
          <form onSubmit={handleCopySubmit} className="df-form">
            <div style={{ maxHeight: "60vh", overflowY: "auto", paddingRight: "8px", marginBottom: "16px" }}>
              <div style={{ marginBottom: "16px" }}>
                <p style={{ color: "var(--text-muted, inherit)" }}>
                  Copying request Permit No: <strong style={{ color: "var(--text-main, inherit)" }}>{modalTarget.PermitNo}</strong>
                </p>
              </div>

              {/* Date Range */}
              <div className="df-grid">
                <div className="df-field">
                  <label className="df-label">Working Date (From)</label>
                  <input
                    type="date"
                    required
                    className="df-input"
                    min={getTodayDateString()}
                    value={copyDates.from}
                    onChange={(e) => setCopyDates(p => ({ ...p, from: e.target.value }))}
                  />
                </div>
                <div className="df-field">
                  <label className="df-label">Working Date (To)</label>
                  <input
                    type="date"
                    required
                    className="df-input"
                    min={copyDates.from || getTodayDateString()}
                    value={copyDates.to}
                    onChange={(e) => setCopyDates(p => ({ ...p, to: e.target.value }))}
                  />
                </div>
              </div>

              {/* Times matching NewRequest.jsx design */}
              <div className="df-grid" style={{ marginTop: "16px" }}>
                <div className="df-field">
                  <label className="df-label">Start Time <span className="req-star">*</span></label>
                  <div style={{ position: "relative", width: "100%" }}>
                    <input
                      type="text"
                      placeholder="00:00"
                      readOnly
                      className="df-input"
                      value={copyDates.startTime || ""}
                      onClick={() => setShowCopyStartPicker(true)}
                      style={{ cursor: 'pointer', paddingRight: copyDates.startTime ? "30px" : "12px" }}
                    />
                    {copyDates.startTime && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCopyDates(p => ({ ...p, startTime: "" }));
                        }}
                        style={{
                          position: "absolute",
                          right: "10px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          color: "var(--text-muted, #9ca3af)",
                          cursor: "pointer",
                          fontSize: "14px",
                          padding: "4px"
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {showCopyStartPicker && (
                    <div className="timekeeper-modal-overlay" onClick={() => setShowCopyStartPicker(false)}>
                      <AnalogTimePicker
                        initialTime={copyDates.startTime || "12:00"}
                        onSave={(newTime) => {
                          setCopyDates(p => ({ ...p, startTime: newTime }));
                          setShowCopyStartPicker(false);
                        }}
                        onCancel={() => setShowCopyStartPicker(false)}
                      />
                    </div>
                  )}
                </div>

                <div className="df-field">
                  <label className="df-label">End Time <span className="req-star">*</span></label>
                  <div style={{ position: "relative", width: "100%" }}>
                    <input
                      type="text"
                      placeholder="00:00"
                      readOnly
                      className={`df-input${copyDates.nightShift ? " df-readonly" : ""}`}
                      value={copyDates.endTime || ""}
                      disabled={copyDates.nightShift}
                      onClick={() => {
                        if (!copyDates.nightShift) {
                          setShowCopyEndPicker(true);
                        }
                      }}
                      style={{ cursor: copyDates.nightShift ? 'not-allowed' : 'pointer', paddingRight: copyDates.endTime && !copyDates.nightShift ? "30px" : "12px" }}
                    />
                    {copyDates.endTime && !copyDates.nightShift && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCopyDates(p => ({ ...p, endTime: "" }));
                        }}
                        style={{
                          position: "absolute",
                          right: "10px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          color: "var(--text-muted, #9ca3af)",
                          cursor: "pointer",
                          fontSize: "14px",
                          padding: "4px"
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {showCopyEndPicker && (
                    <div className="timekeeper-modal-overlay" onClick={() => setShowCopyEndPicker(false)}>
                      <AnalogTimePicker
                        initialTime={copyDates.endTime || "12:00"}
                        onSave={(newTime) => {
                          setCopyDates(p => ({ ...p, endTime: newTime }));
                          setShowCopyEndPicker(false);
                        }}
                        onCancel={() => setShowCopyEndPicker(false)}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Working After Midnight */}
              <div style={{ marginTop: "16px" }}>
                <label className="checkbox-container" style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--text-main, #d1d5db)", cursor: "pointer", fontSize: "14px" }}>
                  <input
                    type="checkbox"
                    checked={copyDates.nightShift}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      const origEndTime = modalTarget ? (modalTarget.End_Time || modalTarget.end_time || "").slice(0, 5) : "";
                      setCopyDates(p => ({
                        ...p,
                        nightShift: checked,
                        endTime: checked ? "23:59" : (origEndTime || p.endTime),
                        newEndTime: checked ? p.newEndTime : ""
                      }));
                    }}
                    style={{ accentColor: "var(--accent, #00e5a0)" }}
                  />
                  <span>Is this working after midnight?</span>
                </label>
              </div>

              {/* New End Time (Working After Midnight) */}
              {copyDates.nightShift && (
                <div className="df-grid" style={{ marginTop: "16px" }}>
                  <div className="df-field">
                    <label className="df-label">New End Time (Working After Midnight) <span className="req-star">*</span></label>
                    <div style={{ position: "relative", width: "100%" }}>
                      <input
                        type="text"
                        placeholder="00:00"
                        readOnly
                        className="df-input"
                        value={copyDates.newEndTime || ""}
                        onClick={() => setShowCopyNewEndPicker(true)}
                        style={{ cursor: 'pointer', paddingRight: copyDates.newEndTime ? "30px" : "12px" }}
                      />
                      {copyDates.newEndTime && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCopyDates(p => ({ ...p, newEndTime: "" }));
                          }}
                          style={{
                            position: "absolute",
                            right: "10px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            background: "none",
                            border: "none",
                            color: "var(--text-muted, #9ca3af)",
                            cursor: "pointer",
                            fontSize: "14px",
                            padding: "4px"
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {showCopyNewEndPicker && (
                      <div className="timekeeper-modal-overlay" onClick={() => setShowCopyNewEndPicker(false)}>
                        <AnalogTimePicker
                          initialTime={copyDates.newEndTime || "12:00"}
                          onSave={(newTime) => {
                            setCopyDates(p => ({ ...p, newEndTime: newTime }));
                            setShowCopyNewEndPicker(false);
                          }}
                          onCancel={() => setShowCopyNewEndPicker(false)}
                        />
                      </div>
                    )}
                  </div>
                  <div className="df-field" />
                </div>
              )}
            </div>

            <div className="df-footer" style={{ marginTop: "24px" }}>
              <button type="button" className="df-btn df-btn--cancel" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button type="submit" className="df-btn df-btn--submit">
                Copy Permits
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Logs Details */}
      <Modal
        open={activeModal === "logs"}
        onClose={() => setActiveModal(null)}
        title="Permit Request Logs History"
        size="lg"
      >
        {modalTarget && (
          <div className="logs-history-modal-body">
            <div style={{ marginBottom: "20px", borderBottom: "1px solid var(--border-color)", paddingBottom: "12px" }}>
              <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>Permit Number: <strong style={{ color: "var(--text-main)" }}>{modalTarget.PermitNo}</strong></p>
              <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: "4px 0 0 0" }}>Activity: <strong style={{ color: "var(--text-main)" }}>{modalTarget.Activity}</strong></p>
            </div>

            <div className="logs-timeline">
              {logsData.length > 0 ? (
                logsData.map((log, idx) => (
                  <div key={log.id || idx} className="timeline-item">
                    <div className="timeline-marker" />
                    <div className="timeline-content">
                      <div className="timeline-header" style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                        <strong style={{ color: "var(--accent, #3b82f6)", fontSize: "13px" }}>{log.username || "Operator"}</strong>
                        <small style={{ color: "var(--text-muted)" }}>{formatToDenmarkDateTime(log.createdTime || log.createdAt)}</small>
                      </div>
                      <p style={{ color: "var(--text-main)", fontSize: "14px", margin: 0 }}>
                        {log.note || log.message || "Log entry recorded."}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "24px 0" }}>
                  No historical logs found for this request.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ListRequest;