import api from "../services/api";
import { observationService } from "../services/observationService";
import { createHeadsUp } from "../services/incidentService";
import { safetyInspectionService } from "../services/safetyInspectionService";
import { spotCheckService } from "../services/spotCheckService";
import {
  getPendingOfflineSubmissions,
  removeOfflineSubmission,
  markOfflineSubmissionFailed,
  serializedAttachmentToFile,
} from "./offlineLocalDb";

const SIM_OFFLINE_KEY = "beam_simulated_offline";
let activeSyncPromise = null;

export function getSimulatedOffline() {
  try {
    return localStorage.getItem(SIM_OFFLINE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSimulatedOffline(enabled) {
  try {
    if (enabled) {
      localStorage.setItem(SIM_OFFLINE_KEY, "1");
    } else {
      localStorage.removeItem(SIM_OFFLINE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("beam-connectivity-changed"));
    if (!enabled) {
      syncOfflineQueue();
    }
  }
}

export function isAppOnline() {
  const navOnline = typeof navigator !== "undefined" ? navigator.onLine !== false : true;
  return navOnline && !getSimulatedOffline();
}

export function isOfflineNetworkError(err) {
  if (!isAppOnline()) return true;
  if (!err) return false;
  if (err.response) return false;
  const msg = String(err.message || "");
  return err.code === "ERR_NETWORK" || /network error|failed to fetch|networkerror/i.test(msg);
}

export function getCurrentSessionUser() {
  try {
    const raw = localStorage.getItem("user");
    const parsed = raw ? JSON.parse(raw) : {};
    const role = localStorage.getItem("UserType") || parsed.role || parsed.userType || "DEPARTMENT";
    const uid = parsed.id ?? parsed.userId;
    return {
      id: (uid !== undefined && uid !== null && uid !== "" && !isNaN(Number(uid))) ? Number(uid) : null,
      name: parsed.name || parsed.username || "User",
      email: parsed.email || "",
      role,
    };
  } catch {
    return { id: null, name: "User", email: "", role: "DEPARTMENT" };
  }
}

async function checkServerHealthy() {
  if (!isAppOnline()) return { healthy: false, transient: true };
  try {
    const res = await api.get("health", { timeout: 6000 });
    return { healthy: res.status >= 200 && res.status < 300, transient: false };
  } catch (err) {
    // Only treat actual network disconnect errors as offline; HTTP 404/other responses shouldn't block sync
    if (!err?.response) {
      return { healthy: false, transient: true };
    }
    return { healthy: true, transient: false };
  }
}

const MODULE_SYNC_ORDER = {
  observations: 0,
  incidents: 1,
  inspections: 2,
  "spot-checks": 3,
};

function getOfflineObsLookupKey(clientOfflineId) {
  return clientOfflineId ? `OFFLINE-${String(clientOfflineId).slice(-6).toUpperCase()}` : "";
}

function resolveSyncedObservation(syncedObsMap, clientOfflineId, refCode) {
  if (!syncedObsMap || syncedObsMap.size === 0) return null;
  if (clientOfflineId && syncedObsMap.has(clientOfflineId)) {
    return syncedObsMap.get(clientOfflineId);
  }
  const code = String(refCode || "").trim().toUpperCase();
  if (code && syncedObsMap.has(code)) {
    return syncedObsMap.get(code);
  }
  return null;
}

async function syncSingleItem(item, syncedObsMap = new Map()) {
  const { module, clientOfflineId, payload } = item;

  if (module === "observations") {
    const formData = new FormData();
    Object.entries(payload || {}).forEach(([k, v]) => {
      if (k === "offlinePhotoFiles" || k === "photos" || v === undefined || v === null) return;
      formData.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    });

    const offlineFiles = Array.isArray(payload?.offlinePhotoFiles) ? payload.offlinePhotoFiles : [];
    for (const pf of offlineFiles) {
      const f = serializedAttachmentToFile(pf);
      if (f) formData.append("photos", f);
    }

    formData.set("clientOfflineId", clientOfflineId);
    formData.set("saveAsDraft", "true");
    formData.set("isOfflineSync", "true");
    return await observationService.createObservation(formData);
  }

  if (module === "incidents") {
    return await createHeadsUp({
      ...payload,
      clientOfflineId,
      saveAsDraft: true,
      isOfflineSync: true,
    });
  }

  if (module === "inspections") {
    const checklistItems = Array.isArray(payload?.checklistItems) ? [...payload.checklistItems] : [];
    for (let i = 0; i < checklistItems.length; i++) {
      const it = checklistItems[i];
      let resolvedIssues = it?.issues;
      if (Array.isArray(it?.issues)) {
        resolvedIssues = it.issues.map((iss) => {
          if (!iss || typeof iss !== "object") return iss;
          const syncedObs = resolveSyncedObservation(
            syncedObsMap,
            iss.clientOfflineId,
            iss.observationNumber || iss.id
          );
          if (!syncedObs) return iss;
          const realNum = syncedObs.observationNumber || (syncedObs.id ? `SO-${syncedObs.id}` : iss.observationNumber);
          const oldNum = iss.observationNumber || iss.id || "";
          const updatedText =
            oldNum && typeof iss.text === "string" && iss.text.startsWith(`${oldNum}:`)
              ? `${realNum}:${iss.text.slice(oldNum.length + 1)}`
              : iss.text;
          return {
            ...iss,
            id: realNum,
            observationNumber: realNum,
            observationId: syncedObs.id ?? iss.observationId,
            text: updatedText,
          };
        });
      }

      if (Array.isArray(it?.offlinePhotoFiles) && it.offlinePhotoFiles.length > 0) {
        const filesToUpload = it.offlinePhotoFiles.map(serializedAttachmentToFile).filter(Boolean);
        let uploadedUrls = [];
        if (filesToUpload.length > 0) {
          const uploadRes = await safetyInspectionService.uploadPhotos(filesToUpload);
          uploadedUrls = uploadRes?.urls || [];
        }
        const existingPhotos = Array.isArray(it.photos) ? it.photos : [];
        checklistItems[i] = {
          ...it,
          issues: resolvedIssues,
          photos: [...existingPhotos, ...uploadedUrls],
        };
      } else if (resolvedIssues !== it?.issues) {
        checklistItems[i] = {
          ...it,
          issues: resolvedIssues,
        };
      }
      delete checklistItems[i].offlinePhotoFiles;
    }

    return await safetyInspectionService.createInspection({
      ...payload,
      checklistItems,
      status: "DRAFT",
      isCompleted: false,
      clientOfflineId,
      saveAsDraft: true,
      isOfflineSync: true,
    });
  }

  if (module === "spot-checks") {
    const syncedObs = resolveSyncedObservation(
      syncedObsMap,
      payload?.safetyIssueClientOfflineId,
      payload?.safetyIssueRef
    );
    const resolvedSafetyIssueRef = syncedObs
      ? (syncedObs.observationNumber || (syncedObs.id ? `SO-${syncedObs.id}` : payload?.safetyIssueRef))
      : payload?.safetyIssueRef;

    return await spotCheckService.createSpotCheck({
      ...payload,
      ...(resolvedSafetyIssueRef ? { safetyIssueRef: resolvedSafetyIssueRef } : {}),
      status: "DRAFT",
      clientOfflineId,
      saveAsDraft: true,
      isOfflineSync: true,
    });
  }

  throw new Error(`Unsupported offline module: ${module}`);
}

export async function syncOfflineQueue() {
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    const currentUser = getCurrentSessionUser();
    const pending = await getPendingOfflineSubmissions(currentUser.id);
    if (!pending || pending.length === 0) {
      return { syncedCount: 0, failedCount: 0, transientCount: 0, errors: [] };
    }

    const healthCheck = await checkServerHealthy();
    if (!healthCheck.healthy) {
      return { syncedCount: 0, failedCount: 0, transientCount: pending.length, errors: [], skipped: "offline" };
    }

    const orderedPending = [...pending].sort((a, b) => {
      const orderA = MODULE_SYNC_ORDER[a.module] ?? 99;
      const orderB = MODULE_SYNC_ORDER[b.module] ?? 99;
      if (orderA !== orderB) return orderA - orderB;
      return (a.createdAt || "").localeCompare(b.createdAt || "");
    });

    const syncedObsMap = new Map();
    let syncedCount = 0;
    let failedCount = 0;
    let transientCount = 0;
    const errors = [];

    for (const item of orderedPending) {
      try {
        const res = await syncSingleItem(item, syncedObsMap);
        if (item.module === "observations") {
          const obs = res?.observation || res;
          if (obs && (obs.id || obs.observationNumber)) {
            if (item.clientOfflineId) syncedObsMap.set(item.clientOfflineId, obs);
            const shortKey = getOfflineObsLookupKey(item.clientOfflineId);
            if (shortKey) syncedObsMap.set(shortKey, obs);
          }
        }
        await removeOfflineSubmission(item.clientOfflineId);
        syncedCount++;
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          transientCount++;
        } else {
          failedCount++;
          const rawMsg = err?.response?.data?.message || err?.message || "Sync failed";
          const formatted = Array.isArray(rawMsg) ? rawMsg.join(", ") : String(rawMsg);
          errors.push(`${item.title || item.module}: ${formatted}`);
          await markOfflineSubmissionFailed(item.clientOfflineId, formatted);
        }
      }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("beam-offline-sync-complete", {
          detail: { syncedCount, failedCount, transientCount, errors },
        })
      );
    }

    return { syncedCount, failedCount, transientCount, errors };
  })().finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}
