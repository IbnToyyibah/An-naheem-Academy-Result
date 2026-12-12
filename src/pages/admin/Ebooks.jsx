import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, FileText, Image, Trash2, Upload, BookOpenText, X } from 'lucide-react';
import { api, apiUrl } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const classes = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];
const storyBooks = { subject_name: 'Story Books', id: 'story-books', class_levels: ['junior', 'senior'] };
const panel = 'rounded-lg border border-line bg-white p-5 shadow-panel max-[520px]:p-3.5';

function levelFor(className) {
  return className.startsWith('SS') ? 'senior' : 'junior';
}

function formatSize(bytes) {
  if (!bytes) return '';
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Ebooks({ studentView = false }) {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [ebooks, setEbooks] = useState([]);
  const [filterClass, setFilterClass] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [form, setForm] = useState({ title: '', description: '', className: '', subjectName: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reading, setReading] = useState(null);
  const isAdmin = !studentView && user?.role === 'admin';

  const selectedClass = form.className || 'JSS 1';
  const availableSubjects = useMemo(() => {
    const level = levelFor(selectedClass);
    return [...subjects.filter((subject) => (subject.class_levels?.length ? subject.class_levels : ['junior']).includes(level)), storyBooks];
  }, [selectedClass, subjects]);
  const filterSubjects = useMemo(() => {
    if (!filterClass) return subjects;
    const level = levelFor(filterClass);
    return [...subjects.filter((subject) => (subject.class_levels?.length ? subject.class_levels : ['junior']).includes(level)), storyBooks];
  }, [filterClass, subjects]);

  async function loadEbooks() {
    const query = new URLSearchParams();
    if (studentView || user?.role === 'student' || user?.role === 'parent') {
      if (user?.class_name) query.set('className', user.class_name);
    } else if (filterClass) query.set('className', filterClass);
    if (filterSubject) query.set('subject', filterSubject);
    const endpoint = isAdmin ? '/admin/ebooks' : '/ebooks';
    setEbooks(await api(`${endpoint}${query.size ? `?${query}` : ''}`));
  }

  useEffect(() => {
    if (!isAdmin) return;
    api('/subjects')
      .then((subjectList) => {
        setSubjects(subjectList);
      })
      .catch((err) => setError(err.message));
  }, [isAdmin]);

  useEffect(() => {
    if (filterSubject && !filterSubjects.some((subject) => subject.subject_name === filterSubject)) setFilterSubject('');
  }, [filterSubject, filterSubjects]);

  useEffect(() => {
    loadEbooks().catch((err) => setError(err.message));
  }, [filterClass, filterSubject, studentView, user?.class_name, user?.role]);

  useEffect(() => {
    if (!availableSubjects.some((subject) => subject.subject_name === form.subjectName)) {
      setForm((current) => ({ ...current, subjectName: availableSubjects[0]?.subject_name || '' }));
    }
  }, [availableSubjects, form.subjectName]);

  async function handleUpload(event) {
    event.preventDefault();
    const uploadForm = event.currentTarget;
    setError('');
    setNotice('');
    if (!file) return setError('Choose a PDF, Word, PNG, or JPEG file.');
    if (file.size > 25 * 1024 * 1024) return setError('The ebook file must be 25 MB or smaller.');
    const data = new FormData();
    data.append('title', form.title);
    data.append('description', form.description);
    data.append('className', form.className);
    data.append('subjectName', form.subjectName);
    data.append('file', file);
    setBusy(true);
    try {
      await api('/admin/ebooks', { method: 'POST', body: data, timeout: 120000 });
      setForm((current) => ({ ...current, title: '', description: '' }));
      setFile(null);
      uploadForm.reset();
      setNotice('Ebook uploaded successfully.');
      await loadEbooks();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteEbook(ebook) {
    if (!confirm(`Delete “${ebook.title}”?`)) return;
    setError('');
    try {
      await api(`/admin/ebooks/${ebook.id}`, { method: 'DELETE' });
      setEbooks((items) => items.filter((item) => item.id !== ebook.id));
      setNotice('Ebook deleted.');
    } catch (err) {
      setError(err.message);
    }
  }

  function openReader(ebook) {
    if (ebook.file_format === 'pdf' || ['png', 'jpg', 'jpeg'].includes(ebook.file_format)) setReading(ebook);
    else window.open(ebookFileUrl(ebook), '_blank', 'noopener,noreferrer');
  }

  function ebookFileUrl(ebook, download = false) {
    const separator = ebook.file_access_url.includes('?') ? '&' : '?';
    return `${apiUrl(ebook.file_access_url)}${download ? `${separator}download=1` : ''}`;
  }

  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="flex items-center gap-2"><BookOpen size={21} /> Ebook Library</h1><p className="mb-0">{studentView ? `${user?.first_name || 'Student'} ${user?.last_name || ''} · ${user?.class_name || 'Your class materials'}` : 'Upload and organize learning materials for JSS 1 through SS 3.'}</p></div>
        {isAdmin && <span className="rounded-full bg-primary-soft px-3 py-1.5 font-bold text-primary-dark">PDF · Word · PNG · JPEG</span>}
      </header>

      {isAdmin && <section className={panel}>
        <h2 className="mb-4 flex items-center gap-2"><Upload size={17} /> Upload an ebook</h2>
        <form className="grid grid-cols-2 gap-3.5 max-[760px]:grid-cols-1" onSubmit={handleUpload}>
          <label className="grid gap-1.5 font-bold text-[#344054]">Ebook title
            <input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Algebra Revision Notes" />
          </label>
          <label className="col-span-2 grid gap-1.5 font-bold text-[#344054] max-[760px]:col-span-1">Short description
            <textarea maxLength={500} rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="A few notes about the topics, chapters, or skills inside this book." />
          </label>
          <label className="grid gap-1.5 font-bold text-[#344054]">Class
            <select required value={form.className} onChange={(event) => setForm({ ...form, className: event.target.value, subjectName: '' })}>
              <option value="">Select class</option>{classes.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 font-bold text-[#344054]">Subject
            <select required value={form.subjectName} onChange={(event) => setForm({ ...form, subjectName: event.target.value })}>
              <option value="">Select subject</option>{availableSubjects.map((subject) => <option key={subject.id || subject.subject_name} value={subject.subject_name}>{subject.subject_name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 font-bold text-[#344054]">File (maximum 25 MB)
            <input required type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          </label>
          <div className="col-span-2 flex items-center gap-3 max-[760px]:col-span-1 max-[760px]:flex-wrap">
            <button className="primary min-w-40" type="submit" disabled={busy || !form.className || !form.subjectName}>{busy ? 'Uploading…' : 'Upload ebook'}</button>
            <span className="text-xs text-muted">{file ? `${file.name}${file.size ? ` · ${formatSize(file.size)}` : ''}` : 'Accepted: PDF, DOC, DOCX, PNG, JPG, JPEG'}</span>
          </div>
        </form>
        {error && <p role="alert" className="error mt-3">{error}</p>}
        {notice && <p role="status" className="success mt-3">{notice}</p>}
      </section>}

      <section className={panel}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2>{studentView || user?.role === 'student' ? 'Your class ebooks' : 'Ebook collection'}</h2><p className="mb-0">{studentView || user?.role === 'student' ? 'Browse and download books assigned to your class.' : 'Filter by class, then by a subject available at that level.'}</p></div>
          <strong className="text-muted">{ebooks.length} {ebooks.length === 1 ? 'ebook' : 'ebooks'}</strong>
        </div>
        {isAdmin && <div className="mb-4 grid max-w-2xl grid-cols-2 gap-3 max-[520px]:grid-cols-1">
          <label className="grid gap-1.5 font-bold text-[#344054]">Class filter
            <select value={filterClass} onChange={(event) => { setFilterClass(event.target.value); setFilterSubject(''); }}><option value="">All classes</option>{classes.map((name) => <option key={name}>{name}</option>)}</select>
          </label>
          <label className="grid gap-1.5 font-bold text-[#344054]">Subject filter
            <select value={filterSubject} onChange={(event) => setFilterSubject(event.target.value)}><option value="">All subjects</option>{filterSubjects.map((subject) => <option key={subject.id || subject.subject_name} value={subject.subject_name}>{subject.subject_name}</option>)}</select>
          </label>
        </div>}
        {ebooks.length ? <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
          {ebooks.map((ebook) => <article className="flex min-w-0 items-start gap-3 rounded-lg border border-line bg-slate-50 p-4" key={ebook.id}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-primary">{['png', 'jpg', 'jpeg'].includes(ebook.file_format) ? <Image size={19} /> : <FileText size={19} />}</span>
            <div className="min-w-0 flex-1"><h3 className="mb-1 break-words font-extrabold">{ebook.title}</h3><p className="mb-2 text-xs">{ebook.class_name} · {ebook.subject_name} · {ebook.file_format.toUpperCase()}</p>{ebook.description && <p className="mb-2 line-clamp-3 text-sm text-muted">{ebook.description}</p>}<p className="mb-0 break-all text-xs text-muted">{ebook.file_name}</p></div>
            <div className="flex shrink-0 gap-1">
              <button className="icon" onClick={() => openReader(ebook)} aria-label={`Read ${ebook.title}`} title="Read here"><BookOpenText size={17} /></button>
              <a className="icon" href={ebookFileUrl(ebook, true)} aria-label={`Download ${ebook.title}`} title="Download"><Download size={17} /></a>
              {isAdmin && <button className="icon text-accent" onClick={() => deleteEbook(ebook)} aria-label={`Delete ${ebook.title}`} title="Delete"><Trash2 size={17} /></button>}
            </div>
          </article>)}
        </div> : <div className="rounded-lg border border-dashed border-line p-8 text-center text-muted">No ebooks found for these filters.</div>}
      </section>
      {reading && <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label={`Reading ${reading.title}`} onClick={() => setReading(null)}>
        <section className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
          <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="min-w-0"><h2 className="truncate">{reading.title}</h2><p className="mb-0 text-xs">{reading.class_name} · {reading.subject_name}</p></div>
            <div className="flex shrink-0 gap-2"><a className="icon" href={ebookFileUrl(reading, true)} aria-label="Download ebook"><Download size={17} /></a><button className="icon" onClick={() => setReading(null)} aria-label="Close reader"><X size={18} /></button></div>
          </header>
          <div className="min-h-0 flex-1 bg-slate-100 p-2">
            {reading.file_format === 'pdf'
              ? <iframe className="h-full w-full rounded border-0 bg-white" title={reading.title} src={ebookFileUrl(reading)} />
              : <div className="grid h-full place-items-center overflow-auto"><img className="max-h-full max-w-full object-contain" src={ebookFileUrl(reading)} alt={reading.title} /></div>}
          </div>
        </section>
      </div>}
    </section>
  );
}
