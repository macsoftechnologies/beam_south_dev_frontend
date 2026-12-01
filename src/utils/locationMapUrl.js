const getApiBaseUrl = (overrideBase = "") =>
  (
    overrideBase ||
    import.meta.env?.VITE_API_BASE_URL ||
    import.meta.env?.VITE_API_URL ||
    ""
  ).replace(/\/+$/, "");

export function extractLocationMapFilename(raw) {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().replace(/\\/g, "/").split("?")[0].split("#")[0];
  return clean.split("/").pop() || clean;
}

/**
 * Resolves a stored locationMapImage path/URL to the backend query-based
 * preview endpoint (`/location-maps/preview?file=...`) so reverse proxies such
 * as aaPanel Nginx do not intercept `.jpg`/`.png` extensions as missing static assets.
 */
export function resolveLocationMapUrl(raw, overrideBase = "") {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;

  const envBase = getApiBaseUrl(overrideBase);

  if (trimmed.includes("/location-maps/preview?")) {
    return trimmed;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    if (trimmed.includes("/location-maps/")) {
      const filename = extractLocationMapFilename(trimmed);
      if (envBase && filename) {
        return `${envBase}/location-maps/preview?file=${encodeURIComponent(filename)}`;
      }
      const prefix = trimmed.split("/location-maps/")[0].replace(/\/uploads$/, "");
      return `${prefix}/location-maps/preview?file=${encodeURIComponent(filename)}`;
    }
    return trimmed;
  }

  const filename = extractLocationMapFilename(trimmed);
  if (!filename) return "";
  return `${envBase}/location-maps/preview?file=${encodeURIComponent(filename)}`;
}

/**
 * Progressive onError fallback chain for Location Map images:
 * 1) /location-maps/preview?file=... (primary)
 * 2) /location-maps/:filename
 * 3) /uploads/location-maps/:filename
 */
export function handleLocationMapError(e, raw, overrideBase = "") {
  const img = e?.currentTarget;
  if (!img) return;
  const current = img.src || "";
  const envBase = getApiBaseUrl(overrideBase);
  const filename = extractLocationMapFilename(raw || current);

  if (!filename) {
    img.onerror = null;
    img.style.display = "none";
    return;
  }

  if (current.includes("/location-maps/preview")) {
    img.src = `${envBase}/location-maps/${filename}`;
  } else if (current.includes("/location-maps/") && !current.includes("/uploads/location-maps/")) {
    img.src = `${envBase}/uploads/location-maps/${filename}`;
  } else {
    img.onerror = null;
    img.style.display = "none";
  }
}
