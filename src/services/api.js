import axios from "axios";
import { sendUserLog } from "./userLogService";
import { navigateTo, isOnPath } from "../config/basePath";
import { cacheLookupEntries, getCachedLookupData } from "../utils/offlineLocalDb";

const LOOKUP_CACHE_PATTERN = /^(buildings?|building\/all|floors?|rooms?|zones?|subcontractors\/?|departments?\/?|employee|activities|auth\/profile|(incidents|safety-observations|safety-inspections|spot-checks)(\?|$))/i;

function getLookupUserId() {
    try {
        const rawUser = localStorage.getItem("user");
        const parsed = rawUser && rawUser.startsWith("{") ? JSON.parse(rawUser) : {};
        return parsed.id ?? parsed.userId ?? "anon";
    } catch {
        return "anon";
    }
}

function getLookupCacheScope() {
    try {
        const rawUser = localStorage.getItem("user");
        const parsed = rawUser && rawUser.startsWith("{") ? JSON.parse(rawUser) : {};
        const uid = parsed.id ?? parsed.userId ?? "anon";
        const role = String(localStorage.getItem("UserType") || parsed.userType || parsed.role || "default").toLowerCase();
        return role.includes("subcontractor") || role.includes("contractor") ? `subcon:${uid}` : `user:${uid}`;
    } catch {
        return "anon";
    }
}

function getCanonicalLookupResource(url) {
    const clean = String(url || "").replace(/^\/+/, "");
    const [pathPart, queryPart = ""] = clean.split("?");
    const base = pathPart.replace(/\/+$/, "").toLowerCase();
    const params = new URLSearchParams(queryPart);
    const hasSearch = Boolean((params.get("search") || "").trim());
    if (hasSearch) return null;

    if (base === "subcontractors") return "subcontractors";
    if (base === "buildings" || base === "building/all") return "buildings";
    if (base === "floors") return "floors";
    if (base === "rooms") return "rooms";
    if (base === "departments") return "departments";
    if (base === "employee") return "employees";
    return null;
}

function isErrorEnvelope(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return false;
    if (typeof data.statusCode === "number" && data.statusCode >= 400) return true;
    if (data.success === false || Boolean(data.error)) return true;
    return false;
}

function getLookupItemCount(data) {
    if (!data || isErrorEnvelope(data)) return 0;
    if (Array.isArray(data)) return data.length;
    if (Array.isArray(data.data)) return data.data.length;
    if (Array.isArray(data.data?.rows)) return data.data.rows.length;
    if (Array.isArray(data.rows)) return data.rows.length;
    if (Array.isArray(data.subContractors)) return data.subContractors.length;
    if (data.user && typeof data.user === "object") return 1;
    return 0;
}

function hasUsableLookupData(data) {
    return getLookupItemCount(data) > 0;
}

function isSimulatedOfflineActive() {
    try {
        return localStorage.getItem("beam_simulated_offline") === "1";
    } catch {
        return false;
    }
}

function isClientOfflineNow() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return true;
    }
    return isSimulatedOfflineActive();
}

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || "";
export const API_BASE_URL = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

// ─── REQUEST INTERCEPTOR — attach auth token & normalize subpaths ───────────
api.interceptors.request.use(
    (config) => {
        // Strip leading slash from relative URLs so Axios preserves baseURL subpath (/development/m3south)
        if (config.url && config.url.startsWith("/") && !config.url.startsWith("//")) {
            config.url = config.url.slice(1);
        }
        const token = localStorage.getItem("token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        const userType = localStorage.getItem("UserType");
        if (userType) {
            config.headers["X-User-Type"] = userType;
        }
        try {
            const rawUser = localStorage.getItem("user");
            if (rawUser && rawUser.startsWith("{")) {
                const parsed = JSON.parse(rawUser);
                const uId = parsed.id ?? parsed.userId;
                if (uId !== undefined && uId !== null && uId !== "") {
                    config.headers["X-User-Id"] = String(uId);
                }
            }
        } catch {
            // ignore user parse error
        }

        const method = (config.method || "get").toUpperCase();
        if (method === "GET" && isClientOfflineNow() && LOOKUP_CACHE_PATTERN.test(config.url || "")) {
            return Promise.reject({ config, message: "Offline mode - serving from LocalDB cache", code: "ERR_NETWORK" });
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// ─── RESPONSE INTERCEPTOR — auto-log mutating API calls ─────────────────────
// Logs every POST / PUT / PATCH / DELETE call to POST /employee/log.
// GET requests and the log endpoint itself are excluded to avoid noise and
// infinite loops. Logging is fire-and-forget and never blocks the response.
api.interceptors.response.use(
    (response) => {
        const method = (response.config.method || "").toUpperCase();
        const url = response.config.url || "";

        // Cache read-only dropdown/reference GETs into IndexedDB for offline Create forms
        if (method === "GET" && LOOKUP_CACHE_PATTERN.test(url) && hasUsableLookupData(response.data)) {
            const scope = getLookupCacheScope();
            const canonical = getCanonicalLookupResource(url);
            const entries = [{ key: `lookup:${scope}:${url}`, value: response.data }];
            if (canonical) {
                entries.push({ key: `lookup:${scope}:canonical:${canonical}`, value: response.data });
                // Site-wide master lookups (buildings, floors, rooms, departments, employees) are identical
                // for every role; contractors list is shared when fetched by non-contractor roles or when
                // the server returned the full contractor list (>2 entries).
                const itemCount = getLookupItemCount(response.data);
                if (canonical !== "subcontractors" || !scope.startsWith("subcon:") || itemCount > 2) {
                    entries.push({ key: `lookup:shared:canonical:${canonical}`, value: response.data });
                }
            }
            cacheLookupEntries(entries);
        }

        // Only log mutating methods, skip the logging endpoint itself
        const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
        const isLogEndpoint = /\/employee\/log$/i.test(url);

        if (isMutating && !isLogEndpoint) {
            sendUserLog(response.config, response);
        }

        return response;
    },
    async (error) => {
        const url = error?.config?.url || "";
        const method = (error?.config?.method || "").toUpperCase();

        // Fallback to cached lookup data in IndexedDB when offline
        if (method === "GET" && !error?.response && LOOKUP_CACHE_PATTERN.test(url)) {
            const scope = getLookupCacheScope();
            const uid = getLookupUserId();
            const altScope = scope.startsWith("subcon:") ? `user:${uid}` : `subcon:${uid}`;
            const canonical = getCanonicalLookupResource(url);
            const allowSharedCanonical = canonical && (canonical !== "subcontractors" || !scope.startsWith("subcon:"));
            const candidateKeys = [
                `lookup:${scope}:${url}`,
                canonical ? `lookup:${scope}:canonical:${canonical}` : null,
                allowSharedCanonical ? `lookup:shared:canonical:${canonical}` : null,
                canonical && allowSharedCanonical ? `lookup:${altScope}:canonical:${canonical}` : null,
                `lookup:${url}`,
            ].filter(Boolean);

            for (const k of candidateKeys) {
                const cached = await getCachedLookupData(k);
                if (cached !== null && hasUsableLookupData(cached)) {
                    return { data: cached, status: 200, config: error.config, headers: {} };
                }
            }
        }
        const isAuthEndpoint = /\/auth\/(verify-otp|login|forgot-password|reset-password|change-password)/i.test(url);
        const isAuthPage = isOnPath("/login") || isOnPath("/otp") || isOnPath("/forgot-password");
        const isPublicViewPage = window.location.pathname.includes("/readonly/") || window.location.pathname.includes("/public/view/") || /^public-view\//i.test(url);

        // Handle 401 Unauthorized globally by logging out and redirecting (except for auth/OTP or public share views)
        if (error?.response?.status === 401 && !isAuthEndpoint && !isAuthPage && !isPublicViewPage) {
            localStorage.removeItem("user");
            localStorage.removeItem("UserType");
            localStorage.removeItem("token");
            localStorage.removeItem("tempUser");
            localStorage.removeItem("secretkey");
            navigateTo("/login", true);
        }

        // Also log failed mutating calls so failures are auditable
        try {
            const config = error?.config || {};
            const method = (config.method || "").toUpperCase();
            const url = config.url || "";
            const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
            const isLogEndpoint = /\/employee\/log$/i.test(url);

            if (isMutating && !isLogEndpoint) {
                sendUserLog(config, error?.response);
            }
        } catch {
            // Never let this secondary logging break the error path
        }

        return Promise.reject(error);
    }
);

export default api;
