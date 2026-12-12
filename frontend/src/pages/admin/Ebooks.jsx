import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, FileText, Image, Trash2, Upload } from 'lucide-react';
import { api, apiUrl } from '../../services/api.js';

const classes = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];
const storyBooks = { subject_name: 'Story Books', id: 'story-books', class_levels: ['junior', 'senior'] };
const panel = 'rounded-lg border border-line bg-white p-5 shadow-panel max-[520px]:p-3.5';

function levelFor(className) {
  return className.startsWith('SS') ? 'senior' : 'junior';
}

function formatSize(bytes) {
  if (!bytes) return '';
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Ebooks() {
  const [subjects, setSubjects] = useState([]);
  const [ebooks, setEbooks] = useState([]);
  const [filterClass, setFilterClass] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [form, setForm] = useState({ title: '', description: '', classNames: [], subjectName: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const availableSubjects = useMemo(() => {
    const levels = [...new Set(form.classNames.map(levelFor))];
    return [
      ...subjects.filter((subject) => {
        const subjectLevels = subject.class_levels?.length ? subject.class_levels : ['junior'];
        return levels.every((level) => subjectLevels.includes(level));
      }),
      storyBooks
    ];
  }, [form.classNames, subjects]);

  const filterSubjects = useMemo(() => {
    if (!filterClass) return [...subjects, storyBooks];
    const level = levelFor(filterClass);
    return [...subjects.filter((subject) => (subject.class_levels?.length ? subject.class_levels : ['junior']).includes(level)), storyBooks];
  }, [filterClass, subjects]);

  async function loadEbooks() {
    const query = new URLSearchParams();
    if (filterClass) query.set('className', filterClass);
    if (filterSubject) query.set('subject', filterSubject);
    setEbooks(await api(`/admin/ebooks${query.size ? `?${query}` : ''}`));
  }

  function ebookFileUrl(ebook, download = false) {
    const separator = ebook.file_access_url.includes('?') ? '&' : '?';
    return `${apiUrl(ebook.file_access_url)}${download ? `${separator}download=1` : ''}`;
  }

  useEffect(() => {
    api('/subjects')
      .then(setSubjects)
      .catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (filterSubject && !filterSubjects.some((subject) => subject.subject_name === filterSubject)) {
      setFilterSubject('');
    }
  }, [filterSubject, filterSubjects]);

  useEffect(() => {
    loadEbooks().catch((requestError) => setError(requestError.message));
  }, [filterClass, filterSubject]);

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
    if (!file) {
      setError('Choose a PDF, Word, PNG, or JPEG file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('The ebook file must be 25 MB or smaller.');
      return;
    }

    const data = new FormData();
    data.append('title', form.title);
    data.append('description', form.description);
    data.append('classNames', JSON.stringify(form.classNames));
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
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteEbook(ebook) {
    if (!confirm(`Delete "${ebook.title}"?`)) return;
    setError('');
    setNotice('');
    try {
      await api(`/admin/ebooks/${ebook.id}`, { method: 'DELETE' });
      setEbooks((items) => items.filter((item) => item.id !== ebook.id));
      setNotice('Ebook deleted.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2"><BookOpen size={21} /> Ebook Library</h1>
          <p className="mb-0">Upload and organize learning materials for JSS 1 through SS 3.</p>
        </div>
        <span className="rounded-full bg-primary-soft px-3 py-1.5 font-bold text-primary-dark">PDF · Word · PNG · JPEG</span>
      </header>

      <section className={panel}>
        <h2 className="mb-4 flex items-center gap-2"><Upload size={17} /> Upload an ebook</h2>
        <form className="grid grid-cols-2 gap-3.5 max-[760px]:grid-cols-1" onSubmit={handleUpload}>
          <label className="grid gap-1.5 font-bold text-[#344054]">Ebook title
            <input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Algebra Revision Notes" />
          </label>
          <label className="col-span-2 grid gap-1.5 font-bold text-[#344054] max-[760px]:col-span-1">Short description
            <textarea maxLength={500} rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="A few notes about the topics, chapters, or skills inside this book." />
          </label>
          <fieldset className="grid gap-2 rounded-lg border border-line p-3">
            <legend className="px-1 font-bold text-[#344054]">Classes (select one or more)</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {classes.map((name) => (
                <label
                  key={name}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition ${
                    form.classNames.includes(name)
                      ? 'border-primary bg-primary-soft text-primary-dark shadow-sm'
                      : 'border-line bg-slate-50 text-[#344054] hover:border-primary/40 hover:bg-white'
                  }`}
                >
                  <span className="whitespace-nowrap">{name.replace(' ', '')}</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-[#1e3a8a]"
                    checked={form.classNames.includes(name)}
                    onChange={(event) => setForm((current) => ({
                      ...current,
                      classNames: event.target.checked
                        ? [...current.classNames, name]
                        : current.classNames.filter((className) => className !== name)
                    }))}
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <label className="grid content-start gap-1.5 font-bold text-[#344054]">Subject
            <select required disabled={!form.classNames.length} value={form.subjectName} onChange={(event) => setForm({ ...form, subjectName: event.target.value })}>
              <option value="">Select subject</option>{availableSubjects.map((subject) => <option key={subject.id || subject.subject_name} value={subject.subject_name}>{subject.subject_name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 font-bold text-[#344054]">File (maximum 25 MB)
            <input required type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          </label>
          <div className="col-span-2 flex items-center gap-3 max-[760px]:col-span-1 max-[760px]:flex-wrap">
            <button className="primary min-w-40" type="submit" disabled={busy || !form.classNames.length || !form.subjectName}>
              {busy ? 'Uploading…' : 'Upload ebook'}
            </button>
            <span className="text-xs text-muted">
              {file ? `${file.name}${file.size ? ` · ${formatSize(file.size)}` : ''}` : 'Accepted: PDF, DOC, DOCX, PNG, JPG, JPEG'}
            </span>
          </div>
        </form>
        {error && <p role="alert" className="error mt-3">{error}</p>}
        {notice && <p role="status" className="success mt-3">{notice}</p>}
      </section>

      <section className={panel}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2>Ebook collection</h2><p className="mb-0">Filter by class and subject.</p></div>
          <strong className="text-muted">{ebooks.length} {ebooks.length === 1 ? 'ebook' : 'ebooks'}</strong>
        </div>
        <div className="mb-4 grid max-w-2xl grid-cols-2 gap-3 max-[520px]:grid-cols-1">
          <label className="grid gap-1.5 font-bold text-[#344054]">Class filter
            <select value={filterClass} onChange={(event) => { setFilterClass(event.target.value); setFilterSubject(''); }}>
              <option value="">All classes</option>{classes.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 font-bold text-[#344054]">Subject filter
            <select value={filterSubject} onChange={(event) => setFilterSubject(event.target.value)}>
              <option value="">All subjects</option>{filterSubjects.map((subject) => <option key={subject.id || subject.subject_name} value={subject.subject_name}>{subject.subject_name}</option>)}
            </select>
          </label>
        </div>
        {ebooks.length ? (
          <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
            {ebooks.map((ebook) => (
              <article key={ebook.id} className="flex min-w-0 items-start gap-3 rounded-lg border border-line bg-slate-50 p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-primary">
                  {['png', 'jpg', 'jpeg'].includes(ebook.file_format) ? <Image size={19} /> : <FileText size={19} />}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="mb-1 break-words font-extrabold">{ebook.title}</h3>
                  <p className="mb-2 text-xs">{ebook.class_name} · {ebook.subject_name} · {ebook.file_format.toUpperCase()}</p>
                  {ebook.description && <p className="mb-2 line-clamp-3 text-sm text-muted">{ebook.description}</p>}
                  <p className="mb-0 break-all text-xs text-muted">{ebook.file_name}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <a className="icon" href={ebookFileUrl(ebook, true)} aria-label={`Download ${ebook.title}`} title="Download">
                    <Download size={17} />
                  </a>
                  <button className="icon text-accent" onClick={() => deleteEbook(ebook)} aria-label={`Delete ${ebook.title}`} title="Delete">
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="rounded-lg border border-dashed border-line p-8 text-center text-muted">No ebooks found for these filters.</div>}
      </section>
    </section>
  );
}
