import api from "./api";
import { fetchPdfBlob } from "../utils/pdfDownload";

// Create Heads-Up Notification (Stage 1)
export const createHeadsUp = async (data) => {
  const response = await api.post("/incidents/headsup/", data);
  return response.data;
};

// Publish a DRAFT Incident Heads-Up to active HEADS_UP stage
export const publishHeadsUpDraft = async (incidentId) => {
  const response = await api.post(`/incidents/${incidentId}/publish`);
  return response.data;
};

// Update Heads-Up Notification (Stage 1)
export const updateHeadsUp = async (incidentId, data) => {
  const response = await api.put(`/incidents/${incidentId}/headsup/`, data);
  return response.data;
};

// Approve Heads-Up Notification (Stage 1)
export const approveHeadsUp = async (incidentId, data) => {
  const response = await api.post(`/incidents/${incidentId}/headsup/approve/`, data);
  return response.data;
};

// Submit Initial Report (Stage 2)
export const submitInitialReport = async (incidentId, formData) => {
  const response = await api.post(`/incidents/${incidentId}/initial-report/`, formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return response.data;
};

// Approve Initial Report (Stage 2)
export const approveInitialReport = async (incidentId, data) => {
  const response = await api.post(`/incidents/${incidentId}/initial-report/approve/`, data);
  return response.data;
};

// Save Investigation Report (Stage 3)
export const saveInvestigation = async (incidentId, data) => {
  let userType = "";
  try {
    const u = localStorage.getItem("user");
    userType = localStorage.getItem("UserType") || "";
    if (!userType && u && u.startsWith("{")) {
      const parsed = JSON.parse(u);
      userType = parsed.role || parsed.userType || parsed.user_type || "";
    }
  } catch (e) {}
  const queryParam = userType ? `?userRole=${encodeURIComponent(userType)}` : "";
  const response = await api.put(`/incidents/${incidentId}/investigation/${queryParam}`, data);
  return response.data;
};

// Review Investigation Report (Stage 3)
export const reviewInvestigation = async (incidentId, data) => {
  const response = await api.post(`/incidents/${incidentId}/investigation/review/`, data);
  return response.data;
};

// Return Incident Stage for Revision (Stage 1, 2, or 3)
export const returnForRevision = async (incidentId, data) => {
  const response = await api.post(`/incidents/${incidentId}/return-revision/`, data);
  return response.data;
};

// Close Incident (Stage 3)
export const closeIncident = async (incidentId, data) => {
  const response = await api.put(`/incidents/${incidentId}/close/`, data);
  return response.data;
};

// Reopen Incident
export const reopenIncident = async (incidentId, data) => {
  const response = await api.post(`/incidents/${incidentId}/reopen/`, data);
  return response.data;
};

// Get Single Incident Report
export const getIncidentById = async (incidentId) => {
  const response = await api.get(`/incidents/${incidentId}/`);
  return response.data;
};

// Upload multiple photos
export const uploadImages = async (formData) => {
  const response = await api.post("/incidents/upload-images/", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return response.data;
};

// Upload single supporting attachment file (PDF, Image, Doc)
export const uploadIncidentAttachment = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post("/incidents/upload-attachment/", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return response.data;
};

// Upload a single photo
export const uploadImage = async (formData) => {
  const response = await api.post("/incidents/upload-image/", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return response.data;
};

// Get all Action Items for an incident
export const getActionItems = async (incidentId) => {
  const response = await api.get(`/incidents/${incidentId}/action-items/`);
  return response.data;
};

// Add Action Item to Incident
export const addActionItem = async (incidentId, data) => {
  const response = await api.post(`/incidents/${incidentId}/action-items/`, data);
  return response.data;
};

// Update Action Item
export const updateActionItem = async (incidentId, itemId, data) => {
  const response = await api.put(`/incidents/${incidentId}/action-items/${itemId}/`, data);
  return response.data;
};

// Delete Action Item
export const deleteActionItem = async (incidentId, itemId) => {
  const response = await api.delete(`/incidents/${incidentId}/action-items/${itemId}/`);
  return response.data;
};

// Delete Entire Incident (Admin/SuperAdmin only)
export const deleteIncident = async (incidentId, params = {}) => {
  const response = await api.delete(`/incidents/${incidentId}/`, { params });
  return response.data;
};

// Get All Incidents with Filters
export const getIncidents = async (filters = {}) => {
  const query = new URLSearchParams();
  Object.keys(filters).forEach(key => {
    if (filters[key] !== undefined && filters[key] !== null && filters[key] !== "") {
      query.append(key, filters[key]);
    }
  });
  const response = await api.get(`/incidents/?${query.toString()}`);
  return response.data;
};

// Get Incident Dashboard Aggregated Stats (Optimized for lakhs of records)
export const getIncidentStats = async (filters = {}) => {
  const query = new URLSearchParams();
  Object.keys(filters).forEach(key => {
    if (filters[key] !== undefined && filters[key] !== null && filters[key] !== "") {
      query.append(key, filters[key]);
    }
  });
  const response = await api.get(`/incidents/stats?${query.toString()}`);
  return response.data;
};

// Export / Download Incident PDF from backend (all or specific form: headsUp, initialReport, investigation)
export const exportIncidentPdf = async (
  incidentId,
  formType = "all",
  includeWitnesses = false,
  includeAttachments = true,
  onProgress = null
) => {
  const params = new URLSearchParams();
  if (formType && formType !== "all") params.append("form", formType);
  if (includeWitnesses) params.append("includeWitnesses", "true");
  else params.append("includeWitnesses", "false");
  if (includeAttachments !== undefined) params.append("includeAttachments", includeAttachments ? "true" : "false");
  const query = params.toString() ? `?${params.toString()}` : "";
  try {
    return await fetchPdfBlob(`/incidents/${incidentId}/export-pdf${query}`, {
      onProgress,
      initialTimeoutMs: 90000,
      stallTimeoutMs: 30000,
    });
  } catch (err) {
    if (err.response?.status === 404) {
      return await fetchPdfBlob(`/incidents/${incidentId}/export-pdf/${query}`, {
        onProgress,
        initialTimeoutMs: 90000,
        stallTimeoutMs: 30000,
      });
    }
    throw err;
  }
};

// ── Incident Notification Group API Methods ──

// Get all members of the Incident Notification Group (GROUP_1 or GROUP_2, excluding admin users)
export const getIncidentNotificationGroup = async (group = "GROUP_1") => {
  const response = await api.get(`/notifications/incident-group?group=${group}`);
  const data = response.data;
  if (Array.isArray(data)) {
    return data.filter((m) => {
      if (m?.isManualContact || m?.userId === null || m?.userId === undefined) return true;
      const userType = String(m.userType || m.role || "").toLowerCase().trim();
      if (userType === "admin" || userType.includes("admin")) return false;
      const username = String(m.username || "").toLowerCase().trim();
      if (
        username === "admin" ||
        username === "superadmin" ||
        username.startsWith("admin-") ||
        username.startsWith("admin_")
      ) {
        return false;
      }
      const name = String(m.name || "").toLowerCase().trim();
      if (name === "admin" || name === "superadmin") return false;
      return true;
    });
  }
  return data;
};

// Get all available system users/employees for group assignment (excluding admin users)
export const getAvailableIncidentGroupUsers = async (group = "GROUP_1") => {
  const response = await api.get(`/notifications/incident-group/available-users?group=${group}`);
  const data = response.data;
  if (Array.isArray(data)) {
    return data.filter((u) => {
      const userType = String(u.userType || u.role || "").toLowerCase().trim();
      if (userType === "admin" || userType.includes("admin")) return false;
      const username = String(u.username || "").toLowerCase().trim();
      if (
        username === "admin" ||
        username === "superadmin" ||
        username.startsWith("admin-") ||
        username.startsWith("admin_")
      ) {
        return false;
      }
      const name = String(u.name || "").toLowerCase().trim();
      if (name === "admin" || name === "superadmin") return false;
      return true;
    });
  }
  return data;
};

// Add members to the group
export const addIncidentNotificationGroupMembers = async (members, group = "GROUP_1") => {
  const response = await api.post("/notifications/incident-group", { members, group });
  return response.data;
};

// Update member notification channels / details
export const updateIncidentNotificationGroupMember = async (id, data) => {
  const response = await api.post(`/notifications/incident-group/${id}/update`, data);
  return response.data;
};

// Remove a member from the group
export const removeIncidentNotificationGroupMember = async (id) => {
  const response = await api.post(`/notifications/incident-group/${id}/delete`);
  return response.data;
};

// Quick-import / seed default Department & Department1 users
export const seedDefaultIncidentNotificationGroup = async () => {
  const response = await api.post("/notifications/incident-group/seed-defaults");
  return response.data;
};


