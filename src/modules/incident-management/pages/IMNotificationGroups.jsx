import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../../components/common/PageHeader/PageHeader";
import Loader from "../../../components/common/Loader/Loader";
import Swal from "sweetalert2";
import {
  getIncidentNotificationGroup,
  getAvailableIncidentGroupUsers,
  addIncidentNotificationGroupMembers,
  updateIncidentNotificationGroupMember,
  removeIncidentNotificationGroupMember,
} from "../../../services/incidentService";
import "../../../styles/module-shared.css";
import "./IMList.css";
import "./IMNotificationGroups.css";

const BellGroupIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    <circle cx="18" cy="4" r="3" fill="#3B82F6" stroke="none" />
  </svg>
);

const PencilIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
);

const TrashIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

const InAppBellIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const EmailIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);

const PhoneIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
    <line x1="12" y1="18" x2="12.01" y2="18" />
  </svg>
);

const UserPlusIcon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="8.5" cy="7" r="4" />
    <line x1="20" y1="8" x2="20" y2="14" />
    <line x1="23" y1="11" x2="17" y2="11" />
  </svg>
);

// Helper to identify manual (non-employee/external) contacts
const isManualMember = (m) =>
  Boolean(m && (m.isManualContact || m.userId === null || m.userId === undefined));

// Helper to identify admin/superadmin accounts that shouldn't be added to notification groups
const isAdminUser = (u) => {
  if (!u || isManualMember(u)) return false;
  const userType = String(u.userType || u.role || "").toLowerCase().trim();
  if (userType === "admin" || userType.includes("admin")) {
    return true;
  }
  const username = String(u.username || "").toLowerCase().trim();
  if (
    username === "admin" ||
    username === "superadmin" ||
    username.startsWith("admin-") ||
    username.startsWith("admin_")
  ) {
    return true;
  }
  const name = String(u.name || "").toLowerCase().trim();
  if (name === "admin" || name === "superadmin") {
    return true;
  }
  return false;
};

export default function IMNotificationGroups() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [activeGroup, setActiveGroup] = useState("GROUP_1");
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");

  // Add Member Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [modalRoleFilter, setModalRoleFilter] = useState("ALL");
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [modalDefaultEmail, setModalDefaultEmail] = useState(true);
  const [modalDefaultSms, setModalDefaultSms] = useState(true);
  const [modalDefaultInApp, setModalDefaultInApp] = useState(true);

  // Edit Member Modal State
  const [editingMember, setEditingMember] = useState(null);

  // Add Manual Contact Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualContactForm, setManualContactForm] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    isEmailEnabled: true,
    isSmsEnabled: true,
  });

  const openManualContactModal = () => {
    setManualContactForm({
      name: "",
      email: "",
      phoneNumber: "",
      isEmailEnabled: true,
      isSmsEnabled: true,
    });
    setIsManualModalOpen(true);
  };

  // Load Group Members & Available Users
  const loadData = async (targetGroup = activeGroup) => {
    try {
      setLoading(true);
      const [membersData, candidatesData] = await Promise.all([
        getIncidentNotificationGroup(targetGroup),
        getAvailableIncidentGroupUsers(targetGroup),
      ]);
      const rawMembers = Array.isArray(membersData) ? membersData : [];
      setMembers(rawMembers.filter((m) => !isAdminUser(m)));
      const candidates = Array.isArray(candidatesData) ? candidatesData : [];
      setAvailableUsers(candidates.filter((u) => !isAdminUser(u)));
    } catch (err) {
      console.error("Failed to load notification group data:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to load notification group members.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(activeGroup);
  }, [activeGroup]);

  // Filtered Members (strictly non-admin)
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (isAdminUser(m)) return false;

      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        (m.phoneNumber && m.phoneNumber.toLowerCase().includes(q)) ||
        (m.departmentName && m.departmentName.toLowerCase().includes(q)) ||
        (m.userType && m.userType.toLowerCase().includes(q));

      const matchRole =
        roleFilter === "ALL" ||
        (m.userType && m.userType.toLowerCase() === roleFilter.toLowerCase());

      const matchChannel =
        channelFilter === "ALL" ||
        (channelFilter === "EMAIL" && m.isEmailEnabled) ||
        (channelFilter === "SMS" && m.isSmsEnabled) ||
        (channelFilter === "INAPP" && !isManualMember(m) && m.isInAppEnabled);

      return matchQuery && matchRole && matchChannel;
    });
  }, [members, searchQuery, roleFilter, channelFilter]);

  // Unique roles for filter dropdown (excluding Admin and Manual Contacts)
  const availableRoles = useMemo(() => {
    const set = new Set();
    members.forEach((m) => {
      if (!isManualMember(m) && m.userType && !isAdminUser(m) && !/admin/i.test(m.userType)) {
        set.add(m.userType);
      }
    });
    return Array.from(set);
  }, [members]);

  // Metric counts (non-admin only)
  const stats = useMemo(() => {
    const nonAdmin = members.filter((m) => !isAdminUser(m));
    const total = nonAdmin.length;
    const emailCount = nonAdmin.filter((m) => m.isEmailEnabled && m.email).length;
    const smsCount = nonAdmin.filter((m) => m.isSmsEnabled && m.phoneNumber).length;
    const inAppCount = nonAdmin.filter((m) => !isManualMember(m) && m.isInAppEnabled).length;
    return { total, emailCount, smsCount, inAppCount };
  }, [members]);

  // Toggle single channel for a member
  const handleToggleChannel = async (memberId, channelKey, currentValue) => {
    const targetMember = members.find((m) => m.id === memberId);
    if (isManualMember(targetMember) && channelKey === "isInAppEnabled") {
      return;
    }
    try {
      const updatedValue = !currentValue;
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId ? { ...m, [channelKey]: updatedValue } : m
        )
      );

      await updateIncidentNotificationGroupMember(memberId, {
        [channelKey]: updatedValue,
      });
    } catch (err) {
      console.error("Failed to update notification channel:", err);
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: "Could not save channel setting.",
      });
      loadData();
    }
  };

  // Remove a member from the group
  const handleRemoveMember = async (member) => {
    const groupLabel = activeGroup === "GROUP_1" ? "Notification Group 1" : "Notification Group 2";
    const result = await Swal.fire({
      title: "Remove from Group?",
      html: `Are you sure you want to remove <strong>${member.name || member.email}</strong> from <strong>${groupLabel}</strong>? They will no longer receive alerts for this group.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#EF4444",
      cancelButtonColor: "#64748B",
      confirmButtonText: "Yes, Remove",
      cancelButtonText: "Cancel",
    });

    if (result.isConfirmed) {
      try {
        setSaving(true);
        await removeIncidentNotificationGroupMember(member.id);
        setMembers((prev) => prev.filter((m) => m.id !== member.id));
        Swal.fire({
          icon: "success",
          title: "Removed",
          text: `${member.name || member.email} removed from ${groupLabel}.`,
          timer: 1500,
          showConfirmButton: false,
        });
        loadData(activeGroup);
      } catch (err) {
        console.error("Failed to remove member:", err);
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "Failed to remove member.",
        });
      } finally {
        setSaving(false);
      }
    }
  };

  // Candidates for Add Modal (strictly non-admin users)
  const candidateUsers = useMemo(() => {
    return availableUsers.filter((u) => {
      if (isAdminUser(u)) return false;

      const q = modalSearch.toLowerCase().trim();
      const matchQuery =
        !q ||
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.departmentName && u.departmentName.toLowerCase().includes(q));

      const matchRole =
        modalRoleFilter === "ALL" ||
        (u.userType && u.userType.toLowerCase() === modalRoleFilter.toLowerCase());

      return matchQuery && matchRole;
    });
  }, [availableUsers, modalSearch, modalRoleFilter]);

  // Distinct roles for Add Modal role filter (excluding Admin)
  const modalAvailableRoles = useMemo(() => {
    const set = new Set();
    availableUsers.forEach((u) => {
      if (u.userType && !isAdminUser(u) && !/admin/i.test(u.userType)) {
        set.add(u.userType);
      }
    });
    const rolesList = Array.from(set).sort();
    return rolesList.length > 0 ? rolesList : ["Department", "Department1", "Site Manager"];
  }, [availableUsers]);

  // Toggle user selection in Add Modal
  const handleToggleSelectUser = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSelectAllCandidates = () => {
    const unaddedIds = candidateUsers.filter((u) => !u.isAdded).map((u) => u.userId);
    if (selectedUserIds.length === unaddedIds.length) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(unaddedIds);
    }
  };

  // Submit Add Users Modal
  const handleAddSelectedUsers = async () => {
    if (selectedUserIds.length === 0) {
      Swal.fire({
        icon: "info",
        title: "No Users Selected",
        text: "Please select at least one user to add.",
      });
      return;
    }

    try {
      setSaving(true);
      const selectedMembers = availableUsers
        .filter((u) => selectedUserIds.includes(u.userId))
        .map((u) => ({
          userId: u.userId,
          employeeId: u.employeeId,
          name: u.name || u.username,
          email: u.email,
          phoneNumber: u.phoneNumber,
          userType: u.userType,
          departmentName: u.departmentName,
          isEmailEnabled: modalDefaultEmail,
          isSmsEnabled: modalDefaultSms,
          isInAppEnabled: modalDefaultInApp,
        }));

      await addIncidentNotificationGroupMembers(selectedMembers, activeGroup);
      setIsAddModalOpen(false);
      setSelectedUserIds([]);
      const groupLabel = activeGroup === "GROUP_1" ? "Notification Group 1" : "Notification Group 2";
      Swal.fire({
        icon: "success",
        title: "Members Added",
        text: `Successfully added ${selectedMembers.length} user(s) to ${groupLabel}.`,
        timer: 1500,
        showConfirmButton: false,
      });
      loadData(activeGroup);
    } catch (err) {
      console.error("Failed to add members:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to add selected users.",
      });
    } finally {
      setSaving(false);
    }
  };

  // Submit Add Manual Contact Modal
  const handleAddManualContact = async (e) => {
    e.preventDefault();
    const trimmedName = (manualContactForm.name || "").trim();
    const trimmedEmail = (manualContactForm.email || "").trim();
    const trimmedPhone = (manualContactForm.phoneNumber || "").trim();

    if (!trimmedName) {
      Swal.fire({
        icon: "warning",
        title: "Name Required",
        text: "Please enter the contact's full name.",
      });
      return;
    }

    if (!trimmedEmail && !trimmedPhone) {
      Swal.fire({
        icon: "warning",
        title: "Contact Details Required",
        text: "Please enter at least an email address or a mobile phone number.",
      });
      return;
    }

    try {
      setSaving(true);
      await addIncidentNotificationGroupMembers(
        [
          {
            isManualContact: true,
            name: trimmedName,
            email: trimmedEmail,
            phoneNumber: trimmedPhone,
            isEmailEnabled: Boolean(manualContactForm.isEmailEnabled),
            isSmsEnabled: Boolean(manualContactForm.isSmsEnabled),
            isInAppEnabled: false,
          },
        ],
        activeGroup
      );
      setIsManualModalOpen(false);
      const groupLabel = activeGroup === "GROUP_1" ? "Notification Group 1" : "Notification Group 2";
      Swal.fire({
        icon: "success",
        title: "Manual Contact Added",
        text: `Successfully added ${trimmedName} to ${groupLabel}.`,
        timer: 1500,
        showConfirmButton: false,
      });
      loadData(activeGroup);
    } catch (err) {
      console.error("Failed to add manual contact:", err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: err?.response?.data?.message || "Failed to add manual contact.",
      });
    } finally {
      setSaving(false);
    }
  };

  // Save Edit Member Modal
  const handleSaveEditMember = async (e) => {
    e.preventDefault();
    if (!editingMember) return;
    const isManual = isManualMember(editingMember);
    const trimmedName = (editingMember.name || "").trim();
    const trimmedEmail = (editingMember.email || "").trim();
    const trimmedPhone = (editingMember.phoneNumber || "").trim();

    if (isManual && !trimmedEmail && !trimmedPhone) {
      Swal.fire({
        icon: "warning",
        title: "Contact Details Required",
        text: "Manual contacts must keep at least an email address or mobile phone number.",
      });
      return;
    }

    try {
      setSaving(true);
      await updateIncidentNotificationGroupMember(editingMember.id, {
        name: trimmedName || editingMember.name,
        email: trimmedEmail,
        phoneNumber: trimmedPhone,
        isEmailEnabled: editingMember.isEmailEnabled,
        isSmsEnabled: editingMember.isSmsEnabled,
        isInAppEnabled: isManual ? false : editingMember.isInAppEnabled,
      });
      setEditingMember(null);
      Swal.fire({
        icon: "success",
        title: "Updated",
        text: "Member details updated successfully.",
        timer: 1500,
        showConfirmButton: false,
      });
      loadData();
    } catch (err) {
      console.error("Failed to update member:", err);
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: "Failed to update member details.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loader message="Loading Incident Notification Group..." />;
  }

  return (
    <div className="mod-page-wrapper">
      <PageHeader
        title="Incident Notification Groups"
        subtitle={
          activeGroup === "GROUP_1"
            ? "Notification Group 1: Manage who receives alerts on submissions, return to revision, and incident reopenings"
            : "Notification Group 2: Manage who receives alerts when Step 1 (Heads-Up) is reviewed & approved"
        }
        icon={<BellGroupIcon />}
        breadcrumbs={[
          { label: "Incident Management", path: "/incident-management/dashboard" },
          { label: "Notification Groups" },
        ]}
      />

      <div className="mod-content-container im-notif-container">
        {/* Two Notification Groups Switcher Tabs */}
        <div style={{
          display: "flex",
          gap: "12px",
          marginBottom: "24px",
          borderBottom: "1px solid var(--border-color, #E2E8F0)",
          paddingBottom: "16px",
          flexWrap: "wrap"
        }}>
          <button
            type="button"
            onClick={() => setActiveGroup("GROUP_1")}
            style={{
              flex: "1 1 320px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "12px 18px",
              borderRadius: "10px",
              fontWeight: 600,
              fontSize: "14px",
              border: activeGroup === "GROUP_1" ? "2px solid #2563EB" : "1px solid var(--border-color, #E2E8F0)",
              background: activeGroup === "GROUP_1" ? "rgba(37, 99, 235, 0.08)" : "var(--bg-card, #FFFFFF)",
              color: activeGroup === "GROUP_1" ? "#1D4ED8" : "var(--text-main, #334155)",
              cursor: "pointer",
              transition: "all 0.15s ease",
              boxShadow: activeGroup === "GROUP_1" ? "0 2px 8px rgba(37, 99, 235, 0.15)" : "none"
            }}
          >
            <span style={{
              width: "28px",
              height: "28px",
              borderRadius: "8px",
              background: activeGroup === "GROUP_1" ? "#2563EB" : "#94A3B8",
              color: "#FFFFFF",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "13px",
              fontWeight: 700,
              flexShrink: 0
            }}>1</span>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: "15px", fontWeight: 700 }}>Notification Group 1</div>
              <div style={{ fontSize: "12px", fontWeight: 400, color: "var(--text-muted, #64748B)", marginTop: "2px" }}>
                Step 1, 2, 3 Submissions, Return-to-Revision &amp; Reopenings
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveGroup("GROUP_2")}
            style={{
              flex: "1 1 320px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "12px 18px",
              borderRadius: "10px",
              fontWeight: 600,
              fontSize: "14px",
              border: activeGroup === "GROUP_2" ? "2px solid #2563EB" : "1px solid var(--border-color, #E2E8F0)",
              background: activeGroup === "GROUP_2" ? "rgba(37, 99, 235, 0.08)" : "var(--bg-card, #FFFFFF)",
              color: activeGroup === "GROUP_2" ? "#1D4ED8" : "var(--text-main, #334155)",
              cursor: "pointer",
              transition: "all 0.15s ease",
              boxShadow: activeGroup === "GROUP_2" ? "0 2px 8px rgba(37, 99, 235, 0.15)" : "none"
            }}
          >
            <span style={{
              width: "28px",
              height: "28px",
              borderRadius: "8px",
              background: activeGroup === "GROUP_2" ? "#2563EB" : "#94A3B8",
              color: "#FFFFFF",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "13px",
              fontWeight: 700,
              flexShrink: 0
            }}>2</span>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: "15px", fontWeight: 700 }}>Notification Group 2</div>
              <div style={{ fontSize: "12px", fontWeight: 400, color: "var(--text-muted, #64748B)", marginTop: "2px" }}>
                Step 1, 2, 3 Review OK &amp; Approvals
              </div>
            </div>
          </button>
        </div>
        {/* Metric / Stat Summary Cards */}
        <div className="im-notif-stats-grid">
          <div className="im-notif-stat-card">
            <div className="im-notif-stat-header" style={{ color: "var(--text-muted)" }}>
              <span>Total Members</span>
              <span>👥</span>
            </div>
            <div className="im-notif-stat-value" style={{ color: "var(--text-main)" }}>
              {stats.total}
            </div>
            <div className="im-notif-stat-desc">
              Users configured to receive alerts
            </div>
          </div>

          <div className="im-notif-stat-card">
            <div className="im-notif-stat-header" style={{ color: "#3B82F6" }}>
              <span>Email Active</span>
              <span>✉️</span>
            </div>
            <div className="im-notif-stat-value" style={{ color: "#3B82F6" }}>
              {stats.emailCount}
            </div>
            <div className="im-notif-stat-desc">
              Members with valid email enabled
            </div>
          </div>

          <div className="im-notif-stat-card">
            <div className="im-notif-stat-header" style={{ color: "#10B981" }}>
              <span>SMS Active</span>
              <span>📱</span>
            </div>
            <div className="im-notif-stat-value" style={{ color: "#10B981" }}>
              {stats.smsCount}
            </div>
            <div className="im-notif-stat-desc">
              Members with mobile phone configured
            </div>
          </div>

          <div className="im-notif-stat-card">
            <div className="im-notif-stat-header" style={{ color: "#8B5CF6" }}>
              <span>In-App Active</span>
              <span>🔔</span>
            </div>
            <div className="im-notif-stat-value" style={{ color: "#8B5CF6" }}>
              {stats.inAppCount}
            </div>
            <div className="im-notif-stat-desc">
              Receives in-app navbar alerts
            </div>
          </div>
        </div>

        {/* Action Header & Filters Card */}
        <div className="im-notif-controls-card">
          <div className="im-notif-controls-wrapper">
            {/* Search and Filters */}
            <div className="im-notif-search-filters">
              <div className="im-notif-search-wrap">
                <span className="im-notif-search-icon">🔍</span>
                <input
                  type="text"
                  className="mod-form-input im-notif-search-input"
                  placeholder="Search by name, email, phone, role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="im-notif-filters-row">
                <select
                  className="mod-form-select im-notif-select"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="ALL">All Roles</option>
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <select
                  className="mod-form-select im-notif-select"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                >
                  <option value="ALL">All Channels</option>
                  <option value="EMAIL">Email Enabled</option>
                  <option value="SMS">SMS Enabled</option>
                  <option value="INAPP">In-App Enabled</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="im-notif-action-btns">
              <button
                type="button"
                className="mod-btn-outline im-notif-btn-add"
                onClick={openManualContactModal}
              >
                + Add Manual Contact
              </button>
              <button
                type="button"
                className="mod-btn-primary im-btn-primary im-notif-btn-add"
                onClick={() => {
                  setSelectedUserIds([]);
                  setModalSearch("");
                  setModalRoleFilter("ALL");
                  setIsAddModalOpen(true);
                }}
              >
                + Add Members
              </button>
            </div>
          </div>
        </div>

        {/* ── UNIFIED RESPONSIVE TABLE VIEW ── */}
        <div className="im-notif-table-card">
          <div className="im-notif-scroll-hint">
            <span>💡 Swipe horizontally to view full table details</span>
            <span className="im-notif-scroll-arrow">→</span>
          </div>

          <div className="im-notif-table-scroll">
            <table className="im-notif-table">
              <thead>
                <tr>
                  <th style={{ width: "22%" }}>Member / User</th>
                  <th style={{ width: "16%" }}>Role &amp; Department</th>
                  <th style={{ width: "22%" }}>Contact Info</th>
                  <th style={{ width: "26%", textAlign: "center" }}>Notification Channels</th>
                  <th style={{ width: "14%", textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: "center", padding: "48px 16px", color: "var(--text-muted)" }}>
                      <div style={{ fontSize: "36px", marginBottom: "8px" }}>🔔</div>
                      <div style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-main)" }}>
                        No Members in {activeGroup === "GROUP_1" ? "Notification Group 1" : "Notification Group 2"}
                      </div>
                      <div style={{ fontSize: "13px", marginTop: "4px", maxWidth: "460px", margin: "4px auto 16px auto" }}>
                        {activeGroup === "GROUP_1"
                          ? "Add users to receive instant notifications when reports are submitted, returned for revision, or when an incident is reopened."
                          : "Add users to receive notifications when Step 1 (Heads-Up) is reviewed & approved and proceeds to investigation."}
                      </div>
                      <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="mod-btn-outline"
                          onClick={openManualContactModal}
                        >
                          + Add Manual Contact
                        </button>
                        <button
                          type="button"
                          className="mod-btn-primary im-btn-primary"
                          onClick={() => {
                            setSelectedUserIds([]);
                            setModalSearch("");
                            setModalRoleFilter("ALL");
                            setIsAddModalOpen(true);
                          }}
                        >
                          + Add Members
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((member) => {
                    const isManual = isManualMember(member);
                    return (
                    <tr key={member.id}>
                      {/* User Name & Avatar */}
                      <td>
                        <div className="im-notif-user-row">
                          <div className="im-notif-avatar">
                            {(member.name || member.email || member.phoneNumber || "U").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="im-notif-user-name">
                              {member.name || "—"}
                            </div>
                            <div className="im-notif-user-id">
                              {isManual ? (
                                <span className="im-notif-manual-tag">Manual Contact</span>
                              ) : (
                                <>ID: #{member.userId || member.id}</>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role & Department */}
                      <td>
                        {isManual ? (
                          <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>—</span>
                        ) : (
                          <>
                            <span
                              className="badge im-notif-role-badge"
                              style={{
                                background: member.userType?.toLowerCase().includes("dept")
                                  ? "rgba(59, 130, 246, 0.12)"
                                  : "rgba(100, 116, 139, 0.12)",
                                color: member.userType?.toLowerCase().includes("dept")
                                  ? "#2563EB"
                                  : "var(--text-main)",
                              }}
                            >
                              {member.userType || "Department"}
                            </span>
                            {member.departmentName && (
                              <div className="im-notif-dept-name">
                                {member.departmentName}
                              </div>
                            )}
                          </>
                        )}
                      </td>

                      {/* Contact Info (Email & Phone) */}
                      <td>
                        <div className="im-notif-contact-email">
                          <span>✉️</span> {member.email || <span style={{ color: "var(--text-muted)" }}>No email</span>}
                        </div>
                        <div className="im-notif-contact-phone">
                          <span>📱</span> {member.phoneNumber || <span style={{ color: "#EF4444" }}>No mobile (SMS disabled)</span>}
                        </div>
                      </td>

                      {/* Notification Channel Toggles */}
                      <td>
                        <div className="im-notif-channels-wrapper">
                          {/* In-App Toggle (system users only — hidden for manual contacts) */}
                          {!isManual && (
                            <label
                              className={`im-notif-channel-toggle inapp ${member.isInAppEnabled ? "active" : ""}`}
                              title="Toggle In-App bell notification"
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(member.isInAppEnabled)}
                                onChange={() =>
                                  handleToggleChannel(member.id, "isInAppEnabled", member.isInAppEnabled)
                                }
                              />
                              <InAppBellIcon />
                              <span>In-App</span>
                            </label>
                          )}

                          {/* Email Toggle */}
                          <label
                            className={`im-notif-channel-toggle email ${
                              member.isEmailEnabled && member.email ? "active" : ""
                            } ${!member.email ? "disabled" : ""}`}
                            title={member.email ? "Toggle Email dispatch" : "Email not configured"}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(member.isEmailEnabled && member.email)}
                              disabled={!member.email}
                              onChange={() =>
                                handleToggleChannel(member.id, "isEmailEnabled", member.isEmailEnabled)
                              }
                            />
                            <EmailIcon />
                            <span>Email</span>
                          </label>

                          {/* SMS Toggle */}
                          <label
                            className={`im-notif-channel-toggle sms ${
                              member.isSmsEnabled && member.phoneNumber ? "active" : ""
                            } ${!member.phoneNumber ? "disabled" : ""}`}
                            title={member.phoneNumber ? "Toggle SMS alert" : "Mobile phone not configured"}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(member.isSmsEnabled && member.phoneNumber)}
                              disabled={!member.phoneNumber}
                              onChange={() =>
                                handleToggleChannel(member.id, "isSmsEnabled", member.isSmsEnabled)
                              }
                            />
                            <PhoneIcon />
                            <span>SMS</span>
                          </label>
                        </div>
                      </td>

                      {/* Actions */}
                      <td>
                        <div className="im-notif-actions-wrapper">
                          <button
                            type="button"
                            className="im-notif-btn-edit"
                            onClick={() => setEditingMember({ ...member })}
                            title="Edit member contact details"
                          >
                            <PencilIcon />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="im-notif-btn-delete"
                            onClick={() => handleRemoveMember(member)}
                            title="Remove member from notification group"
                          >
                            <TrashIcon />
                            <span>Remove</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          ADD MEMBERS MODAL
      ───────────────────────────────────────────────────────────── */}
      {isAddModalOpen && (
        <div className="im-notif-modal-overlay">
          <div className="im-notif-modal-card">
            {/* Modal Header */}
            <div className="im-notif-modal-header">
              <div>
                <h3 className="im-notif-modal-title">
                  Add Members to {activeGroup === "GROUP_1" ? "Notification Group 1" : "Notification Group 2"}
                </h3>
                <p className="im-notif-modal-subtitle">
                  {activeGroup === "GROUP_1"
                    ? "Select users to receive notifications on submissions, return to revision, and incident reopenings."
                    : "Select users to receive notifications when Step 1 (Heads-Up) is reviewed & approved."}
                </p>
              </div>
              <button
                type="button"
                className="im-notif-modal-close"
                onClick={() => setIsAddModalOpen(false)}
                title="Close modal"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="im-notif-modal-body">
              {/* Search & Filters */}
              <div className="im-notif-modal-search-row">
                <div className="im-notif-search-wrap">
                  <span className="im-notif-search-icon">🔍</span>
                  <input
                    type="text"
                    className="mod-form-input im-notif-search-input"
                    placeholder="Search by name, username, email..."
                    value={modalSearch}
                    onChange={(e) => setModalSearch(e.target.value)}
                  />
                </div>
                <select
                  className="mod-form-select im-notif-select"
                  value={modalRoleFilter}
                  onChange={(e) => setModalRoleFilter(e.target.value)}
                >
                  <option value="ALL">All Roles</option>
                  {modalAvailableRoles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              {/* Default Channel Checkboxes */}
              <div className="im-notif-modal-channels-card">
                <span className="im-notif-modal-channels-label">Default Channels:</span>
                <div className="im-notif-modal-channels-group">
                  <label className={`im-notif-modal-channel-chip ${modalDefaultInApp ? "active" : ""}`}>
                    <input
                      type="checkbox"
                      checked={modalDefaultInApp}
                      onChange={(e) => setModalDefaultInApp(e.target.checked)}
                    />
                    <InAppBellIcon />
                    <span>In-App</span>
                  </label>
                  <label className={`im-notif-modal-channel-chip ${modalDefaultEmail ? "active" : ""}`}>
                    <input
                      type="checkbox"
                      checked={modalDefaultEmail}
                      onChange={(e) => setModalDefaultEmail(e.target.checked)}
                    />
                    <EmailIcon />
                    <span>Email</span>
                  </label>
                  <label className={`im-notif-modal-channel-chip ${modalDefaultSms ? "active" : ""}`}>
                    <input
                      type="checkbox"
                      checked={modalDefaultSms}
                      onChange={(e) => setModalDefaultSms(e.target.checked)}
                    />
                    <PhoneIcon />
                    <span>SMS</span>
                  </label>
                </div>
              </div>

              {/* Selection Summary Bar */}
              <div className="im-notif-candidate-select-bar">
                <span>
                  Candidates ({candidateUsers.filter((u) => !u.isAdded).length} available)
                </span>
                {candidateUsers.filter((u) => !u.isAdded).length > 0 && (
                  <button
                    type="button"
                    className="im-notif-select-all-btn"
                    onClick={handleSelectAllCandidates}
                  >
                    {selectedUserIds.length === candidateUsers.filter((u) => !u.isAdded).length
                      ? "Deselect All"
                      : "Select All Available"}
                  </button>
                )}
              </div>

              {/* Candidate List */}
              <div className="im-notif-candidate-list-scroll">
                {candidateUsers.length === 0 ? (
                  <div className="im-notif-candidate-empty">
                    <div style={{ fontSize: "28px", marginBottom: "4px" }}>🔍</div>
                    <div style={{ fontWeight: 600, color: "var(--text-main)" }}>No matching users found</div>
                    <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                      Try adjusting your search query or role filter.
                    </div>
                  </div>
                ) : (
                  candidateUsers.map((u) => {
                    const isSelected = selectedUserIds.includes(u.userId);
                    const isDisabled = Boolean(u.isAdded);
                    return (
                      <div
                        key={u.userId || u.username}
                        className={`im-notif-candidate-item ${isDisabled ? "disabled" : ""} ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() => !isDisabled && handleToggleSelectUser(u.userId)}
                      >
                        <div className="im-notif-candidate-checkbox" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            disabled={isDisabled}
                            checked={isDisabled || isSelected}
                            onChange={() => !isDisabled && handleToggleSelectUser(u.userId)}
                          />
                        </div>

                        <div className="im-notif-candidate-avatar">
                          {(u.name || u.username || "U").charAt(0).toUpperCase()}
                        </div>

                        <div className="im-notif-candidate-details">
                          <div className="im-notif-candidate-name-row">
                            <span className="im-notif-candidate-name">{u.name || u.username}</span>
                            <span className="im-notif-candidate-username">@{u.username}</span>
                          </div>
                          <div className="im-notif-candidate-meta-row">
                            {u.email && (
                              <span className="im-notif-candidate-meta-item">
                                <EmailIcon /> {u.email}
                              </span>
                            )}
                            {u.phoneNumber && (
                              <span className="im-notif-candidate-meta-item">
                                <PhoneIcon /> {u.phoneNumber}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="im-notif-candidate-tags">
                          <span
                            className="badge im-notif-role-badge"
                            style={{
                              background: u.userType?.toLowerCase().includes("dept")
                                ? "rgba(59, 130, 246, 0.12)"
                                : "rgba(100, 116, 139, 0.12)",
                              color: u.userType?.toLowerCase().includes("dept")
                                ? "#2563EB"
                                : "var(--text-main)",
                            }}
                          >
                            {u.userType || "User"}
                          </span>
                          {u.departmentName && (
                            <span className="im-notif-candidate-dept-tag">{u.departmentName}</span>
                          )}
                          {isDisabled ? (
                            <span className="im-notif-candidate-status-tag in-group">✓ In Group</span>
                          ) : isSelected ? (
                            <span className="im-notif-candidate-status-tag selected-tag">Selected</span>
                          ) : (
                            <span className="im-notif-candidate-status-tag available">Available</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="im-notif-modal-footer">
              <div className="im-notif-modal-footer-count">
                Selected: <strong>{selectedUserIds.length}</strong> user(s)
              </div>
              <div className="im-notif-modal-footer-actions">
                <button
                  type="button"
                  className="mod-btn-outline"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="mod-btn-primary im-btn-primary"
                  onClick={handleAddSelectedUsers}
                  disabled={selectedUserIds.length === 0 || saving}
                >
                  {saving ? "Adding..." : `Add Selected Users (${selectedUserIds.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          EDIT MEMBER DETAILS MODAL
      ───────────────────────────────────────────────────────────── */}
      {editingMember && (
        <div className="im-notif-modal-overlay">
          <div className="im-notif-modal-card" style={{ maxWidth: "540px" }}>
            <div className="im-notif-modal-header">
              <div>
                <h3 className="im-notif-modal-title">Edit Group Member</h3>
                <p className="im-notif-modal-subtitle">Update contact info and alert channel preferences</p>
              </div>
              <button
                type="button"
                className="im-notif-modal-close"
                onClick={() => setEditingMember(null)}
                title="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditMember} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
              <div className="im-notif-modal-body">
                <div className="im-notif-field">
                  <label className="mod-form-label">Full Name</label>
                  <input
                    type="text"
                    className="mod-form-input"
                    value={editingMember.name || ""}
                    onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                    required
                  />
                </div>

                <div className="im-notif-field">
                  <label className="mod-form-label">Email Address (for Email alerts)</label>
                  <input
                    type="email"
                    className="mod-form-input"
                    value={editingMember.email || ""}
                    onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                  />
                </div>

                <div className="im-notif-field">
                  <label className="mod-form-label">Mobile Phone Number (for SMS alerts)</label>
                  <input
                    type="text"
                    className="mod-form-input"
                    placeholder="+45 12345678"
                    value={editingMember.phoneNumber || ""}
                    onChange={(e) => setEditingMember({ ...editingMember, phoneNumber: e.target.value })}
                  />
                </div>

                <div className="im-notif-modal-channels-card" style={{ flexDirection: "column", alignItems: "flex-start", gap: "10px" }}>
                  <div style={{ fontSize: "11.5px", fontWeight: 700, color: "var(--text-main)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    Notification Channels
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                    {!isManualMember(editingMember) && (
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editingMember.isInAppEnabled)}
                          onChange={(e) => setEditingMember({ ...editingMember, isInAppEnabled: e.target.checked })}
                        />
                        <span>Enable In-App Navbar Notifications</span>
                      </label>
                    )}
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px" }}>
                      <input
                        type="checkbox"
                        checked={Boolean(editingMember.isEmailEnabled)}
                        onChange={(e) => setEditingMember({ ...editingMember, isEmailEnabled: e.target.checked })}
                      />
                      <span>Enable Email Notifications</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px" }}>
                      <input
                        type="checkbox"
                        checked={Boolean(editingMember.isSmsEnabled)}
                        onChange={(e) => setEditingMember({ ...editingMember, isSmsEnabled: e.target.checked })}
                      />
                      <span>Enable SMS Notifications</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="im-notif-modal-footer">
                <div></div>
                <div className="im-notif-modal-footer-actions">
                  <button
                    type="button"
                    className="mod-btn-outline"
                    onClick={() => setEditingMember(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="mod-btn-primary im-btn-primary"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD MANUAL CONTACT ── */}
      {isManualModalOpen && (
        <div className="im-notif-modal-overlay" onClick={() => setIsManualModalOpen(false)}>
          <div className="im-notif-modal-card im-notif-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="im-notif-modal-header">
              <div className="im-notif-modal-header-main">
                <div className="im-notif-modal-icon-badge" aria-hidden="true">
                  <UserPlusIcon />
                </div>
                <div>
                  <h2 className="im-notif-modal-title">Add Manual Contact</h2>
                  <p className="im-notif-modal-subtitle">
                    {activeGroup === "GROUP_1" ? "Notification Group 1" : "Notification Group 2"} • Email &amp; SMS alerts
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="im-notif-modal-close"
                onClick={() => setIsManualModalOpen(false)}
                title="Close modal"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddManualContact} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
              <div className="im-notif-modal-body" style={{ gap: "16px", padding: "20px" }}>
                <div className="im-notif-field">
                  <label className="mod-form-label">Full Name *</label>
                  <input
                    type="text"
                    className="mod-form-input"
                    placeholder="e.g., Alex Morgan"
                    value={manualContactForm.name}
                    onChange={(e) => setManualContactForm({ ...manualContactForm, name: e.target.value })}
                    required
                    autoFocus
                  />
                </div>

                <div className="im-notif-manual-grid">
                  <div className="im-notif-field">
                    <label className="mod-form-label">Email Address</label>
                    <input
                      type="email"
                      className="mod-form-input"
                      placeholder="name@company.com"
                      value={manualContactForm.email}
                      onChange={(e) => setManualContactForm({ ...manualContactForm, email: e.target.value })}
                    />
                  </div>
                  <div className="im-notif-field">
                    <label className="mod-form-label">Mobile Number</label>
                    <input
                      type="text"
                      className="mod-form-input"
                      placeholder="+45 12345678"
                      value={manualContactForm.phoneNumber}
                      onChange={(e) => setManualContactForm({ ...manualContactForm, phoneNumber: e.target.value })}
                    />
                  </div>
                </div>

                <p className="im-notif-field-hint">
                  Enter at least an email address or a mobile number to receive alerts.
                </p>

                <div className="im-notif-modal-channels-card" style={{ flexDirection: "column", alignItems: "flex-start", gap: "10px", padding: "14px" }}>
                  <div className="im-notif-modal-channels-label">Notification Channels</div>
                  <div className="im-notif-channel-cards">
                    <label className={`im-notif-channel-card email ${manualContactForm.isEmailEnabled ? "active" : ""}`}>
                      <div className="im-notif-channel-card-left">
                        <div className="im-notif-channel-card-icon">
                          <EmailIcon />
                        </div>
                        <div>
                          <div className="im-notif-channel-card-title">Email</div>
                          <div className="im-notif-channel-card-sub">Enable Email Notifications</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(manualContactForm.isEmailEnabled)}
                        onChange={(e) => setManualContactForm({ ...manualContactForm, isEmailEnabled: e.target.checked })}
                      />
                    </label>

                    <label className={`im-notif-channel-card sms ${manualContactForm.isSmsEnabled ? "active" : ""}`}>
                      <div className="im-notif-channel-card-left">
                        <div className="im-notif-channel-card-icon">
                          <PhoneIcon />
                        </div>
                        <div>
                          <div className="im-notif-channel-card-title">SMS</div>
                          <div className="im-notif-channel-card-sub">Enable SMS Notifications</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(manualContactForm.isSmsEnabled)}
                        onChange={(e) => setManualContactForm({ ...manualContactForm, isSmsEnabled: e.target.checked })}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="im-notif-modal-footer">
                <span className="im-notif-manual-note">Follows group notification rules</span>
                <div className="im-notif-modal-footer-actions">
                  <button
                    type="button"
                    className="mod-btn-outline"
                    onClick={() => setIsManualModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="mod-btn-primary im-btn-primary"
                    disabled={saving}
                  >
                    {saving ? "Adding..." : "Add Manual Contact"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
