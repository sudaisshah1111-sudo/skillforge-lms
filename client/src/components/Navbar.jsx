import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Award, BookOpen, ChevronDown, LayoutDashboard, LogOut, Menu, Moon, Sun, User, X } from 'lucide-react';
import Logo from './Logo.jsx';
import Avatar from './Avatar.jsx';
import NotificationBell from './NotificationBell.jsx';
import { homePathFor, useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const DASHBOARD_LABEL = { student: 'My learning', instructor: 'Instructor dashboard', admin: 'Admin panel' };
const SHORT_LABEL = { student: 'My learning', instructor: 'Dashboard', admin: 'Admin' };

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef(null);

  // Close the menus when the page changes
  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  // Close the user menu when clicking anywhere outside of it
  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;
  const links = (
    <>
      <NavLink to="/" end className={navClass}>
        Home
      </NavLink>
      <NavLink to="/courses" end className={navClass}>
        Courses
      </NavLink>
      {user && (
        <NavLink to={homePathFor(user.role)} className={navClass}>
          {SHORT_LABEL[user.role]}
        </NavLink>
      )}
      {user?.role === 'instructor' && (
        <NavLink to="/instructor/courses" className={navClass}>
          My courses
        </NavLink>
      )}
      <NavLink to="/verify" className={navClass}>
        Verify certificate
      </NavLink>
    </>
  );

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Logo />
        <nav className="nav-links">{links}</nav>

        <div className="nav-actions">
          <button className="icon-btn" onClick={toggleTheme} aria-label="Switch between dark and light mode">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user && <NotificationBell />}

          {user ? (
            <div className="user-menu" ref={menuRef}>
              <button className="user-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>
                <Avatar name={user.name} src={user.avatar} size={32} />
                <span className="user-name">{user.name.split(' ')[0]}</span>
                <ChevronDown size={16} />
              </button>
              {menuOpen && (
                <div className="dropdown">
                  <div className="dropdown-head">
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                    <span className="badge badge-role">{user.role}</span>
                  </div>
                  <Link className="dropdown-item" to={homePathFor(user.role)}>
                    <LayoutDashboard size={16} /> {DASHBOARD_LABEL[user.role]}
                  </Link>
                  {user.role === 'instructor' && (
                    <Link className="dropdown-item" to="/instructor/courses">
                      <BookOpen size={16} /> My courses
                    </Link>
                  )}
                  {user.role === 'student' && (
                    <Link className="dropdown-item" to="/certificates">
                      <Award size={16} /> My certificates
                    </Link>
                  )}
                  <Link className="dropdown-item" to="/profile">
                    <User size={16} /> Profile
                  </Link>
                  <div className="dropdown-sep" />
                  <button className="dropdown-item danger" onClick={handleLogout}>
                    <LogOut size={16} /> Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons">
              <Link className="btn btn-ghost btn-sm" to="/login">
                Log in
              </Link>
              <Link className="btn btn-primary btn-sm" to="/register">
                Sign up
              </Link>
            </div>
          )}

          <button className="icon-btn menu-toggle" onClick={() => setMobileOpen((o) => !o)} aria-label="Open menu">
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-panel container">
          {links}
          {!user && (
            <div className="row">
              <Link className="btn btn-outline btn-sm grow" to="/login">
                Log in
              </Link>
              <Link className="btn btn-primary btn-sm grow" to="/register">
                Sign up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}