import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { KeepAlive } from '@/components/layout/KeepAlive';

// Each page loads on first visit, so the first paint ships only the shell.
const HomePage = lazy(() => import('@/pages/HomePage'));
const AskPage = lazy(() => import('@/pages/AskPage'));
const SourcesPage = lazy(() => import('@/pages/SourcesPage'));
const ApiStudioPage = lazy(() => import('@/pages/ApiStudioPage'));
const DatasetDetailPage = lazy(() => import('@/pages/DatasetDetailPage'));
const WorkbenchPage = lazy(() => import('@/pages/WorkbenchPage'));
const QueryBuilderPage = lazy(() => import('@/pages/QueryBuilderPage'));
const MetricsPage = lazy(() => import('@/pages/MetricsPage'));
const ChartsPage = lazy(() => import('@/pages/ChartsPage'));
const ChartDetailPage = lazy(() => import('@/pages/ChartDetailPage'));
const DashboardsPage = lazy(() => import('@/pages/DashboardsPage'));
const GenerateDashboardPage = lazy(() => import('@/pages/GenerateDashboardPage'));
const DashboardDetailPage = lazy(() => import('@/pages/DashboardDetailPage'));
const DashboardLayoutPage = lazy(() => import('@/pages/DashboardLayoutPage'));
const ReportsPage = lazy(() => import('@/pages/ReportsPage'));
const AlertsPage = lazy(() => import('@/pages/AlertsPage'));
const JobsPage = lazy(() => import('@/pages/JobsPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const QualityPage = lazy(() => import('@/pages/QualityPage'));
const ActivityPage = lazy(() => import('@/pages/ActivityPage'));
const MemoryPage = lazy(() => import('@/pages/MemoryPage'));
const GuidePage = lazy(() => import('@/pages/GuidePage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const ConsentPage = lazy(() => import('@/features/oauth/ConsentPage'));

// Pages that hold unsaved work stay mounted while you visit other tabs (see KeepAlive).
const KEPT = {
  '/ask': <AskPage />, '/sources': <SourcesPage />, '/workbench': <WorkbenchPage />, '/builder': <QueryBuilderPage />,
};

export default function App() {
  return (
    <AppShell>
      <KeepAlive pages={KEPT} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/oauth/consent" element={<ConsentPage />} />
        <Route path="/ask" element={null} />
        <Route path="/sources" element={null} />
        <Route path="/sources/studio" element={<ApiStudioPage />} />
        <Route path="/datasets" element={<Navigate to="/sources" replace />} />
        <Route path="/datasets/:id" element={<DatasetDetailPage />} />
        <Route path="/workbench" element={null} />
        <Route path="/builder" element={null} />
        <Route path="/metrics" element={<MetricsPage />} />
        <Route path="/charts" element={<ChartsPage />} />
        <Route path="/charts/new" element={<ChartDetailPage />} />
        <Route path="/charts/:id" element={<ChartDetailPage />} />
        <Route path="/dashboards" element={<DashboardsPage />} />
        <Route path="/dashboards/generate" element={<GenerateDashboardPage />} />
        <Route path="/dashboards/:id" element={<DashboardDetailPage />} />
        <Route path="/dashboards/:id/layout" element={<DashboardLayoutPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/quality" element={<QualityPage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/memory" element={<MemoryPage />} />
        <Route path="/guide" element={<GuidePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
