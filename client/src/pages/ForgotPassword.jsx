import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, Spinner } from '../components/Feedback.jsx';
import api, { errorMessage } from '../services/api.js';
import usePageTitle from '../hooks/usePageTitle.js';

export default function ForgotPassword() {
  usePageTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    setBusy(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setDone(res.data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we will send you a reset link."
      footer={<Link to="/login">Back to log in</Link>}
    >
      {done ? (
        <Alert type="success">{done} The link works for 30 minutes.</Alert>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <Alert type="error">{error}</Alert>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <div className="input-wrap">
              <Mail size={18} className="field-icon" />
              <input id="email" type="email" className="input" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
            {busy ? <Spinner size={18} /> : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}