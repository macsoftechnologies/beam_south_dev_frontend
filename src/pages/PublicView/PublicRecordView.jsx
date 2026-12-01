import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { PublicViewContext } from "../../context/PublicViewContext";
import { publicViewService } from "../../services/publicViewService";
import { BASE_PATH } from "../../config/basePath";

import IMDetails from "../../modules/incident-management/pages/IMDetails";
import SODetails from "../../modules/safety-observations/pages/SODetails";
import SIView from "../../modules/safety-inspection/pages/SIView";
import SCView from "../../modules/spot-checks/pages/SCView";

const MODULE_META = {
  "incident-management": { label: "Incident Management", color: "#ef4444" },
  "safety-observations": { label: "Safety Observations", color: "#3b82f6" },
  "safety-inspection": { label: "Safety Inspection", color: "#0284c7" },
  "spot-checks": { label: "Spot Checks", color: "#0ea5e9" },
};

function detectSiteLabel() {
  const full = `${BASE_PATH} ${window.location.pathname}`.toLowerCase();
  if (full.includes("m3north")) return "M3 North";
  if (full.includes("m3infrastructure")) return "M3 Infrastructure";
  return "M3 South";
}

export default function PublicRecordView() {
  const { module, id } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("public-view-theme") || "light";
    document.documentElement.setAttribute("data-theme", saved);
    return saved;
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("public-view-theme", theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!module || !MODULE_META[module]) {
        setError("Unsupported record module.");
        setLoading(false);
        return;
      }
      if (!id) {
        setError("Record ID is required.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const res = await publicViewService.getPublicRecord(module, id, token);
        if (!cancelled) {
          setPayload(res);
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err?.response?.data?.message ||
            err?.message ||
            "This read-only client record could not be loaded.";
          setError(Array.isArray(msg) ? msg[0] : msg);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [module, id, token]);

  const meta = MODULE_META[module] || { label: "Safety Record", color: "#0284c7" };
  const siteLabel = detectSiteLabel();

  const renderModulePage = () => {
    if (module === "incident-management") return <IMDetails />;
    if (module === "safety-observations") return <SODetails />;
    if (module === "safety-inspection") return <SIView />;
    if (module === "spot-checks") return <SCView />;
    return null;
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--main-bg)", color: "var(--text-main)", display: "flex", flexDirection: "column" }}>
      <header
        className="hide-on-print"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          height: "60px",
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--navbar-bg)",
          borderBottom: "1px solid var(--navbar-border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "15px", letterSpacing: "0.2px" }}>
            <span
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "7px",
                background: meta.color,
                color: "#fff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "13px",
                fontWeight: 800,
              }}
            >
              B
            </span>
            <span>BEAM Safety</span>
          </div>

          <span style={{ color: "var(--border-light)" }}>|</span>

          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              padding: "3px 10px",
              borderRadius: "999px",
              background: "rgba(59, 130, 246, 0.12)",
              color: "var(--accent-primary, #2563eb)",
            }}
          >
            {siteLabel}
          </span>

          <span
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "var(--text-muted)",
            }}
          >
            {meta.label}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            style={{
              fontSize: "11.5px",
              fontWeight: 700,
              padding: "4px 10px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.12)",
              color: "#059669",
              border: "1px solid rgba(16, 185, 129, 0.25)",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Read-Only Client View
          </span>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === "light" ? "default-dark" : "light"))}
            title="Toggle light/dark theme"
            style={{
              height: "32px",
              padding: "0 10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
              background: "var(--bg-card)",
              color: "var(--text-main)",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {theme === "light" ? "Dark" : "Light"}
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: "20px 24px", maxWidth: "1440px", width: "100%", margin: "0 auto" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "80px 20px" }}>
            <i className="ti ti-loader ti-spin" style={{ fontSize: "32px", color: "var(--accent-primary, #2563eb)" }}></i>
            <p style={{ marginTop: "12px", color: "var(--text-muted)", fontSize: "14px" }}>
              Loading read-only record...
            </p>
          </div>
        ) : error ? (
          <div
            style={{
              maxWidth: "540px",
              margin: "72px auto",
              padding: "32px 28px",
              borderRadius: "12px",
              background: "var(--bg-card)",
              border: "1px solid var(--border-color)",
              textAlign: "center",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <div style={{ fontSize: "36px", color: "#ef4444", marginBottom: "10px" }}>
              <i className="ti ti-lock-x"></i>
            </div>
            <h2 style={{ margin: "0 0 8px 0", fontSize: "18px", fontWeight: 700, color: "var(--text-main)" }}>
              Read-Only Access Unavailable
            </h2>
            <p style={{ margin: 0, fontSize: "14px", color: "var(--text-muted)", lineHeight: 1.5 }}>
              {error}
            </p>
          </div>
        ) : (
          <PublicViewContext.Provider
            value={{
              isPublicReadOnly: true,
              shareToken: token,
              prefetchedData: payload,
            }}
          >
            {renderModulePage()}
          </PublicViewContext.Provider>
        )}
      </main>
    </div>
  );
}
