import { Navigate, Route, Routes } from 'react-router-dom';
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
import MyCourses from './pages/MyCourses.jsx';
import LearnLayout, { LearnHome } from './pages/LearnLayout.jsx';
import LessonView from './pages/LessonView.jsx';
import QuizList from './pages/QuizList.jsx';
import QuizAttempt from './pages/QuizAttempt.jsx';
import Assignments from './pages/Assignments.jsx';
import CourseCertificate from './pages/CourseCertificate.jsx';
import MyCertificates from './pages/MyCertificates.jsx';
import InstructorLayout from './pages/instructor/InstructorLayout.jsx';
import InstructorDashboard from './pages/instructor/InstructorDashboard.jsx';
import InstructorCourses from './pages/instructor/InstructorCourses.jsx';
import CourseCreate from './pages/instructor/CourseCreate.jsx';
import CourseManage from './pages/instructor/CourseManage.jsx';
import ContentBuilder from './pages/instructor/ContentBuilder.jsx';
import CourseSettings from './pages/instructor/CourseSettings.jsx';
import InstructorQuizzes from './pages/instructor/InstructorQuizzes.jsx';
import QuizBuilder from './pages/instructor/QuizBuilder.jsx';
import InstructorAssignments from './pages/instructor/InstructorAssignments.jsx';
import Grading from './pages/instructor/Grading.jsx';
import CourseStudents from './pages/instructor/CourseStudents.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import NotFound from './pages/NotFound.jsx';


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

        {/* Student pages */}
        <Route path="my-courses" element={<ProtectedRoute roles={['student']}><MyCourses /></ProtectedRoute>} />
        <Route path="certificates" element={<ProtectedRoute roles={['student']}><MyCertificates /></ProtectedRoute>} />
        <Route path="learn/:courseId" element={<ProtectedRoute roles={['student']}><LearnLayout /></ProtectedRoute>}>
          <Route index element={<LearnHome />} />
          <Route path="lessons/:lessonId" element={<LessonView />} />
          <Route path="quizzes" element={<QuizList />} />
          <Route path="assignments" element={<Assignments />} />
          <Route path="certificate" element={<CourseCertificate />} />
        </Route>
        <Route path="learn/:courseId/attempts/:attemptId" element={<ProtectedRoute roles={['student']}><QuizAttempt /></ProtectedRoute>} />

        {/* Instructor pages */}
        <Route path="instructor" element={<ProtectedRoute roles={['instructor']}><InstructorLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<InstructorDashboard />} />
          <Route path="courses" element={<InstructorCourses />} />
          <Route path="courses/new" element={<CourseCreate />} />
          <Route path="courses/:courseId" element={<CourseManage />}>
            <Route index element={<Navigate to="content" replace />} />
            <Route path="content" element={<ContentBuilder />} />
            <Route path="settings" element={<CourseSettings />} />
            <Route path="quizzes" element={<InstructorQuizzes />} />
            <Route path="assignments" element={<InstructorAssignments />} />
            <Route path="students" element={<CourseStudents />} />
          </Route>
          <Route path="courses/:courseId/quizzes/new" element={<QuizBuilder />} />
          <Route path="courses/:courseId/quizzes/:quizId" element={<QuizBuilder />} />
          <Route path="courses/:courseId/assignments/:assignmentId" element={<Grading />} />
        </Route>

        {/* Admin (built in Phase 13) */}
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