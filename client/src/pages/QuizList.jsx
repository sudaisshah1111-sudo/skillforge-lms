import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Check, Clock, ListChecks, Play, Target } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import { Alert, EmptyState, PageLoader, Spinner } from '../components/Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatMinutes, plural } from '../utils/format.js';

export default function QuizList() {
  usePageTitle('Quizzes');
  const { courseId } = useOutletContext();
  const navigate = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, quizzes: [], error: '' });
  const [starting, setStarting] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/student/courses/${courseId}/quizzes`)
      .then((res) => {
        if (!cancelled) setState({ loading: false, quizzes: res.data.quizzes, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, quizzes: [], error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const start = async (quiz) => {
    if (!quiz.hasOpenAttempt) {
      const ok = window.confirm(
        `Start "${quiz.title}"?\n\nYou will have ${formatMinutes(quiz.timeLimitMinutes)} and the timer starts immediately.\nAttempts left: ${quiz.attemptsLeft}.`
      );
      if (!ok) return;
    }
    setStarting(quiz._id);
    try {
      const res = await api.post(`/student/quizzes/${quiz._id}/start`);
      navigate(`/learn/${courseId}/attempts/${res.data.attempt._id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setStarting('');
    }
  };

  if (state.loading) return <PageLoader />;

  return (
    <div>
      <div className="page-head">
        <h1 style={{ fontSize: '1.8rem' }}>Quizzes</h1>
        <p className="muted">Questions and answers are shuffled every attempt. The timer runs on the server, so it keeps going even if you close the page.</p>
      </div>
      {state.error && <Alert type="error">{state.error}</Alert>}

      {!state.error && state.quizzes.length === 0 && (
        <EmptyState icon={ListChecks} title="No quizzes in this course" text="The instructor has not added a quiz yet." />
      )}

      <div className="stack">
        {state.quizzes.map((q) => (
          <div className="card quiz-item" key={q._id}>
            <div className="grow">
              <div className="row wrap">
                <h3 style={{ margin: 0 }}>{q.title}</h3>
                {q.passed && (
                  <span className="badge badge-beginner">
                    <Check size={13} /> Passed
                  </span>
                )}
                {q.hasOpenAttempt && <span className="badge badge-intermediate">Attempt in progress</span>}
              </div>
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
                <span>
                  Attempts: {q.attemptsUsed}/{q.maxAttempts}
                </span>
                {q.bestScore !== null && <span>Best score: {q.bestScore}%</span>}
              </div>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => start(q)}
              disabled={starting === q._id || (!q.hasOpenAttempt && q.attemptsLeft === 0)}
            >
              {starting === q._id ? (
                <Spinner size={18} />
              ) : q.hasOpenAttempt ? (
                <>
                  <Play size={16} /> Resume attempt
                </>
              ) : q.attemptsLeft === 0 ? (
                'No attempts left'
              ) : q.attemptsUsed > 0 ? (
                'Try again'
              ) : (
                <>
                  <Play size={16} /> Start quiz
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}