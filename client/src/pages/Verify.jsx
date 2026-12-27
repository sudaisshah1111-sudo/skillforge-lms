import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Search, ShieldAlert, ShieldX } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import { Alert, Spinner } from '../components/Feedback.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { formatDate } from '../utils/format.js';

const STATUS = {
  valid: { cls: 'ok', Icon: BadgeCheck, title: 'Valid certificate' },
  revoked: { cls: 'warn', Icon: ShieldAlert, title: 'Certificate revoked' },
  invalid: { cls: 'bad', Icon: ShieldX, title: 'Certificate not found' },
};


export default function Verify() {
  usePageTitle('Verify a certificate');
  const { certificateId } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(certificateId || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    setInput(certificateId || '');
    setResult(null);
    setProblem('');
    if (!certificateId) return undefined;

    let cancelled = false;
    setLoading(true);
    api
      .get(`/verify/${encodeURIComponent(certificateId)}`)
      .then((res) => {
        if (!cancelled) setResult(res.data);
      })
      .catch((err) => {
        if (cancelled) return;
        // An unknown ID is a normal answer (404 with status "invalid"), not a failure
        if (err.response?.data?.status) setResult(err.response.data);
        else setProblem(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [certificateId]);

  const submit = (e) => {
    e.preventDefault();
    if (input.trim()) navigate(`/verify/${encodeURIComponent(input.trim())}`);
  };

  const view = result ? STATUS[result.status] || STATUS.invalid : null;
  const cert = result?.certificate;

  return (
    <div className="container section verify-page">
      <div className="page-head center">
        <h1>Verify a certificate</h1>
        <p className="muted">Enter the certificate ID printed on the PDF, or scan its QR code.</p>
      </div>

      <form className="verify-box verify-form" onSubmit={submit}>
        <div className="input-wrap grow">
          <Search size={18} className="field-icon" />
          <input
            className="input"
            placeholder="SF-XXXX-XXXX-XXXX-XXXX"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Certificate ID"
          />
        </div>
        <button className="btn btn-primary" type="submit">
          Verify
        </button>
      </form>

      {loading && (
        <div className="center" style={{ padding: '2rem' }}>
          <Spinner size={30} />
        </div>
      )}
      {problem && <Alert type="error">{problem}</Alert>}

      {view && !loading && (
        <div className={`verify-card verify-${view.cls}`}>
          <div className="verify-status">
            <view.Icon size={44} />
            <div>
              <h2>{view.title}</h2>
              <p>{result.message}</p>
            </div>
          </div>
          {cert && (
            <dl className="kv">
              <div>
                <dt>Awarded to</dt>
                <dd>{cert.studentName}</dd>
              </div>
              <div>
                <dt>Course</dt>
                <dd>{cert.courseTitle}</dd>
              </div>
              <div>
                <dt>Instructor</dt>
                <dd>{cert.instructorName}</dd>
              </div>
              <div>
                <dt>Completed on</dt>
                <dd>{formatDate(cert.completedAt)}</dd>
              </div>
              <div>
                <dt>Certificate ID</dt>
                <dd>
                  <code>{cert.certificateId}</code>
                </dd>
              </div>
              {result.status === 'revoked' && result.revokedAt && (
                <div>
                  <dt>Revoked on</dt>
                  <dd>{formatDate(result.revokedAt)}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}
    </div>
  );
}