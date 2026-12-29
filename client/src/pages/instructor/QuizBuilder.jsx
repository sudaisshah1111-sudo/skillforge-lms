import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2, X } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import { Alert, PageLoader, Spinner } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';
import { formatMinutes } from '../../utils/format.js';

let counter = 0;
const uid = () => `k${++counter}`; 

const blankOption = (text = '', isCorrect = false) => ({ key: uid(), text, isCorrect });
const blankQuestion = () => ({ key: uid(), text: '', type: 'single', points: 1, options: [blankOption(), blankOption()] });

const newForm = () => ({
  title: '',
  timeLimitMinutes: '10',
  passingScore: '60',
  maxAttempts: '3',
  questions: [blankQuestion()],
});

const fromServer = (quiz) => ({
  title: quiz.title,
  timeLimitMinutes: String(quiz.timeLimitMinutes),
  passingScore: String(quiz.passingScore),
  maxAttempts: String(quiz.maxAttempts),
  questions: quiz.questions.map((q) => ({
    key: uid(),
    text: q.text,
    type: q.type,
    points: q.points,
    options: q.options.map((o) => blankOption(o.text, o.isCorrect)),
  })),
});


const validate = (f) => {
  const title = f.title.trim();
  if (title.length < 2 || title.length > 120) return 'The quiz title must be between 2 and 120 characters.';
  const minutes = Number(f.timeLimitMinutes);
  if (!Number.isFinite(minutes) || minutes < 0.1 || minutes > 240) return 'The time limit must be between 0.1 and 240 minutes.';
  const pass = Number(f.passingScore);
  if (!Number.isFinite(pass) || pass < 0 || pass > 100) return 'The passing score must be between 0 and 100.';
  const attempts = Number(f.maxAttempts);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 20) return 'Maximum attempts must be a whole number from 1 to 20.';
  if (f.questions.length === 0) return 'Add at least one question.';

  for (let i = 0; i < f.questions.length; i++) {
    const q = f.questions[i];
    const n = i + 1;
    if (!q.text.trim()) return `Question ${n} needs text.`;
    const points = Number(q.points);
    if (!Number.isFinite(points) || points < 1 || points > 100) return `Question ${n}: points must be between 1 and 100.`;
    if (q.options.some((o) => !o.text.trim())) return `Question ${n}: every answer needs text.`;
    const correct = q.options.filter((o) => o.isCorrect).length;
    if (q.type === 'truefalse') {
      if (q.options.length !== 2 || correct !== 1) return `Question ${n}: choose the correct answer (True or False).`;
    } else if (q.type === 'single') {
      if (q.options.length < 2 || q.options.length > 6 || correct !== 1) return `Question ${n}: mark exactly one correct answer.`;
    } else if (q.options.length < 2 || q.options.length > 6 || correct < 1) {
      return `Question ${n}: mark at least one correct answer.`;
    }
  }
  return '';
};

export default function QuizBuilder() {
  const { courseId } = useOutletContext();
  const { quizId } = useParams();
  const isEdit = !!quizId;
  const navigate = useNavigate();
  const toast = useToast();
  usePageTitle(isEdit ? 'Edit quiz' : 'New quiz');

  const [form, setForm] = useState(newForm);
  const [loading, setLoading] = useState(isEdit);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const listPath = `/instructor/courses/${courseId}/quizzes`;

  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;
    setLoading(true);
    api
      .get(`/instructor/quizzes/${quizId}`)
      .then((res) => {
        if (!cancelled) {
          setForm(fromServer(res.data.quiz));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(errorMessage(err));
          setLoadFailed(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isEdit, quizId]);

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const patchQuestion = (key, changes) =>
    setForm((f) => ({ ...f, questions: f.questions.map((q) => (q.key === key ? { ...q, ...changes } : q)) }));

  const patchOption = (qKey, oKey, changes) =>
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q) =>
        q.key !== qKey ? q : { ...q, options: q.options.map((o) => (o.key === oKey ? { ...o, ...changes } : o)) }
      ),
    }));

 
  const markCorrect = (q, oKey) =>
    patchQuestion(q.key, {
      options: q.options.map((o) =>
        q.type === 'multiple' ? (o.key === oKey ? { ...o, isCorrect: !o.isCorrect } : o) : { ...o, isCorrect: o.key === oKey }
      ),
    });

  const changeType = (q, type) => {
    let options = q.options;
    if (type === 'truefalse') {
      options = [blankOption('True', true), blankOption('False', false)];
    } else if (type === 'single') {
      let seen = false; 
      options = q.options.map((o) => {
        const keep = o.isCorrect && !seen;
        if (o.isCorrect) seen = true;
        return { ...o, isCorrect: keep };
      });
    }
    patchQuestion(q.key, { type, options });
  };

  const addOption = (q) => {
    if (q.options.length < 6) patchQuestion(q.key, { options: [...q.options, blankOption()] });
  };
  const removeOption = (q, oKey) => {
    if (q.options.length > 2) patchQuestion(q.key, { options: q.options.filter((o) => o.key !== oKey) });
  };
  const addQuestion = () => setForm((f) => ({ ...f, questions: [...f.questions, blankQuestion()] }));
  const removeQuestion = (key) => setForm((f) => ({ ...f, questions: f.questions.filter((q) => q.key !== key) }));

  const save = async () => {
    const problem = validate(form);
    if (problem) {
      setError(problem);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setError('');
    setBusy(true);

    const settings = {
      title: form.title.trim(),
      timeLimitMinutes: Number(form.timeLimitMinutes),
      passingScore: Number(form.passingScore),
      maxAttempts: Number(form.maxAttempts),
    };
    const questions = form.questions.map((q) => ({
      text: q.text.trim(),
      type: q.type,
      points: Number(q.points),
      options: q.options.map((o) => ({ text: o.text.trim(), isCorrect: o.isCorrect })),
    }));

    try {
      if (isEdit) {
        try {
          await api.put(`/instructor/quizzes/${quizId}`, { ...settings, questions });
          toast.success('Quiz saved.');
        } catch (err) {
         
          if (err.response?.status !== 409) throw err;
          await api.put(`/instructor/quizzes/${quizId}`, settings);
          toast.info('Settings saved. The questions were not changed, because students already attempted this quiz.');
        }
      } else {
        await api.post(`/instructor/courses/${courseId}/quizzes`, { ...settings, questions });
        toast.success('Quiz created.');
      }
      navigate(listPath);
    } catch (err) {
      setError(errorMessage(err));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setBusy(false);
    }
  };

  if (loading) return <PageLoader />;
  if (loadFailed) {
    return (
      <div>
        <Alert type="error">{error}</Alert>
        <Link to={listPath} className="btn btn-primary btn-sm">
          Back to quizzes
        </Link>
      </div>
    );
  }

  const totalPoints = form.questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  const minutes = Number(form.timeLimitMinutes);

  return (
    <div>
      <Link to={listPath} className="link back-link">
        <ArrowLeft size={16} /> Quizzes
      </Link>
      <h2>{isEdit ? 'Edit quiz' : 'New quiz'}</h2>

      {error && <Alert type="error">{error}</Alert>}

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="field">
          <label htmlFor="quiz-title">Quiz title</label>
          <input id="quiz-title" className="input" maxLength={120} placeholder="e.g. Chapter 1 quiz" value={form.title} onChange={setField('title')} />
        </div>
        <div className="grid-3">
          <div className="field">
            <label htmlFor="quiz-time">Time limit (minutes)</label>
            <input id="quiz-time" className="input" type="number" min="0.1" max="240" step="0.1" value={form.timeLimitMinutes} onChange={setField('timeLimitMinutes')} />
            {Number.isFinite(minutes) && minutes > 0 && <small className="muted">= {formatMinutes(minutes)}. Enforced by the server.</small>}
          </div>
          <div className="field">
            <label htmlFor="quiz-pass">Passing score (%)</label>
            <input id="quiz-pass" className="input" type="number" min="0" max="100" value={form.passingScore} onChange={setField('passingScore')} />
          </div>
          <div className="field">
            <label htmlFor="quiz-attempts">Maximum attempts</label>
            <input id="quiz-attempts" className="input" type="number" min="1" max="20" value={form.maxAttempts} onChange={setField('maxAttempts')} />
          </div>
        </div>
      </div>

      {form.questions.map((q, index) => (
        <div className="card q-card" key={q.key}>
          <div className="row between" style={{ marginBottom: '0.8rem' }}>
            <strong>Question {index + 1}</strong>
            <button type="button" className="mini-btn danger" title="Delete question" onClick={() => removeQuestion(q.key)}>
              <Trash2 size={15} />
            </button>
          </div>

          <div className="field">
            <label htmlFor={`q-text-${q.key}`}>Question text</label>
            <textarea id={`q-text-${q.key}`} className="input" rows={2} value={q.text} onChange={(e) => patchQuestion(q.key, { text: e.target.value })} />
          </div>

          <div className="grid-2">
            <div className="field">
              <label htmlFor={`q-type-${q.key}`}>Question type</label>
              <select id={`q-type-${q.key}`} className="select" value={q.type} onChange={(e) => changeType(q, e.target.value)}>
                <option value="single">Single choice (one correct answer)</option>
                <option value="multiple">Multiple choice (one or more correct)</option>
                <option value="truefalse">True or false</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor={`q-points-${q.key}`}>Points</label>
              <input id={`q-points-${q.key}`} className="input" type="number" min="1" max="100" value={q.points} onChange={(e) => patchQuestion(q.key, { points: e.target.value })} />
            </div>
          </div>

          <div className="field">
            <label>
              Answers <small className="muted">({q.type === 'multiple' ? 'tick every correct answer' : 'select the correct answer'})</small>
            </label>
            {q.options.map((o, oi) => (
              <div className="opt-edit" key={o.key}>
                <input
                  type={q.type === 'multiple' ? 'checkbox' : 'radio'}
                  name={`correct-${q.key}`}
                  checked={o.isCorrect}
                  onChange={() => markCorrect(q, o.key)}
                  aria-label={`Mark answer ${oi + 1} as correct`}
                />
                {q.type === 'truefalse' ? (
                  <span className="grow opt-fixed">{o.text}</span>
                ) : (
                  <>
                    <input className="input" placeholder={`Answer ${oi + 1}`} value={o.text} onChange={(e) => patchOption(q.key, o.key, { text: e.target.value })} />
                    <button type="button" className="mini-btn" title="Remove answer" disabled={q.options.length <= 2} onClick={() => removeOption(q, o.key)}>
                      <X size={15} />
                    </button>
                  </>
                )}
              </div>
            ))}
            {q.type !== 'truefalse' && q.options.length < 6 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => addOption(q)}>
                <Plus size={16} /> Add answer
              </button>
            )}
          </div>
        </div>
      ))}

      <button type="button" className="btn btn-outline" onClick={addQuestion}>
        <Plus size={18} /> Add question
      </button>

      <div className="sticky-actions">
        <span className="muted">
          {form.questions.length} {form.questions.length === 1 ? 'question' : 'questions'} · {totalPoints} points
        </span>
        <div className="row">
          <Link to={listPath} className="btn btn-ghost">
            Cancel
          </Link>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? <Spinner size={18} /> : <Save size={18} />} {isEdit ? 'Save quiz' : 'Create quiz'}
          </button>
        </div>
      </div>
    </div>
  );
}