import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { Alert, Spinner } from '../components/Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import api, { errorMessage } from '../services/api.js';
import usePageTitle from '../hooks/usePageTitle.js';

export default function ResetPassword() {
  usePageTitle('Reset password');
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      await api.post(`/auth/reset-password/${token}`, { password: form.password });
      toast.success('Password updated. You can now log in.');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick something you have not used before."
      footer={<Link to="/forgot-password">Request a new link</Link>}
    >
      <form onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}
        <div className="field">
          <label htmlFor="password">New password</label>
          <div className="input-wrap">
            <Lock size={18} className="field-icon" />
            <input id="password" type="password" className="input" placeholder="At least 6 characters" autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm new password</label>
          <div className="input-wrap">
            <Lock size={18} className="field-icon" />
            <input id="confirm" type="password" className="input" placeholder="Repeat the password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} />
          </div>
        </div>
        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
          {busy ? <Spinner size={18} /> : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}