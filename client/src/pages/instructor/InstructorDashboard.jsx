import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ClipboardList, Plus } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import { Alert, EmptyState, PageLoader } from '../../components/Feedback.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { timeAgo } from '../../utils/format.js';

export default function InstructorDashboard() {
  usePageTitle('Instructor dashboard');
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, data: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    api
      .get('/instructor/dashboard')
      .then((res) => {
        if (!cancelled) setState({ loading: false, data: res.data, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, data: null, error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading) return <PageLoader />;
  if (state.error) {
    return (
      <div className="container section">
        <Alert type="error">{state.error}</Alert>
      </div>
    );
  }

  const { stats, courses, recentPending } = state.data;
 
  const pending = recentPending.filter((s) => s.course && s.assignment);

  return (
    <div className="container section">
      <div className="page-head row between wrap">
        <div>
          <h1>Instructor dashboard</h1>
          <p className="muted" style={{ margin: 0 }}>
            Welcome, {user.name.split(' ')[0]}. Here is how your courses are doing.
          </p>
        </div>
        <div className="row wrap">
          <Link to="/instructor/courses" className="btn btn-outline">
            <BookOpen size={18} /> My courses
          </Link>
          <Link to="/instructor/courses/new" className="btn btn-primary">
            <Plus size={18} /> New course
          </Link>
        </div>
      </div>

      {!user.isApproved && (
        <Alert type="info">
          Your instructor account is waiting for administrator approval. You can build courses now, but you cannot publish them until you are approved.
        </Alert>
      )}

      <div className="stat-grid five">
        <div className="stat-card">
          <strong>{stats.courses}</strong>
          <span className="muted">Courses</span>
          <small className="muted">{stats.publishedCourses} published</small>
        </div>
        <div className="stat-card">
          <strong>{stats.enrolledStudents}</strong>
          <span className="muted">Students</span>
          <small className="muted">{stats.totalEnrollments} enrollments</small>
        </div>
        <div className="stat-card">
          <strong>{stats.completionRate}%</strong>
          <span className="muted">Completion rate</span>
          <small className="muted">{stats.completedEnrollments} certified</small>
        </div>
        <div className="stat-card">
          <strong>{stats.averageQuizScore === null ? '-' : `${stats.averageQuizScore}%`}</strong>
          <span className="muted">Average quiz score</span>
          <small className="muted">finished attempts only</small>
        </div>
        <div className={`stat-card${stats.pendingSubmissions > 0 ? ' stat-alert' : ''}`}>
          <strong>{stats.pendingSubmissions}</strong>
          <span className="muted">To grade</span>
          <small className="muted">pending submissions</small>
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="You have no courses yet"
          text="Create your first course, add lessons and publish it."
          action={
            <Link to="/instructor/courses/new" className="btn btn-primary btn-sm">
              Create a course
            </Link>
          }
        />
      ) : (
        <>
          <h2 style={{ fontSize: '1.4rem' }}>Your courses</h2>
          <div className="card table-card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Status</th>
                    <th>Students</th>
                    <th>Completed</th>
                    <th>Completion rate</th>
                    <th>Avg quiz</th>
                    <th>To grade</th>
                  </tr>
                </thead>
                <tbody>
                  {courses.map((c) => (
                    <tr key={c.courseId}>
                      <td>
                        <Link className="link" to={`/instructor/courses/${c.courseId}`}>
                          {c.title}
                        </Link>
                      </td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>{c.enrolled}</td>
                      <td>{c.completed}</td>
                      <td style={{ minWidth: 150 }}>
                        <div className="row" style={{ gap: '0.6rem' }}>
                          <div className="grow">
                            <ProgressBar value={c.completionRate} size="sm" />
                          </div>
                          <small>{c.completionRate}%</small>
                        </div>
                      </td>
                      <td>{c.averageQuizScore === null ? '-' : `${c.averageQuizScore}%`}</td>
                      <td>
                        {c.pendingSubmissions > 0 ? (
                          <Link className="link" to={`/instructor/courses/${c.courseId}/assignments`}>
                            {c.pendingSubmissions} waiting
                          </Link>
                        ) : (
                          <span className="muted">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <h2 style={{ fontSize: '1.4rem', marginTop: '2rem' }}>Waiting for your grade</h2>
      {pending.length === 0 ? (
        <div className="card center">
          <ClipboardList size={28} style={{ color: 'var(--brand-2)' }} />
          <p className="muted" style={{ margin: '0.4rem 0 0' }}>
            Nothing to grade. New submissions appear here.
          </p>
        </div>
      ) : (
        <div className="card table-card">
          {pending.map((s) => (
            <div className="pending-item" key={s._id}>
              <div className="grow">
                <strong>{s.student?.name || 'A student'}</strong> submitted <strong>{s.assignment.title}</strong>
                <div className="muted">
                  {s.course.title} · {timeAgo(s.submittedAt)}
                </div>
              </div>
              <Link className="btn btn-primary btn-sm" to={`/instructor/courses/${s.course._id}/assignments/${s.assignment._id}`}>
                Grade
              </Link>
            </div>
          ))}
          {stats.pendingSubmissions > pending.length && (
            <div className="pending-item muted">Showing the oldest {pending.length}. Open a course to see the rest.</div>
          )}
        </div>
      )}
    </div>
  );
}