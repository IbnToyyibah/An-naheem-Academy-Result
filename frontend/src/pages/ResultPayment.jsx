import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clipboard,
  Copy,
  LoaderCircle,
  MessageCircle,
  ShieldCheck,
  UserRound
} from 'lucide-react';
import LandingLayout from './landing/LandingLayout.jsx';
import { api, assetUrl } from '../services/api.js';
import { formatCurrency } from '../components/PaymentReceiptCard.jsx';

const SCHOOL_WHATSAPP_NUMBER = '2348060171809';
const DEFAULT_TRANSFER_DETAILS = {
  bankName: 'Moniepoint',
  accountName: 'AN-NAHEEM ACADEMY ADEWOLE ILORIN',
  accountNumber: '8060171809',
  configured: true
};

export default function ResultPayment() {
  const [searchParams] = useSearchParams();
  const [options, setOptions] = useState({
    sessions: [],
    terms: [],
    availabilities: [],
    settings: { default_fee: 1000, currency: 'NGN' },
    transfer: DEFAULT_TRANSFER_DETAILS
  });
  const [form, setForm] = useState({
    admissionNumber: searchParams.get('admissionNumber') || '',
    sessionId: searchParams.get('sessionId') || '',
    termId: searchParams.get('termId') || ''
  });
  const [lookupResult, setLookupResult] = useState(null);
  const [payment, setPayment] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('resultPaymentSession') || 'null');
    } catch {
      sessionStorage.removeItem('resultPaymentSession');
      return null;
    }
  });
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [lookingUp, setLookingUp] = useState(false);
  const [startingPayment, setStartingPayment] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [resultAccessToken, setResultAccessToken] = useState(
    () => sessionStorage.getItem('resultAccessToken') || ''
  );
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api('/payments/options')
      .then((data) => {
        if (!active) return;
        setOptions((previous) => ({
          ...previous,
          ...data,
          transfer: data.transfer || previous.transfer
        }));
        const sessions = data.sessions || [];
        const terms = data.terms || [];
        setForm((previous) => ({
          ...previous,
          sessionId: previous.sessionId || sessions.find((item) => item.is_current)?.id || sessions[0]?.id || '',
          termId: previous.termId || terms.find((item) => item.is_current)?.id || terms[0]?.id || ''
        }));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load payment configuration.');
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => { active = false; };
  }, []);

  async function handleLookup(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setLookupResult(null);
    setPayment(null);
    setResultAccessToken('');
    sessionStorage.removeItem('resultPaymentSession');
    sessionStorage.removeItem('resultAccessToken');
    setLookingUp(true);
    try {
      const data = await api('/payments/lookup', {
        method: 'POST',
        body: JSON.stringify({
          admissionNumber: form.admissionNumber.trim(),
          sessionId: form.sessionId,
          termId: form.termId
        })
      });
      setLookupResult(data);
      const transferConfigured = data.transfer?.configured ?? options.transfer?.configured ?? false;
      if (data.availability.isAvailable && !data.paymentStatus.alreadyPaid && transferConfigured) {
        void startPayment(data.student.admissionNumber, transferConfigured);
      }
    } catch (requestError) {
      setError(requestError.message || 'Could not verify student details.');
    } finally {
      setLookingUp(false);
    }
  }

  async function startPayment(
    admissionNumber = lookupResult?.student?.admissionNumber,
    transferConfigured = lookupResult?.transfer?.configured ?? options.transfer?.configured ?? false
  ) {
    if (!admissionNumber || !transferConfigured) return;
    setError('');
    setNotice('');
    setStartingPayment(true);
    try {
      const response = await api('/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          admissionNumber,
          sessionId: form.sessionId,
          termId: form.termId
        })
      });
      setPayment(response);
      sessionStorage.setItem('resultPaymentSession', JSON.stringify(response));
      setNotice('Transfer details are ready. Result access will remain locked until your transfer is verified.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to create the bank transfer instruction.');
    } finally {
      setStartingPayment(false);
    }
  }

  function getWhatsAppPaymentUrl() {
    const message = [
      `Student name: ${lookupResult.student.fullName}`,
      `Class: ${lookupResult.student.className || 'Not specified'}`,
      'Please send the result access code.'
    ].join('\n');
    return `https://wa.me/${SCHOOL_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  }

  async function checkPaymentStatus() {
    if (!payment?.paymentId || !payment?.statusToken) return;
    setError('');
    setNotice('');
    setCheckingPayment(true);
    try {
      const response = await api(`/payments/${payment.paymentId}/status`, {
        method: 'GET',
        headers: { 'X-Payment-Token': payment.statusToken }
      });
      const updatedPayment = { ...payment, paymentStatus: response.status };
      setPayment(updatedPayment);
      sessionStorage.setItem('resultPaymentSession', JSON.stringify(updatedPayment));
      if (response.status === 'success' && response.resultAccessToken) {
        setResultAccessToken(response.resultAccessToken);
        sessionStorage.setItem('resultAccessToken', response.resultAccessToken);
        setNotice('Payment verified. Your result access token is ready.');
      } else if (response.status === 'success') {
        setNotice('Payment is verified. This access token has already been issued; use the code you saved or contact the school to reissue it.');
      } else {
        setNotice('No verified credit has been matched yet. Your payment remains pending; do not make a second transfer.');
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to check the payment status.');
    } finally {
      setCheckingPayment(false);
    }
  }

  async function copyValue(label, value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(''), 1800);
    } catch {
      setError(`Unable to copy ${label.toLowerCase()}. Please select and copy it manually.`);
    }
  }

  function viewResult() {
    sessionStorage.setItem('resultAccessToken', resultAccessToken);
    const params = new URLSearchParams({
      admissionNumber: lookupResult.student.admissionNumber,
      sessionId: form.sessionId,
      termId: form.termId
    });
    window.location.hash = `/result-access?${params.toString()}`;
  }

  const transferDetails = {
    ...DEFAULT_TRANSFER_DETAILS,
    ...(options.transfer || {}),
    ...(lookupResult?.transfer || {})
  };

  return (
    <LandingLayout hideFooter>
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <header className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900">
            <Building2 size={14} /> Direct Moniepoint Transfer
          </span>
          <h1 className="mb-1 mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Pay Result-Checking Fee</h1>
          <p className="m-0 text-sm leading-relaxed text-slate-600">
            Transfer directly to the school’s Moniepoint account. A transfer claim alone does not unlock results.
          </p>
        </header>

        <div className="grid gap-5">
          <form onSubmit={handleLookup} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-panel max-[520px]:p-4">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-900 text-xs font-bold text-white">1</span>
              <h2 className="m-0 text-base font-bold text-slate-900">Student and academic period</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Student ID
                <input required placeholder="ANA/JSS1/001" value={form.admissionNumber}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, admissionNumber: event.target.value }));
                    setLookupResult(null);
                    setPayment(null);
                  }} />
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Academic session
                <select required disabled={loadingOptions} value={form.sessionId}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, sessionId: event.target.value }));
                    setLookupResult(null);
                    setPayment(null);
                  }}>
                  {options.sessions.map((session) => <option key={session.id} value={session.id}>{session.session_name}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-slate-700">
                Term
                <select required disabled={loadingOptions} value={form.termId}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, termId: event.target.value }));
                    setLookupResult(null);
                    setPayment(null);
                  }}>
                  {options.terms.map((term) => <option key={term.id} value={term.id}>{term.term_name}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="m-0 text-xs text-slate-500">
                Result-checking fee: <strong className="text-slate-800">{formatCurrency(options.settings.default_fee, options.settings.currency)}</strong>
              </p>
              <button type="submit" disabled={lookingUp || startingPayment || loadingOptions}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-800 disabled:opacity-60">
                {lookingUp || startingPayment ? <LoaderCircle size={15} className="animate-spin" /> : <UserRound size={15} />}
                {lookingUp ? 'Loading student...' : startingPayment ? 'Preparing transfer...' : 'Continue'}
              </button>
            </div>
          </form>

          {(error || notice) && (
            <div role={error ? 'alert' : 'status'}
              className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-blue-200 bg-blue-50 text-blue-900'}`}>
              {error ? <AlertCircle size={17} className="mt-0.5 shrink-0" /> : <ShieldCheck size={17} className="mt-0.5 shrink-0" />}
              <span>{error || notice}</span>
            </div>
          )}

          {lookupResult && (
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-panel max-[520px]:p-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  {lookupResult.student.passportPath
                    ? <img
                      src={assetUrl(lookupResult.student.passportPath)}
                      alt={`${lookupResult.student.fullName} passport`}
                      className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                    />
                    : <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-blue-800"><UserRound size={21} /></span>}
                  <div>
                    <p className="m-0 text-[10px] font-bold uppercase tracking-widest text-slate-400">Verified student</p>
                    <h2 className="m-0 text-base font-bold text-slate-900">{lookupResult.student.fullName}</h2>
                    <p className="m-0 text-xs text-slate-600">
                      Class: {lookupResult.student.className || 'Not specified'} · {lookupResult.student.admissionNumber} · {lookupResult.session.name} · {lookupResult.term.name}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-right">
                  <p className="m-0 text-[10px] font-bold uppercase tracking-widest text-blue-700">Amount payable</p>
                  <p className="m-0 text-xl font-bold text-blue-900">{formatCurrency(lookupResult.fee.amount, lookupResult.fee.currency)}</p>
                </div>
              </div>

              {!lookupResult.availability.isAvailable ? (
                <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{lookupResult.availability.message}</p>
              ) : lookupResult.paymentStatus.alreadyPaid ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="m-0 flex items-center gap-2 text-sm font-semibold text-emerald-900">
                    <CheckCircle2 size={18} /> This result entitlement is already paid.
                  </p>
                  {resultAccessToken ? (
                    <div className="basis-full rounded-lg border border-emerald-200 bg-white p-3">
                      <p className="mb-1 text-xs font-bold text-emerald-800">Saved one-time result token</p>
                      <p className="mb-3 break-all font-mono text-sm font-bold text-slate-900">{resultAccessToken}</p>
                      <button type="button" onClick={viewResult} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white">
                        View My Result <ArrowRight size={14} />
                      </button>
                    </div>
                  ) : (
                    <Link to={`/result-access?admissionNumber=${encodeURIComponent(lookupResult.student.admissionNumber)}&sessionId=${encodeURIComponent(form.sessionId)}&termId=${encodeURIComponent(form.termId)}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white">
                      Check result <ArrowRight size={14} />
                    </Link>
                  )}
                </div>
              ) : !payment ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-900 text-xs font-bold text-white">2</span>
                    <h2 className="m-0 text-base font-bold text-slate-900">Transfer to the school account</h2>
                    <span className="ml-auto rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                      {startingPayment ? 'Preparing transfer' : 'Awaiting transfer setup'}
                    </span>
                  </div>

                  {transferDetails.configured ? (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {[
                          ['Bank name', transferDetails.bankName, false],
                          ['Account name', transferDetails.accountName, false],
                          ['Account number', transferDetails.accountNumber, true],
                          ['Transfer amount', formatCurrency(lookupResult.fee.amount, lookupResult.fee.currency), false],
                          ['Payment reference / narration', lookupResult.paymentStatus.reference || (startingPayment ? 'Preparing...' : 'Not generated'), true]
                        ].map(([label, value, copyable]) => (
                          <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                            <p className="m-0 text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</p>
                            <div className="mt-1 flex items-center justify-between gap-3">
                              <strong className={`break-all text-sm text-slate-900 ${copyable ? 'font-mono' : ''}`}>{value}</strong>
                              {copyable && value && value !== 'Preparing...' && value !== 'Not generated' && (
                                <button type="button" onClick={() => copyValue(label, value)}
                                  aria-label={`Copy ${label}`} className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-blue-900 hover:bg-blue-50">
                                  {copied === label ? <Check size={15} /> : <Copy size={15} />}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                    </>
                  ) : (
                    <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      The school’s receiving account is not configured. Please contact the school administrator before making a transfer.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                    <p className="m-0 flex max-w-xl items-start gap-2 text-xs leading-relaxed text-slate-600">
                      <ShieldCheck size={16} className="mt-0.5 shrink-0 text-blue-800" />
                      Send your transfer confirmation to the school on WhatsApp. Result access is issued after the payment is verified.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a href={getWhatsAppPaymentUrl()} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800">
                        <MessageCircle size={15} /> I've sent the money
                      </a>
                      <button type="button" onClick={() => startPayment()} disabled={startingPayment || !transferDetails.configured}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                        {startingPayment ? <LoaderCircle size={15} className="animate-spin" /> : <Clipboard size={15} />}
                        {startingPayment ? 'Preparing...' : 'Retry setup'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-900 text-xs font-bold text-white">2</span>
                    <h2 className="m-0 text-base font-bold text-slate-900">Transfer to the school account</h2>
                    <span className={`ml-auto rounded-full px-3 py-1 text-xs font-bold capitalize ${payment.paymentStatus === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {payment.paymentStatus || 'pending'}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      ['Bank name', payment.transfer.bankName, false],
                      ['Account name', payment.transfer.accountName, false],
                      ['Account number', payment.transfer.accountNumber, true],
                      ['Transfer amount', formatCurrency(payment.transfer.amount, payment.transfer.currency), false],
                      ['Payment reference / narration', payment.transfer.reference, true]
                    ].map(([label, value, copyable]) => (
                      <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <p className="m-0 text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</p>
                        <div className="mt-1 flex items-center justify-between gap-3">
                          <strong className={`break-all text-sm text-slate-900 ${copyable ? 'font-mono' : ''}`}>{value}</strong>
                          {copyable && (
                            <button type="button" onClick={() => copyValue(label, value)}
                              aria-label={`Copy ${label}`} className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-blue-900 hover:bg-blue-50">
                              {copied === label ? <Check size={15} /> : <Copy size={15} />}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {resultAccessToken && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <p className="m-0 flex items-center gap-2 text-sm font-bold text-emerald-900">
                        <CheckCircle2 size={17} /> Transfer verified — result access unlocked
                      </p>
                      <p className="mb-1 mt-3 text-xs font-bold uppercase tracking-wide text-emerald-800">Save this one-time access token</p>
                      <p className="mb-3 break-all rounded-lg bg-white px-3 py-2 font-mono text-sm font-bold tracking-wide text-slate-900">{resultAccessToken}</p>
                      <button type="button" onClick={viewResult}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
                        View My Result <ArrowRight size={15} />
                      </button>
                    </div>
                  )}

                  {!resultAccessToken && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                      <p className="m-0 flex max-w-xl items-start gap-2 text-xs leading-relaxed text-slate-600">
                        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-blue-800" />
                        Status checks do not mark a payment as paid. Automatic Moniepoint verification is not configured; the school must first reconcile the credit.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a href={getWhatsAppPaymentUrl()} target="_blank" rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800">
                          <MessageCircle size={15} /> I've sent the money
                        </a>
                        <button type="button" onClick={checkPaymentStatus} disabled={checkingPayment || payment.paymentStatus === 'success'}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                          {checkingPayment ? <LoaderCircle size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                          {checkingPayment ? 'Checking...' : 'Check Status'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </section>
    </LandingLayout>
  );
}
