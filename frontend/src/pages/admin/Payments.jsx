import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, CreditCard, KeyRound, LoaderCircle, RefreshCw, Search, Settings2, ShieldAlert } from 'lucide-react';
import { api } from '../../services/api.js';
import { formatCurrency } from '../../components/PaymentReceiptCard.jsx';

const panelClass = 'rounded-xl border border-line bg-panel p-4 shadow-panel';
const inputClass = 'min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm';
const tabs = [
  ['payments', 'Payments'],
  ['codes', 'Access Codes'],
  ['class-codes', 'Class Codes'],
  ['usage', 'Usage History'],
  ['availability', 'Availability']
];

function periodKey(sessionId, termId) {
  return `${sessionId}:${termId}`;
}

function statusClass(status) {
  if (status === 'success' || status === 'active') return 'bg-emerald-100 text-emerald-800';
  if (status === 'pending') return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-700';
}

export default function Payments() {
  const [activeTab, setActiveTab] = useState('payments');
  const [overview, setOverview] = useState(null);
  const [records, setRecords] = useState([]);
  const [codes, setCodes] = useState([]);
  const [classCodes, setClassCodes] = useState([]);
  const [usages, setUsages] = useState([]);
  const [settings, setSettings] = useState(null);
  const [availabilityDrafts, setAvailabilityDrafts] = useState({});
  const [generateForm, setGenerateForm] = useState({ admissionNumber: '', sessionId: '', termId: '', replaceExisting: false });
  const [classCodePeriod, setClassCodePeriod] = useState({ sessionId: '', termId: '' });
  const [search, setSearch] = useState('');
  const [recordStatus, setRecordStatus] = useState('');
  const [codeStatus, setCodeStatus] = useState('');
  const [usageOutcome, setUsageOutcome] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const availabilityByKey = useMemo(() => new Map(
    (overview?.availabilities || []).map((item) => [periodKey(item.session_id, item.term_id), item])
  ), [overview]);
  const allClassCodesActive = classCodes.length === 6
    && classCodes.every((item) => item.status === 'active' && item.code);

  async function loadRecords() {
    const params = new URLSearchParams({ limit: '100' });
    if (search.trim()) params.set('search', search.trim());
    if (recordStatus) params.set('status', recordStatus);
    setRecords(await api(`/admin/payments/records?${params}`));
  }

  async function loadCodes() {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (codeStatus) params.set('status', codeStatus);
    setCodes(await api(`/admin/payments/codes?${params}`));
  }

  async function loadUsages() {
    const params = new URLSearchParams({ limit: '200' });
    if (search.trim()) params.set('search', search.trim());
    if (usageOutcome) params.set('outcome', usageOutcome);
    setUsages(await api(`/admin/payments/usage-history?${params}`));
  }

  async function loadClassCodes(sessionId, termId) {
    if (!sessionId || !termId) {
      setClassCodes([]);
      return;
    }
    const data = await api(`/admin/payments/class-codes?sessionId=${encodeURIComponent(sessionId)}&termId=${encodeURIComponent(termId)}`);
    setClassCodes(data.classes || []);
  }

  async function reload() {
    setError('');
    setLoading(true);
    try {
      const data = await api('/admin/payments/overview');
      setOverview(data);
      setSettings(data.settings);
      const sessionId = classCodePeriod.sessionId
        || data.sessions.find((item) => item.is_current)?.id
        || data.sessions[0]?.id
        || '';
      const termId = classCodePeriod.termId
        || data.terms.find((item) => item.is_current)?.id
        || data.terms[0]?.id
        || '';
      setClassCodePeriod((previous) => ({
        sessionId: previous.sessionId || sessionId,
        termId: previous.termId || termId
      }));
      setAvailabilityDrafts(
        Object.fromEntries((data.availabilities || []).map((item) => [
          periodKey(item.session_id, item.term_id),
          { is_available: item.is_available, fee_override: item.fee_override ?? '', unavailable_message: item.unavailable_message || '' }
        ]))
      );
      await Promise.all([
        loadRecords(),
        loadCodes(),
        loadUsages(),
        loadClassCodes(sessionId, termId)
      ]);
    } catch (err) {
      setError(err.message || 'Unable to load payment administration data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function runAction(action, successMessage) {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const result = await action();
      setNotice(result?.message || successMessage);
      await reload();
      return result;
    } catch (err) {
      setError(err.message || 'The requested action failed.');
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    const result = await runAction(
      () => api('/admin/payments/settings', { method: 'PUT', body: JSON.stringify(settings) }),
      'Payment settings saved.'
    );
    if (result?.settings) setSettings(result.settings);
  }

  async function saveAvailability(session, term) {
    const key = periodKey(session.id, term.id);
    const draft = availabilityDrafts[key] || { is_available: false, fee_override: '', unavailable_message: '' };
    await runAction(
      () => api('/admin/payments/availability', {
        method: 'PUT',
        body: JSON.stringify({
          sessionId: session.id,
          termId: term.id,
          is_available: draft.is_available,
          fee_override: draft.fee_override === '' ? null : Number(draft.fee_override),
          unavailable_message: draft.unavailable_message
        })
      }),
      'Result availability saved.'
    );
  }

  async function generateCode(event) {
    event.preventDefault();
    const result = await runAction(
      () => api('/admin/payments/codes/generate', {
        method: 'POST',
        body: JSON.stringify(generateForm)
      }),
      'Access code generated.'
    );
    if (result?.code) setNotice(`${result.message} Code: ${result.code} · Payment: ${result.paymentReference}`);
  }

  async function generateClassCodes(event) {
    event.preventDefault();
    await runAction(
      () => api('/admin/payments/class-codes/generate', {
        method: 'POST',
        body: JSON.stringify(classCodePeriod)
      }),
      'Class access codes activated.'
    );
  }

  async function changeClassCodePeriod(field, value) {
    const nextPeriod = { ...classCodePeriod, [field]: value };
    setClassCodePeriod(nextPeriod);
    setError('');
    try {
      await loadClassCodes(nextPeriod.sessionId, nextPeriod.termId);
    } catch (err) {
      setError(err.message || 'Unable to load class access-code status.');
    }
  }

  async function copyClassCodes() {
    try {
      const activeCodes = classCodes.filter((item) => item.status === 'active' && item.code);
      if (activeCodes.length !== 6) {
        setError('Activate all six class codes before copying the complete set.');
        return;
      }
      const text = activeCodes.map((item) => `${item.className}: ${item.code}`).join('\n');
      await navigator.clipboard.writeText(text);
      setNotice('All six class codes copied.');
      setError('');
    } catch {
      setError('Could not copy the codes. Select and copy them manually.');
    }
  }

  async function revokeClassCode(codeId) {
    if (!window.confirm('Revoke this class access code? Students in that class will no longer be able to use it.')) return;
    await runAction(
      () => api(`/admin/payments/class-codes/${codeId}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Revoked by administrator' })
      }),
      'Class access code revoked.'
    );
  }

  async function verifyPayment(paymentId) {
    const payment = records.find((item) => item.id === paymentId);
    if (!payment) return;
    const transactionReference = window.prompt('Enter the transaction reference shown on the Moniepoint account statement:');
    if (!transactionReference?.trim()) return;
    if (!window.confirm(`Confirm that ₦${Number(payment.amount).toLocaleString()} has been credited to the school’s Moniepoint account and appears on the bank statement?`)) return;
    await runAction(
      () => api(`/admin/payments/records/${paymentId}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          transactionReference: transactionReference.trim(),
          amount: payment.amount,
          confirmedInBankStatement: true
        })
      }),
      'Bank transfer reconciled.'
    );
  }

  async function reversePayment(paymentId) {
    const reason = window.prompt('Enter the reason recorded for this reversal:');
    if (!reason?.trim()) return;
    if (!window.confirm('Confirm that the reversal appears in the Moniepoint account statement? This will revoke result access.')) return;
    await runAction(
      () => api(`/admin/payments/records/${paymentId}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim(), confirmedInBankStatement: true })
      }),
      'Reversal recorded and result access revoked.'
    );
  }

  async function failPayment(paymentId) {
    const reason = window.prompt('Enter why this transfer is being marked failed:');
    if (!reason?.trim()) return;
    if (!window.confirm('Confirm that the transfer has not been credited to the school’s Moniepoint account?')) return;
    await runAction(
      () => api(`/admin/payments/records/${paymentId}/fail`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() })
      }),
      'Transfer marked failed.'
    );
  }

  async function reissueResultToken(paymentId) {
    const result = await runAction(
      () => api(`/admin/payments/records/${paymentId}/access-token`, { method: 'POST', body: '{}' }),
      'One-time result token reissued.'
    );
    if (result?.token) setNotice(`${result.message} Token: ${result.token}`);
  }

  async function resendCode(codeId) {
    await runAction(
      () => api(`/admin/payments/codes/${codeId}/resend`, { method: 'POST', body: '{}' }),
      'Access code resend attempted.'
    );
  }

  async function revokeCode(codeId) {
    if (!window.confirm('Revoke this result access code?')) return;
    await runAction(
      () => api(`/admin/payments/codes/${codeId}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Revoked by administrator' })
      }),
      'Access code revoked.'
    );
  }

  async function searchCurrentTab(event) {
    event.preventDefault();
    setError('');
    try {
      if (activeTab === 'payments') await loadRecords();
      if (activeTab === 'codes') await loadCodes();
      if (activeTab === 'usage') await loadUsages();
    } catch (err) {
      setError(err.message || 'Search failed.');
    }
  }

  const stats = overview?.stats || {};

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">Result Payments</h1>
          <p className="mt-1 text-sm text-slate-600">Reconcile direct Moniepoint transfers, manage access codes, and control availability.</p>
        </div>
        <button type="button" onClick={reload} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">
          <RefreshCw size={14} /> Refresh
        </button>
      </header>

      {error && <p role="alert" className="m-0 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {notice && <p role="status" className="m-0 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{notice}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Verified revenue', formatCurrency(stats.totalRevenue, overview?.settings?.currency)],
          ['Successful payments', stats.successfulPayments ?? 0],
          ['Pending payments', stats.pendingPayments ?? 0],
          ['Failed / expired / reversed', stats.failedPayments ?? 0],
          ['Active access codes', stats.activeCodes ?? 0],
          ['Successful code checks', stats.successfulRedemptions ?? 0],
          ['Denied code attempts', stats.deniedAttempts ?? 0]
        ].map(([label, value]) => (
          <div className={panelClass} key={label}>
            <p className="m-0 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mb-0 mt-2 text-2xl font-black text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <form onSubmit={saveSettings} className={`${panelClass} grid gap-4`}>
        <div className="flex items-center gap-2">
          <Settings2 size={17} className="text-blue-800" />
          <h2 className="m-0 text-base font-extrabold text-slate-900">Fee & Moniepoint Transfer</h2>
        </div>
        {settings && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Default fee (NGN)
                <input className={inputClass} type="number" min="1" step="0.01" value={settings.default_fee}
                  onChange={(e) => setSettings({ ...settings, default_fee: e.target.value })} required />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Maximum code uses (0 = unlimited)
                <input className={inputClass} type="number" min="0" step="1" value={settings.default_max_uses}
                  onChange={(e) => setSettings({ ...settings, default_max_uses: e.target.value })} required />
              </label>
            </div>
            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-slate-700">
              <strong>Receiving account:</strong> {overview?.transfer?.accountName || 'Not configured'} ·
              {' '}{overview?.transfer?.accountNumber || '—'} · {overview?.transfer?.bankName || 'Moniepoint'}
              <p className="mb-0 mt-1 text-amber-800">Automatic Moniepoint verification is not configured. Reconcile only after confirming the credited transfer in the account statement.</p>
            </div>
            <button type="submit" disabled={saving} className="w-fit rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">Save Payment Settings</button>
          </>
        )}
      </form>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)}
            className={`border-b-2 px-3 py-2 text-xs font-bold ${activeTab === id ? 'border-blue-900 text-blue-900' : 'border-transparent text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>

      {['payments', 'codes', 'usage'].includes(activeTab) && (
        <form onSubmit={searchCurrentTab} className="flex flex-wrap gap-2">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
            <Search size={15} className="text-slate-400" />
            <input className="w-full border-0 py-2 text-sm outline-none" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, payment reference, email or code" />
          </label>
          {activeTab === 'payments' && (
            <select className={inputClass} value={recordStatus} onChange={(e) => setRecordStatus(e.target.value)}>
              <option value="">All payment statuses</option>
              {['pending', 'success', 'failed', 'abandoned'].map((status) => <option key={status}>{status}</option>)}
            </select>
          )}
          {activeTab === 'codes' && (
            <select className={inputClass} value={codeStatus} onChange={(e) => setCodeStatus(e.target.value)}>
              <option value="">All code statuses</option>
              {['active', 'revoked', 'expired'].map((status) => <option key={status}>{status}</option>)}
            </select>
          )}
          {activeTab === 'usage' && (
            <select className={inputClass} value={usageOutcome} onChange={(e) => setUsageOutcome(e.target.value)}>
              <option value="">All attempts</option>
              <option value="success">Successful</option>
              <option value="denied">Denied</option>
            </select>
          )}
          <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white">Search</button>
        </form>
      )}

      {activeTab === 'payments' && (
        <div className={`${panelClass} overflow-x-auto`}>
          <h2 className="mb-3 mt-0 flex items-center gap-2 text-base font-extrabold"><CreditCard size={16} /> Payment Records</h2>
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500"><tr>
              <th className="p-2">Student / Period</th><th className="p-2">Payment / Bank Reference</th><th className="p-2">Amount</th><th className="p-2">Method / Status</th><th className="p-2">Access Code</th><th className="p-2">Action</th>
            </tr></thead>
            <tbody>{records.map((item) => (
              <tr key={item.id} className="border-t border-slate-100 align-top">
                <td className="p-2"><strong>{item.student?.full_name || item.student?.admission_number || '—'}</strong><br />{item.student?.admission_number} · {item.session?.session_name} / {item.term?.term_name}</td>
                <td className="p-2 font-mono">{item.reference}<br /><span className="text-slate-500">{item.transaction_reference || item.gateway_transaction_id || item.gateway_reference || '—'}</span></td>
                <td className="p-2 font-bold">{formatCurrency(item.amount, item.currency)}</td>
                <td className="p-2"><span className={`rounded-full px-2 py-1 font-bold capitalize ${statusClass(item.status)}`}>{item.status}</span><br /><span className="mt-1 inline-block capitalize text-slate-500">{item.gateway} · {item.gateway_mode}</span></td>
                <td className="p-2 font-mono">{item.access_code?.code || '—'}{item.access_code && <><br /><span className="font-sans text-slate-500">{item.access_code.status} · {item.access_code.usage_count}/{item.access_code.max_uses || '∞'}</span></>}</td>
                <td className="p-2">
                  {item.status === 'pending' && item.gateway === 'moniepoint' && <button type="button" disabled={saving} onClick={() => verifyPayment(item.id)} className="rounded bg-blue-900 px-2.5 py-1.5 font-bold text-white disabled:opacity-50">Reconcile</button>}
                  {item.status === 'pending' && item.gateway === 'moniepoint' && <button type="button" disabled={saving} onClick={() => failPayment(item.id)} className="mt-1 rounded border border-red-200 px-2.5 py-1.5 font-bold text-red-700 disabled:opacity-50">Mark Failed</button>}
                  {item.status === 'success' && item.gateway === 'moniepoint' && <button type="button" disabled={saving} onClick={() => reversePayment(item.id)} className="rounded border border-red-200 px-2.5 py-1.5 font-bold text-red-700 disabled:opacity-50">Mark Reversed</button>}
                  {item.status === 'success' && item.gateway === 'moniepoint' && <button type="button" disabled={saving} onClick={() => reissueResultToken(item.id)} className="mt-1 rounded border border-blue-200 px-2.5 py-1.5 font-bold text-blue-800 disabled:opacity-50">Reissue Token</button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
          {!records.length && <p className="mb-0 mt-3 text-sm text-slate-500">{loading ? 'Loading…' : 'No payment records found.'}</p>}
        </div>
      )}

      {activeTab === 'codes' && (
        <div className="space-y-4">
          <form onSubmit={generateCode} className={`${panelClass} grid gap-3`}>
            <h2 className="m-0 flex items-center gap-2 text-base font-extrabold"><KeyRound size={16} /> Generate / Replace Code</h2>
            <p className="m-0 text-xs text-slate-600">Only verified payments qualify. Replacing a code revokes the existing code and resets its use count.</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <input className={inputClass} required placeholder="Student ID" value={generateForm.admissionNumber}
                onChange={(e) => setGenerateForm({ ...generateForm, admissionNumber: e.target.value })} />
              <select className={inputClass} required value={generateForm.sessionId}
                onChange={(e) => setGenerateForm({ ...generateForm, sessionId: e.target.value })}>
                <option value="">Select session</option>{(overview?.sessions || []).map((item) => <option key={item.id} value={item.id}>{item.session_name}</option>)}
              </select>
              <select className={inputClass} required value={generateForm.termId}
                onChange={(e) => setGenerateForm({ ...generateForm, termId: e.target.value })}>
                <option value="">Select term</option>{(overview?.terms || []).map((item) => <option key={item.id} value={item.id}>{item.term_name}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <input type="checkbox" checked={generateForm.replaceExisting} onChange={(e) => setGenerateForm({ ...generateForm, replaceExisting: e.target.checked })} />
              Replace an existing code
            </label>
            <button type="submit" disabled={saving} className="w-fit rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">Generate Access Code</button>
          </form>
          <div className={`${panelClass} overflow-x-auto`}>
            <h2 className="mb-3 mt-0 text-base font-extrabold">Access Codes</h2>
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr><th className="p-2">Student / Period</th><th className="p-2">Code</th><th className="p-2">Payment</th><th className="p-2">Usage / Delivery</th><th className="p-2">Actions</th></tr></thead>
              <tbody>{codes.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 align-top">
                  <td className="p-2"><strong>{item.student?.full_name || '—'}</strong><br />{item.student?.admission_number} · {item.session?.session_name} / {item.term?.term_name}</td>
                  <td className="p-2 font-mono"><span className={`rounded-full px-2 py-1 font-sans font-bold capitalize ${statusClass(item.status)}`}>{item.status}</span><br />{item.code}</td>
                  <td className="p-2">{item.payment?.reference}<br />{item.payment && formatCurrency(item.payment.amount, item.payment.currency)}</td>
                  <td className="p-2">{item.usage_count}/{item.max_uses || '∞'} uses<br /><span className="text-slate-500">{item.delivery_status}: {item.delivery_detail}</span></td>
                  <td className="p-2"><div className="flex gap-2">
                    <button type="button" disabled={saving || item.status !== 'active'} onClick={() => resendCode(item.id)} className="rounded border border-slate-200 px-2 py-1 font-bold disabled:opacity-40">Resend</button>
                    <button type="button" disabled={saving || item.status !== 'active'} onClick={() => revokeCode(item.id)} className="rounded border border-red-200 px-2 py-1 font-bold text-red-700 disabled:opacity-40">Revoke</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
            {!codes.length && <p className="mb-0 mt-3 text-sm text-slate-500">No access codes found.</p>}
          </div>
        </div>
      )}

      {activeTab === 'class-codes' && (
        <div className="space-y-4">
          <form onSubmit={generateClassCodes} className={`${panelClass} grid gap-3`}>
            <h2 className="m-0 flex items-center gap-2 text-base font-extrabold"><KeyRound size={16} /> Class Result Access Codes</h2>
            <p className="m-0 text-xs text-slate-600">
              Activate your fixed ANA- code for each class and selected period. Anyone with a matching class code and student ID can view that student's result without a payment check. These fixed codes cannot be rotated here.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Academic session
                <select className={inputClass} required value={classCodePeriod.sessionId}
                  onChange={(e) => changeClassCodePeriod('sessionId', e.target.value)}>
                  <option value="">Select session</option>{(overview?.sessions || []).map((item) => <option key={item.id} value={item.id}>{item.session_name}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-600">
                Term
                <select className={inputClass} required value={classCodePeriod.termId}
                  onChange={(e) => changeClassCodePeriod('termId', e.target.value)}>
                  <option value="">Select term</option>{(overview?.terms || []).map((item) => <option key={item.id} value={item.id}>{item.term_name}</option>)}
                </select>
              </label>
            </div>
            <button type="submit" disabled={saving || !classCodePeriod.sessionId || !classCodePeriod.termId}
              className="w-fit rounded-lg bg-blue-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
              {allClassCodesActive
                ? 'Refresh Six Class Codes'
                : 'Generate / Activate Six Class Codes'}
            </button>
          </form>

          <div className={`${panelClass} overflow-x-auto`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-base font-extrabold">
                Class Code Status {overview && `· ${overview.sessions.find((item) => item.id === classCodePeriod.sessionId)?.session_name || ''} / ${overview.terms.find((item) => item.id === classCodePeriod.termId)?.term_name || ''}`}
              </h2>
              <button type="button" onClick={copyClassCodes} disabled={!allClassCodesActive}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50">
                <Copy size={14} /> Copy all six
              </button>
            </div>
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-500"><tr>
                <th className="p-2">Class</th><th className="p-2">Code</th><th className="p-2">Status</th><th className="p-2">Successful checks</th><th className="p-2">Last used</th><th className="p-2">Action</th>
              </tr></thead>
              <tbody>{classCodes.map((item) => (
                <tr key={item.className} className="border-t border-slate-100">
                  <td className="p-2 font-bold">{item.className}</td>
                  <td className="p-2 font-mono font-bold">{item.code || '—'}</td>
                  <td className="p-2"><span className={`rounded-full px-2 py-1 font-bold capitalize ${statusClass(item.status)}`}>{item.status.replace('_', ' ')}</span></td>
                  <td className="p-2">{item.usageCount}</td>
                  <td className="p-2">{item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString() : '—'}</td>
                  <td className="p-2">
                    {(item.status === 'active' || item.status === 'legacy_active') && item.id && (
                      <button type="button" disabled={saving} onClick={() => revokeClassCode(item.id)}
                        className="rounded border border-red-200 px-2 py-1 font-bold text-red-700 disabled:opacity-40">Revoke</button>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
            {!classCodes.length && <p className="mb-0 mt-3 text-sm text-slate-500">{loading ? 'Loading…' : 'Select a session and term to view class-code status.'}</p>}
          </div>
        </div>
      )}

      {activeTab === 'usage' && (
        <div className={`${panelClass} overflow-x-auto`}>
          <h2 className="mb-3 mt-0 flex items-center gap-2 text-base font-extrabold"><ShieldAlert size={16} /> Access-Code Usage History</h2>
          <table className="w-full min-w-[750px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-2">Time</th><th className="p-2">Student / Period</th><th className="p-2">Code</th><th className="p-2">Outcome</th><th className="p-2">Channel / IP</th></tr></thead>
            <tbody>{usages.map((item) => (
              <tr key={item.id} className="border-t border-slate-100">
                <td className="p-2 whitespace-nowrap">{item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</td>
                <td className="p-2">{item.student_name || 'Unknown'} · {item.admission_number}<br />{item.session_name} / {item.term_name}</td>
                <td className="p-2 font-mono">{item.code_entered}</td>
                <td className="p-2"><span className={`rounded-full px-2 py-1 font-bold capitalize ${statusClass(item.outcome === 'success' ? 'success' : 'denied')}`}>{item.outcome}</span><br />{item.reason}</td>
                <td className="p-2">{item.channel}<br />{item.ip_address}</td>
              </tr>
            ))}</tbody>
          </table>
          {!usages.length && <p className="mb-0 mt-3 text-sm text-slate-500">No usage history found.</p>}
        </div>
      )}

      {activeTab === 'availability' && (
        <div className={`${panelClass} overflow-x-auto`}>
          <h2 className="mb-1 mt-0 text-base font-extrabold">Result Availability by Session & Term</h2>
          <p className="mb-4 mt-0 text-xs text-slate-500">Unpublished results cannot be purchased or viewed, even with an active code.</p>
          <table className="w-full min-w-[850px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="p-2">Session / Term</th><th className="p-2">Available</th><th className="p-2">Fee override (NGN)</th><th className="p-2">Unavailable message</th><th className="p-2">Save</th></tr></thead>
            <tbody>{(overview?.sessions || []).flatMap((session) => (overview?.terms || []).map((term) => {
              const key = periodKey(session.id, term.id);
              const saved = availabilityByKey.get(key);
              const draft = availabilityDrafts[key] || {
                is_available: saved?.is_available || false,
                fee_override: saved?.fee_override ?? '',
                unavailable_message: saved?.unavailable_message || ''
              };
              return (
                <tr key={key} className="border-t border-slate-100">
                  <td className="p-2 font-semibold">{session.session_name} / {term.term_name}</td>
                  <td className="p-2"><input type="checkbox" checked={Boolean(draft.is_available)}
                    onChange={(e) => setAvailabilityDrafts({ ...availabilityDrafts, [key]: { ...draft, is_available: e.target.checked } })} /></td>
                  <td className="p-2"><input className={`${inputClass} w-36`} type="number" min="0.01" step="0.01" placeholder={`Default ${formatCurrency(overview?.settings?.default_fee)}`}
                    value={draft.fee_override} onChange={(e) => setAvailabilityDrafts({ ...availabilityDrafts, [key]: { ...draft, fee_override: e.target.value } })} /></td>
                  <td className="p-2"><input className={`${inputClass} w-full`} value={draft.unavailable_message}
                    onChange={(e) => setAvailabilityDrafts({ ...availabilityDrafts, [key]: { ...draft, unavailable_message: e.target.value } })} /></td>
                  <td className="p-2"><button type="button" disabled={saving} onClick={() => saveAvailability(session, term)} className="rounded bg-blue-900 px-3 py-2 font-bold text-white disabled:opacity-50">Save</button></td>
                </tr>
              );
            }))}</tbody>
          </table>
        </div>
      )}

      {loading && <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><LoaderCircle size={15} className="animate-spin" /> Loading payment data…</div>}
      {notice && <div className="sr-only" aria-live="polite"><CheckCircle2 size={1} /></div>}
    </section>
  );
}
