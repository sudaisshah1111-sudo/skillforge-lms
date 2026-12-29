import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import { Thumb } from './CourseCard.jsx';
import { Alert, Spinner } from './Feedback.jsx';

const EMPTY = { title: '', description: '', category: '', level: 'beginner', thumbnail: '', sequentialUnlock: false };

const fromCourse = (course) =>
  course
    ? {
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        thumbnail: course.thumbnail || '',
        sequentialUnlock: !!course.sequentialUnlock,
      }
    : EMPTY;


export default function CourseDetailsForm({ initial, onSubmit, submitLabel = 'Save' }) {
  const [form, setForm] = useState(() => fromCourse(initial));
  const [categories, setCategories] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

 
  useEffect(() => {
    setForm(fromCourse(initial));
  }, [initial?._id, initial?.updatedAt]); 

  
  useEffect(() => {
    api
      .get('/courses/categories')
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => {});
  }, []);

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
    if (values.description.length < 10) return setError('Please write a description of at least 10 characters.');
    if (!values.category || values.category.length > 40) return setError('Please enter a category (up to 40 characters).');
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
        <label htmlFor="course-title">Course title</label>
        <input id="course-title" className="input" maxLength={120} placeholder="e.g. Web Development Fundamentals" value={form.title} onChange={set('title')} />
      </div>

      <div className="field">
        <label htmlFor="course-desc">Description</label>
        <textarea id="course-desc" className="input" rows={4} placeholder="What will students learn?" value={form.description} onChange={set('description')} />
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="course-cat">Category</label>
          <input id="course-cat" className="input" list="category-options" maxLength={40} placeholder="e.g. Programming" value={form.category} onChange={set('category')} />
          <datalist id="category-options">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="course-level">Level</label>
          <select id="course-level" className="select" value={form.level} onChange={set('level')}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="course-thumb">Thumbnail (web address of a picture, optional)</label>
        <input id="course-thumb" className="input" placeholder="https://picsum.photos/seed/mycourse/600/400" value={form.thumbnail} onChange={set('thumbnail')} />
        <div className="thumb-preview">
          <Thumb key={form.thumbnail} src={form.thumbnail.trim()} title="Thumbnail preview" />
        </div>
      </div>

      <label className="checkbox-row" style={{ marginBottom: '1.2rem' }}>
        <input type="checkbox" checked={form.sequentialUnlock} onChange={(e) => setForm((f) => ({ ...f, sequentialUnlock: e.target.checked }))} />
        <span>
          <strong>Unlock lessons one by one</strong>
          <small className="muted" style={{ display: 'block' }}>
            Students must finish each lesson before the next one opens. The server enforces this.
          </small>
        </span>
      </label>

      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? <Spinner size={18} /> : <Save size={18} />} {submitLabel}
      </button>
    </form>
  );
}