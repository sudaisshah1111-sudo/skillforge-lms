import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api from '../../services/api.js';
import CourseForm from '../../components/CourseForm.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';

export default function CourseCreate() {
  usePageTitle('New course');
  const navigate = useNavigate();
  const toast = useToast();

  const create = async (values) => {
    const res = await api.post('/instructor/courses', values);
    toast.success('Course created. Now add modules and lessons.');
    navigate(`/instructor/courses/${res.data.course._id}/content`);
  };

  return (
    <div>
      <Link to="/instructor/courses" className="back-link">
        <ArrowLeft size={16} /> My courses
      </Link>
      <div className="page-head" style={{ marginTop: '0.6rem' }}>
        <h1>Create a course</h1>
        <p className="muted">It starts as a draft. Students cannot see it until you publish it.</p>
      </div>
      <div className="card form-card">
        <CourseForm submitLabel="Create course" onSubmit={create} />
      </div>
    </div>
  );
}