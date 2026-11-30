import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { safetyInspectionService } from "../../../services/safetyInspectionService";
import { getBuildings, getFloors } from "../../../services/authService";
import { getModuleUserContext } from "../../../utils/modulePermissions";
import TableMultiSelectFilter from "../../../components/common/TableMultiSelectFilter/TableMultiSelectFilter";
import "./SIDashboard.css";

// ── Icons ──
const Icons = {
  eye: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15L11 17L15 13"/></svg>,
  calendar: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>,
  activity: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>,
  layers: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>,
  target: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  clock: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  up: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/></svg>,
  down: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/></svg>
};

const StatCard = ({ label, value, sub, foot, accent = "#131E40", valColor, icon }) => {
  const Icon = Icons[icon];
  return (
    <div className="stat" style={{ '--stat-accent': accent, '--stat-icon-bg': `${accent}1A`, '--stat-value-col': valColor || 'var(--text-main)' }}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className="stat-icon">{Icon && <Icon />}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
      {foot && <div className="stat-foot">{foot}</div>}
    </div>
  );
};

const TrendPill = ({ pct, goodIsDown = false }) => {
  if (pct === null || pct === undefined) return <span className="trend flat"><Icons.activity /> --</span>;
  if (pct === 0) return <span className="trend flat"><Icons.activity /> 0%</span>;
  const isDown = pct < 0;
  const good = goodIsDown ? isDown : !isDown;
  const cls = (isDown ? 'down-' : 'up-') + (good ? 'good' : 'bad');
  return (
    <span className={`trend ${cls}`}>
      <span style={{width: 14, height: 14}}>{isDown ? <Icons.down /> : <Icons.up />}</span>
      {pct > 0 ? '+' : ''}{pct}%
    </span>
  );
};

export default function SIDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    thisWeek: 0,
    thisMonth: 0,
    lastWeek: 0,
    totalInspections: 0,
    averageScore: 85,
    complianceRate: 92,
    weeklyTrend: [],
    recentInspections: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const savedFilters = useMemo(() => {
    try {
      const raw = sessionStorage.getItem("si_dashboard_filters");
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.error("Error reading saved SI dashboard filters", err);
    }
    return null;
  }, []);

  const [filter, setFilter] = useState(() => ({
    q: savedFilters?.q || '',
    status: Array.isArray(savedFilters?.status) ? savedFilters.status : [],
    building: Array.isArray(savedFilters?.building) ? savedFilters.building : [],
    floor: Array.isArray(savedFilters?.floor) ? savedFilters.floor : []
  }));

  // Sync active filters to sessionStorage for seamless return navigation
  useEffect(() => {
    try {
      sessionStorage.setItem("si_dashboard_filters", JSON.stringify(filter));
    } catch (e) {}
  }, [filter]);
  const [buildingsList, setBuildingsList] = useState([]);
  const [floorsList, setFloorsList] = useState([]);

  useEffect(() => {
    const loadSelectors = async () => {
      try {
        const [bRes, fRes] = await Promise.all([
          getBuildings(1, 1000),
          getFloors(1, 1000),
        ]);
        setBuildingsList(bRes?.data ?? []);
        setFloorsList(fRes?.data ?? []);
      } catch (err) {
        console.error("Failed to load location filters data in SIDashboard", err);
      }
    };
    loadSelectors();
  }, []);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await safetyInspectionService.getInspectionStats();
        setStats(data);
      } catch (err) {
        console.error("Failed to load inspection stats", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadStats();
  }, []);

  const allBuildingOptions = useMemo(() => {
    const list = [...buildingsList];
    const seen = new Set(list.map(b => String(b.building_name || '').toLowerCase()));
    (stats.recentInspections || []).forEach(r => {
      if (r.buildingName && !seen.has(String(r.buildingName).toLowerCase())) {
        seen.add(String(r.buildingName).toLowerCase());
        list.push({ build_id: r.building_id || r.buildingId || r.buildingName, building_name: r.buildingName });
      }
    });
    return list;
  }, [buildingsList, stats.recentInspections]);

  const availableFloors = useMemo(() => {
    if (!filter.building || filter.building.length === 0) {
      const seen = new Set();
      const list = [];
      floorsList.forEach(f => {
        if (f.floor_name && !seen.has(f.floor_name)) {
          seen.add(f.floor_name);
          list.push(f);
        }
      });
      (stats.recentInspections || []).forEach(r => {
        if (r.floorLevel && !seen.has(r.floorLevel)) {
          seen.add(r.floorLevel);
          list.push({ fl_id: r.floorLevel, floor_name: r.floorLevel });
        }
      });
      return list;
    }

    const targetBuildingNames = [];
    const targetBuildingIds = [];
    (Array.isArray(filter.building) ? filter.building : [filter.building]).forEach(bVal => {
      const matched = allBuildingOptions.find(b =>
        String(b.build_id || b.id) === String(bVal) ||
        String(b.building_name).toLowerCase() === String(bVal).toLowerCase()
      );
      if (matched) {
        targetBuildingNames.push(String(matched.building_name).toLowerCase());
        targetBuildingIds.push(String(matched.build_id || matched.id));
      } else {
        targetBuildingNames.push(String(bVal).toLowerCase());
        targetBuildingIds.push(String(bVal));
      }
    });

    let list = floorsList.filter(f => targetBuildingIds.includes(String(f.build_id)));
    const seen = new Set(list.map(f => f.floor_name));
    (stats.recentInspections || []).forEach(r => {
      if (r.floorLevel && !seen.has(r.floorLevel)) {
        if (targetBuildingNames.includes(String(r.buildingName || '').toLowerCase())) {
          seen.add(r.floorLevel);
          list.push({ fl_id: r.floorLevel, floor_name: r.floorLevel });
        }
      }
    });
    return list;
  }, [filter.building, floorsList, allBuildingOptions, stats.recentInspections]);

  const handleBuildingChange = (e) => {
    const val = e.target.value;
    setFilter(prev => ({
      ...prev,
      building: val,
      floor: ''
    }));
  };

  const handleFloorChange = (e) => {
    const val = e.target.value;
    setFilter(prev => ({
      ...prev,
      floor: val
    }));
  };

  const weeklyTrend = stats.weeklyTrend && stats.weeklyTrend.length > 0 
    ? stats.weeklyTrend 
    : [
        { label: 'Wk 1', count: 0 },
        { label: 'Wk 2', count: 0 },
        { label: 'Wk 3', count: 0 },
        { label: 'Wk 4', count: 0 },
        { label: 'Wk 5', count: 0 },
        { label: 'Wk 6', count: 0 },
        { label: 'Wk 7', count: 0 },
        { label: 'This wk', count: stats.thisWeek || 0 }
      ];

  const maxWeeklyCount = Math.max(...weeklyTrend.map(w => w.count), 5);

  const recentInspections = stats.recentInspections || [];
  const filteredDeepDive = recentInspections.filter(r => {
    const num = r.inspectionNumber || `SI${r.id}`;
    const site = r.buildingName || '';
    if (filter.q && !(num + ' ' + site).toLowerCase().includes(filter.q.toLowerCase())) return false;
    if (Array.isArray(filter.building) && filter.building.length > 0) {
      const matchesBuilding = filter.building.some(bVal => {
        const bObj = allBuildingOptions.find(b => String(b.build_id || b.id) === String(bVal));
        const bNameTarget = bObj ? bObj.building_name : bVal;
        return String(site).toLowerCase().includes(String(bNameTarget).toLowerCase());
      });
      if (!matchesBuilding) return false;
    }
    if (Array.isArray(filter.floor) && filter.floor.length > 0) {
      if (!filter.floor.some(fl => String(r.floorLevel || '').toLowerCase().includes(fl.toLowerCase()))) return false;
    }
    if (Array.isArray(filter.status) && filter.status.length > 0) {
      const isClosed = r.status === 'CLOSED' || r.status === 'COMPLETED' || r.isCompleted;
      const currentStatus = isClosed ? 'CLOSED' : 'IN_PROGRESS';
      if (!filter.status.includes(currentStatus) && !filter.status.includes(r.status)) return false;
    }
    return true;
  });

  const weekGrowth = stats.lastWeek > 0 
    ? Math.round(((stats.thisWeek - stats.lastWeek) / stats.lastWeek) * 100) 
    : (stats.thisWeek > 0 ? 100 : 0);

  const currentUser = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  }, []);

  const siCtx = React.useMemo(() => getModuleUserContext("safety-inspection", currentUser), [currentUser]);
  const isObserver = siCtx.isObserver;
  const isReadOnly = isObserver;

  useEffect(() => {
    if (siCtx.isContractor) {
      navigate("/modules", { replace: true });
    }
  }, [siCtx.isContractor, navigate]);

  return (
    <div className="si-dashboard-container">
      {/* ── Hero ── */}
      <div className="dash-hero">
        <div className="dash-hero-l">
          <div className="dash-hero-icon"><Icons.eye /></div>
          <div>
            <h1>Safety Inspection Analytics</h1>
            <p>Track site compliance, 21-category inspection scores, and compliance metrics</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="mod-btn-outline" style={{ height: '36px', padding: '0 16px' }} onClick={() => navigate("/safety-inspection/list")}>View All List</button>
          {!isReadOnly && (
            <button className="mod-btn-primary" onClick={() => navigate("/safety-inspection/create")}>+ New Inspection</button>
          )}
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="dash-kpis">
        <StatCard 
          label="This Week" 
          value={stats.thisWeek || 0} 
          accent="#8B5CF6" 
          icon="eye" 
          sub="inspections done" 
          foot={<><TrendPill pct={weekGrowth} /> <span style={{marginLeft: 4, color:'var(--text-muted)'}}>vs last week</span></>} 
        />
        <StatCard 
          label="This Month" 
          value={stats.thisMonth || 0} 
          accent="#8B5CF6" 
          icon="calendar" 
          sub="month to date" 
        />

        <StatCard 
          label="Total Inspections" 
          value={stats.totalInspections || 0} 
          accent="#583C66" 
          valColor="#583C66" 
          icon="layers" 
          sub="all time recorded" 
        />

        <StatCard 
          label="Last Week" 
          value={stats.lastWeek || 0} 
          accent="#8A8F9F" 
          icon="clock" 
          sub="complete week total" 
        />
      </div>

      {/* ── Trend ── */}
      <div className="panel">
        <div className="panel-head">
          <span className="panel-title">Weekly Inspection Trend</span>
        </div>
        <div className="panel-body">
          <div className="vbars">
            {weeklyTrend.map((w, i) => {
              const h = Math.max((w.count / maxWeeklyCount) * 90, 8);
              const isCur = i === weeklyTrend.length - 1;
              return (
                <div key={i} className="vb">
                  <span className="vnum" style={{ color: isCur ? '#8B5CF6' : 'var(--text-muted)' }}>{w.count}</span>
                  <div className="vbar" style={{ height: `${h}px`, background: isCur ? '#8B5CF6' : '#C4B79A' }}></div>
                  <span className="vlbl">{w.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Deep Dive Table ── */}
      <div className="panel dash-tablecard">
        <div className="panel-head">
          <span className="panel-title">Recent Inspections</span>
        </div>
        <div className="dd-filters">
          <input className="df-input" style={{ flex: 1 }} placeholder="Search Reference or Building..." value={filter.q} onChange={e => setFilter({ ...filter, q: e.target.value })} />
          {(filter.building.length > 0 || filter.floor.length > 0 || filter.status.length > 0 || filter.q) && (
            <button
              type="button"
              className="mod-btn-outline"
              style={{ height: '30px', padding: '0 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
              onClick={() => setFilter({ q: '', status: [], building: [], floor: [] })}
            >
              <i className="ti ti-x"></i> Clear
            </button>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Building / Location</th>
                <th>Floor / Level</th>
                <th>Inspector</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
              <tr style={{ background: "var(--bg-card)" }}>
                <th></th>
                <th>
                  <TableMultiSelectFilter
                    options={allBuildingOptions.map(b => ({ label: b.building_name, value: String(b.build_id || b.id) }))}
                    selected={filter.building}
                    onChange={vals => setFilter(prev => ({ ...prev, building: vals, floor: [] }))}
                    placeholder="All"
                  />
                </th>
                <th>
                  <TableMultiSelectFilter
                    options={availableFloors.map(f => ({ label: f.floor_name, value: f.floor_name }))}
                    selected={filter.floor}
                    onChange={vals => setFilter(prev => ({ ...prev, floor: vals }))}
                    placeholder="All"
                  />
                </th>
                <th></th>
                <th>
                  <TableMultiSelectFilter
                    options={[
                      { label: "Closed", value: "CLOSED" },
                      { label: "In Progress", value: "IN_PROGRESS" }
                    ]}
                    selected={filter.status}
                    onChange={vals => setFilter(prev => ({ ...prev, status: vals }))}
                    placeholder="All"
                    align="right"
                  />
                </th>
                <th>
                  {(filter.building.length > 0 || filter.floor.length > 0 || filter.status.length > 0 || filter.q) && (
                    <button
                      type="button"
                      className="mod-btn-outline"
                      style={{ padding: "2px 8px", fontSize: "11px", height: "24px" }}
                      title="Clear filters"
                      onClick={() => setFilter({ q: '', status: [], building: [], floor: [] })}
                    >
                      Reset
                    </button>
                  )}
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    <i className="ti ti-loader ti-spin" style={{ marginRight: 8, color: '#0ea5e9' }}></i> Loading inspections...
                  </td>
                </tr>
              ) : filteredDeepDive.map(r => {
                const isClosed = r.status === 'CLOSED' || r.status === 'COMPLETED' || r.isCompleted;
                const scoreVal = r.score !== undefined ? r.score : 100;
                const inspector = Array.isArray(r.performedBy) && r.performedBy.length > 0 ? r.performedBy[0] : (r.modifiedByUserName || r.createdByUserName || "-");
                return (
                  <tr key={r.id} onClick={() => navigate(`/safety-inspection/${r.id}`)} style={{ cursor: 'pointer' }}>
                    <td><b>{r.inspectionNumber || `SI${r.id}`}</b></td>
                    <td>{r.buildingName || "Main Building"}</td>
                    <td>{r.floorLevel || "-"}</td>
                    <td>{inspector}</td>
                    <td>
                      <span className={`badge ${isClosed ? 'badge-green' : 'badge-orange'}`}>
                        {isClosed ? 'CLOSED' : 'IN_PROGRESS'}
                      </span>
                    </td>

                    <td>{r.inspectionDate || "-"}</td>
                  </tr>
                );
              })}
              {filteredDeepDive.length === 0 && <tr><td colSpan="6" style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No recent inspections recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
