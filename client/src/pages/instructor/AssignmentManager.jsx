import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ClipboardList, Pencil, Plus, Trash2, Users } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import Modal from '../../components/Modal.jsx';
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatDateTime } from '../../utils/format.js';


const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function AssignmentModal({ courseId, assignment, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: assignment?.title || '',
    description: assignment?.description || '',
    dueDate: toLocalInput(assignment?.dueDate),
    passingMarks: String(assignment?.passingMarks ?? 50),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const title = form.title.trim();
    const marks = Number(form.passingMarks);
    if (title.length < 2 || title.length > 120) return setError('The title must be between 2 and 120 characters.');
    if (form.description.length > 5000) return setError('The description is too long (maximum 5000 characters).');
    if (!Number.isFinite(marks) || marks < 0 || marks > 100) return setError('The passing mark must be between 0 and 100.');
    if (form.dueDate && Number.isNaN(new Date(form.dueDate).getTime())) return setError('That deadline is not a valid date.');

    const body = {
      title,
      description: form.description.trim(),
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : '',
      passingMarks: marks,
    };
    setBusy(true);
    try {
      if (assignment) await api.put(`/instructor/assignments/${assignment._id}`, body);
      else await api.post(`/instructor/courses/${courseId}/assignments`, body);
      toast.success(assignment ? 'Assignment saved.' : 'Assignment created.');
      await onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal title={assignment ? 'Edit assignment' : 'New assignment'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {error && <Alert type="error">{error}</Alert>}
        <div className="field">
          <label htmlFor="as-title">Title</label>
          <input id="as-title" className="input" maxLength={120} autoFocus value={form.title} onChange={set('title')} />
        </div>
        <div className="field">
          <label htmlFor="as-desc">Instructions for students</label>
          <textarea id="as-desc" className="input" rows={5} placeholder="Explain what to build or write, and what to upload." value={form.description} onChange={set('description')} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="as-due">Deadline (optional)</label>
            <input id="as-due" className="input" type="datetime-local" value={form.dueDate} onChange={set('dueDate')} />
            <small className="muted">After this time, uploads are refused.</small>
          </div>
          <div className="field">
            <label htmlFor="as-pass">Passing mark (0 to 100)</label>
            <input id="as-pass" className="input" type="number" min="0" max="100" value={form.passingMarks} onChange={set('passingMarks')} />
            <small className="muted">Needed for the certificate.</small>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner size={18} /> : assignment ? 'Save assignment' : 'Create assignment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AssignmentManager() {
  usePageTitle('Assignments');
  const { courseId } = useOutletContext();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, assignments: [], error: '' });
  const [modal, setModal] = useState(null); // { assignment }
  const base = `/instructor/courses/${courseId}/assignments`;

  const load = useCallback(
    () =>
      api
        .get(`/instructor/courses/${courseId}/assignments`)
        .then((res) => setState({ loading: false, assignments: res.data.assignments, error: '' }))
        .catch((err) => setState({ loading: false, assignments: [], error: errorMessage(err) })),
    [courseId]
  );

  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    load();
  }, [load]);

  const remove = async (a) => {
    if (!window.confirm(`Delete the assignment "${a.title}"? All its submissions and uploaded files are deleted too.`)) return;
    try {
      await api.delete(`/instructor/assignments/${a._id}`);
      toast.success('Assignment deleted.');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (state.loading) return <PageLoader />;

  return (
    <div>
      <div className="row between wrap" style={{ marginBottom: '1rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Assignments</h2>
          <p className="muted" style={{ margin: 0 }}>Students upload a PDF, ZIP or image. You grade it from 0 to 100.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ assignment: null })}>
          <Plus size={18} /> New assignment
        </button>
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.error && state.assignments.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title="No assignments yet"
          text="Create one and students can upload their work."
          action={
            <button className="btn btn-primary btn-sm" onClick={() => setModal({ assignment: null })}>
              Create an assignment
            </button>
          }
        />
      )}

      <div className="stack">
        {state.assignments.map((a) => {
          const closed = a.dueDate && new Date(a.dueDate).getTime() < Date.now();
          return (
            <div className="card" key={a._id}>
              <div className="row between wrap">
                <div className="row wrap">
                  <h3 style={{ margin: 0 }}>{a.title}</h3>
                  {closed && <span className="badge badge-advanced" style={{ marginTop: 0 }}>Closed</span>}
                  {a.pendingCount > 0 && (
                    <span className="badge badge-intermediate" style={{ marginTop: 0 }}>
                      {a.pendingCount} to grade
                    </span>
                  )}
                </div>
                <div className="row wrap">
                  <Link className="btn btn-primary btn-sm" to={`${base}/${a._id}`}>
                    <Users size={15} /> Submissions ({a.submissionCount})
                  </Link>
                  <button className="btn btn-outline btn-sm" onClick={() => setModal({ assignment: a })}>
                    <Pencil size={15} /> Edit
                  </button>
                  <button className="btn btn-ghost btn-sm danger-text" onClick={() => remove(a)}>
                    <Trash2 size={15} /> Delete
                  </button>
                </div>
              </div>
              {a.description && <p className="muted clamp-2" style={{ margin: '0.6rem 0 0' }}>{a.description}</p>}
              <div className="meta-row" style={{ border: 0, paddingTop: '0.7rem', flexWrap: 'wrap' }}>
                <span>Passing mark: {a.passingMarks}/100</span>
                <span>{a.dueDate ? `Due: ${formatDateTime(a.dueDate)}` : 'No deadline'}</span>
                <span>
                  {a.submissionCount} submitted · {a.gradedCount} graded
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {modal && <AssignmentModal courseId={courseId} assignment={modal.assignment} onClose={() => setModal(null)} onSaved={load} />}
    </div>
  );
}