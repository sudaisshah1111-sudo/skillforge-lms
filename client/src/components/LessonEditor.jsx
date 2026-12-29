import { useState } from 'react';
import { Download, FileText, Play } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import Modal from './Modal.jsx';
import Markdown from './Markdown.jsx';
import { Alert, Spinner } from './Feedback.jsx';
import { toEmbedUrl } from '../utils/media.js';

// The same address rule the server uses for video lessons
const VIDEO_RULE = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|drive\.google\.com)\//i;

const TYPES = [
  ['text', 'Reading', FileText],
  ['video', 'Video', Play],
  ['file', 'File', Download],
];

// Add a new lesson (lesson = null) or edit an existing one
export default function LessonEditor({ moduleId, lesson, onClose, onSaved }) {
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

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const title = form.title.trim();
    if (!title) return setError('Give the lesson a title.');
    if (title.length > 120) return setError('The title is too long (maximum 120 characters).');
    if (form.type === 'text' && !form.content.trim()) return setError('A reading lesson needs some text.');
    if (form.type === 'video' && !VIDEO_RULE.test(form.videoUrl.trim())) {
      return setError('The video link must be a YouTube or Google Drive address.');
    }
    if (form.type === 'file' && !/^https?:\/\//i.test(form.fileUrl.trim())) {
      return setError('The file link must start with http:// or https://');
    }

    setBusy(true);
    try {
      const body = {
        title,
        type: form.type,
        content: form.content,
        videoUrl: form.videoUrl.trim(),
        fileUrl: form.fileUrl.trim(),
      };
      if (lesson) await api.put(`/instructor/lessons/${lesson._id}`, body);
      else await api.post(`/instructor/modules/${moduleId}/lessons`, body);
      onSaved(lesson ? 'Lesson updated.' : 'Lesson added.');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal title={lesson ? 'Edit lesson' : 'Add a lesson'} onClose={onClose} wide>
      <form onSubmit={save} noValidate>
        {error && <Alert type="error">{error}</Alert>}

        <div className="field">
          <label htmlFor="le-title">Lesson title</label>
          <input id="le-title" className="input" value={form.title} onChange={set('title')} maxLength={120} placeholder="For example: Variables and data types" autoFocus />
        </div>

        <div className="field">
          <label>Lesson type</label>
          <div className="seg">
            {TYPES.map(([value, label, Icon]) => (
              <button key={value} type="button" className={form.type === value ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, type: value }))}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </div>

        {form.type === 'text' && (
          <div className="field">
            <div className="row between">
              <label htmlFor="le-content">Content (Markdown)</label>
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
              <div className="md-preview">
                <Markdown>{form.content || '*Nothing to preview yet.*'}</Markdown>
              </div>
            ) : (
              <textarea
                id="le-content"
                className="input"
                rows={10}
                value={form.content}
                onChange={set('content')}
                placeholder={'# A heading\n\nWrite your lesson here. **Bold**, lists and `code` work.'}
              />
            )}
            <small className="muted">Headings use #, lists use - and code uses backticks.</small>
          </div>
        )}

        {form.type === 'video' && (
          <div className="field">
            <label htmlFor="le-video">Video link (YouTube or Google Drive)</label>
            <input id="le-video" className="input" placeholder="https://www.youtube.com/watch?v=..." value={form.videoUrl} onChange={set('videoUrl')} />
            {form.videoUrl.trim() &&
              (embed ? (
                <div className="video-frame" style={{ marginTop: '0.7rem' }}>
                  <iframe src={embed} title="Video preview" loading="lazy" allowFullScreen />
                </div>
              ) : (
                <small className="muted">This link cannot be embedded. Students will see it as a plain link.</small>
              ))}
          </div>
        )}

        {form.type === 'file' && (
          <div className="field">
            <label htmlFor="le-file">File link</label>
            <input id="le-file" className="input" placeholder="https://example.com/handout.pdf" value={form.fileUrl} onChange={set('fileUrl')} />
            <small className="muted">Students get a button that opens this address, so it must be a public link.</small>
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