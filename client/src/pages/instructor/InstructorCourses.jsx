import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import { Thumb } from '../../components/CourseCard.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { Alert, EmptyState, PageLoader } from '../../components/Feedback.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { capitalize } from '../../utils/format.js';

const TABS = [
  ['all', 'All'],
  ['draft', 'Drafts'],
  ['published', 'Published'],
  ['archived', 'Archived'],
];

export default function InstructorCourses() {
  usePageTitle('My courses');
  const [state, setState] = useState({ loading: true, courses: [], error: '' });
  const [tab, setTab] = useState('all');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/instructor/courses')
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
  const countOf = (key) => (key === 'all' ? courses.length : courses.filter((c) => c.status === key).length);
  const shown = courses.filter((c) => tab === 'all' || c.status === tab);

  return (
    <div className="container section">
      <div className="page-head row between wrap">
        <div>
          <h1>My courses</h1>
          <p className="muted" style={{ margin: 0 }}>
            Build, publish and manage your courses.
          </p>
        </div>
        <Link to="/instructor/courses/new" className="btn btn-primary">
          <Plus size={18} /> New course
        </Link>
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}

      {courses.length > 0 && (
        <div className="tabs" role="tablist" style={{ marginBottom: '1.2rem' }}>
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={`tab${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
              {label} ({countOf(key)})
            </button>
          ))}
        </div>
      )}

      {courses.length === 0 && !state.error ? (
        <EmptyState
          icon={BookOpen}
          title="You have not created a course yet"
          text="Start with a title and description. You can add lessons afterwards."
          action={
            <Link to="/instructor/courses/new" className="btn btn-primary btn-sm">
              Create your first course
            </Link>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState icon={BookOpen} title="Nothing here" text="No course has this status." />
      ) : (
        <div className="course-grid">
          {shown.map((c) => (
            <div className="course-card" key={c._id}>
              <Link to={`/instructor/courses/${c._id}`} className="thumb">
                <Thumb src={c.thumbnail} title={c.title} />
                <span className={`badge badge-${c.level}`}>{capitalize(c.level)}</span>
              </Link>
              <div className="course-body">
                <div className="row between">
                  <span className="chip">{c.category}</span>
                  <StatusBadge status={c.status} />
                </div>
                <h3>
                  <Link to={`/instructor/courses/${c._id}`}>{c.title}</Link>
                </h3>
                <p className="muted clamp-2">{c.description}</p>
                <div className="row wrap" style={{ marginTop: 'auto', paddingTop: '0.6rem' }}>
                  <Link className="btn btn-primary btn-sm" to={`/instructor/courses/${c._id}`}>
                    Manage
                  </Link>
                  {c.status === 'published' && (
                    <Link className="btn btn-outline btn-sm" to={`/courses/${c._id}`}>
                      View page
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}