import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Award, Check } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import CertificateCard from '../components/CertificateCard.jsx';
import { Alert, PageLoader, Spinner } from '../components/Feedback.jsx';
import { useToast } from '../context/ToastContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

function Requirement({ done, title, detail, to }) {
  return (
    <li className={`req${done ? ' done' : ''}`}>
      <span className="dot">{done && <Check size={12} />}</span>
      <div className="grow">
        <strong>{title}</strong>
        <small className="muted">{detail}</small>
      </div>
      {!done && to && (
        <Link className="btn btn-outline btn-sm" to={to}>
          Open
        </Link>
      )}
    </li>
  );
}

export default function CourseCertificate() {
  usePageTitle('Certificate');
  const { courseId } = useOutletContext();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, info: null, cert: null, error: '' });
  const [claiming, setClaiming] = useState(false);

  const load = async () => {
    try {
      const res = await api.get(`/student/courses/${courseId}/certificate/eligibility`);
      let cert = null;
      if (res.data.certificate) {
        const list = await api.get('/student/certificates');
        cert = list.data.certificates.find((c) => c.certificateId === res.data.certificate.certificateId) || null;
      }
      setState({ loading: false, info: res.data, cert, error: '' });
    } catch (err) {
      setState({ loading: false, info: null, cert: null, error: errorMessage(err) });
    }
  };

  useEffect(() => {
    setState({ loading: true, info: null, cert: null, error: '' });
    load();
   
  }, [courseId]);

  const claim = async () => {
    setClaiming(true);
    try {
      await api.post(`/student/courses/${courseId}/certificate`);
      toast.success('Your certificate has been issued.');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setClaiming(false);
    }
  };

  if (state.loading) return <PageLoader />;
  if (state.error) return <Alert type="error">{state.error}</Alert>;

  const { info, cert } = state;
  const d = info.details;

  return (
    <div>
      <div className="page-head">
        <h1 style={{ fontSize: '1.8rem' }}>Certificate</h1>
        <p className="muted">Complete every requirement and your certificate is issued automatically.</p>
      </div>

      {cert ? (
        <div style={{ maxWidth: 560 }}>
          {cert.status === 'revoked' && <Alert type="error">This certificate was revoked by an administrator.</Alert>}
          {cert.status !== 'revoked' && <Alert type="success">Congratulations! You earned this certificate.</Alert>}
          <CertificateCard cert={cert} />
        </div>
      ) : (
        <>
          <ul className="req-list">
            <Requirement
              done={d.lessons.done}
              title="Complete all lessons"
              detail={d.lessons.total ? `${d.lessons.completed} of ${d.lessons.total} lessons completed` : 'This course has no lessons yet'}
              to={`/learn/${courseId}`}
            />
            <Requirement
              done={d.quizzes.done}
              title="Pass all quizzes"
              detail={d.quizzes.total ? `${d.quizzes.passed} of ${d.quizzes.total} quizzes passed` : 'This course has no quizzes'}
              to={`/learn/${courseId}/quizzes`}
            />
            <Requirement
              done={d.assignments.done}
              title="Pass all assignments"
              detail={d.assignments.total ? `${d.assignments.passed} of ${d.assignments.total} assignments graded at or above the passing mark` : 'This course has no assignments'}
              to={`/learn/${courseId}/assignments`}
            />
          </ul>

          {info.eligible ? (
            <div className="card center" style={{ maxWidth: 520 }}>
              <Award size={36} style={{ color: 'var(--brand-2)' }} />
              <h3>You met every requirement</h3>
              <p className="muted">Your certificate is ready to be issued.</p>
              <button className="btn btn-primary btn-lg" onClick={claim} disabled={claiming}>
                {claiming ? <Spinner size={18} /> : 'Get my certificate'}
              </button>
            </div>
          ) : (
            <Alert type="info">A certificate is issued as soon as the last requirement is met. A quiz you passed or an assignment that was graded updates this list.</Alert>
          )}
        </>
      )}
    </div>
  );
}