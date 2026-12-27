import { BadgeCheck, BookOpenCheck, Timer } from 'lucide-react';


export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <aside className="auth-art">
        <div>
          <h2>
            Forge skills that <span className="gradient-text">get you certified.</span>
          </h2>
          <ul>
            <li>
              <BookOpenCheck size={20} /> Learn at your own pace and pick up where you left off
            </li>
            <li>
              <Timer size={20} /> Prove it with timed quizzes and graded assignments
            </li>
            <li>
              <BadgeCheck size={20} /> Earn a certificate that anyone can verify with a QR code
            </li>
          </ul>
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </section>
    </div>
  );
}