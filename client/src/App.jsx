import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { GuestOnly, ProtectedRoute } from './components/RouteGuards.jsx';
import Home from './pages/Home.jsx';
import Catalog from './pages/Catalog.jsx';
import CourseDetails from './pages/CourseDetails.jsx';
import Verify from './pages/Verify.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Profile from './pages/Profile.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import NotFound from './pages/NotFound.jsx';

// The links inside server emails and notifications use these exact paths
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public pages */}
        <Route index element={<Home />} />
        <Route path="courses" element={<Catalog />} />
        <Route path="courses/:id" element={<CourseDetails />} />
        <Route path="verify" element={<Verify />} />
        <Route path="verify/:certificateId" element={<Verify />} />

        {/* Only for visitors who are not logged in */}
        <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
        <Route path="reset-password/:token" element={<ResetPassword />} />

        {/* Any logged-in user */}
        <Route path="profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />

        {/* Student pages (built in Phase 11) */}
        <Route
          path="my-courses"
          element={
            <ProtectedRoute roles={['student']}>
              <ComingSoon title="My learning" phase="Phase 11" text="Your enrolled courses with progress bars will appear here." />
            </ProtectedRoute>
          }
        />
        <Route
          path="learn/:courseId"
          element={
            <ProtectedRoute roles={['student']}>
              <ComingSoon title="Lesson player" phase="Phase 11" text="Lessons, quizzes and assignments open here." />
            </ProtectedRoute>
          }
        />
        <Route
          path="certificates"
          element={
            <ProtectedRoute roles={['student']}>
              <ComingSoon title="My certificates" phase="Phase 11" text="Download your PDF certificates here." />
            </ProtectedRoute>
          }
        />

        {/* Instructor and admin (built in Phases 12 and 13) */}
        <Route
          path="instructor/dashboard"
          element={
            <ProtectedRoute roles={['instructor']}>
              <ComingSoon title="Instructor dashboard" phase="Phase 12" text="Course builder, grading and statistics will appear here." />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <ComingSoon title="Admin panel" phase="Phase 13" text="Users, courses, approvals and certificates will be managed here." />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}