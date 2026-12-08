import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import {
  getPendingOfflineSubmissions,
  removeOfflineSubmission,
} from "../../../utils/offlineLocalDb";
import {
  isAppOnline,
  syncOfflineQueue,
  getCurrentSessionUser,
} from "../../../utils/offlineSyncManager";
import {
  hasUserModuleAccess,
  getModuleUserContext,
} from "../../../utils/modulePermissions";
import "./OfflineSyncBanner.css";

const OFFLINE_CREATE_FORMS = [
  { moduleId: "incident-management", label: "+ Incident", path: "/incident-management/create", allowContractor: true },
  { moduleId: "safety-observations", label: "+ Observation", path: "/safety-observations/create", allowContractor: true },
  { moduleId: "safety-inspection", label: "+ Inspection", path: "/safety-inspection/create", allowContractor: false },
  { moduleId: "spot-checks", label: "+ Spot Check", path: "/spot-checks/create", allowContractor: false },
];

function OfflineSyncBanner() {
  const navigate = useNavigate();
  const [online, setOnline] = useState(isAppOnline());
  const [pending, setPending] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const quickCreateLinks = useMemo(() => {
    try {
      const rawUser = localStorage.getItem("user");
      const user = rawUser ? JSON.parse(rawUser) : null;
      if (!user) return [];
      return OFFLINE_CREATE_FORMS.filter((item) => {
        if (!hasUserModuleAccess(item.moduleId, user)) return false;
        const ctx = getModuleUserContext(item.moduleId, user);
        if (ctx.isAdmin) return true;
        if (ctx.isObserver) return false;
        if (ctx.isContractor && !item.allowContractor) return false;
        return true;
      });
    } catch {
      return [];
    }
  }, [online]);

  const loadQueue = useCallback(async () => {
    const user = getCurrentSessionUser();
    const rows = await getPendingOfflineSubmissions(user.id);
    setPending(rows);
  }, []);

  const handleSync = useCallback(async (showFeedback = false) => {
    setSyncing(true);
    try {
      const res = await syncOfflineQueue();
      await loadQueue();
      if (res.syncedCount > 0) {
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: `${res.syncedCount} offline record(s) synced as Draft`,
          text: "Your drafts are private to you until published.",
          showConfirmButton: false,
          timer: 4500,
        });
      } else if (res.failedCount > 0) {
        const detail = res.errors?.[0] ? ` (${res.errors[0]})` : "";
        Swal.fire({
          icon: "warning",
          title: "Some Items Could Not Sync",
          text: `${res.failedCount} item(s) remain queued in LocalDB.${detail}`,
        });
      } else if (showFeedback && res.skipped === "offline") {
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "info",
          title: "Waiting for server connection...",
          text: "Queued items remain safely stored in LocalDB.",
          showConfirmButton: false,
          timer: 3000,
        });
      }
      return res;
    } finally {
      setSyncing(false);
    }
  }, [loadQueue]);

  useEffect(() => {
    loadQueue();
    let reconnectTimer = null;

    const triggerReconnectSync = () => {
      handleSync(false).then((res) => {
        if (res && (res.skipped === "offline" || res.transientCount > 0)) {
          if (reconnectTimer) clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(() => {
            if (isAppOnline()) handleSync(false);
          }, 1800);
        }
      });
    };

    const onOnline = () => {
      setOnline(isAppOnline());
      triggerReconnectSync();
    };
    const onOffline = () => {
      setOnline(isAppOnline());
    };
    const onQueueChanged = () => {
      loadQueue();
    };
    const onConnChanged = () => {
      const nowOnline = isAppOnline();
      setOnline(nowOnline);
      if (nowOnline) triggerReconnectSync();
    };
    const onSyncComplete = () => {
      loadQueue();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beam-offline-queue-changed", onQueueChanged);
    window.addEventListener("beam-connectivity-changed", onConnChanged);
    window.addEventListener("beam-offline-sync-complete", onSyncComplete);

    // Initial sync sweep if online with queued items
    if (isAppOnline()) {
      triggerReconnectSync();
    }

    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beam-offline-queue-changed", onQueueChanged);
      window.removeEventListener("beam-connectivity-changed", onConnChanged);
      window.removeEventListener("beam-offline-sync-complete", onSyncComplete);
    };
  }, [loadQueue, handleSync]);

  // Periodic background sweep for PENDING_SYNC items once online
  useEffect(() => {
    if (!online || pending.length === 0) return undefined;
    const hasAutoRetryable = pending.some((p) => p.syncState !== "SYNC_FAILED");
    if (!hasAutoRetryable) return undefined;
    const timer = setInterval(() => {
      if (isAppOnline()) {
        handleSync(false);
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [online, pending, handleSync]);

  if (online && pending.length === 0) {
    return null;
  }

  return (
    <>
      <div className={`beam-offline-bar ${!online ? "offline" : "pending"}`}>
        <div className="beam-offline-bar-left">
          {!online ? (
            <>
              <span>OFFLINE MODE</span>
              <span>— Submissions are saved to Browser LocalDB (IndexedDB) and will auto-sync as Drafts when reconnected.</span>
            </>
          ) : syncing ? (
            <span>
              Syncing <strong>{pending.length}</strong> offline record(s) to database as Drafts...
            </span>
          ) : (
            <span>
              <strong>{pending.length}</strong> offline record(s) queued in LocalDB ready to sync as Drafts.
            </span>
          )}
        </div>
        <div className="beam-offline-bar-actions">
          {!online && quickCreateLinks.map((item) => (
            <button
              key={item.path}
              type="button"
              className="beam-offline-btn quick-add"
              onClick={() => navigate(item.path)}
            >
              {item.label}
            </button>
          ))}
          {pending.length > 0 && (
            <button type="button" className="beam-offline-btn" onClick={() => setModalOpen(true)}>
              View Queue ({pending.length})
            </button>
          )}
          {online && pending.length > 0 && (
            <button
              type="button"
              className="beam-offline-btn primary"
              disabled={syncing}
              onClick={() => handleSync(true)}
            >
              {syncing ? "Syncing..." : "Sync Now"}
            </button>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="beam-offline-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="beam-offline-modal" onClick={(e) => e.stopPropagation()}>
            <div className="beam-offline-modal-header">
              <div>
                <h5 style={{ margin: 0, fontWeight: 700 }}>Offline LocalDB Queue (IndexedDB)</h5>
                <small style={{ color: "var(--text-muted, #64748b)" }}>
                  Synced records are saved to the database as private Drafts visible only to you until published.
                </small>
              </div>
              <button type="button" className="beam-offline-btn" onClick={() => setModalOpen(false)}>
                Close
              </button>
            </div>
            <div className="beam-offline-modal-body">
              {pending.length === 0 ? (
                <p style={{ margin: 0, color: "var(--text-muted, #64748b)" }}>No pending offline items.</p>
              ) : (
                pending.map((item) => (
                  <div key={item.clientOfflineId} className="beam-offline-queue-item">
                    <div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <strong>{item.title}</strong>
                        <span className="beam-offline-tag">{item.module}</span>
                        {item.lastError && <span className="beam-offline-tag err">Retry Needed</span>}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted, #64748b)", marginTop: "4px" }}>
                        Saved: {new Date(item.createdAt).toLocaleString()}
                        {item.lastError ? ` — ${item.lastError}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="beam-offline-btn"
                      onClick={async () => {
                        await removeOfflineSubmission(item.clientOfflineId);
                        loadQueue();
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default OfflineSyncBanner;
