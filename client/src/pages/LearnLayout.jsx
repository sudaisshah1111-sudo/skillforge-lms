import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { Award, BookOpenCheck, Check, ClipboardList, Download, FileText, Lock, Menu, Play, Timer } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import ProgressBar from '../components/ProgressBar.jsx';
import { Alert, EmptyState, PageLoader } from '../components/Feedback.jsx';

const TYPE_ICON = { text: FileText, video: Play, file: Download };

// /learn/:courseId opens the lesson the student should continue with
export function LearnHome() {
  const { courseId } = useParams();
  const { data } = useOutletContext();
  if (!data.resumeLessonId) {
    return <EmptyState icon={BookOpenCheck} title="No lessons yet" text="The instructor has not added any lessons to this course." />;
  }
  return <Navigate to={`/learn/${courseId}/lessons/${data.resumeLessonId}`} replace />;
}

// The frame around every learning page: course menu on the left, the current page on the right
export default function LearnLayout() {
  const { courseId } = useParams();
  const { pathname } = useLocation();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading, ready, forbidden, missing, error
  const [message, setMessage] = useState('');
  const [sideOpen, setSideOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/student/courses/${courseId}/learn`);
      setData(res.data);
      setStatus('ready');
    } catch (err) {
      const code = err.response?.status;
      setStatus(code === 403 ? 'forbidden' : code === 404 || code === 400 ? 'missing' : 'error');
      setMessage(errorMessage(err));
    }
  }, [courseId]);

  useEffect(() => {
    setStatus('loading');
    setData(null);
    load();
  }, [load]);

  // The mobile course menu closes after choosing a page
  useEffect(() => {
    setSideOpen(false);
  }, [pathname]);

  if (status === 'loading') return <PageLoader />;
  if (status === 'forbidden' || status === 'missing') {
    return (
      <div className="container section">
        <EmptyState
          icon={BookOpenCheck}
          title={status === 'forbidden' ? 'You are not enrolled in this course' : 'Course not found'}
          text={status === 'forbidden' ? 'Enroll first to open its lessons, quizzes and assignments.' : 'The link may be wrong.'}
          action={
            <Link to={status === 'forbidden' ? `/courses/${courseId}` : '/courses'} className="btn btn-primary btn-sm">
              {status === 'forbidden' ? 'Go to the course page' : 'Browse courses'}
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

  const { course, syllabus, progress } = data;
  const sectionClass = ({ isActive }) => `learn-link${isActive ? ' active' : ''}`;

  return (
    <div className="container learn-shell">
      <aside className={`learn-side${sideOpen ? ' open' : ''}`}>
        <Link to={`/courses/${courseId}`} className="learn-title">
          {course.title}
        </Link>
        <ProgressBar value={progress.percent} />
        <small className="muted">
          {progress.completed} of {progress.total} lessons · {progress.percent}%
        </small>

        {syllabus.map((mod) => (
          <div className="learn-module" key={mod._id}>
            <h4>{mod.title}</h4>
            {mod.lessons.map((lesson) => {
              const Icon = TYPE_ICON[lesson.type] || FileText;
              const inner = (
                <>
                  <span className={`dot${lesson.completed ? ' done' : ''}`}>
                    {lesson.completed ? <Check size={12} /> : lesson.locked ? <Lock size={10} /> : null}
                  </span>
                  <span className="grow">{lesson.title}</span>
                  <Icon size={14} />
                </>
              );
              return lesson.locked ? (
                <div key={lesson._id} className="learn-link locked" title="Complete the earlier lessons to unlock this one">
                  {inner}
                </div>
              ) : (
                <NavLink key={lesson._id} to={`/learn/${courseId}/lessons/${lesson._id}`} className={sectionClass}>
                  {inner}
                </NavLink>
              );
            })}
          </div>
        ))}

        <div className="learn-module">
          <h4>Practice and proof</h4>
          <NavLink to={`/learn/${courseId}/quizzes`} className={sectionClass}>
            <Timer size={16} /> <span className="grow">Quizzes</span>
          </NavLink>
          <NavLink to={`/learn/${courseId}/assignments`} className={sectionClass}>
            <ClipboardList size={16} /> <span className="grow">Assignments</span>
          </NavLink>
          <NavLink to={`/learn/${courseId}/certificate`} className={sectionClass}>
            <Award size={16} /> <span className="grow">Certificate</span>
          </NavLink>
        </div>
      </aside>

      <section className="learn-main">
        <button className="btn btn-outline btn-sm learn-toggle" onClick={() => setSideOpen((o) => !o)}>
          <Menu size={16} /> Course menu
        </button>
        <Outlet context={{ data, courseId, refresh: load }} />
      </section>
    </div>
  );
}