import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ClipboardList,
  KeyRound,
  LoaderCircle,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';
import LandingLayout from './landing/LandingLayout.jsx';
import ResultSheetView from '../components/ResultSheetView.jsx';
import { api, assetUrl } from '../services/api.js';

export default function ResultAccess() {
  const [searchParams] = useSearchParams();
  const [options, setOptions] = useState({ sessions: [], terms: [], availabilities: [] });
  const [form, setForm] = useState({
    admissionNumber: searchParams.get('admissionNumber') || '',
    sessionId: searchParams.get('sessionId') || '',
    termId: searchParams.get('termId') || '',
    accessCode: '',
    resultAccessToken: ''
  });
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [resultData, setResultData] = useState(null);

  useEffect(() => {
    let active = true;
    api('/payments/options', { timeout: 90000 })
      .then((data) => {
        if (!active) return;
        setOptions(data);
        const sessions = data.sessions || [];
        const terms = data.terms || [];
        const defaultSession = sessions.find((s) => s.is_current)?.id
          || sessions.find((s) => s.session_name === '2026/2027')?.id
          || sessions[0]?.id
          || '';
        const defaultTerm = terms.find((t) => t.is_current)?.id
          || terms.find((t) => t.term_name === 'First Term')?.id
          || terms[0]?.id
          || '';
        setForm((prev) => ({
          ...prev,
          sessionId: prev.sessionId || defaultSession,
          termId: prev.termId || defaultTerm
        }));
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load academic sessions and terms.');
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loadingOptions) return;
    const savedToken = sessionStorage.getItem('resultAccessToken');
    if (!savedToken) return;

    setVerifying(true);
    api('/results/verify-token', {
      method: 'POST',
      body: JSON.stringify({ accessToken: savedToken })
    })
      .then((data) => {
        sessionStorage.removeItem('resultAccessToken');
        setResultData(data);
      })
      .catch((err) => setError(err.message || 'Could not validate result access token.'))
      .finally(() => setVerifying(false));
  }, [loadingOptions]);

  async function handleValidate(event) {
    event.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const data = form.resultAccessToken
        ? await api('/results/verify-token', {
          method: 'POST',
          body: JSON.stringify({ accessToken: form.resultAccessToken.trim() })
        })
        : await api('/result-access/verify', {
          method: 'POST',
          timeout: 90000,
          body: JSON.stringify({
          admissionNumber: form.admissionNumber.trim(),
          sessionId: form.sessionId,
          termId: form.termId,
          accessCode: form.accessCode.trim(),
          channel: 'public_portal'
          })
        });
      setResultData(data);
      setForm((current) => ({ ...current, resultAccessToken: '' }));
    } catch (err) {
      setError(err.message || 'Could not validate access code.');
    } finally {
      setVerifying(false);
    }
  }

  return (
    <LandingLayout>
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {!resultData ? (
          <div className="mx-auto max-w-2xl">
            <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  <ClipboardList size={13} /> Result Access Portal
                </span>
                <h1 className="mt-2 mb-1 text-2xl font-black text-slate-900 sm:text-3xl">
                  Check Academic Result
                </h1>
                <p className="m-0 text-sm text-slate-600">
                  Enter your Student ID and academic period, then provide the result access code or one-time token.
                </p>
              </div>
            </div>

            <form onSubmit={handleValidate} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-panel max-[520px]:p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
                  Student ID (Admission Number)
                  <input
                    required
                    placeholder="ANA/JSS1/001"
                    value={form.admissionNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, admissionNumber: e.target.value }))}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Academic Session
                  <select
                    required
                    disabled={loadingOptions}
                    value={form.sessionId}
                    onChange={(e) => setForm((prev) => ({ ...prev, sessionId: e.target.value }))}
                  >
                    {options.sessions.map((s) => (
                      <option key={s.id} value={s.id}>{s.session_name}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                  Term
                  <select
                    required
                    disabled={loadingOptions}
                    value={form.termId}
                    onChange={(e) => setForm((prev) => ({ ...prev, termId: e.target.value }))}
                  >
                    {options.terms.map((t) => (
                      <option key={t.id} value={t.id}>{t.term_name}</option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
                  Result Access Code (student or class code)
                  <input
                    required={!form.resultAccessToken}
                    placeholder="ANA-XXXX-XXXX-XXXX"
                    className="font-mono uppercase tracking-wider"
                    value={form.accessCode}
                    onChange={(e) => setForm((prev) => ({ ...prev, accessCode: e.target.value.toUpperCase() }))}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold text-slate-700 sm:col-span-2">
                  One-Time Result Access Token (Direct Bank Transfer)
                  <input
                    required={!form.accessCode}
                    placeholder="Paste the token received after payment verification"
                    className="font-mono tracking-wider"
                    value={form.resultAccessToken}
                    onChange={(e) => setForm((prev) => ({ ...prev, resultAccessToken: e.target.value.toUpperCase() }))}
                  />
                </label>
              </div>

              <p className="m-0 text-xs text-slate-500">
                Active codes work without a payment check and must match the selected student, class, session, and term.
              </p>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck size={15} className="text-emerald-600" />
                  <span>Each code is verified against your student ID, session & term.</span>
                </div>
                <button
                  type="submit"
                  disabled={verifying || loadingOptions}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {verifying ? <LoaderCircle size={15} className="animate-spin" /> : <KeyRound size={15} />}
                  {verifying ? 'Validating...' : 'Validate & View Result'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                {resultData.student?.passport_path ? (
                  <img
                    src={assetUrl(resultData.student.passport_path)}
                    alt="Student passport"
                    className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="grid h-14 w-14 place-items-center rounded-xl bg-slate-100 text-lg font-black text-slate-500">
                    {resultData.student?.first_name?.[0] || 'S'}
                  </div>
                )}
                <div>
                  <p className="m-0 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Student Profile</p>
                  <h1 className="m-0 text-lg font-black text-slate-900">
                    {resultData.student?.first_name} {resultData.student?.last_name}
                  </h1>
                  <p className="mt-0.5 mb-0 text-xs text-slate-600">
                    {resultData.student?.admissionNumber} • {resultData.student?.class_name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setResultData(null)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw size={13} /> Check Another Result
              </button>
            </div>

            <ResultSheetView
              profile={resultData.student}
              sessionName={resultData.session?.session_name}
              termName={resultData.term?.term_name}
              result={resultData}
              subjectNames={(resultData.subjects || []).map((s) => s.subject_name)}
              accessCodeInfo={resultData.accessCodeInfo}
            />
          </div>
        )}
      </section>
    </LandingLayout>
  );
}
