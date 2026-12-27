import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpenCheck } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import { Thumb } from '../components/CourseCard.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import Avatar from '../components/Avatar.jsx';
import { Alert, EmptyState, PageLoader } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { plural } from '../utils/format.js';

const TABS = [
  ['all', 'All'],
  ['progress', 'In progress'],
  ['done', 'Completed'],
];

export default function MyCourses() {
  usePageTitle('My learning');
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, courses: [], error: '' });
  const [tab, setTab] = useState('all');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/student/my-courses')
      .then((res) => {
        if (!cancelled) setState({ loading: false, courses: res.data.courses, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, courses: [], error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading) return <PageLoader />;

  const { courses } = state;
  const finished = courses.filter((c) => c.progress === 100).length;
  const lessonsDone = courses.reduce((sum, c) => sum + c.completedLessons, 0);
  const shown = courses.filter((c) => (tab === 'done' ? c.progress === 100 : tab === 'progress' ? c.progress < 100 : true));

  return (
    <div className="container section">
      <div className="page-head row between wrap">
        <div>
          <h1>Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Pick up where you left off.
          </p>
        </div>
        <Link to="/certificates" className="btn btn-outline">
          <Award size={18} /> My certificates
        </Link>
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}

      <div className="stat-grid">
        <div className="stat-card">
          <strong>{courses.length}</strong>
          <span className="muted">Courses enrolled</span>
        </div>
        <div className="stat-card">
          <strong>{courses.length - finished}</strong>
          <span className="muted">In progress</span>
        </div>
        <div className="stat-card">
          <strong>{finished}</strong>
          <span className="muted">Fully completed</span>
        </div>
        <div className="stat-card">
          <strong>{lessonsDone}</strong>
          <span className="muted">Lessons completed</span>
        </div>
      </div>

      {courses.length > 0 && (
        <div className="tabs" role="tablist" style={{ marginBottom: '1.2rem' }}>
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={`tab${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="You have not enrolled in any course yet"
          text="Browse the catalog and start your first course."
          action={
            <Link to="/courses" className="btn btn-primary btn-sm">
              Browse courses
            </Link>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState icon={BookOpenCheck} title="Nothing here yet" text="No course matches this filter." />
      ) : (
        <div className="course-grid">
          {shown.map((item) => {
            const c = item.course;
            const label = item.progress === 0 ? 'Start learning' : item.progress === 100 ? 'Review course' : 'Continue';
            return (
              <div className="course-card" key={item.enrollmentId}>
                <Link to={`/learn/${c._id}`} className="thumb">
                  <Thumb src={c.thumbnail} title={c.title} />
                  {c.status !== 'published' && <span className="badge badge-intermediate">{c.status}</span>}
                </Link>
                <div className="course-body">
                  <span className="chip">{c.category}</span>
                  <h3>
                    <Link to={`/learn/${c._id}`}>{c.title}</Link>
                  </h3>
                  <div className="instructor-row" style={{ marginTop: 0 }}>
                    <Avatar name={c.instructor?.name} src={c.instructor?.avatar} size={24} />
                    <span>{c.instructor?.name}</span>
                  </div>
                  <div style={{ marginTop: 'auto', paddingTop: '0.6rem' }}>
                    <div className="row between" style={{ marginBottom: '0.4rem' }}>
                      <small className="muted">
                        {item.completedLessons} of {plural(item.totalLessons, 'lesson')}
                      </small>
                      <small>
                        <strong>{item.progress}%</strong>
                      </small>
                    </div>
                    <ProgressBar value={item.progress} />
                  </div>
                  <Link className="btn btn-primary btn-sm" to={`/learn/${c._id}`}>
                    {label}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}