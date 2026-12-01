import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Layout from "../components/adminlayout/Layout";

import PortalSelection from "../pages/PortalSelection/PortalSelection";
import ModuleSelection from "../pages/ModuleSelection/ModuleSelection";

import Login from "../pages/Auth/Login/Login";
import Otp from "../pages/Auth/OTP/OTP";
import ForgotPassword from "../pages/Auth/ForgotPassword/ForgotPassword";

import Dashboard from "../pages/Dashboard/Dashboard";
import Departments from "../pages/Departments/Departments";
import Contractors from "../pages/Contractors/Contractors";
import Employees from "../pages/Employees/Employees";
import Buildings from "../pages/Buildings/Buildings";
import Floors from "../pages/Floors/Floors";
import Zones from "../pages/Zones/Zones";
import Rooms from "../pages/Rooms/Rooms";
import MechanicalWorks from "../pages/MechanicalWorks/MechanicalWorks";
import ElectricalWorks from "../pages/ElectricalWorks/ElectricalWorks";
import NewRequest from "../pages/Request/NewRequest/NewRequest";
import Reports from "../pages/Reports/Reports";
import Activity from "../pages/Settings/Activity/Activity";
import SafetyPrecaution from "../pages/Settings/SafetyPrecaution/SafetyPrecaution";
import ZoneRoomSeeder from "../pages/Settings/ZoneRoomSeeder";
import LogsReports from "../pages/LogsReports/LogsReports";
import LogHistory from "../pages/LogHistroy/LogHistroy";
import ExecutiveDashboard from "../pages/ExecutiveDashboard/ExecutiveDashboard";

// ── Incident Management module ──
import IMDashboard from "../modules/incident-management/pages/IMDashboard";
import IMList from "../modules/incident-management/pages/IMList";
import IMCreate from "../modules/incident-management/pages/IMCreate";
import IMDetails from "../modules/incident-management/pages/IMDetails";
import IMInvestigation from "../modules/incident-management/pages/IMInvestigation";
import IMReports from "../modules/incident-management/pages/IMReports";
import IMNotificationGroups from "../modules/incident-management/pages/IMNotificationGroups";

// ── Safety Observations module ──
import SODashboard from "../modules/safety-observations/pages/SODashboard";
import SOList from "../modules/safety-observations/pages/SOList";
import SOCreate from "../modules/safety-observations/pages/SOCreate";
import SODetails from "../modules/safety-observations/pages/SODetails";
import SOCorrectiveActions from "../modules/safety-observations/pages/SOCorrectiveActions";
import SOReports from "../modules/safety-observations/pages/SOReports";

// ── Safety Inspection module ──
import SIDashboard from "../modules/safety-inspection/pages/SIDashboard";
import SIList from "../modules/safety-inspection/pages/SIList";
import SICreate from "../modules/safety-inspection/pages/SICreate";
import SIView from "../modules/safety-inspection/pages/SIView";

// ── Spot Checks module ──
import SCDashboard from "../modules/spot-checks/pages/SCDashboard";
import SCList from "../modules/spot-checks/pages/SCList";
import SCCreate from "../modules/spot-checks/pages/SCCreate";
import SCView from "../modules/spot-checks/pages/SCView";


import ProtectedRoute from "../components/common/ProtectedRoute";
import PublicRoute from "../components/common/PublicRoute";
import ListRequest from "../pages/Request/ListRequest/ListRequest";
import PolygonEditor from "../pages/PolygonEditor/PolygonEditor";
import PublicRecordView from "../pages/PublicView/PublicRecordView";

function AppRoutes() {
  return (
    <BrowserRouter basename="/development/m3south">
      <Routes>

        {/* Public Routes - restricted if user has valid token */}
        <Route path="/" element={<PortalSelection />} />
        <Route path="/modules" element={<ProtectedRoute><ModuleSelection /></ProtectedRoute>} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/otp" element={<PublicRoute><Otp /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
        <Route path="/readonly/:module/:id" element={<PublicRecordView />} />
        <Route path="/public/view/:module/:id" element={<PublicRecordView />} />
        <Route path='/polygons' element={<PolygonEditor />} />

        {/* Protected Layout */}

        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route
            path="/executive-dashboard"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1"]}>
                <ExecutiveDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/departments"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Departments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contractors"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Contractors />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Employees />
              </ProtectedRoute>
            }
          />
          <Route
            path="/location/buildings"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Buildings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/location/floors"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Floors />
              </ProtectedRoute>
            }
          />
          <Route
            path="/location/zones"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Zones />
              </ProtectedRoute>
            }
          />
          <Route
            path="/location/rooms"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Rooms />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mechanical-works"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department1", "department1", "Operator1", "operator1", "COMM", "comm", "C&Q", "c&q"]}>
                <MechanicalWorks />
              </ProtectedRoute>
            }
          />
          <Route
            path="/electrical-works"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department1", "department1", "Operator1", "operator1", "COMM", "comm", "C&Q", "c&q"]}>
                <ElectricalWorks />
              </ProtectedRoute>
            }
          />
          <Route
            path="/new-request"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Subcontractor", "Department", "Department1"]}>
                <NewRequest />
              </ProtectedRoute>
            }
          />
          <Route
            path="/list-request"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Subcontractor", "Department", "Department1", "Observer"]}>
                <ListRequest />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Subcontractor", "subcontractor", "Observer", "observer"]}>
                <Reports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/activity"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <Activity />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/safety/precaution"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <SafetyPrecaution />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/seed-zones-rooms"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <ZoneRoomSeeder />
              </ProtectedRoute>
            }
          />
          <Route
            path="/logs-reports"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <LogsReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/log-history"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Operator1", "operator1", "ConM", "conm", "COMM", "comm", "C&Q", "c&q"]}>
                <LogHistory />
              </ProtectedRoute>
            }
          />

          {/* ── Incident Management Routes ── */}
          <Route path="/incident-management/dashboard" element={<IMDashboard />} />
          <Route path="/incident-management/list" element={<IMList />} />
          <Route
            path="/incident-management/create"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor"]}>
                <IMCreate />
              </ProtectedRoute>
            }
          />
          <Route path="/incident-management/details/:id" element={<IMDetails />} />
          <Route path="/incident-management/investigation/:id" element={<IMInvestigation />} />
          <Route
            path="/incident-management/notification-groups"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <IMNotificationGroups />
              </ProtectedRoute>
            }
          />

          {/* ── Safety Observations Routes ── */}
          <Route path="/safety-observations/dashboard" element={<SODashboard />} />
          <Route path="/safety-observations/list" element={<SOList />} />
          <Route
            path="/safety-observations/create"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor"]}>
                <SOCreate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/safety-observations/edit/:id"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor"]}>
                <SOCreate />
              </ProtectedRoute>
            }
          />
          <Route path="/safety-observations/details/:id" element={<SODetails />} />
          <Route path="/safety-observations/corrective-actions" element={<SOCorrectiveActions />} />
          <Route path="/safety-observations/reports" element={<SOReports />} />

          {/* ── Safety Inspection Routes ── */}
          <Route
            path="/safety-inspection/dashboard"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Observer", "observer"]}>
                <SIDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/safety-inspection/list"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Observer", "observer"]}>
                <SIList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/safety-inspection/create"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety"]}>
                <SICreate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/safety-inspection/edit/:id"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety"]}>
                <SICreate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/safety-inspection/:id"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Observer", "observer"]}>
                <SIView />
              </ProtectedRoute>
            }
          />

          {/* ── Spot Checks Routes ── */}
          <Route
            path="/spot-checks/dashboard"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor", "Observer", "observer"]}>
                <SCDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/spot-checks/list"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor", "Observer", "observer"]}>
                <SCList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/spot-checks/create"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety"]}>
                <SCCreate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/spot-checks/:id"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor", "Observer", "observer"]}>
                <SCView />
              </ProtectedRoute>
            }
          />
          <Route
            path="/spot-checks/details/:id"
            element={
              <ProtectedRoute allowedRoles={["Admin", "admin", "SuperAdmin", "superadmin", "Department", "department", "Department1", "department1", "Operator", "operator", "Site_HSE", "site_hse", "HSE", "hse", "Safety", "safety", "Contractor", "contractor", "Subcontractor", "subcontractor", "Observer", "observer"]}>
                <SCView />
              </ProtectedRoute>
            }
          />

        </Route>

        {/* <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
        </Route> */}

      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
// cache bust
