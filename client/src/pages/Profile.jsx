import { useState } from 'react';
import Avatar from '../components/Avatar.jsx';
import { Alert, Spinner } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { errorMessage } from '../services/api.js';
import usePageTitle from '../hooks/usePageTitle.js';

export default function Profile() {
  usePageTitle('Profile');
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, avatar: user.avatar || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const name = form.name.trim();
    const avatar = form.avatar.trim();
    if (name.length < 2 || name.length > 60) return setError('Name must be between 2 and 60 characters.');
    if (avatar && !/^https?:\/\//i.test(avatar)) return setError('The picture must be a web address starting with http:// or https://');
    setBusy(true);
    try {
      await updateProfile({ name, avatar });
      toast.success('Profile updated.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <div className="container section narrow">
      <div className="page-head">
        <h1>Your profile</h1>
        <p className="muted">Update how you appear to instructors and classmates.</p>
      </div>

      {user.role === 'instructor' && !user.isApproved && (
        <Alert type="info">Your instructor account is waiting for administrator approval. You can prepare courses, but you cannot publish them yet.</Alert>
      )}

      <form className="card profile-card" onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}
        <div className="row profile-head">
          <Avatar name={form.name || user.name} src={form.avatar.trim()} size={72} />
          <div>
            <strong>{user.email}</strong>
            <div>
              <span className="badge badge-role">{user.role}</span>
            </div>
          </div>
        </div>

        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </div>
        <div className="field">
          <label htmlFor="avatar">Profile picture (web address)</label>
          <input id="avatar" className="input" placeholder="https://example.com/me.png" value={form.avatar} onChange={(e) => setForm((f) => ({ ...f, avatar: e.target.value }))} />
          <small className="muted">Leave empty to show your initial instead.</small>
        </div>

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? <Spinner size={18} /> : 'Save changes'}
        </button>
      </form>
    </div>
  );
}