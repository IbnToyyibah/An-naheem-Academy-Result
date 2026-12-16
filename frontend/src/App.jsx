import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/landing/Home.jsx';
import About from './pages/landing/About.jsx';
import Admissions from './pages/landing/Admissions.jsx';
import Contact from './pages/landing/Contact.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import Students from './pages/admin/Students.jsx';
import Results from './pages/admin/Results.jsx';
import Settings from './pages/admin/Settings.jsx';
import ParentDashboard from './pages/parent/ParentDashboard.jsx';
import ParentProfile from './pages/parent/ParentProfile.jsx';
import ParentResult from './pages/parent/ParentResult.jsx';
import StudentPassport from './pages/StudentPassport.jsx';
import Payments from './pages/admin/Payments.jsx';
import ResultPayment from './pages/ResultPayment.jsx';
import ResultAccess from './pages/ResultAccess.jsx';
import EPortal from './pages/landing/EPortal.jsx';
import Ebooks from './pages/student/Ebooks.jsx';
import AdminEbooks from './pages/admin/Ebooks.jsx';
import ResultDownloads from './pages/admin/ResultDownloads.jsx';

export default function App() {
  const location = useLocation();
  const bismillahAudioRef = useRef(null);

  useEffect(() => {
    if (location.pathname !== '/') return undefined;
    if (!bismillahAudioRef.current) {
      bismillahAudioRef.current = new Audio('/bismillah-ir-rahman-ir-rahim.flac');
      bismillahAudioRef.current.preload = 'auto';
    }
    const audio = bismillahAudioRef.current;

    const playOnPageClick = () => {
      audio.play().catch((error) => {
        if (error?.name !== 'AbortError') {
          console.warn('Bismillah audio could not play after a page click.', error);
        }
      });
    };

    document.addEventListener('click', playOnPageClick, { once: true });
    return () => document.removeEventListener('click', playOnPageClick);
  }, [location.pathname]);

  return (
    <Routes>
      {/* ── Landing pages ── */}
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/admissions" element={<Admissions />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/eportal" element={<EPortal />} />
      <Route path="/student-passport" element={<StudentPassport />} />
      <Route path="/pay-result" element={<ResultPayment />} />
      <Route path="/result-access" element={<ResultAccess />} />
      <Route path="/login" element={<Navigate to="/parent-login" replace />} />
      <Route path="/admin-login" element={<Login role="admin" />} />
      <Route path="/admin/login" element={<Navigate to="/admin-login" replace />} />
      <Route path="/parent-login" element={<Login role="parent" />} />
      <Route path="/parent/login" element={<Navigate to="/parent-login" replace />} />
      <Route path="/student-login" element={<Login role="student" />} />

      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<Layout role="admin" />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/students" element={<Students />} />
          <Route path="/admin/results" element={<Results />} />
          <Route path="/admin/download-results" element={<ResultDownloads />} />
          <Route path="/admin/ebooks" element={<AdminEbooks />} />
          <Route path="/admin/settings" element={<Settings />} />
          <Route path="/admin/payments" element={<Payments />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="parent" />}>
        <Route element={<Layout role="parent" />}>
          <Route path="/parent" element={<ParentDashboard />} />
          <Route path="/parent/profile" element={<ParentProfile />} />
          <Route path="/parent/result" element={<ParentResult />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="student" />}>
        <Route element={<Layout role="student" />}>
          <Route path="/student/ebooks" element={<Ebooks />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
