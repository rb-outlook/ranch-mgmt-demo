import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { ThemeProvider } from './lib/ThemeContext';
import { Layout } from './components/Layout';
import { LoginPage } from './components/LoginPage';
import { HandDashboard } from './components/HandDashboard';
import { InventoryPage } from './components/InventoryPage';
import { ManagerDashboard } from './components/ManagerDashboard';
import { IssueDetailView } from './components/IssueDetailView';
import { InspectionFlow } from './components/InspectionFlow';
import { InspectionDetail } from './components/InspectionDetail';
import { IssueReport } from './components/IssueReport';
import { IssueBoard } from './components/IssueBoard';
import { StationHistory } from './components/StationHistory';
import { ComplianceReport } from './components/ComplianceReport';
import { AlertsPage } from './components/AlertsPage';
import { FreezeEventPage } from './components/FreezeEventPage';
import { OwnerDashboard } from './components/OwnerDashboard';
import { MaintenanceAnalytics } from './components/MaintenanceAnalytics';
import { WeeklyReportView } from './components/WeeklyReportView';
import { seedDemoData } from './lib/seed';
import { startSyncService } from './lib/syncService';
import { InstallPrompt } from './components/InstallPrompt';

function AppContent() {
  const { user, profile, loading } = useAuth();

  useEffect(() => {
    // Start the offline-photo sync service once on app mount. Wires online-event
    // listeners, kicks an initial drain attempt, and polls lightly for backoff.
    startSyncService();
  }, []);

  useEffect(() => {
    if (profile?.id) {
      seedDemoData(profile.id);
    }
  }, [profile]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ranch-dark text-ranch-field">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-ranch-field"></div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={!profile ? <LoginPage /> : <Navigate to="/" />} />
      
      <Route element={profile ? <Layout /> : <Navigate to="/login" />}>
        <Route path="/" element={
          profile?.role === 'manager' ? <ManagerDashboard /> : <HandDashboard />
        } />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/inspect/:stationId" element={<InspectionFlow />} />
        <Route path="/inspection/:id" element={<InspectionDetail />} />
        <Route path="/issue-detail" element={<IssueDetailView />} />
        <Route path="/report-issue" element={<IssueReport />} />
        <Route path="/issues" element={<IssueBoard />} />
        <Route path="/station/:id" element={<StationHistory />} />
        <Route path="/compliance" element={<ComplianceReport />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/freeze-event" element={<FreezeEventPage />} />
        <Route path="/owner-summary" element={<OwnerDashboard />} />
        <Route path="/analytics" element={<MaintenanceAnalytics />} />
        <Route path="/weekly-report" element={<WeeklyReportView />} />
      </Route>

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

function AppShell() {
  return (
    <>
      <AppContent />
      <InstallPrompt />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
