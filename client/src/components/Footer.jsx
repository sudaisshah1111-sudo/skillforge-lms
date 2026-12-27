import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Logo />
          <p className="muted" style={{ marginTop: '.8rem', maxWidth: '26rem' }}>
            Learn at your own pace, prove your skills with timed quizzes and share certificates that anyone can verify.
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          <Link to="/courses">All courses</Link>
          <Link to="/verify">Verify a certificate</Link>
          <Link to="/register">Create an account</Link>
        </div>
        <div>
          <h4>Teach</h4>
          <Link to="/register?role=instructor">Become an instructor</Link>
          <Link to="/login">Instructor log in</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} SkillForge LMS</span>
        <span>Built for the IT-Simplera Full Stack Internship</span>
      </div>
    </footer>
  );
}