import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { api, apiUrl } from '../../services/api.js';

const panel = 'rounded-lg border border-line bg-panel p-5 shadow-panel';
const selectClass = 'w-full rounded-md border border-line bg-white px-3 py-2.5 text-ink outline-none focus:border-primary';
const buttonClass = 'flex w-full items-center justify-center gap-2 rounded-[7px] border-0 bg-primary px-4 py-3 font-extrabold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50';

export default function ResultDownloads({ compact = false }) {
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
        setSessions(sessionRows);
        setTerms(termRows);
        const sortedClasses = classRows
          .filter((item) => /^(JSS|SS)\s*[1-3]$/i.test(item.class_name || ''))
          .sort((a, b) => a.class_name.localeCompare(b.class_name, undefined, { numeric: true }));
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
    setLoading(level);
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

  return (
    <div className={`grid gap-4 ${compact ? '' : 'mx-auto max-w-4xl'}`}>
      <header>
        <h2 className="text-lg font-black text-ink">Download Results</h2>
        <p className="mt-1 text-sm text-muted">Download a selected class or combine JSS1 through SS3 in one Excel workbook.</p>
      </header>

      <section className={panel}>
        <h2 className="mb-4 text-lg font-extrabold text-ink">Academic period</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Session
            <select className={selectClass} value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
              <option value="">Select session</option>
              {sessions.map((session) => <option key={session.id} value={session.id}>{session.session_name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Term
            <select className={selectClass} value={termId} onChange={(event) => setTermId(event.target.value)}>
              <option value="">Select term</option>
              {terms.map((term) => <option key={term.id} value={term.id}>{term.term_name}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-bold text-ink sm:col-span-2">
            Download one class
            <select className={selectClass} value={classId} onChange={(event) => setClassId(event.target.value)}>
              <option value="">Select class</option>
              {classes.map((klass) => <option key={klass.id} value={klass.id}>{klass.class_name}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {[
          ['class', `Download Result${classes.find((item) => item.id === classId)?.class_name ? ` — ${classes.find((item) => item.id === classId)?.class_name}` : ''}`, 'Download the selected class as a workbook with its own class sheet.'],
          ['all', 'Download All Results (JSS1–JSS3 and SS1–SS3)', 'One workbook containing all six classes, from JSS 1 through SS 3, each on its own sheet.']
        ].map(([scope, title, description]) => (
          <article className={`${panel} flex flex-col gap-3`} key={scope}>
            <FileSpreadsheet className="text-primary" size={26} />
            <h2 className="text-lg font-extrabold text-ink">{title}</h2>
            <p className="mb-1 text-sm text-muted">{description}</p>
            <button className={`${buttonClass} mt-auto`} disabled={!sessionId || !termId || (scope === 'class' && !classId) || Boolean(loading)} onClick={() => download(scope)}>
              <Download size={17} />
              {loading === scope ? 'Preparing workbook…' : title}
            </button>
          </article>
        ))}
      </section>
      {message && <p role="status" className="text-sm font-semibold text-ink">{message}</p>}
    </div>
  );
}
