import { NavLink, Outlet } from 'react-router-dom';
import { Alert } from '../../components/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';


export default function InstructorLayout() {
  const { user } = useAuth();
  return (
    <div className="container section instructor-shell">
      {!user.isApproved && (
        <Alert type="info">
          Your instructor account is waiting for administrator approval. You can create and edit courses now, but you cannot publish them until you are approved.
        </Alert>
      )}
      <nav className="subnav" aria-label="Instructor navigation">
        <NavLink to="/instructor/dashboard">Dashboard</NavLink>
        <NavLink to="/instructor/courses">My courses</NavLink>
      </nav>
      <Outlet />
    </div>
  );
}