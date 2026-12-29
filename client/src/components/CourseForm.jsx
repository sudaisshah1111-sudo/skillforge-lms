import { useState } from 'react';
import { Thumb } from './CourseCard.jsx';
import { Alert, Spinner } from './Feedback.jsx';
import { errorMessage } from '../services/api.js';

const CATEGORIES = ['Programming', 'Design', 'Business', 'Data Science', 'Marketing', 'Language', 'Personal Development'];

// Used by "New course" and by the Settings tab
export default function CourseForm({ initial, submitLabel, onSubmit }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    category: initial?.category || '',
    level: initial?.level || 'beginner',
    thumbnail: initial?.thumbnail || '',
    sequentialUnlock: !!initial?.sequentialUnlock,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const values = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      level: form.level,
      thumbnail: form.thumbnail.trim(),
      sequentialUnlock: form.sequentialUnlock,
    };
    if (values.title.length < 3 || values.title.length > 120) return setError('The title must be between 3 and 120 characters.');
    if (values.description.length < 10) return setError('Write a description of at least 10 characters.');
    if (!values.category || values.category.length > 40) return setError('Choose or type a category (maximum 40 characters).');
    if (values.thumbnail && !/^https?:\/\//i.test(values.thumbnail)) {
      return setError('The thumbnail must be a web address starting with http:// or https://');
    }

    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form onSubmit={submit} noValidate>
      {error && <Alert type="error">{error}</Alert>}

      <div className="field">
        <label htmlFor="cf-title">Course title</label>
        <input id="cf-title" className="input" placeholder="For example: Web Development Fundamentals" value={form.title} onChange={set('title')} maxLength={120} />
      </div>

      <div className="field">
        <label htmlFor="cf-description">Description</label>
        <textarea id="cf-description" className="input" rows={5} placeholder="What will students learn? Who is it for?" value={form.description} onChange={set('description')} />
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="cf-category">Category</label>
          <input id="cf-category" className="input" list="cf-categories" placeholder="Choose or type" value={form.category} onChange={set('category')} maxLength={40} />
          <datalist id="cf-categories">
            {CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="cf-level">Level</label>
          <select id="cf-level" className="select" value={form.level} onChange={set('level')}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="cf-thumb">Thumbnail (web address of a picture)</label>
        <input id="cf-thumb" className="input" placeholder="https://picsum.photos/600/400" value={form.thumbnail} onChange={set('thumbnail')} />
        <div className="thumb-preview">
          <Thumb src={form.thumbnail.trim()} title={form.title || 'Course'} />
        </div>
        <small className="muted">Leave it empty to show a gradient instead.</small>
      </div>

      <label className="check-row">
        <input type="checkbox" checked={form.sequentialUnlock} onChange={(e) => setForm((f) => ({ ...f, sequentialUnlock: e.target.checked }))} />
        <span>
          <strong>Lock lessons in order</strong>
          <small>Students must complete each lesson before the next one opens. The server enforces this.</small>
        </span>
      </label>

      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? <Spinner size={18} /> : submitLabel}
        </button>
      </div>
    </form>
  );
}