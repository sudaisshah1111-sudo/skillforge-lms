import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Award, BookOpenCheck, ChevronDown, Download, FileText, Layers, Play, Timer, Users } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import Avatar from '../components/Avatar.jsx';
import { Thumb } from '../components/CourseCard.jsx';
import { Alert, EmptyState, PageLoader, Spinner } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { capitalize, plural } from '../utils/format.js';

const LESSON_ICON = { text: FileText, video: Play, file: Download };
const LESSON_LABEL = { text: 'Reading', video: 'Video', file: 'Download' };

export default function CourseDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState({});

  usePageTitle(data?.course?.title);


  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .get(`/courses/${id}`)
      .then((res) => {
        if (cancelled) return;
        setData(res.data);
        const first = res.data.syllabus[0];
        setOpen(first ? { [first._id]: true } : {});
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.status === 404 || err.response?.status === 400 ? 'not-found' : errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, user?.id]);

  const enroll = async () => {
    if (!user) {
      toast.info('Please log in to enroll in this course.');
      navigate('/login', { state: { from: location } });
      return;
    }
    setBusy(true);
    try {
      await api.post(`/student/courses/${id}/enroll`);
      setData((d) => ({ ...d, isEnrolled: true, studentCount: d.studentCount + 1 }));
      toast.success('You are enrolled. Happy learning!');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const unenroll = async () => {
    if (!window.confirm('Leave this course? Your progress in it will be deleted.')) return;
    setBusy(true);
    try {
      await api.delete(`/student/courses/${id}/enroll`);
      setData((d) => ({ ...d, isEnrolled: false, studentCount: Math.max(0, d.studentCount - 1) }));
      toast.info('You left the course.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoader />;
  if (error === 'not-found') {
    return (
      <div className="container section">
        <EmptyState
          icon={BookOpenCheck}
          title="Course not found"
          text="It may have been unpublished or the link is wrong."
          action={
            <Link to="/courses" className="btn btn-primary btn-sm">
              Browse courses
            </Link>
          }
        />
      </div>
    );
  }
  if (error) {
    return (
      <div className="container section">
        <Alert type="error">{error}</Alert>
      </div>
    );
  }

  const { course, syllabus, lessonCount, studentCount, isEnrolled } = data;
  const isStudent = user?.role === 'student';

  return (
    <>
      <section className="details-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/courses">Courses</Link> / <Link to={`/courses?category=${encodeURIComponent(course.category)}`}>{course.category}</Link>
          </nav>
          <h1>{course.title}</h1>
          <p className="muted details-lead">{course.description}</p>
          <div className="row wrap">
            <span className={`badge badge-${course.level}`}>{capitalize(course.level)}</span>
            <span className="chip">{course.category}</span>
            <span className="row muted">
              <Avatar name={course.instructor?.name} src={course.instructor?.avatar} size={26} />
              {course.instructor?.name}
            </span>
          </div>
        </div>
      </section>

      <div className="container details-layout">
        <div>
          <h2>Course content</h2>
          <p className="muted">
            {plural(syllabus.length, 'module')} · {plural(lessonCount, 'lesson')}
          </p>

          {syllabus.length === 0 && <p className="muted">The instructor has not added modules yet.</p>}
          {syllabus.map((mod) => (
            <div key={mod._id} className={`module${open[mod._id] ? ' open' : ''}`}>
              <button className="module-head" onClick={() => setOpen((o) => ({ ...o, [mod._id]: !o[mod._id] }))} aria-expanded={!!open[mod._id]}>
                <span className="grow">{mod.title}</span>
                <small className="muted">{plural(mod.lessons.length, 'lesson')}</small>
                <ChevronDown size={18} className="chev" />
              </button>
              {open[mod._id] &&
                mod.lessons.map((lesson) => {
                  const Icon = LESSON_ICON[lesson.type] || FileText;
                  return (
                    <div className="lesson-row" key={lesson._id}>
                      <Icon size={16} />
                      <span className="grow">{lesson.title}</span>
                      <small>{LESSON_LABEL[lesson.type]}</small>
                    </div>
                  );
                })}
            </div>
          ))}

          <h2 style={{ marginTop: '2.2rem' }}>Your instructor</h2>
          <div className="card row instructor-card">
            <Avatar name={course.instructor?.name} src={course.instructor?.avatar} size={56} />
            <div>
              <strong>{course.instructor?.name}</strong>
              <p className="muted" style={{ margin: 0 }}>
                Instructor at SkillForge
              </p>
            </div>
          </div>
        </div>

        <aside className="card sticky-card">
          <div className="thumb details-thumb">
            <Thumb src={course.thumbnail} title={course.title} />
          </div>

          {isEnrolled ? (
            <>
              <Alert type="success">You are enrolled in this course.</Alert>
              <Link className="btn btn-primary btn-lg btn-block" to={`/learn/${course._id}`}>
                <Play size={18} /> Continue learning
              </Link>
              <button className="btn btn-ghost btn-block" onClick={unenroll} disabled={busy}>
                {busy ? <Spinner size={16} /> : 'Leave course'}
              </button>
            </>
          ) : !user || isStudent ? (
            <button className="btn btn-primary btn-lg btn-block" onClick={enroll} disabled={busy}>
              {busy ? <Spinner size={18} /> : 'Enroll now'}
            </button>
          ) : (
            <Alert type="info">You are signed in as {user.role}. Use a student account to enroll in courses.</Alert>
          )}

          <ul className="stat-list">
            <li>
              <Layers size={17} /> {plural(lessonCount, 'lesson')}
            </li>
            <li>
              <Users size={17} /> {plural(studentCount, 'student')} enrolled
            </li>
            <li>
              <Timer size={17} /> Self-paced, resume any time
            </li>
            <li>
              <Award size={17} /> Verifiable certificate on completion
            </li>
          </ul>
        </aside>
      </div>
    </>
  );
}