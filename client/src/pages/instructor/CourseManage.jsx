import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowLeft, Eye, EyeOff, Rocket, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/Feedback.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { plural } from '../../utils/format.js';

const TABS = [
  ['content', 'Content'],
  ['settings', 'Settings'],
  ['quizzes', 'Quizzes'],
  ['assignments', 'Assignments'],
  ['students', 'Students'],
];

// The workspace of one course: header with the publish actions, tabs, and the current tab below
export default function CourseManage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, course: null, syllabus: [], error: '', code: 0 });
  const [busy, setBusy] = useState('');

  usePageTitle(state.course?.title || 'Course');

  // silent = refresh the data without showing the loading spinner (used after every change)
  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState((s) => ({ ...s, loading: true }));
      try {
        const res = await api.get(`/instructor/courses/${courseId}`);
        setState({ loading: false, course: res.data.course, syllabus: res.data.syllabus, error: '', code: 0 });
      } catch (err) {
        if (silent) toast.error(errorMessage(err));
        else setState({ loading: false, course: null, syllabus: [], error: errorMessage(err), code: err.response?.status || 0 });
      }
    },
    [courseId, toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  if (state.loading) return <PageLoader />;
  if (state.error) {
    const forbidden = state.code === 403;
    return (
      <EmptyState
        icon={Eye}
        title={forbidden ? 'This is not your course' : 'Course not found'}
        text={forbidden ? 'You can only manage courses that you created.' : state.error}
        action={
          <Link to="/instructor/courses" className="btn btn-primary btn-sm">
            Back to my courses
          </Link>
        }
      />
    );
  }

  const { course, syllabus } = state;
  const lessonCount = syllabus.reduce((n, m) => n + m.lessons.length, 0);
  const canPublish = user.isApproved && lessonCount > 0;

  const act = async (key, request, success) => {
    setBusy(key);
    try {
      await request();
      toast.success(success);
      await load(true);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };

  const publish = () =>
    act('publish', () => api.patch(`/instructor/courses/${courseId}/publish`), 'Course published. Students can now find it in the catalog.');
  const unpublish = () => act('unpublish', () => api.patch(`/instructor/courses/${courseId}/unpublish`), 'The course is a draft again.');
  const archive = () => {
    if (!window.confirm('Archive this course? It disappears from the catalog, but nothing is deleted.')) return;
    act('archive', () => api.patch(`/instructor/courses/${courseId}/archive`), 'Course archived.');
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${course.title}" for good?\n\nIts modules, lessons, quizzes, assignments and student progress will be deleted too.`)) return;
    setBusy('delete');
    try {
      await api.delete(`/instructor/courses/${courseId}`);
      toast.success('Course deleted.');
      navigate('/instructor/courses');
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy('');
    }
  };

  const publishHint = !user.isApproved
    ? 'Your instructor account must be approved by an administrator before you can publish.'
    : lessonCount === 0
      ? 'Add at least one lesson before publishing.'
      : '';

  return (
    <div>
      <Link to="/instructor/courses" className="back-link">
        <ArrowLeft size={16} /> My courses
      </Link>

      <div className="manage-head">
        <div>
          <h1>{course.title}</h1>
          <div className="row wrap">
            <StatusBadge status={course.status} />
            <span className="muted">
              {plural(syllabus.length, 'module')} · {plural(lessonCount, 'lesson')}
            </span>
          </div>
        </div>
        <div className="head-actions">
          {course.status === 'published' && (
            <Link className="btn btn-outline btn-sm" to={`/courses/${courseId}`}>
              <Eye size={16} /> View as student
            </Link>
          )}
          {course.status !== 'published' && (
            <button className="btn btn-primary btn-sm" onClick={publish} disabled={!!busy || !canPublish} title={publishHint}>
              {busy === 'publish' ? <Spinner size={16} /> : <Rocket size={16} />} Publish
            </button>
          )}
          {course.status === 'published' && (
            <button className="btn btn-outline btn-sm" onClick={unpublish} disabled={!!busy}>
              {busy === 'unpublish' ? <Spinner size={16} /> : <EyeOff size={16} />} Unpublish
            </button>
          )}
          {course.status === 'archived' && (
            <button className="btn btn-outline btn-sm" onClick={unpublish} disabled={!!busy}>
              <ArchiveRestore size={16} /> Move to draft
            </button>
          )}
          {course.status !== 'archived' && (
            <button className="btn btn-outline btn-sm" onClick={archive} disabled={!!busy}>
              <Archive size={16} /> Archive
            </button>
          )}
          <button className="btn btn-outline btn-danger btn-sm" onClick={remove} disabled={!!busy}>
            {busy === 'delete' ? <Spinner size={16} /> : <Trash2 size={16} />} Delete
          </button>
        </div>
      </div>

      {course.status !== 'published' && publishHint && <Alert type="info">{publishHint}</Alert>}
      {course.status === 'draft' && !publishHint && <Alert type="info">This course is a draft. Students cannot see it until you publish it.</Alert>}

      <nav className="subnav" aria-label="Course sections">
        {TABS.map(([key, label]) => (
          <NavLink key={key} to={`/instructor/courses/${courseId}/${key}`}>
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ course, syllabus, courseId, reload: () => load(true) }} />
    </div>
  );
}