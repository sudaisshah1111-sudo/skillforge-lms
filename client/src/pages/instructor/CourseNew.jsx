import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api from '../../services/api.js';
import CourseDetailsForm from '../../components/CourseDetailsForm.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';

export default function CourseNew() {
  usePageTitle('New course');
  const navigate = useNavigate();
  const toast = useToast();

  const create = async (values) => {
    const res = await api.post('/instructor/courses', values);
    toast.success('Course created. Now add modules and lessons.');
    navigate(`/instructor/courses/${res.data.course._id}`, { replace: true });
  };

  return (
    <div className="container section narrow">
      <Link to="/instructor/courses" className="link back-link">
        <ArrowLeft size={16} /> My courses
      </Link>
      <div className="page-head">
        <h1>Create a course</h1>
        <p className="muted">It starts as a draft. Students cannot see it until you publish it.</p>
      </div>
      <div className="card">
        <CourseDetailsForm submitLabel="Create course" onSubmit={create} />
      </div>
    </div>
  );
}