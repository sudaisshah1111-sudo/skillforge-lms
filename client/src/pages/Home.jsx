import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, BookOpenCheck, FileUp, Search, Timer } from 'lucide-react';
import api from '../services/api.js';
import CourseCard, { CourseCardSkeleton } from '../components/CourseCard.jsx';
import { EmptyState } from '../components/Feedback.jsx';
import { homePathFor, useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

const FEATURES = [
  { icon: BookOpenCheck, title: 'Structured learning', text: 'Modules and lessons in text, video and downloads, with progress you can resume any time.' },
  { icon: Timer, title: 'Timed quizzes', text: 'Randomised questions, instant grading and a timer enforced on the server.' },
  { icon: FileUp, title: 'Graded assignments', text: 'Upload your work securely and read your instructor\'s marks and feedback.' },
  { icon: BadgeCheck, title: 'Verifiable certificates', text: 'Every certificate has a unique ID and QR code that anyone can check online.' },
];

const STEPS = [
  { title: 'Pick a course', text: 'Search the catalog by topic, level or instructor and enroll in one click.' },
  { title: 'Learn and prove it', text: 'Finish the lessons, pass the quizzes and get your assignments graded.' },
  { title: 'Share your certificate', text: 'Download the PDF and share the link. Employers can verify it in seconds.' },
];


const qrOn = (i) => (i % 2 === 0) !== (Math.floor(i / 7) % 3 === 0);

export default function Home() {
  usePageTitle('');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [certId, setCertId] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/courses', { params: { limit: 3, sort: 'newest' } })
      .then((res) => {
        if (!cancelled) setCourses(res.data.courses);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const verify = (e) => {
    e.preventDefault();
    if (certId.trim()) navigate(`/verify/${encodeURIComponent(certId.trim())}`);
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">
              <BadgeCheck size={16} /> Certificates you can verify
            </span>
            <h1>
              Forge your skills.
              <br />
              <span className="gradient-text">Earn proof that counts.</span>
            </h1>
            <p className="hero-text">
              SkillForge is a learning platform where instructors publish courses, students learn at their own pace, and every
              completed course ends with a certificate that anyone can verify.
            </p>
            <div className="hero-actions">
              {user ? (
                <Link to={homePathFor(user.role)} className="btn btn-primary btn-lg">
                  Go to my dashboard <ArrowRight size={18} />
                </Link>
              ) : (
                <Link to="/register" className="btn btn-primary btn-lg">
                  Get started free <ArrowRight size={18} />
                </Link>
              )}
              <Link to="/courses" className="btn btn-outline btn-lg">
                Browse courses
              </Link>
            </div>
            <div className="pill-row">
              <span className="pill">Server-timed quizzes</span>
              <span className="pill">QR-verified certificates</span>
              <span className="pill">Instructor tools</span>
            </div>
          </div>

          <div className="cert-preview" aria-hidden="true">
            <div className="cert-top">
              <span className="cert-brand">SKILLFORGE LMS</span>
              <BadgeCheck size={22} />
            </div>
            <h3>Certificate of Completion</h3>
            <p className="muted">This is to certify that</p>
            <div className="cert-name">Your Name</div>
            <p className="muted">has successfully completed</p>
            <strong>Web Development Fundamentals</strong>
            <div className="cert-bottom">
              <div className="cert-qr">
                {Array.from({ length: 49 }).map((_, i) => (
                  <i key={i} className={qrOn(i) ? 'on' : ''} />
                ))}
              </div>
              <div>
                <small className="muted">Certificate ID</small>
                <code>SF-7KQ2-M9XA-4HTR-WB3N</code>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="feature-grid">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div className="feature" key={title}>
                <span className="feature-icon">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Fresh on SkillForge</h2>
              <p className="muted">The newest published courses.</p>
            </div>
            <Link to="/courses" className="btn btn-outline btn-sm">
              View all <ArrowRight size={16} />
            </Link>
          </div>
          {loading ? (
            <div className="course-grid">
              {[1, 2, 3].map((n) => (
                <CourseCardSkeleton key={n} />
              ))}
            </div>
          ) : courses.length ? (
            <div className="course-grid">
              {courses.map((c) => (
                <CourseCard key={c._id} course={c} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpenCheck}
              title="No courses yet"
              text="Be the first to teach on SkillForge."
              action={
                <Link to="/register?role=instructor" className="btn btn-primary btn-sm">
                  Become an instructor
                </Link>
              }
            />
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>How it works</h2>
          </div>
          <div className="steps">
            {STEPS.map((s) => (
              <div className="step" key={s.title}>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="verify-band">
            <div>
              <h2>Check a certificate</h2>
              <p className="muted">Paste the certificate ID printed on the PDF to see if it is valid.</p>
            </div>
            <form className="verify-box" onSubmit={verify}>
              <div className="input-wrap grow">
                <Search size={18} className="field-icon" />
                <input
                  className="input"
                  placeholder="SF-XXXX-XXXX-XXXX-XXXX"
                  value={certId}
                  onChange={(e) => setCertId(e.target.value)}
                  aria-label="Certificate ID"
                />
              </div>
              <button className="btn btn-primary" type="submit">
                Verify
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Have something to teach?</h2>
              <p>Create a course, build quizzes, grade assignments and watch your students earn certificates.</p>
            </div>
            <Link to="/register?role=instructor" className="btn btn-lg btn-light">
              Become an instructor <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}