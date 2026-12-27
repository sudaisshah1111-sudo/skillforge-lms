import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Layers, Users } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { capitalize, plural } from '../utils/format.js';


export function Thumb({ src, title }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="thumb-fallback">
        <BookOpen size={40} />
      </div>
    );
  }
  return <img src={src} alt={title} loading="lazy" onError={() => setFailed(true)} />;
}

export default function CourseCard({ course }) {
  return (
    <Link to={`/courses/${course._id}`} className="course-card">
      <div className="thumb">
        <Thumb src={course.thumbnail} title={course.title} />
        <span className={`badge badge-${course.level}`}>{capitalize(course.level)}</span>
      </div>
      <div className="course-body">
        <span className="chip">{course.category}</span>
        <h3>{course.title}</h3>
        <p className="muted clamp-2">{course.description}</p>
        <div className="instructor-row">
          <Avatar name={course.instructor?.name} src={course.instructor?.avatar} size={26} />
          <span>{course.instructor?.name || 'Instructor'}</span>
        </div>
        <div className="meta-row">
          <span>
            <Layers size={15} /> {plural(course.lessonCount ?? 0, 'lesson')}
          </span>
          <span>
            <Users size={15} /> {plural(course.studentCount ?? 0, 'student')}
          </span>
        </div>
      </div>
    </Link>
  );
}

export const CourseCardSkeleton = () => (
  <div className="course-card" aria-hidden="true">
    <div className="thumb skeleton" />
    <div className="course-body">
      <div className="skeleton sk-line short" />
      <div className="skeleton sk-line" />
      <div className="skeleton sk-line" />
    </div>
  </div>
);