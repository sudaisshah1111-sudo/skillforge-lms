import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import CertificateCard from '../components/CertificateCard.jsx';
import { Alert, EmptyState, PageLoader } from '../components/Feedback.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function MyCertificates() {
  usePageTitle('My certificates');
  const [state, setState] = useState({ loading: true, certificates: [], error: '' });

  useEffect(() => {
    let cancelled = false;
    api
      .get('/student/certificates')
      .then((res) => {
        if (!cancelled) setState({ loading: false, certificates: res.data.certificates, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, certificates: [], error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading) return <PageLoader />;

  return (
    <div className="container section">
      <div className="page-head">
        <h1>My certificates</h1>
        <p className="muted">Download the PDF or share the verification link. Anyone can check a certificate without logging in.</p>
      </div>
      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.error && state.certificates.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates yet"
          text="Finish a course (lessons, quizzes and assignments) to earn your first one."
          action={
            <Link to="/my-courses" className="btn btn-primary btn-sm">
              Go to my courses
            </Link>
          }
        />
      ) : (
        <div className="cert-grid">
          {state.certificates.map((c) => (
            <CertificateCard key={c.certificateId} cert={c} />
          ))}
        </div>
      )}
    </div>
  );
}