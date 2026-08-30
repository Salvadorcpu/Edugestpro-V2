import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PlatformAuthProvider } from './context/PlatformAuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PlatformProtectedRoute from './components/PlatformProtectedRoute';
import Layout from './components/Layout';
import InstallPrompt from './components/InstallPrompt';
import LoginPage from './pages/LoginPage';
import PlatformLoginPage from './pages/PlatformLoginPage';
import PlatformDashboard from './pages/PlatformDashboard';
import PublicAdmissionPage from './pages/PublicAdmissionPage';
import DashboardPage from './pages/DashboardPage';
import AdmissionsPage from './pages/AdmissionsPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import TimetablePage from './pages/TimetablePage';
import AuditPage from './pages/AuditPage';
import InventoryPage from './pages/InventoryPage';
import TeachersPage from './pages/TeachersPage';
import ParentsPage from './pages/ParentsPage';
import FinancePage from './pages/FinancePage';
import PayrollPage from './pages/PayrollPage';
import PromotionPage from './pages/PromotionPage';
import SettingsPage from './pages/SettingsPage';
import ClassesPage from './pages/ClassesPage';
import StudentsPage from './pages/StudentsPage';
import GradesPage from './pages/GradesPage';
import AttendancePage from './pages/AttendancePage';
import ChildrenPage from './pages/ChildrenPage';
import AccountPage from './pages/AccountPage';
import BulletinPage from './pages/BulletinPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PlatformAuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/ecole/:slug" element={<LoginPage />} />
            <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />
            <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
            <Route path="/admission/:slug" element={<PublicAdmissionPage />} />
            <Route path="/platform/login" element={<PlatformLoginPage />} />

            <Route element={<PlatformProtectedRoute />}>
              <Route path="/platform" element={<PlatformDashboard />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/admissions" element={<AdmissionsPage />} />
                <Route path="/announcements" element={<AnnouncementsPage />} />
                <Route path="/timetable" element={<TimetablePage />} />
                <Route path="/audit" element={<AuditPage />} />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/teachers" element={<TeachersPage />} />
                <Route path="/parents" element={<ParentsPage />} />
                <Route path="/finance" element={<FinancePage />} />
                <Route path="/payroll" element={<PayrollPage />} />
                <Route path="/promotion" element={<PromotionPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/classes" element={<ClassesPage />} />
                <Route path="/students" element={<StudentsPage />} />
                <Route path="/grades" element={<GradesPage />} />
                <Route path="/attendance" element={<AttendancePage />} />
                <Route path="/children" element={<ChildrenPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/bulletin/:studentId" element={<BulletinPage />} />
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </PlatformAuthProvider>
      </AuthProvider>
      <InstallPrompt />
    </BrowserRouter>
  );
}
