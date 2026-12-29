import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, BookOpen, ExternalLink, EyeOff, RotateCcw, Rocket, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { capitalize } from '../../utils/format.js';

const tabClass = ({ isActive }) => `tab${isActive ? ' active' : ''}`;


export default function CourseEditorLayout() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); 
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');

  usePageTitle(data?.course ? `Manage: ${data.course.title}` : 'Manage course');

 
  const load = useCallback(async () => {
    try {
      const res = await api.get(`/instructor/courses/${courseId}`);
      setData(res.data);
      setStatus('ready');
    } catch (err) {
      const code = err.response?.status;
      setStatus(code === 404 || code === 403 || code === 400 ? 'missing' : 'error');
      setMessage(errorMessage(err));
    }
  }, [courseId]);

  useEffect(() => {
    setStatus('loading');
    setData(null);
    load();
  }, [load]);

  
  const act = async (name, request, okMessage) => {
    if (busy) return;
    setBusy(name);
    try {
      await request();
      toast.success(okMessage);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };

  if (status === 'loading') return <PageLoader />;
  if (status === 'missing') {
    return (
      <div className="container section">
        <EmptyState
          icon={BookOpen}
          title="Course not found"
          text="It does not exist, or it belongs to another instructor."
          action={
            <Link to="/instructor/courses" className="btn btn-primary btn-sm">
              Back to my courses
            </Link>
          }
        />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="container section">
        <Alert type="error">{message}</Alert>
      </div>
    );
  }

  const { course, syllabus } = data;
  const base = `/instructor/courses/${course._id}`;

  const publish = () => act('publish', () => api.patch(`${base.replace('/instructor/courses', '/instructor/courses')}/publish`), 'Course published. Students can now find it in the catalog.');
  const unpublish = () => {
    const text = course.status === 'published'
      ? 'Move this course back to draft? New students will no longer find it. Students already enrolled keep their access.'
      : 'Restore this course as a draft?';
    if (window.confirm(text)) act('unpublish', () => api.patch(`${base}/unpublish`), 'Course moved to draft.');
  };
  const archive = () => {
    if (window.confirm('Archive this course? It disappears from the catalog but nothing is deleted.')) {
      act('archive', () => api.patch(`${base}/archive`), 'Course archived.');
    }
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${course.title}" for good?\n\nIts lessons, quizzes, assignments and uploaded files are deleted too. This cannot be undone.`)) return;
    setBusy('delete');
    try {
      await api.delete(`/instructor${base.replace('/instructor', '')}`);
      toast.success('Course deleted.');
      navigate('/instructor/courses', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy('');
    }
  };

  return (
    <div className="container section">
      <Link to="/instructor/courses" className="link back-link">
        <ArrowLeft size={16} /> My courses
      </Link>

      <div className="editor-head">
        <div>
          <div className="row wrap">
            <h1>{course.title}</h1>
            <StatusBadge status={course.status} />
          </div>
          <p className="muted" style={{ margin: 0 }}>
            {course.category} · {capitalize(course.level)}
          </p>
        </div>

        <div className="row wrap">
          {course.status === 'draft' && (
            <button className="btn btn-primary" onClick={publish} disabled={!!busy}>
              {busy === 'publish' ? <Spinner size={18} /> : <Rocket size={16} />} Publish
            </button>
          )}
          {course.status === 'published' && (
            <>
              <Link className="btn btn-outline" to={`/courses/${course._id}`}>
                <ExternalLink size={16} /> View page
              </Link>
              <button className="btn btn-outline" onClick={unpublish} disabled={!!busy}>
                <EyeOff size={16} /> Move to draft
              </button>
            </>
          )}
          {course.status === 'archived' && (
            <button className="btn btn-outline" onClick={unpublish} disabled={!!busy}>
              <RotateCcw size={16} /> Restore as draft
            </button>
          )}
          {course.status !== 'archived' && (
            <button className="btn btn-outline" onClick={archive} disabled={!!busy}>
              <Archive size={16} /> Archive
            </button>
          )}
          <button className="btn btn-ghost danger-text" onClick={remove} disabled={!!busy}>
            {busy === 'delete' ? <Spinner size={16} /> : <Trash2 size={16} />} Delete
          </button>
        </div>
      </div>

      {!user.isApproved && course.status === 'draft' && (
        <Alert type="info">Your instructor account is not approved yet, so the Publish button will be refused until an administrator approves you.</Alert>
      )}

      <nav className="tabs editor-tabs" aria-label="Course sections">
        <NavLink to={base} end className={tabClass}>
          Content
        </NavLink>
        <NavLink to={`${base}/quizzes`} className={tabClass}>
          Quizzes
        </NavLink>
        <NavLink to={`${base}/assignments`} className={tabClass}>
          Assignments
        </NavLink>
        <NavLink to={`${base}/students`} className={tabClass}>
          Students
        </NavLink>
      </nav>

      <Outlet context={{ course, syllabus, courseId: course._id, reload: load }} />
    </div>
  );
}