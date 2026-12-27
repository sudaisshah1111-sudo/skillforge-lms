import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Download, ExternalLink, FileText, Play } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import Markdown from '../components/Markdown.jsx';
import { Alert, PageLoader, Spinner } from '../components/Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { fileNameFromUrl, toEmbedUrl } from '../utils/media.js';

const TYPE_LABEL = { text: 'Reading', video: 'Video', file: 'Download' };
const TYPE_ICON = { text: FileText, video: Play, file: Download };

export default function LessonView() {
  const { lessonId } = useParams();
  const { data, courseId, refresh } = useOutletContext();
  const navigate = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, error: '', lesson: null, completed: false, prevLessonId: null, nextLessonId: null });
  const [busy, setBusy] = useState(false);

  usePageTitle(state.lesson?.title);

 
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    api
      .get(`/student/lessons/${lessonId}`)
      .then((res) => {
        if (cancelled) return;
        setState({
          loading: false,
          error: '',
          lesson: res.data.lesson,
          completed: res.data.completed,
          prevLessonId: res.data.prevLessonId,
          nextLessonId: res.data.nextLessonId,
        });
      })
      .catch((err) => {
        if (!cancelled) setState((s) => ({ ...s, loading: false, error: errorMessage(err), lesson: null }));
      });
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  const lessonPath = (id) => `/learn/${courseId}/lessons/${id}`;

  const complete = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/student/lessons/${lessonId}/complete`);
      setState((s) => ({ ...s, completed: true }));
      await refresh();
      if (res.data.certificateIssued) {
        toast.success('Course complete! Your certificate has been issued.');
        navigate(`/learn/${courseId}/certificate`);
      } else {
        toast.success('Lesson completed.');
        if (state.nextLessonId) navigate(lessonPath(state.nextLessonId));
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (state.loading) return <PageLoader />;
  if (state.error || !state.lesson) {
    return (
      <div className="card">
        <Alert type="info">{state.error || 'Lesson not found.'}</Alert>
        <Link className="btn btn-primary btn-sm" to={`/learn/${courseId}`}>
          Go to my next lesson
        </Link>
      </div>
    );
  }

  const { lesson, completed, prevLessonId, nextLessonId } = state;
  const Icon = TYPE_ICON[lesson.type] || FileText;
  const moduleTitle = data.syllabus.find((m) => m.lessons.some((l) => l._id === lesson._id))?.title;
  const embed = lesson.type === 'video' ? toEmbedUrl(lesson.videoUrl) : null;
  const safeFile = /^https?:\/\//i.test(lesson.fileUrl || '');

  return (
    <article className="card lesson-card">
      <div className="lesson-head">
        <small className="muted">{moduleTitle}</small>
        <h1 style={{ fontSize: '1.8rem' }}>{lesson.title}</h1>
        <span className="chip">
          <Icon size={13} style={{ verticalAlign: '-2px' }} /> {TYPE_LABEL[lesson.type]}
        </span>
      </div>

      {lesson.type === 'text' && <Markdown>{lesson.content}</Markdown>}

      {lesson.type === 'video' &&
        (embed ? (
          <div className="video-frame">
            <iframe
              src={embed}
              title={lesson.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        ) : (
          <Alert type="info">This video cannot be shown here. Open it directly: <a className="link" href={lesson.videoUrl} target="_blank" rel="noopener noreferrer">{lesson.videoUrl}</a></Alert>
        ))}

      {lesson.type === 'file' &&
        (safeFile ? (
          <div className="file-card">
            <span className="feature-icon" style={{ marginBottom: 0 }}>
              <Download size={22} />
            </span>
            <div className="grow">
              <strong>{fileNameFromUrl(lesson.fileUrl)}</strong>
              <div className="muted">Downloadable material for this lesson</div>
            </div>
            <a className="btn btn-primary" href={lesson.fileUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> Open file
            </a>
          </div>
        ) : (
          <Alert type="error">This file link is not valid. Please tell your instructor.</Alert>
        ))}

      <div className="lesson-actions">
        {prevLessonId ? (
          <Link className="btn btn-outline" to={lessonPath(prevLessonId)}>
            <ArrowLeft size={16} /> Previous
          </Link>
        ) : (
          <span />
        )}
        <div className="row wrap">
          {completed && (
            <span className="badge badge-beginner">
              <Check size={14} /> Completed
            </span>
          )}
          {!completed && (
            <button className="btn btn-primary" onClick={complete} disabled={busy}>
              {busy ? <Spinner size={18} /> : nextLessonId ? 'Mark complete and continue' : 'Mark as complete'}
            </button>
          )}
          {completed && nextLessonId && (
            <Link className="btn btn-primary" to={lessonPath(nextLessonId)}>
              Next lesson <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </div>

      {data.progress.percent === 100 && (
        <div style={{ marginTop: '1.2rem' }}>
          <Alert type="success">
            You finished every lesson. Next: <Link className="link" to={`/learn/${courseId}/quizzes`}>quizzes</Link>,{' '}
            <Link className="link" to={`/learn/${courseId}/assignments`}>assignments</Link> and your{' '}
            <Link className="link" to={`/learn/${courseId}/certificate`}>certificate</Link>.
          </Alert>
        </div>
      )}
    </article>
  );
}