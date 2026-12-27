import { Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { EmptyState } from '../components/Feedback.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function ComingSoon({ title, phase, text }) {
  usePageTitle(title);
  return (
    <div className="container section">
      <EmptyState
        icon={Hammer}
        title={`${title} is being built`}
        text={`${text} (${phase})`}
        action={
          <Link to="/courses" className="btn btn-primary btn-sm">
            Browse courses
          </Link>
        }
      />
    </div>
  );
}