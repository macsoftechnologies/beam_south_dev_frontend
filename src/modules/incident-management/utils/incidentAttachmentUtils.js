/**
 * Resolves a stored relative attachment path or data URI into a displayable URL.
 */
export function resolveIncidentAttachmentUrl(url) {
  if (!url) return "#";
  if (typeof url === "object") {
    return url.data || url.url || url.src || "#";
  }
  if (typeof url !== "string") return "#";
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url.replace(/\/uploads\/incidents\//, "/incidents/");
  }
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
  let clean = url.replace(/^\/+/, "");
  if (clean.startsWith("uploads/")) {
    clean = clean.replace(/^uploads\//, "");
  }
  return `${baseUrl}/${clean}`;
}

/**
 * Classifies an attachment item (string path or { data, name, type }) for card display.
 */
export function classifyIncidentAttachment(p) {
  if (!p) return { isDoc: false, type: "FILE", name: "File", color: "#64748b", bg: "#f1f5f9", border: "#e2e8f0" };
  const rawUrl = typeof p === "object" ? (p.name || p.data || p.url || "") : String(p);
  const lower = rawUrl.toLowerCase();
  const name = (typeof p === "object" && p.name) ? p.name : (rawUrl.split("/").pop() || rawUrl);

  if (lower.includes(".pdf") || lower.includes("application/pdf")) {
    return { isDoc: true, type: "PDF", name, color: "#dc2626", bg: "#fef2f2", border: "#fecaca" };
  }
  if (lower.includes(".pptx") || lower.includes(".ppt") || lower.includes("presentationml") || lower.includes("powerpoint")) {
    return { isDoc: true, type: "PPT", name, color: "#ea580c", bg: "#fff7ed", border: "#fed7aa" };
  }
  if (lower.includes(".docx") || lower.includes(".doc") || lower.includes("wordprocessingml") || lower.includes("msword")) {
    return { isDoc: true, type: "DOC", name, color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" };
  }
  if (lower.includes(".xlsx") || lower.includes(".xls") || lower.includes("spreadsheetml") || lower.includes("excel") || lower.includes(".csv")) {
    return { isDoc: true, type: "EXCEL", name, color: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" };
  }
  if (lower.includes(".txt") || lower.includes("text/plain")) {
    return { isDoc: true, type: "TXT", name, color: "#475569", bg: "#f8fafc", border: "#e2e8f0" };
  }
  return { isDoc: false, type: "IMG", name, color: "#3b82f6", bg: "#f8fafc", border: "#e2e8f0" };
}
