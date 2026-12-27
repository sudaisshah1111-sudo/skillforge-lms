import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/Feedback.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="container section">
      <EmptyState
        icon={Compass}
        title="404: this page does not exist"
        text="The link may be broken or the page was moved."
        action={
          <Link to="/" className="btn btn-primary btn-sm">
            Go home
          </Link>
        }
      />
    </div>
  );
}