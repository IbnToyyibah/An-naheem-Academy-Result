import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { api, apiUrl } from '../../services/api.js';

const panel = 'rounded-lg border border-line bg-panel p-5 shadow-panel';
const selectClass = 'w-full rounded-md border border-line bg-white px-3 py-2.5 text-ink outline-none focus:border-primary';
const buttonClass = 'flex w-full items-center justify-center gap-2 rounded-[7px] border-0 bg-primary px-4 py-3 font-extrabold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50';

export default function ResultDownloads() {
  const [sessions, setSessions] = useState([]);
  const [terms, setTerms] = useState([]);
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [termId, setTermId] = useState('');
  const [loading, setLoading] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([api('/sessions'), api('/terms'), api('/classes')])
      .then(([sessionRows, termRows, classRows]) => {
        const sortedClasses = classRows
          .filter((item) => /^(JSS|SS)\s*[1-3]$/i.test(item.class_name || ''))
          .sort((a, b) => a.class_name.localeCompare(b.class_name, undefined, { numeric: true }));
        setSessions(sessionRows);
        setTerms(termRows);
        setClasses(sortedClasses);
        setClassId(sortedClasses[0]?.id || '');
        setSessionId((sessionRows.find((item) => item.is_current) || sessionRows[0])?.id || '');
        setTermId((termRows.find((item) => item.is_current) || termRows[0])?.id || '');
      })
      .catch((error) => setMessage(error.message || 'Could not load sessions and terms.'));
  }, []);

  async function download(scope) {
    if (!sessionId || !termId) {
      setMessage('Select a session and term first.');
      return;
    }
    if (scope === 'class' && !classId) {
      setMessage('Select a class first.');
      return;
    }

    setLoading(scope);
    setMessage('');
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({ sessionId, termId, level: scope });
      if (scope === 'class') params.set('classId', classId);

      const response = await fetch(`${apiUrl(`/results/download-workbook?${params}`)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Unable to download results.');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const disposition = response.headers.get('Content-Disposition') || '';
      const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1];
      link.download = filename || 'All_Classes_Results.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage('Workbook downloaded.');
    } catch (error) {
      setMessage(error.message || 'Unable to download results.');
    } finally {
      setLoading('');
    }
  }

  const selectedClassName = classes.find((item) => item.id === classId)?.class_name;

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <header>
        <h1 className="text-2xl font-black text-ink">Download Results</h1>
        <p className="mt-1 text-sm text-muted">
          Download a single class or all JSS1–JSS3 and SS1–SS3 results in one Excel workbook.
        </p>
      </header>

      <section className={panel}>
        <h2 className="mb-4 text-lg font-extrabold text-ink">Academic Period</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Session
            <select className={selectClass} value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
              <option value="">Select session</option>
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>{session.session_name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Term
            <select className={selectClass} value={termId} onChange={(event) => setTermId(event.target.value)}>
              <option value="">Select term</option>
              {terms.map((term) => (
                <option key={term.id} value={term.id}>{term.term_name}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Class
            <select className={selectClass} value={classId} onChange={(event) => setClassId(event.target.value)}>
              <option value="">Select class</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>{item.class_name}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <article className={`${panel} flex flex-col gap-3`}>
          <FileSpreadsheet className="text-primary" size={26} />
          <h2 className="text-lg font-extrabold text-ink">
            Download {selectedClassName || 'Selected Class'}
          </h2>
          <p className="mb-1 flex-1 text-sm text-muted">
            Download results for only the selected class as an Excel workbook.
          </p>
          <button
            type="button"
            className={`${buttonClass} mt-auto`}
            disabled={!sessionId || !termId || !classId || Boolean(loading)}
            onClick={() => download('class')}
          >
            <Download size={17} />
            {loading === 'class' ? 'Preparing workbook...' : 'Download Selected Class'}
          </button>
        </article>

        <article className={`${panel} flex flex-col gap-3`}>
          <FileSpreadsheet className="text-primary" size={26} />
          <h2 className="text-lg font-extrabold text-ink">Download Result for All Classes</h2>
          <p className="mb-1 flex-1 text-sm text-muted">
            One Excel workbook containing JSS1–JSS3 and SS1–SS3, with a separate sheet for every class.
          </p>
          <button
            type="button"
            className={`${buttonClass} mt-auto`}
            disabled={!sessionId || !termId || Boolean(loading)}
            onClick={() => download('all')}
          >
            <Download size={17} />
            {loading === 'all' ? 'Preparing workbook...' : 'Download Result (All Classes)'}
          </button>
        </article>
      </section>

      {message && (
        <p role="status" className="rounded-md border border-line bg-white px-4 py-3 text-sm font-semibold text-ink">
          {message}
        </p>
      )}
    </div>
  );
}
