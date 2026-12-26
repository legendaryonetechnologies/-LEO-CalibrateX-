import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ToastHost } from '@/components/ui/Primitives';
import { DashboardPage } from '@/pages/DashboardPage';
import { InstrumentsPage } from '@/pages/InstrumentsPage';
import { InstrumentDetailPage } from '@/pages/InstrumentDetailPage';
import { JobsPage } from '@/pages/JobsPage';
import { JobDetailPage } from '@/pages/JobDetailPage';
import { CalendarMatrixPage } from '@/pages/CalendarMatrixPage';
import { StandardsPage } from '@/pages/StandardsPage';
import { ReadingsPage } from '@/pages/ReadingsPage';
import { ReviewsPage } from '@/pages/ReviewsPage';
import { ReviewDetailPage } from '@/pages/ReviewDetailPage';
import { BillingPage } from '@/pages/BillingPage';
import { BillingDetailPage } from '@/pages/BillingDetailPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/instruments" element={<InstrumentsPage />} />
          <Route path="/instruments/:id" element={<InstrumentDetailPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />
          <Route path="/calendar" element={<CalendarMatrixPage />} />
          <Route path="/standards" element={<StandardsPage />} />
          <Route path="/standards/:id" element={<StandardsPage />} />
          <Route path="/readings" element={<ReadingsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/reviews/:id" element={<ReviewDetailPage />} />
          <Route path="/billing" element={<BillingPage />} />
          <Route path="/billing/:id" element={<BillingDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <ToastHost />
    </BrowserRouter>
  );
}

export default App;
