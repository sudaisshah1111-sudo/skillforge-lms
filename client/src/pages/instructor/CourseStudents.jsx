import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Award, Search, Users } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import ProgressBar from '../../components/ProgressBar.jsx';
import { Alert, EmptyState, PageLoader } from '../../components/Feedback.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatDate, plural } from '../../utils/format.js';

export default function CourseStudents() {
  usePageTitle('Students');
  const { courseId } = useOutletContext();
  const [state, setState] = useState({ loading: true, students: [], error: '' });
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, students: [], error: '' });
    api
      .get(`/instructor/courses/${courseId}/students`)
      .then((res) => {
        if (!cancelled) setState({ loading: false, students: res.data.students, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, students: [], error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  if (state.loading) return <PageLoader />;

  const { students } = state;
  const needle = query.trim().toLowerCase();
  const shown = students.filter((s) => `${s.name} ${s.email}`.toLowerCase().includes(needle));
  const certified = students.filter((s) => s.certified).length;

  return (
    <div>
      <div className="row between wrap" style={{ marginBottom: '1rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Enrolled students</h2>
          <p className="muted" style={{ margin: 0 }}>
            {plural(students.length, 'student')} · {certified} certified
          </p>
        </div>
        {students.length > 0 && (
          <div className="input-wrap" style={{ width: 'min(320px, 100%)' }}>
            <Search size={18} className="field-icon" />
            <input className="input" placeholder="Search by name or email" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search students" />
          </div>
        )}
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}

      {!state.error && students.length === 0 ? (
        <EmptyState icon={Users} title="No students yet" text="Students appear here after they enroll in this published course." />
      ) : (
        shown.length > 0 && (
          <div className="card table-card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Enrolled</th>
                    <th>Progress</th>
                    <th>Certificate</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.studentId}>
                      <td>
                        <strong>{s.name}</strong>
                        <div className="muted">{s.email}</div>
                      </td>
                      <td>{formatDate(s.enrolledAt)}</td>
                      <td style={{ minWidth: 190 }}>
                        <div className="row" style={{ gap: '0.6rem' }}>
                          <div className="grow">
                            <ProgressBar value={s.progress} size="sm" />
                          </div>
                          <small>{s.progress}%</small>
                        </div>
                        <small className="muted">
                          {s.completedLessons} of {plural(s.totalLessons, 'lesson')}
                        </small>
                      </td>
                      <td>
                        {s.certified ? (
                          <span className="badge badge-beginner" style={{ marginTop: 0 }}>
                            <Award size={13} /> Certified
                          </span>
                        ) : (
                          <span className="muted">Not yet</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
      {students.length > 0 && shown.length === 0 && <p className="muted">No student matches your search.</p>}
    </div>
  );
}