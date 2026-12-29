import { useState } from 'react';
import api, { errorMessage } from '../services/api.js';
import Modal from './Modal.jsx';
import Markdown from './Markdown.jsx';
import { Alert, Spinner } from './Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { toEmbedUrl } from '../utils/media.js';


const VIDEO_OK = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|drive\.google\.com)\//i;


export default function LessonModal({ moduleId, lesson, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: lesson?.title || '',
    type: lesson?.type || 'text',
    content: lesson?.content || '',
    videoUrl: lesson?.videoUrl || '',
    fileUrl: lesson?.fileUrl || '',
  });
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const embed = form.type === 'video' ? toEmbedUrl(form.videoUrl.trim()) : null;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const body = {
      title: form.title.trim(),
      type: form.type,
      content: form.content.trim(),
      videoUrl: form.videoUrl.trim(),
      fileUrl: form.fileUrl.trim(),
    };
    if (!body.title || body.title.length > 120) return setError('The lesson title is required (up to 120 characters).');
    if (body.type === 'text' && !body.content) return setError('Write the lesson text (Markdown is supported).');
    if (body.type === 'video' && !VIDEO_OK.test(body.videoUrl)) return setError('The video link must be a YouTube or Google Drive address.');
    if (body.type === 'file' && !/^https?:\/\//i.test(body.fileUrl)) return setError('The file link must start with http:// or https://');

    setBusy(true);
    try {
      if (lesson) await api.put(`/instructor/lessons/${lesson._id}`, body);
      else await api.post(`/instructor/modules/${moduleId}/lessons`, body);
      toast.success(lesson ? 'Lesson saved.' : 'Lesson added.');
      await onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal title={lesson ? 'Edit lesson' : 'Add a lesson'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}

        <div className="field">
          <label htmlFor="lesson-title">Lesson title</label>
          <input id="lesson-title" className="input" maxLength={120} autoFocus value={form.title} onChange={set('title')} />
        </div>

        <div className="field">
          <label htmlFor="lesson-type">Lesson type</label>
          <select id="lesson-type" className="select" value={form.type} onChange={set('type')}>
            <option value="text">Reading (Markdown text)</option>
            <option value="video">Video (YouTube or Google Drive link)</option>
            <option value="file">Downloadable file (link)</option>
          </select>
        </div>

        {form.type === 'text' && (
          <div className="field">
            <div className="row between">
              <label htmlFor="lesson-content">Content (Markdown)</label>
              <div className="tabs">
                <button type="button" className={`tab${!preview ? ' active' : ''}`} onClick={() => setPreview(false)}>
                  Write
                </button>
                <button type="button" className={`tab${preview ? ' active' : ''}`} onClick={() => setPreview(true)}>
                  Preview
                </button>
              </div>
            </div>
            {preview ? (
              <div className="card" style={{ minHeight: 200 }}>
                {form.content.trim() ? <Markdown>{form.content}</Markdown> : <p className="muted">Nothing to preview yet.</p>}
              </div>
            ) : (
              <textarea id="lesson-content" className="input" rows={10} placeholder={'# Heading\n\nWrite your lesson here. Use **bold**, lists and `code`.'} value={form.content} onChange={set('content')} />
            )}
          </div>
        )}

        {form.type === 'video' && (
          <div className="field">
            <label htmlFor="lesson-video">Video link</label>
            <input id="lesson-video" className="input" placeholder="https://www.youtube.com/watch?v=..." value={form.videoUrl} onChange={set('videoUrl')} />
            {form.videoUrl.trim() && (embed ? <small style={{ color: 'var(--ok)' }}>Link recognised. The video will play inside the lesson page.</small> : <small className="muted">This link will not play inside the page. Use a YouTube or Google Drive link.</small>)}
          </div>
        )}

        {form.type === 'file' && (
          <div className="field">
            <label htmlFor="lesson-file">File link</label>
            <input id="lesson-file" className="input" placeholder="https://example.com/notes.pdf" value={form.fileUrl} onChange={set('fileUrl')} />
            <small className="muted">Students get a button that opens this link in a new tab.</small>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner size={18} /> : lesson ? 'Save lesson' : 'Add lesson'}
          </button>
        </div>
      </form>
    </Modal>
  );
}