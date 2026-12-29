import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import Modal from '../../components/Modal.jsx';
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatDateTime } from '../../utils/format.js';
import { fromLocalInput, toLocalInput } from '../../utils/dates.js';


function AssignmentModal({ courseId, assignment, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: assignment?.title || '',
    description: assignment?.description || '',
    dueDate: toLocalInput(assignment?.dueDate),
    passingMarks: String(assignment?.passingMarks ?? 50),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const title = form.title.trim();
    const marks = Number(form.passingMarks);
    if (title.length < 2 || title.length > 120) return setError('The title must be between 2 and 120 characters.');
    if (form.description.length > 5000) return setError('The description is too long (maximum 5000 characters).');
    if (form.passingMarks === '' || !Number.isFinite(marks) || marks < 0 || marks > 100) return setError('The passing mark must be a number from 0 to 100.');

    setBusy(true);
    try {
      const body = { title, description: form.description.trim(), dueDate: fromLocalInput(form.dueDate), passingMarks: marks };
      if (assignment) await api.put(`/instructor/assignments/${assignment._id}`, body);
      else await api.post(`/instructor/courses/${courseId}/assignments`, body);
      onSaved(assignment ? 'Assignment updated.' : 'Assignment created.');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal title={assignment ? 'Edit assignment' : 'New assignment'} onClose={onClose}>
      <form onSubmit={save} noValidate>
        {error && <Alert type="error">{error}</Alert>}
        <div className="field">
          <label htmlFor="as-title">Title</label>
          <input id="as-title" className="input" value={form.title} onChange={set('title')} maxLength={120} autoFocus placeholder="For example: Build a profile page" />
        </div>
        <div className="field">
          <label htmlFor="as-desc">Instructions</label>
          <textarea id="as-desc" className="input" rows={5} value={form.description} onChange={set('description')} placeholder="Tell students what to submit and how you will grade it." />
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="as-due">Deadline (optional)</label>
            <input id="as-due" className="input" type="datetime-local" value={form.dueDate} onChange={set('dueDate')} />
          </div>
          <div className="field">
            <label htmlFor="as-pass">Passing mark (0-100)</label>
            <input id="as-pass" className="input" type="number" min="0" max="100" value={form.passingMarks} onChange={set('passingMarks')} />
          </div>
        </div>
        <small className="muted">After the deadline students can no longer submit. Leave it empty for no deadline.</small>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner size={18} /> : assignment ? 'Save changes' : 'Create assignment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function InstructorAssignments() {
  usePageTitle('Assignments');
  const { courseId } = useOutletContext();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, assignments: [], error: '' });
  const [modal, setModal] = useState(null); // { assignment } (assignment = null when creating)

  const load = () =>
    api
      .get(`/instructor/courses/${courseId}/assignments`)
      .then((res) => setState({ loading: false, assignments: res.data.assignments, error: '' }))
      .catch((err) => setState({ loading: false, assignments: [], error: errorMessage(err) }));

  useEffect(() => {
    load();
   
  }, [courseId]);

  const remove = async (a) => {
    const text = a.submissionCount
      ? `Delete "${a.title}"? Its ${a.submissionCount} submission(s) and uploaded files are deleted too.`
      : `Delete "${a.title}"?`;
    if (!window.confirm(text)) return;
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
      <div className="page-head row between wrap">
        <div>
          <h2 style={{ fontSize: '1.4rem' }}>Assignments</h2>
          <p className="muted" style={{ margin: 0 }}>
            Students upload a file, you grade it. A mark at or above the passing mark counts toward the certificate.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ assignment: null })}>
          <Plus size={18} /> New assignment
        </button>
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.error && state.assignments.length === 0 && (
        <EmptyState icon={ClipboardList} title="No assignments yet" text="Create an assignment for your students to submit work." />
      )}

      <div className="stack">
        {state.assignments.map((a) => {
          const closed = a.dueDate && new Date(a.dueDate).getTime() < Date.now();
          return (
            <div className="card list-card" key={a._id}>
              <div className="grow">
                <div className="row wrap">
                  <h3 style={{ margin: 0 }}>{a.title}</h3>
                  {closed && <span className="badge badge-advanced">Closed</span>}
                  {a.pendingCount > 0 && <span className="badge badge-intermediate">{a.pendingCount} to grade</span>}
                </div>
                <div className="meta-row" style={{ border: 0, paddingTop: '0.5rem', flexWrap: 'wrap' }}>
                  <span>Passing mark: {a.passingMarks}/100</span>
                  <span>{a.dueDate ? `Due ${formatDateTime(a.dueDate)}` : 'No deadline'}</span>
                  <span>
                    {a.submissionCount} submitted · {a.gradedCount} graded
                  </span>
                </div>
              </div>
              <div className="row wrap">
                <Link className="btn btn-primary btn-sm" to={`/instructor/courses/${courseId}/assignments/${a._id}`}>
                  Review submissions
                </Link>
                <button className="btn btn-outline btn-sm" onClick={() => setModal({ assignment: a })}>
                  <Pencil size={16} /> Edit
                </button>
                <button className="btn btn-outline btn-danger btn-sm" onClick={() => remove(a)}>
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {modal && (
        <AssignmentModal
          courseId={courseId}
          assignment={modal.assignment}
          onClose={() => setModal(null)}
          onSaved={async (message) => {
            setModal(null);
            toast.success(message);
            await load();
          }}
        />
      )}
    </div>
  );
}