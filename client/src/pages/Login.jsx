import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, Spinner } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errorMessage } from '../services/api.js';
import usePageTitle from '../hooks/usePageTitle.js';


const DEMOS = [
  { label: 'Student', email: 'student@skillforge.com', password: 'Student@123' },
  { label: 'Instructor', email: 'instructor@skillforge.com', password: 'Instructor@123' },
  { label: 'Admin', email: 'admin@skillforge.com', password: 'Admin@12345' },
];

export default function Login() {
  usePageTitle('Log in');
  const { login } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) return setError('Please enter your email and password.');
    setBusy(true);
    try {
      const user = await login(form.email.trim(), form.password);
      // The route guard now moves the visitor to the right page
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue learning."
      footer={
        <>
          New to SkillForge? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}

        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-wrap">
            <Mail size={18} className="field-icon" />
            <input id="email" type="email" className="input" placeholder="you@example.com" autoComplete="email" value={form.email} onChange={set('email')} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="input-wrap">
            <Lock size={18} className="field-icon" />
            <input
              id="password"
              type={show ? 'text' : 'password'}
              className="input"
              placeholder="Your password"
              autoComplete="current-password"
              value={form.password}
              onChange={set('password')}
            />
            <button type="button" className="input-action" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="right" style={{ marginBottom: '1rem' }}>
          <Link to="/forgot-password" className="link">
            Forgot password?
          </Link>
        </div>

        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
          {busy ? <Spinner size={18} /> : 'Log in'}
        </button>
      </form>

      <div className="demo-box">
        <small className="muted">Try a demo account (after running the seed script)</small>
        <div className="row wrap">
          {DEMOS.map((d) => (
            <button key={d.label} type="button" className="btn btn-outline btn-sm" onClick={() => setForm({ email: d.email, password: d.password })}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}