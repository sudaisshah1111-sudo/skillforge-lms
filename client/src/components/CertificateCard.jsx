import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Copy, Download, ExternalLink, ShieldAlert } from 'lucide-react';
import { downloadFile, errorMessage } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { Spinner } from './Feedback.jsx';
import { formatDate } from '../utils/format.js';

// A certificate with its download, copy-link and verify buttons
export default function CertificateCard({ cert }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const revoked = cert.status === 'revoked';
  const link = `${window.location.origin}/verify/${cert.certificateId}`;

  const download = async () => {
    setBusy(true);
    try {
      await downloadFile(`/student/certificates/${cert.certificateId}/pdf`, `certificate-${cert.certificateId}.pdf`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Verification link copied.');
    } catch (e) {
      toast.info(link);
    }
  };

  return (
    <div className={`cert-card${revoked ? ' revoked' : ''}`}>
      <div className="row between">
        <span className="cert-brand">SKILLFORGE LMS</span>
        {revoked ? (
          <span className="badge badge-advanced">
            <ShieldAlert size={14} /> Revoked
          </span>
        ) : (
          <span className="badge badge-beginner">
            <BadgeCheck size={14} /> Valid
          </span>
        )}
      </div>
      <div>
        <small className="muted">Certificate of completion</small>
        <h3 style={{ margin: '0.2rem 0' }}>{cert.courseTitle}</h3>
        <p className="muted" style={{ margin: 0 }}>
          Awarded to <strong>{cert.studentName}</strong> on {formatDate(cert.completedAt)}
        </p>
      </div>
      <div>
        <small className="muted">Certificate ID</small>
        <div>
          <code>{cert.certificateId}</code>
        </div>
      </div>
      {revoked && <p className="muted" style={{ margin: 0 }}>An administrator revoked this certificate, so it can no longer be downloaded.</p>}
      <div className="row wrap">
        <button className="btn btn-primary btn-sm" onClick={download} disabled={busy || revoked}>
          {busy ? <Spinner size={16} /> : <Download size={16} />} Download PDF
        </button>
        <button className="btn btn-outline btn-sm" onClick={copy}>
          <Copy size={16} /> Copy link
        </button>
        <Link className="btn btn-ghost btn-sm" to={`/verify/${cert.certificateId}`}>
          <ExternalLink size={16} /> Verify
        </Link>
      </div>
    </div>
  );
}