import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, ClipboardList, Download, FileUp, X } from 'lucide-react';
import api, { downloadFile, errorMessage } from '../services/api.js';
import { Alert, EmptyState, PageLoader, Spinner } from '../components/Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatBytes, formatDateTime } from '../utils/format.js';

const ALLOWED = ['pdf', 'zip', 'png', 'jpg', 'jpeg', 'gif', 'webp'];
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB, the same limit as the server

function AssignmentCard({ assignment: a, onChanged }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const sub = a.submission;
  const graded = sub?.status === 'graded';
  const canUpload = !a.isClosed && !graded;

  
  const pick = (e) => {
    const chosen = e.target.files[0];
    setError('');
    setFile(null);
    if (!chosen) return;
    const ext = chosen.name.split('.').pop().toLowerCase();
    if (!ALLOWED.includes(ext)) {
      setError('Only PDF, ZIP and image files (PNG, JPG, GIF, WEBP) are allowed.');
      e.target.value = '';
      return;
    }
    if (chosen.size > MAX_SIZE) {
      setError('This file is larger than 5 MB.');
      e.target.value = '';
      return;
    }
    setFile(chosen);
  };

  const upload = async () => {
    const form = new FormData();
    form.append('file', file);
    setBusy(true);
    setError('');
    try {
      await api.post(`/student/assignments/${a._id}/submit`, form);
      toast.success(sub ? 'Your file was replaced.' : 'Assignment submitted.');
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/student/submissions/${sub._id}/file`, sub.originalName);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="card assign-card">
      <div className="row between wrap">
        <h3 style={{ margin: 0 }}>{a.title}</h3>
        {graded ? (
          <span className={`badge ${sub.passed ? 'badge-beginner' : 'badge-advanced'}`}>
            {sub.passed ? <Check size={13} /> : <X size={13} />} {sub.passed ? 'Passed' : 'Not passed'}
          </span>
        ) : sub ? (
          <span className="badge badge-intermediate">Waiting for grading</span>
        ) : a.isClosed ? (
          <span className="badge badge-advanced">Closed</span>
        ) : (
          <span className="badge badge-role">Not submitted</span>
        )}
      </div>
      {a.description && <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{a.description}</p>}
      <div className="meta-row" style={{ border: 0, paddingTop: 0, flexWrap: 'wrap' }}>
        <span>Passing mark: {a.passingMarks}/100</span>
        <span>{a.dueDate ? `Due: ${formatDateTime(a.dueDate)}` : 'No deadline'}</span>
      </div>

      {sub && (
        <div className="sub-box">
          <div className="row between wrap">
            <div>
              <strong>{sub.originalName}</strong>
              <div className="muted">
                {formatBytes(sub.size)} · submitted {formatDateTime(sub.submittedAt)}
              </div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={download} disabled={downloading}>
              {downloading ? <Spinner size={16} /> : <Download size={16} />} Download my file
            </button>
          </div>
          {graded && (
            <div className="grade-box">
              <div className="grade-score">
                {sub.marks}
                <small>/100</small>
              </div>
              <div>
                <strong>Instructor feedback</strong>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{sub.feedback || 'No written feedback.'}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {canUpload ? (
        <div style={{ marginTop: '1rem' }}>
          {error && <Alert type="error">{error}</Alert>}
          <div className="upload-row">
            <input
              ref={inputRef}
              className="input"
              type="file"
              accept=".pdf,.zip,.png,.jpg,.jpeg,.gif,.webp"
              onChange={pick}
              aria-label={sub ? 'Choose a new file' : 'Choose a file'}
            />
            <button className="btn btn-primary" onClick={upload} disabled={!file || busy}>
              {busy ? <Spinner size={18} /> : <FileUp size={18} />} {sub ? 'Replace file' : 'Submit'}
            </button>
          </div>
          <small className="muted">PDF, ZIP or image, up to 5 MB.{sub ? ' You can replace your file until it is graded.' : ''}</small>
        </div>
      ) : (
        <p className="muted" style={{ margin: '1rem 0 0' }}>
          {graded ? 'This submission was graded and can no longer be changed.' : 'The deadline has passed, so new submissions are closed.'}
        </p>
      )}
    </div>
  );
}

export default function Assignments() {
  usePageTitle('Assignments');
  const { courseId } = useOutletContext();
  const [state, setState] = useState({ loading: true, assignments: [], error: '' });

  const load = () =>
    api
      .get(`/student/courses/${courseId}/assignments`)
      .then((res) => setState({ loading: false, assignments: res.data.assignments, error: '' }))
      .catch((err) => setState({ loading: false, assignments: [], error: errorMessage(err) }));

  useEffect(() => {
    load();
    
  }, [courseId]);

  if (state.loading) return <PageLoader />;

  return (
    <div>
      <div className="page-head">
        <h1 style={{ fontSize: '1.8rem' }}>Assignments</h1>
        <p className="muted">Upload your work. Your instructor will grade it and leave feedback here.</p>
      </div>
      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.error && state.assignments.length === 0 && (
        <EmptyState icon={ClipboardList} title="No assignments in this course" text="The instructor has not added an assignment yet." />
      )}
      <div className="stack">
        {state.assignments.map((a) => (
          <AssignmentCard key={a._id} assignment={a} onChanged={load} />
        ))}
      </div>
    </div>
  );
}