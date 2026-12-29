import { useOutletContext } from 'react-router-dom';
import api from '../../services/api.js';
import CourseForm from '../../components/CourseForm.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';

export default function CourseSettings() {
  usePageTitle('Course settings');
  const { course, courseId, reload } = useOutletContext();
  const toast = useToast();

  const save = async (values) => {
    await api.put(`/instructor/courses/${courseId}`, values);
    toast.success('Course details saved.');
    await reload();
  };

 
  return (
    <div className="card form-card">
      <CourseForm key={course.updatedAt} initial={course} submitLabel="Save changes" onSubmit={save} />
    </div>
  );
}