import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, FileText, Layers, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../services/api.js';
import LessonEditor from '../../components/LessonEditor.jsx';
import { Spinner } from '../../components/Feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import usePageTitle from '../../hooks/usePageTitle.js';

const TYPE_ICON = { text: FileText, video: Play, file: Download };
const TYPE_LABEL = { text: 'Reading', video: 'Video', file: 'File' };

const IconBtn = ({ icon: Icon, label, onClick, disabled, danger }) => (
  <button type="button" className={`icon-btn sm${danger ? ' danger' : ''}`} onClick={onClick} disabled={disabled} aria-label={label} title={label}>
    <Icon size={15} />
  </button>
);

export default function ContentBuilder() {
  usePageTitle('Course content');
  const { courseId, syllabus, reload } = useOutletContext();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [newModule, setNewModule] = useState('');
  const [rename, setRename] = useState(null); // { id, title }
  const [lessonModal, setLessonModal] = useState(null); // { moduleId, lesson }

  // Runs one change on the server, then reloads the course. Everything is locked while it runs.
  const run = async (key, request, success) => {
    setBusy(key);
    try {
      await request();
      if (success) toast.success(success);
      await reload();
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy('');
    }
  };

  const addModule = async (e) => {
    e.preventDefault();
    const title = newModule.trim();
    if (!title) return toast.error('Give the module a title.');
    const ok = await run('add-module', () => api.post(`/instructor/courses/${courseId}/modules`, { title }), 'Module added.');
    if (ok) setNewModule('');
    return undefined;
  };

  const saveRename = async (e) => {
    e.preventDefault();
    const title = rename.title.trim();
    if (!title) return toast.error('The module needs a title.');
    const ok = await run('rename', () => api.put(`/instructor/modules/${rename.id}`, { title }), 'Module renamed.');
    if (ok) setRename(null);
    return undefined;
  };

  const deleteModule = (m) => {
    const text = m.lessons.length
      ? `Delete "${m.title}" and its ${m.lessons.length} lesson(s)?`
      : `Delete the empty module "${m.title}"?`;
    if (window.confirm(text)) run(`del-${m._id}`, () => api.delete(`/instructor/modules/${m._id}`), 'Module deleted.');
  };

  const deleteLesson = (l) => {
    if (window.confirm(`Delete the lesson "${l.title}"?`)) run(`del-${l._id}`, () => api.delete(`/instructor/lessons/${l._id}`), 'Lesson deleted.');
  };

  const move = (kind, id, direction) => run(`move-${id}`, () => api.patch(`/instructor/${kind}/${id}/move`, { direction }));

  const locked = !!busy;

  return (
    <div>
      <div className="page-head">
        <h2 style={{ fontSize: '1.4rem' }}>Modules and lessons</h2>
        <p className="muted">Students follow the order you set here. Use the arrows to reorder.</p>
      </div>

      {syllabus.length === 0 && (
        <div className="card center" style={{ marginBottom: '1rem' }}>
          <Layers size={32} style={{ color: 'var(--brand-2)' }} />
          <h3>Start with a module</h3>
          <p className="muted" style={{ margin: 0 }}>
            A module groups lessons, for example "Getting started". Add your first one below.
          </p>
        </div>
      )}

      {syllabus.map((m, mi) => (
        <div className="builder-module" key={m._id}>
          <div className="bm-head">
            <span className="bm-num">{mi + 1}</span>
            {rename?.id === m._id ? (
              <form className="bm-rename" onSubmit={saveRename}>
                <input className="input" value={rename.title} onChange={(e) => setRename({ ...rename, title: e.target.value })} maxLength={120} autoFocus aria-label="Module title" />
                <button className="btn btn-primary btn-sm" type="submit" disabled={locked}>
                  Save
                </button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setRename(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span className="bm-title grow">{m.title}</span>
                <div className="icon-actions">
                  <IconBtn icon={ArrowUp} label="Move module up" disabled={locked || mi === 0} onClick={() => move('modules', m._id, 'up')} />
                  <IconBtn icon={ArrowDown} label="Move module down" disabled={locked || mi === syllabus.length - 1} onClick={() => move('modules', m._id, 'down')} />
                  <IconBtn icon={Pencil} label="Rename module" disabled={locked} onClick={() => setRename({ id: m._id, title: m.title })} />
                  <IconBtn icon={Trash2} label="Delete module" danger disabled={locked} onClick={() => deleteModule(m)} />
                </div>
              </>
            )}
          </div>

          {m.lessons.map((l, li) => {
            const Icon = TYPE_ICON[l.type] || FileText;
            return (
              <div className="b-lesson" key={l._id}>
                <Icon size={16} />
                <span className="grow">{l.title}</span>
                <span className="chip">{TYPE_LABEL[l.type]}</span>
                <div className="icon-actions">
                  <IconBtn icon={ArrowUp} label="Move lesson up" disabled={locked || li === 0} onClick={() => move('lessons', l._id, 'up')} />
                  <IconBtn icon={ArrowDown} label="Move lesson down" disabled={locked || li === m.lessons.length - 1} onClick={() => move('lessons', l._id, 'down')} />
                  <IconBtn icon={Pencil} label="Edit lesson" disabled={locked} onClick={() => setLessonModal({ moduleId: m._id, lesson: l })} />
                  <IconBtn icon={Trash2} label="Delete lesson" danger disabled={locked} onClick={() => deleteLesson(l)} />
                </div>
              </div>
            );
          })}

          <div className="add-row">
            <button className="btn btn-outline btn-sm" onClick={() => setLessonModal({ moduleId: m._id, lesson: null })} disabled={locked}>
              <Plus size={16} /> Add lesson
            </button>
            {m.lessons.length === 0 && <small className="muted">This module has no lessons yet.</small>}
          </div>
        </div>
      ))}

      <form className="card add-row" onSubmit={addModule}>
        <input className="input grow" placeholder="New module title, for example: Getting started" value={newModule} onChange={(e) => setNewModule(e.target.value)} maxLength={120} aria-label="New module title" />
        <button className="btn btn-primary" type="submit" disabled={locked}>
          {busy === 'add-module' ? <Spinner size={18} /> : <Plus size={18} />} Add module
        </button>
      </form>

      {lessonModal && (
        <LessonEditor
          moduleId={lessonModal.moduleId}
          lesson={lessonModal.lesson}
          onClose={() => setLessonModal(null)}
          onSaved={async (message) => {
            setLessonModal(null);
            toast.success(message);
            await reload();
          }}
        />
      )}
    </div>
  );
}