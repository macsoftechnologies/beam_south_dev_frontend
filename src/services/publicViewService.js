import api, { API_BASE_URL } from "./api";
import { BASE_PATH } from "../config/basePath";
import { downloadPdfFromApi, fetchPdfBlob } from "../utils/pdfDownload";

const extractRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data?.rows)) return payload.data.rows;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.subContractors)) return payload.subContractors;
  return [];
};

async function fetchFallbackPublicRecord(module, id) {
  const safeId = encodeURIComponent(id);

  if (module === "incident-management") {
    const incRes = await api.get(`incidents/${safeId}/`);
    const incData = incRes.data?.data || incRes.data;

    const [cRes, bRes, fRes, rRes] = await Promise.allSettled([
      api.get("subcontractors/?page=1&limit=1000&isExport=false"),
      api.get("buildings?page=1&limit=1000"),
      api.get("floors?page=1&limit=1000"),
      api.get("rooms?page=1&limit=20000"),
    ]);

    return {
      statusCode: 200,
      module,
      recordId: incData?.incident?.id || id,
      readOnly: true,
      data: incData,
      actionItems: Array.isArray(incData?.actionItems) ? incData.actionItems : [],
      lookups: {
        contractors: cRes.status === "fulfilled" ? extractRows(cRes.value.data) : [],
        buildings: bRes.status === "fulfilled" ? extractRows(bRes.value.data) : [],
        floors: fRes.status === "fulfilled" ? extractRows(fRes.value.data) : [],
        rooms: rRes.status === "fulfilled" ? extractRows(rRes.value.data) : [],
      },
    };
  }

  if (module === "safety-observations") {
    const [obsRes, cRes] = await Promise.all([
      api.get(`observations/${safeId}`),
      api.get("subcontractors/?page=1&limit=1000&isExport=false").catch(() => ({ data: [] })),
    ]);
    return {
      statusCode: 200,
      module,
      recordId: obsRes.data?.observation?.id || id,
      readOnly: true,
      data: obsRes.data,
      lookups: {
        contractors: extractRows(cRes.data),
      },
    };
  }

  if (module === "safety-inspection") {
    const siRes = await api.get(`safety-inspections/${safeId}`);
    const inspection = siRes.data;
    const allIssues = (inspection?.items || []).flatMap((item) => {
      if (Array.isArray(item.issues)) return item.issues;
      if (typeof item.issues === "string") {
        try {
          return JSON.parse(item.issues) || [];
        } catch {
          return [];
        }
      }
      return [];
    });
    const uniqueKeys = Array.from(
      new Set(allIssues.map((iss) => String(iss.observationId || iss.id || "").trim()).filter(Boolean))
    );
    const linkedObservations = {};
    await Promise.allSettled(
      uniqueKeys.map(async (key) => {
        const obsRes = await api.get(`observations/${encodeURIComponent(key)}`);
        const obs = obsRes.data?.observation || obsRes.data;
        if (obs) linkedObservations[key] = obs;
      })
    );
    return {
      statusCode: 200,
      module,
      recordId: inspection?.id || id,
      readOnly: true,
      data: inspection,
      linkedObservations,
    };
  }

  const scRes = await api.get(`spot-checks/${safeId}`);
  return {
    statusCode: 200,
    module,
    recordId: scRes.data?.id || id,
    readOnly: true,
    data: scRes.data,
  };
}

function getFallbackPdfEndpoint(module, id, mode = "download") {
  const safeId = encodeURIComponent(id);
  if (module === "incident-management") return `incidents/${safeId}/export-pdf`;
  if (module === "safety-observations") return `observations/${safeId}/download-pdf`;
  if (module === "safety-inspection") {
    return mode === "export"
      ? `safety-inspections/${safeId}/export-pdf`
      : `safety-inspections/${safeId}/download-pdf`;
  }
  return mode === "export"
    ? `spot-checks/${safeId}/export-pdf`
    : `spot-checks/${safeId}/download-pdf`;
}

export const publicViewService = {
  async createShareLink(module, recordId) {
    const cleanBase = (BASE_PATH || "").replace(/\/+$/, "");
    const frontendBaseUrl = `${window.location.origin}${cleanBase}`;
    const response = await api.post("public-view/share-link", {
      module,
      recordId,
      frontendBaseUrl,
    });
    return response.data;
  },

  async getPublicRecord(module, id, token = "") {
    const params = token ? { token } : {};
    try {
      const response = await api.get(`public-view/${module}/${encodeURIComponent(id)}`, {
        params,
      });
      return response.data;
    } catch (err) {
      if (err?.response?.status === 404) {
        return await fetchFallbackPublicRecord(module, id);
      }
      throw err;
    }
  },

  async exportPublicPdfBlob(module, id, token = "", options = {}, onProgress = null) {
    const params = { ...options };
    if (token) params.token = token;
    try {
      return await fetchPdfBlob(`public-view/${module}/${encodeURIComponent(id)}/export-pdf`, {
        params,
        onProgress,
        initialTimeoutMs: 90000,
        stallTimeoutMs: 30000,
      });
    } catch (err) {
      if (err?.response?.status === 404) {
        return await fetchPdfBlob(getFallbackPdfEndpoint(module, id, "export"), {
          params: options,
          onProgress,
          initialTimeoutMs: 90000,
          stallTimeoutMs: 30000,
        });
      }
      throw err;
    }
  },

  async downloadPublicPdf(module, id, token = "", fileName, options = {}, onProgress = null) {
    const params = { ...options };
    if (token) params.token = token;
    try {
      return await downloadPdfFromApi(
        `public-view/${module}/${encodeURIComponent(id)}/download-pdf`,
        fileName,
        {
          params,
          onProgress,
          initialTimeoutMs: 90000,
          stallTimeoutMs: 30000,
        }
      );
    } catch (err) {
      if (err?.response?.status === 404) {
        return await downloadPdfFromApi(getFallbackPdfEndpoint(module, id, "download"), fileName, {
          params: options,
          onProgress,
          initialTimeoutMs: 90000,
          stallTimeoutMs: 30000,
        });
      }
      throw err;
    }
  },

  getPublicInspectionPhotoUrl(id, filename, token = "") {
    const base = (API_BASE_URL || import.meta.env?.VITE_API_BASE_URL || "").replace(/\/+$/, "");
    const tokenPart = token ? `&token=${encodeURIComponent(token)}` : "";
    return `${base}/public-view/safety-inspection/${encodeURIComponent(id)}/photo-preview?file=${encodeURIComponent(filename)}${tokenPart}`;
  },
};

export default publicViewService;
