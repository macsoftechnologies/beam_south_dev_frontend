import {
  getBuildings,
  getFloors,
  getRooms,
  getContractors,
  getEmployees,
  getDepartments,
  fetchCurrentUserContact,
} from "../services/authService";
import { getCachedLookupData } from "./offlineLocalDb";
import { isAppOnline } from "./offlineSyncManager";

let lastWarmupAt = 0;
let lastWarmupKey = "";
let activeWarmupPromise = null;
const WARMUP_TTL_MS = 5 * 60 * 1000;

function getWarmupSessionInfo() {
  try {
    const rawUser = localStorage.getItem("user");
    const parsed = rawUser && rawUser.startsWith("{") ? JSON.parse(rawUser) : {};
    const uid = parsed.id ?? parsed.userId ?? "anon";
    const role = String(localStorage.getItem("UserType") || parsed.userType || parsed.role || "default");
    const normalizedRole = role.trim().toLowerCase();
    return {
      sessionKey: `${uid}:${role}`,
      isContractor: normalizedRole === "contractor" || normalizedRole === "subcontractor",
    };
  } catch {
    return { sessionKey: "anon", isContractor: false };
  }
}

async function hasVerifiedWarmupCache(isContractor) {
  try {
    const [buildingsData, contractorsData] = await Promise.all([
      getCachedLookupData("lookup:shared:canonical:buildings"),
      isContractor
        ? Promise.resolve(true)
        : getCachedLookupData("lookup:shared:canonical:subcontractors"),
    ]);
    return Boolean(buildingsData && contractorsData);
  } catch {
    return false;
  }
}

/**
 * Pre-warm IndexedDB lookup caches required by the Create forms
 * (Incident, Safety Observation, Safety Inspection, Spot Check) while online
 * so opening any form offline populates all dropdowns immediately.
 */
export async function warmOfflineLookups(force = false) {
  if (typeof window === "undefined" || !isAppOnline()) return;

  const token = localStorage.getItem("token");
  if (!token) return;

  const { sessionKey, isContractor } = getWarmupSessionInfo();
  const now = Date.now();
  if (!force && lastWarmupKey === sessionKey && lastWarmupAt > 0 && now - lastWarmupAt < WARMUP_TTL_MS) {
    if (await hasVerifiedWarmupCache(isContractor)) {
      return;
    }
  }

  if (activeWarmupPromise) return activeWarmupPromise;

  activeWarmupPromise = (async () => {
    try {
      await Promise.allSettled([
        getBuildings(1, 1000),
        getFloors(1, 1000),
        getRooms(1, 20000),
        getContractors(1, 1000),
        getEmployees(1, 1000),
        getDepartments(1, 1000),
        fetchCurrentUserContact(),
      ]);
      lastWarmupKey = sessionKey;
      lastWarmupAt = Date.now();
    } catch {
      // Non-blocking background pre-warm
    }
  })().finally(() => {
    activeWarmupPromise = null;
  });

  return activeWarmupPromise;
}
