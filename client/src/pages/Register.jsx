import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, GraduationCap, Lock, Mail, PenTool, User } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, Spinner } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errorMessage } from '../services/api.js';
import usePageTitle from '../hooks/usePageTitle.js';

const STRENGTH_LABELS = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];


const strengthOf = (password) => {
  if (password.length < 6) return 0;
  let score = 1;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return score;
};

export default function Register() {
  usePageTitle('Create account');
  const { register } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    role: params.get('role') === 'instructor' ? 'instructor' : 'student',
  });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const strength = strengthOf(form.password);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('The two passwords do not match.');

    setBusy(true);
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      // The route guard now moves the new user to their dashboard
      if (form.role === 'instructor') toast.info(data.message);
      else toast.success('Account created. Welcome to SkillForge!');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join SkillForge in less than a minute."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}

        <div className="role-picker" role="radiogroup" aria-label="I want to">
          <button type="button" role="radio" aria-checked={form.role === 'student'} className={`role-option${form.role === 'student' ? ' selected' : ''}`} onClick={() => setForm((f) => ({ ...f, role: 'student' }))}>
            <GraduationCap size={22} />
            <strong>Learn</strong>
            <small>I am a student</small>
          </button>
          <button type="button" role="radio" aria-checked={form.role === 'instructor'} className={`role-option${form.role === 'instructor' ? ' selected' : ''}`} onClick={() => setForm((f) => ({ ...f, role: 'instructor' }))}>
            <PenTool size={22} />
            <strong>Teach</strong>
            <small>I am an instructor</small>
          </button>
        </div>
        {form.role === 'instructor' && <Alert type="info">Instructor accounts must be approved by an administrator before you can publish courses.</Alert>}

        <div className="field">
          <label htmlFor="name">Full name</label>
          <div className="input-wrap">
            <User size={18} className="field-icon" />
            <input id="name" className="input" placeholder="Your name" autoComplete="name" value={form.name} onChange={set('name')} />
          </div>
        </div>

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
              placeholder="At least 6 characters"
              autoComplete="new-password"
              value={form.password}
              onChange={set('password')}
            />
            <button type="button" className="input-action" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {form.password && (
            <div className="strength" aria-live="polite">
              <div className="strength-bars">
                {[1, 2, 3, 4].map((n) => (
                  <i key={n} className={strength >= n ? `on level-${strength}` : ''} />
                ))}
              </div>
              <small className="muted">{STRENGTH_LABELS[strength]}</small>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <div className="input-wrap">
            <Lock size={18} className="field-icon" />
            <input id="confirm" type={show ? 'text' : 'password'} className="input" placeholder="Repeat the password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </div>
        </div>

        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
          {busy ? <Spinner size={18} /> : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}