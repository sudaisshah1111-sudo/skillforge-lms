import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Download, Inbox, X } from 'lucide-react';
import api, { downloadFile, errorMessage } from '../../services/api.js';
import Modal from '../../components/Modal.jsx';
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatBytes, formatDateTime } from '../../utils/format.js';

const TABS = [
  ['all', 'All'],
  ['pending', 'Needs grading'],
  ['graded', 'Graded'],
];

function GradeModal({ submission, passingMarks, onClose, onSaved }) {
  const toast = useToast();
  const [marks, setMarks] = useState(submission.marks === null || submission.marks === undefined ? '' : String(submission.marks));
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const value = Number(marks);
    if (marks.trim() === '' || !Number.isFinite(value) || value < 0 || value > 100) return setError('Marks must be a number between 0 and 100.');
    if (feedback.length > 2000) return setError('The feedback is too long (maximum 2000 characters).');

    setBusy(true);
    try {
      const res = await api.patch(`/instructor/submissions/${submission._id}/grade`, { marks: value, feedback: feedback.trim() });
      toast.success(res.data.passed ? 'Graded: passed. The student was notified.' : 'Graded: below the passing mark. The student was notified.');
      await onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal title={`Grade: ${submission.student?.name || 'student'}`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}
        <p className="muted">
          File: <strong>{submission.originalName}</strong> · passing mark is {passingMarks}/100
        </p>
        <div className="field">
          <label htmlFor="g-marks">Marks (0 to 100)</label>
          <input id="g-marks" className="input" type="number" min="0" max="100" step="any" autoFocus value={marks} onChange={(e) => setMarks(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="g-feedback">Feedback for the student</label>
          <textarea id="g-feedback" className="input" rows={5} maxLength={2000} placeholder="What went well? What should be improved?" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          <small className="muted">{feedback.length}/2000</small>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner size={18} /> : submission.status === 'graded' ? 'Update grade' : 'Save grade'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Grading() {
  const { courseId } = useOutletContext();
  const { assignmentId } = useParams();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, assignment: null, submissions: [], passingMarks: 50, error: '' });
  const [tab, setTab] = useState('all');
  const [grading, setGrading] = useState(null);
  const [downloading, setDownloading] = useState('');
  const backPath = `/instructor/courses/${courseId}/assignments`;

  usePageTitle(state.assignment ? `Grade: ${state.assignment.title}` : 'Grading');

  const load = useCallback(async () => {
    try {
      const [subs, list] = await Promise.all([
        api.get(`/instructor/assignments/${assignmentId}/submissions`),
        api.get(`/instructor/courses/${courseId}/assignments`),
      ]);
      const assignment = list.data.assignments.find((a) => a._id === assignmentId) || null;
      setState({
        loading: false,
        assignment,
        submissions: subs.data.submissions,
        passingMarks: subs.data.passingMarks,
        error: assignment ? '' : 'This assignment was not found in this course.',
      });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: errorMessage(err) }));
    }
  }, [assignmentId, courseId]);

  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    load();
  }, [load]);

  const download = async (s) => {
    setDownloading(s._id);
    try {
      await downloadFile(`/instructor/submissions/${s._id}/file`, s.originalName);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDownloading('');
    }
  };

  if (state.loading) return <PageLoader />;
  if (!state.assignment) {
    return (
      <div>
        <Alert type="error">{state.error || 'Assignment not found.'}</Alert>
        <Link to={backPath} className="btn btn-primary btn-sm">
          Back to assignments
        </Link>
      </div>
    );
  }

  const { assignment, submissions, passingMarks } = state;
  const countOf = (key) => (key === 'all' ? submissions.length : submissions.filter((s) => (key === 'graded' ? s.status === 'graded' : s.status !== 'graded')).length);
  const shown = submissions.filter((s) => tab === 'all' || (tab === 'graded' ? s.status === 'graded' : s.status !== 'graded'));

  return (
    <div>
      <Link to={backPath} className="link back-link">
        <ArrowLeft size={16} /> Assignments
      </Link>
      <h2 style={{ marginBottom: '0.2rem' }}>{assignment.title}</h2>
      <p className="muted">
        Passing mark: {passingMarks}/100 · {assignment.dueDate ? `Due ${formatDateTime(assignment.dueDate)}` : 'No deadline'}
      </p>

      {state.error && <Alert type="error">{state.error}</Alert>}

      {submissions.length > 0 && (
        <div className="tabs" role="tablist" style={{ marginBottom: '1rem' }}>
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={`tab${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
              {label} ({countOf(key)})
            </button>
          ))}
        </div>
      )}

      {submissions.length === 0 ? (
        <EmptyState icon={Inbox} title="No submissions yet" text="When students upload their work, it appears here." />
      ) : shown.length === 0 ? (
        <EmptyState icon={Inbox} title="Nothing here" text="No submission matches this filter." />
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>File</th>
                  <th>Submitted</th>
                  <th>Result</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => {
                  const graded = s.status === 'graded';
                  const passed = graded && s.marks >= passingMarks;
                  return (
                    <tr key={s._id}>
                      <td>
                        <strong>{s.student?.name || 'Deleted student'}</strong>
                        <div className="muted">{s.student?.email}</div>
                      </td>
                      <td>
                        <button className="btn btn-outline btn-sm" onClick={() => download(s)} disabled={downloading === s._id}>
                          {downloading === s._id ? <Spinner size={15} /> : <Download size={15} />} {s.originalName}
                        </button>
                        <div className="muted">{formatBytes(s.size)}</div>
                      </td>
                      <td>{formatDateTime(s.submittedAt)}</td>
                      <td>
                        {graded ? (
                          <span className={`badge ${passed ? 'badge-beginner' : 'badge-advanced'}`} style={{ marginTop: 0 }}>
                            {passed ? <Check size={13} /> : <X size={13} />} {s.marks}/100
                          </span>
                        ) : (
                          <span className="badge badge-intermediate" style={{ marginTop: 0 }}>
                            Needs grading
                          </span>
                        )}
                      </td>
                      <td className="right">
                        <button className="btn btn-primary btn-sm" onClick={() => setGrading(s)}>
                          {graded ? 'Edit grade' : 'Grade'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {grading && <GradeModal submission={grading} passingMarks={passingMarks} onClose={() => setGrading(null)} onSaved={load} />}
    </div>
  );
}