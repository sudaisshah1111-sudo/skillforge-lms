import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Clock, ListChecks, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import { Alert, EmptyState, PageLoader } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatMinutes, plural } from '../../utils/format.js';

export default function QuizManager() {
  usePageTitle('Quizzes');
  const { courseId } = useOutletContext();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, quizzes: [], error: '' });
  const base = `/instructor/courses/${courseId}/quizzes`;

  const load = useCallback(
    () =>
      api
        .get(`/instructor/courses/${courseId}/quizzes`)
        .then((res) => setState({ loading: false, quizzes: res.data.quizzes, error: '' }))
        .catch((err) => setState({ loading: false, quizzes: [], error: errorMessage(err) })),
    [courseId]
  );

  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    load();
  }, [load]);

  const remove = async (quiz) => {
    if (!window.confirm(`Delete the quiz "${quiz.title}"? All student attempts of it are deleted too.`)) return;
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
      <div className="row between wrap" style={{ marginBottom: '1rem' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>Quizzes</h2>
          <p className="muted" style={{ margin: 0 }}>Students must pass every quiz of the course to earn the certificate.</p>
        </div>
        <Link to={`${base}/new`} className="btn btn-primary">
          <Plus size={18} /> New quiz
        </Link>
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.error && state.quizzes.length === 0 && (
        <EmptyState
          icon={ListChecks}
          title="No quizzes yet"
          text="Create a timed quiz with single choice, multiple choice and true/false questions."
          action={
            <Link to={`${base}/new`} className="btn btn-primary btn-sm">
              Create a quiz
            </Link>
          }
        />
      )}

      <div className="stack">
        {state.quizzes.map((q) => (
          <div className="card quiz-item" key={q._id}>
            <div className="grow">
              <h3 style={{ margin: 0 }}>{q.title}</h3>
              <div className="meta-row" style={{ border: 0, paddingTop: '0.6rem', flexWrap: 'wrap' }}>
                <span>
                  <ListChecks size={15} /> {plural(q.questionCount, 'question')}
                </span>
                <span>
                  <Clock size={15} /> {formatMinutes(q.timeLimitMinutes)}
                </span>
                <span>
                  <Target size={15} /> Pass at {q.passingScore}%
                </span>
                <span>Max attempts: {q.maxAttempts}</span>
              </div>
            </div>
            <div className="row wrap">
              <Link className="btn btn-outline btn-sm" to={`${base}/${q._id}`}>
                <Pencil size={15} /> Edit
              </Link>
              <button className="btn btn-ghost btn-sm danger-text" onClick={() => remove(q)}>
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}