import { useEffect, useState } from 'react';
import { BookOpenText, Download, FileText, Image, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { api, apiUrl } from '../../services/api.js';

const imageFormats = ['png', 'jpg', 'jpeg'];
const wordFormats = ['doc', 'docx'];

export default function Ebooks() {
  const { user } = useAuth();
  const studentName = [user?.first_name, user?.last_name]
    .filter((name) => typeof name === 'string')
    .map((name) => name.trim())
    .filter(Boolean)
    .join(' ');
  const [ebooks, setEbooks] = useState([]);
  const [subject, setSubject] = useState('');
  const [reading, setReading] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api('/ebooks')
      .then((items) => {
        if (active) setEbooks(items);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const subjects = [...new Set(ebooks.map((ebook) => ebook.subject_name).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const visibleEbooks = subject ? ebooks.filter((ebook) => ebook.subject_name === subject) : ebooks;

  function openReader(ebook) {
    if (imageFormats.includes(ebook.file_format) || ebook.file_format === 'pdf') setReading(ebook);
    else window.open(ebookFileUrl(ebook), '_blank', 'noopener,noreferrer');
  }

  function ebookFileUrl(ebook, download = false) {
    const separator = ebook.file_access_url.includes('?') ? '&' : '?';
    return `${apiUrl(ebook.file_access_url)}${download ? `${separator}download=1` : ''}`;
  }

  return (
    <section className="grid gap-5">
      <header>
        <h1 className="mb-1 flex items-center gap-2"><BookOpenText size={22} /> Ebook Library</h1>
        <p className="mb-0 text-muted">
          {studentName ? `Welcome, ${studentName}. ` : ''}
          Browse learning materials assigned to {user?.class_name || 'your class'}.
        </p>
      </header>

      {error && <p role="alert" className="error">{error}</p>}
      <label className="grid max-w-sm gap-1.5 font-bold text-[#344054]">Filter by subject
        <select value={subject} onChange={(event) => setSubject(event.target.value)}>
          <option value="">All subjects</option>
          {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      {loading ? (
        <div className="rounded-lg border border-line bg-white p-8 text-center text-muted">Loading your ebooks…</div>
      ) : visibleEbooks.length ? (
        <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
          {visibleEbooks.map((ebook) => (
            <article key={ebook.id} className="flex min-w-0 items-start gap-3 rounded-lg border border-line bg-white p-4 shadow-panel">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                {imageFormats.includes(ebook.file_format) ? <Image size={19} /> : <FileText size={19} />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="mb-1 break-words text-base font-extrabold">{ebook.title}</h2>
                <p className="mb-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  <span><span className="font-semibold text-muted">Class:</span> {ebook.class_name}</span>
                  <span><span className="font-semibold text-muted">Subject:</span> {ebook.subject_name}</span>
                  <span>{ebook.file_format.toUpperCase()}</span>
                </p>
                {ebook.description && <p className="mb-2 line-clamp-3 text-sm text-muted">{ebook.description}</p>}
                <p className="mb-0 break-all text-xs text-muted">{ebook.file_name}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button className="icon" onClick={() => openReader(ebook)} aria-label={`Read ${ebook.title} online`} title="Read online">
                  <BookOpenText size={17} />
                </button>
                <a className="icon" href={ebookFileUrl(ebook, true)} aria-label={`Download ${ebook.title}`} title="Download">
                  <Download size={17} />
                </a>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !error && <div className="rounded-lg border border-dashed border-line p-8 text-center text-muted">{subject ? `No ebooks are available for ${subject} yet.` : 'No ebooks have been assigned to your class yet.'}</div>
      )}

      {reading && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label={`Reading ${reading.title}`} onClick={() => setReading(null)}>
          <section className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <h2 className="mb-0 truncate text-lg">{reading.title}</h2>
              <div className="flex shrink-0 gap-2">
                <a className="icon" href={ebookFileUrl(reading, true)} aria-label="Download ebook"><Download size={17} /></a>
                <button className="icon" onClick={() => setReading(null)} aria-label="Close reader"><X size={18} /></button>
              </div>
            </header>
            <div className="min-h-0 flex-1 bg-slate-100 p-2">
              {reading.file_format === 'pdf' ? (
                <iframe className="h-full w-full rounded border-0 bg-white" title={reading.title} src={ebookFileUrl(reading)} />
              ) : wordFormats.includes(reading.file_format) ? (
                <iframe
                  className="h-full w-full rounded border-0 bg-white"
                  title={`Online reader for ${reading.title}`}
                  src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(ebookFileUrl(reading))}`}
                />
              ) : imageFormats.includes(reading.file_format) ? (
                <div className="grid h-full place-items-center overflow-auto"><img className="max-h-full max-w-full object-contain" src={ebookFileUrl(reading)} alt={reading.title} /></div>
              ) : (
                <div className="grid h-full place-items-center text-center text-muted">
                  Online reading is not available for this file. Download it to open it.
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
