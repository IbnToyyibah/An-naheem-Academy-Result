import { Navigate, Route, Routes } from 'react-router-dom';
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
import Ebooks from './pages/admin/Ebooks.jsx';

export default function App() {
  return (
    <Routes>
      {/* ── Landing pages ── */}
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/admissions" element={<Admissions />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/student-passport" element={<StudentPassport />} />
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
          <Route path="/admin/download-results" element={<Results />} />
          <Route path="/admin/ebooks" element={<Ebooks />} />
          <Route path="/admin/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="student" />}>
        <Route element={<Layout role="student" />}>
          <Route path="/student/ebooks" element={<Ebooks studentView />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="parent" />}>
        <Route element={<Layout role="parent" />}>
          <Route path="/parent" element={<ParentDashboard />} />
          <Route path="/parent/profile" element={<ParentProfile />} />
          <Route path="/parent/result" element={<ParentResult />} />
          <Route path="/parent/ebooks" element={<Ebooks studentView />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
