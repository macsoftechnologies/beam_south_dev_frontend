import { useEffect, useState } from "react";
import { BUILDINGS } from "../data/buildings";
import { FLOOR_PDFS } from "../data/pdfMapping";
import { ZONE_MAPPING } from "../data/zones";
import { generateLocationMapSnapshot } from "./locationMapSnapshot";
import { resolveLocationMapUrl, handleLocationMapError } from "./locationMapUrl";

function normalizeArrayField(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return val ? [val] : [];
    }
  }
  return [];
}

/**
 * Extracts normalized room tokens from selectedRooms array or "Zone: Room, Room2" string.
 */
export function extractRoomTokensForMap({ selectedRooms, locationText, floorLevel }) {
  const arr = normalizeArrayField(selectedRooms);
  if (arr.length > 0) return arr;

  const text = String(locationText || "").trim();
  if (!text) return [];

  return text
    .split(",")
    .map((part) => {
      const p = part.trim();
      if (!p) return "";
      if (p.includes(":::")) return p;
      if (p.includes(":")) {
        const idx = p.indexOf(":");
        const zone = p.slice(0, idx).trim();
        const room = p.slice(idx + 1).trim();
        if (zone && room) {
          return floorLevel ? `${floorLevel}:::${zone}:::${room}` : `${zone}:::${room}`;
        }
        return room || zone;
      }
      return p;
    })
    .filter(Boolean);
}

/**
 * Resolves the PDF floor plan and zone polygons from static FLOOR_PDFS / ZONE_MAPPING
 * for any record using its buildingName / buildingId and floorLevel.
 */
export function resolveFloorPdfAndZones({ buildingName = "", buildingId = "", floorLevel = "", buildingsList = [] }) {
  const levelStr = String(floorLevel || "").trim();
  if (!levelStr) return { levelPdf: "", zones: [] };

  let bName = String(buildingName || "").trim();
  if (!bName && buildingId && Array.isArray(buildingsList) && buildingsList.length > 0) {
    const foundB = buildingsList.find(
      (b) => String(b.build_id || b.id) === String(buildingId)
    );
    bName = foundB ? String(foundB.building_name || foundB.name || "").trim() : "";
  }

  let levelPdf = "";
  const levelLower = levelStr.toLowerCase();

  if (bName) {
    const bLower = bName.toLowerCase();
    const staticB =
      BUILDINGS.find((item) => item.name.toLowerCase().trim() === bLower) ||
      BUILDINGS.find(
        (item) =>
          item.name.toLowerCase().trim().includes(bLower) ||
          bLower.includes(item.name.toLowerCase().trim())
      );

    if (staticB && FLOOR_PDFS[staticB.id]) {
      const pdfsForBuilding = FLOOR_PDFS[staticB.id];
      if (pdfsForBuilding[levelStr]) {
        levelPdf = pdfsForBuilding[levelStr];
      } else {
        const matchedKey = Object.keys(pdfsForBuilding).find(
          (k) =>
            k.toLowerCase().trim().includes(levelLower) ||
            levelLower.includes(k.toLowerCase().trim())
        );
        if (matchedKey) levelPdf = pdfsForBuilding[matchedKey];
      }
    }
  }

  // Fallback: match floorLevel directly across all buildings in FLOOR_PDFS if buildingName differed
  if (!levelPdf) {
    for (const pdfs of Object.values(FLOOR_PDFS)) {
      if (pdfs[levelStr]) {
        levelPdf = pdfs[levelStr];
        break;
      }
      const matchedKey = Object.keys(pdfs).find(
        (k) =>
          k.toLowerCase().trim() === levelLower ||
          k.toLowerCase().trim().includes(levelLower) ||
          levelLower.includes(k.toLowerCase().trim())
      );
      if (matchedKey) {
        levelPdf = pdfs[matchedKey];
        break;
      }
    }
  }

  let zones = ZONE_MAPPING[levelStr] || [];
  if (zones.length === 0) {
    const zKey = Object.keys(ZONE_MAPPING).find(
      (k) =>
        k.toLowerCase().trim().includes(levelLower) ||
        levelLower.includes(k.toLowerCase().trim())
    );
    if (zKey) zones = ZONE_MAPPING[zKey];
  }

  return { levelPdf, zones };
}

/**
 * Generates a highlighted Location Floor Map data URL client-side for a record
 * when no saved server snapshot exists or when the server image is unavailable.
 */
export async function generateFallbackLocationMap(record, buildingsList = []) {
  if (!record) return null;
  const buildingName = record.buildingName || record.building || "";
  const buildingId = record.buildingId || "";
  const floorLevel = record.floorLevel || "";

  const { levelPdf, zones } = resolveFloorPdfAndZones({
    buildingName,
    buildingId,
    floorLevel,
    buildingsList,
  });

  if (!levelPdf) return null;

  const selectedRooms = extractRoomTokensForMap({
    selectedRooms: record.selectedRooms,
    locationText: record.specificLocation || record.location || "",
    floorLevel,
  });

  return await generateLocationMapSnapshot({
    levelPdf,
    zones,
    selectedRooms,
    level: floorLevel,
    buildingName,
  });
}

/**
 * Shared React hook for view/details pages (`SCView`, `SIView`, `SODetails`, `IMDetails`).
 * Uses the saved backend locationMapImage via `/location-maps/preview?file=...` first,
 * and falls back cleanly to client-side `generateFallbackLocationMap` if missing or 404.
 */
export function useViewLocationMap(record, buildingsList = [], overrideBase = "") {
  const [failedSrcKey, setFailedSrcKey] = useState("");
  const [fallbackState, setFallbackState] = useState({ key: "", url: null });

  const recordKey = record
    ? `${record.id || ""}|${record.locationMapImage || ""}|${record.buildingId || ""}|${record.buildingName || ""}|${record.floorLevel || ""}|${record.specificLocation || record.location || ""}`
    : "";

  const savedRaw = record?.locationMapImage || "";
  const serverFailed = Boolean(savedRaw && failedSrcKey === `${recordKey}|${savedRaw}`);
  const needsFallback = Boolean(record && (!savedRaw || serverFailed));

  useEffect(() => {
    if (!needsFallback || !record) return;
    let cancelled = false;
    generateFallbackLocationMap(record, buildingsList)
      .then((snap) => {
        if (!cancelled && snap) {
          setFallbackState({ key: recordKey, url: snap });
        }
      })
      .catch(() => {
        // ignore rendering fallback errors
      });
    return () => {
      cancelled = true;
    };
  }, [needsFallback, recordKey, buildingsList]);

  const fallbackUrl = fallbackState.key === recordKey ? fallbackState.url : null;
  const mapUrl = !serverFailed && savedRaw
    ? resolveLocationMapUrl(savedRaw, overrideBase)
    : fallbackUrl;

  const onMapError = (e) => {
    handleLocationMapError(e, savedRaw, overrideBase, () => {
      setFailedSrcKey(`${recordKey}|${savedRaw}`);
    });
  };

  return { mapUrl, onMapError, isUsingFallback: Boolean(fallbackUrl && (!savedRaw || serverFailed)) };
}
