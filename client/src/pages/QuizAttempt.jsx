import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock, RotateCcw, X } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import { Alert, PageLoader, Spinner } from '../components/Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatDateTime } from '../utils/format.js';

const clock = (seconds) => {
  if (seconds === null) return '--:--';
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};


function QuizResult({ data, courseId }) {
  const { result, review } = data;
  const expired = result.status === 'expired';

  return (
    <div className="container section quiz-wrap">
      <div className={`result-hero ${result.passed ? 'pass' : 'fail'}`}>
        <div className="score-ring" style={{ '--pct': result.score }}>
          <div>{result.score}%</div>
        </div>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.3rem' }}>{result.passed ? 'You passed!' : 'Not passed this time'}</h1>
          <p className="muted" style={{ marginBottom: '0.4rem' }}>
            {result.quizTitle}: {result.pointsEarned} of {result.totalPoints} points. Passing score: {result.passingScore}%.
          </p>
          <small className="muted">Submitted {formatDateTime(result.submittedAt)}</small>
          <div className="row wrap" style={{ marginTop: '1rem' }}>
            <Link className="btn btn-primary btn-sm" to={`/learn/${courseId}/quizzes`}>
              <RotateCcw size={16} /> Back to quizzes
            </Link>
            <Link className="btn btn-outline btn-sm" to={`/learn/${courseId}/certificate`}>
              Certificate progress
            </Link>
          </div>
        </div>
      </div>

      {expired && <Alert type="error">Time ran out before this attempt was submitted, so it scored 0. It still counts as one of your attempts.</Alert>}

      <h2 style={{ fontSize: '1.4rem', marginTop: '1.5rem' }}>Answer review</h2>
      <div className="stack">
        {review.map((q, index) => (
          <div className={`card review-q ${q.isCorrect ? 'right' : 'wrong'}`} key={q.questionId}>
            <div className="row wrap">
              <span className={`badge ${q.isCorrect ? 'badge-beginner' : 'badge-advanced'}`}>
                {q.isCorrect ? <Check size={13} /> : <X size={13} />} {q.isCorrect ? 'Correct' : 'Incorrect'}
              </span>
              <span className="muted">
                Question {index + 1} · {q.points} {q.points === 1 ? 'point' : 'points'}
              </span>
            </div>
            <h3 style={{ margin: '0.7rem 0' }}>{q.text}</h3>
            <ul className="rev-list">
              {q.options.map((o) => (
                <li key={o._id} className={`rev-opt${o.isCorrect ? ' correct' : ''}${o.selected && !o.isCorrect ? ' wrong' : ''}`}>
                  <span className="rev-mark">{o.isCorrect ? <Check size={14} /> : o.selected ? <X size={14} /> : null}</span>
                  <span className="grow">{o.text}</span>
                  {o.selected && <small className="chip">Your answer</small>}
                  {o.isCorrect && !o.selected && <small className="chip">Correct answer</small>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function QuizAttempt() {
  const { courseId, attemptId } = useParams();
  const toast = useToast();
  const storageKey = `sf-answers-${attemptId}`;

  const [phase, setPhase] = useState('loading'); // loading, taking, result, error
  const [error, setError] = useState('');
  const [quiz, setQuiz] = useState(null);
  const [result, setResult] = useState(null);
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const answersRef = useRef({});
  
  const clockRef = useRef({ offset: 0, expiresAt: 0 });

  usePageTitle(quiz?.attempt?.quizTitle || result?.result?.quizTitle || 'Quiz');


  const submit = useCallback(
    async (auto = false) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const payload = Object.entries(answersRef.current).map(([questionId, selected]) => ({ questionId, selected }));
        const res = await api.post(`/student/attempts/${attemptId}/submit`, { answers: payload });
        sessionStorage.removeItem(storageKey);
        setResult(res.data);
        setPhase('result');
        if (auto) toast.info('Time is up. Your answers were submitted automatically.');
      } catch (err) {
      
        if (err.response?.status === 403 || err.response?.status === 409) {
          try {
            const res = await api.get(`/student/attempts/${attemptId}`);
            if (res.data.result) {
              sessionStorage.removeItem(storageKey);
              setResult(res.data);
              setPhase('result');
              toast.error(errorMessage(err));
              return;
            }
          } catch (e) {
            
          }
        }
        toast.error(errorMessage(err));
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [attemptId, storageKey, toast]
  );

  
  useEffect(() => {
    let cancelled = false;
    api
      .get(`/student/attempts/${attemptId}`)
      .then((res) => {
        if (cancelled) return;
        if (res.data.result) {
          setResult(res.data);
          setPhase('result');
          return;
        }
        const { attempt, questions } = res.data;
        clockRef.current = {
          offset: new Date(attempt.serverTime).getTime() - Date.now(),
          expiresAt: new Date(attempt.expiresAt).getTime(),
        };
       
        let saved = {};
        try {
          saved = JSON.parse(sessionStorage.getItem(storageKey) || '{}');
        } catch (e) {
          saved = {};
        }
        const valid = {};
        questions.forEach((q) => {
          if (Array.isArray(saved[q._id])) valid[q._id] = saved[q._id].filter((id) => q.options.some((o) => o._id === id));
        });
        answersRef.current = valid;
        setAnswers(valid);
        setQuiz(res.data);
        setPhase('taking');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(errorMessage(err));
          setPhase('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attemptId, storageKey]);

 
  useEffect(() => {
    if (phase !== 'taking') return undefined;
    const tick = () => {
      const { offset, expiresAt } = clockRef.current;
      const left = Math.max(0, Math.ceil((expiresAt - (Date.now() + offset)) / 1000));
      setRemaining(left);
      if (left === 0) submit(true);
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [phase, submit]);

 
  useEffect(() => {
    if (phase !== 'taking') return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  if (phase === 'loading') return <PageLoader />;
  if (phase === 'error') {
    return (
      <div className="container section">
        <Alert type="error">{error}</Alert>
        <Link className="btn btn-primary btn-sm" to={`/learn/${courseId}/quizzes`}>
          Back to quizzes
        </Link>
      </div>
    );
  }
  if (phase === 'result') return <QuizResult data={result} courseId={courseId} />;

  const { attempt, questions } = quiz;
  const total = questions.length;
  const q = questions[index];
  const picked = answers[q._id] || [];
  const answeredCount = questions.filter((x) => (answers[x._id] || []).length > 0).length;
  const limitSeconds = Math.round(attempt.timeLimitMinutes * 60);
  const low = remaining !== null && remaining <= 60;
  const widthPct = remaining === null ? 100 : Math.min(100, (remaining / limitSeconds) * 100);

  const choose = (question, optionId) => {
    const current = answersRef.current[question._id] || [];
    let next;
    if (question.type === 'multiple') next = current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId];
    else next = [optionId];
    const merged = { ...answersRef.current, [question._id]: next };
    answersRef.current = merged;
    setAnswers(merged);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(merged));
    } catch (e) {
     
    }
  };

  const confirmSubmit = () => {
    const missing = total - answeredCount;
    const text = missing
      ? `You have ${missing} unanswered ${missing === 1 ? 'question' : 'questions'}. Submit anyway?`
      : 'Submit your answers now? You cannot change them afterwards.';
    if (window.confirm(text)) submit(false);
  };

  return (
    <div className="container section quiz-wrap">
      <div className="card quiz-bar">
        <div>
          <small className="muted">Quiz</small>
          <h2>{attempt.quizTitle}</h2>
        </div>
        <div className={`timer-pill${low ? ' low' : ''}`} role="timer" aria-live="off">
          <Clock size={18} /> {clock(remaining)}
        </div>
      </div>
      <div className={`time-track${low ? ' low' : ''}`}>
        <div style={{ width: `${widthPct}%` }} />
      </div>

      <div className="quiz-grid">
        <div className="card">
          <div className="row wrap">
            <span className="chip">
              Question {index + 1} of {total}
            </span>
            <span className="chip">
              {q.points} {q.points === 1 ? 'point' : 'points'}
            </span>
            <span className="muted">{q.type === 'multiple' ? 'Select all that apply' : 'Select one answer'}</span>
          </div>
          <h3 className="q-text">{q.text}</h3>

          <div className="opt-list">
            {q.options.map((o) => {
              const checked = picked.includes(o._id);
              return (
                <label key={o._id} className={`opt${checked ? ' checked' : ''}`}>
                  <input type={q.type === 'multiple' ? 'checkbox' : 'radio'} name={`q-${q._id}`} checked={checked} onChange={() => choose(q, o._id)} />
                  <span>{o.text}</span>
                </label>
              );
            })}
          </div>

          <div className="row between" style={{ marginTop: '1.6rem' }}>
            <button className="btn btn-outline" onClick={() => setIndex((i) => i - 1)} disabled={index === 0}>
              <ArrowLeft size={16} /> Previous
            </button>
            {index < total - 1 ? (
              <button className="btn btn-primary" onClick={() => setIndex((i) => i + 1)}>
                Next <ArrowRight size={16} />
              </button>
            ) : (
              <button className="btn btn-primary" onClick={confirmSubmit} disabled={submitting}>
                {submitting ? <Spinner size={18} /> : 'Submit quiz'}
              </button>
            )}
          </div>
        </div>

        <aside className="card q-side">
          <h4>Questions</h4>
          <div className="q-nav">
            {questions.map((x, i) => (
              <button
                key={x._id}
                className={`q-dot${i === index ? ' current' : ''}${(answers[x._id] || []).length ? ' answered' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`Go to question ${i + 1}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="muted">
            {answeredCount} of {total} answered
          </p>
          <button className="btn btn-primary btn-block" onClick={confirmSubmit} disabled={submitting}>
            {submitting ? <Spinner size={18} /> : 'Submit quiz'}
          </button>
        </aside>
      </div>
    </div>
  );
}