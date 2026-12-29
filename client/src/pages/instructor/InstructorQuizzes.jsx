import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Clock, ListChecks, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import { Alert, EmptyState, PageLoader } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatMinutes, plural } from '../../utils/format.js';

export default function InstructorQuizzes() {
  usePageTitle('Quizzes');
  const { courseId } = useOutletContext();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, quizzes: [], error: '' });

  const load = () =>
    api
      .get(`/instructor/courses/${courseId}/quizzes`)
      .then((res) => setState({ loading: false, quizzes: res.data.quizzes, error: '' }))
      .catch((err) => setState({ loading: false, quizzes: [], error: errorMessage(err) }));

  useEffect(() => {
    load();
    
  }, [courseId]);

  const remove = async (quiz) => {
    if (!window.confirm(`Delete the quiz "${quiz.title}"? All student attempts are deleted too.`)) return;
    try {
      await api.delete(`/instructor/quizzes/${quiz._id}`);
      toast.success('Quiz deleted.');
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
          <h2 style={{ fontSize: '1.4rem' }}>Quizzes</h2>
          <p className="muted" style={{ margin: 0 }}>
            Students must pass every quiz to earn the certificate.
          </p>
        </div>
        <Link className="btn btn-primary" to={`/instructor/courses/${courseId}/quizzes/new`}>
          <Plus size={18} /> New quiz
        </Link>
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.error && state.quizzes.length === 0 && (
        <EmptyState icon={ListChecks} title="No quizzes yet" text="Add a quiz to test what your students learned." />
      )}

      <div className="stack">
        {state.quizzes.map((q) => (
          <div className="card list-card" key={q._id}>
            <div className="grow">
              <h3 style={{ margin: 0 }}>{q.title}</h3>
              <div className="meta-row" style={{ border: 0, paddingTop: '0.5rem', flexWrap: 'wrap' }}>
                <span>
                  <ListChecks size={15} /> {plural(q.questionCount, 'question')}
                </span>
                <span>
                  <Clock size={15} /> {formatMinutes(q.timeLimitMinutes)}
                </span>
                <span>
                  <Target size={15} /> Pass at {q.passingScore}%
                </span>
                <span>{plural(q.maxAttempts, 'attempt')} allowed</span>
              </div>
            </div>
            <div className="row">
              <Link className="btn btn-outline btn-sm" to={`/instructor/courses/${courseId}/quizzes/${q._id}`}>
                <Pencil size={16} /> Edit
              </Link>
              <button className="btn btn-outline btn-danger btn-sm" onClick={() => remove(q)}>
                <Trash2 size={16} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}