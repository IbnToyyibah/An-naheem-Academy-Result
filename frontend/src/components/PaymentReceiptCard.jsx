import { useState } from 'react';
import { Check, CheckCircle2, Copy, KeyRound, Mail, Printer, Receipt } from 'lucide-react';

export function formatCurrency(amount, currency = 'NGN') {
  const num = Number(amount || 0);
  if (currency === 'NGN') {
    return `₦${num.toLocaleString('en-NG')}`;
  }
  return `${currency} ${num.toLocaleString()}`;
}

export default function PaymentReceiptCard({ receipt, accessCode, onProceedToResult = null }) {
  const [copied, setCopied] = useState(false);

  if (!receipt) return null;

  async function copyCode() {
    if (!accessCode?.code) return;
    try {
      await navigator.clipboard.writeText(accessCode.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-panel">
      <div className="border-b border-slate-200 bg-gradient-to-r from-[#1e3a8a] to-[#1e40af] px-6 py-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/Annaheem.jpeg.png" alt="An-Naheem Academy" className="h-11 w-11 rounded-full bg-white p-1 object-contain" />
            <div>
              <p className="m-0 text-[11px] font-bold uppercase tracking-[0.18em] text-sky-200">Official Payment Receipt</p>
              <h2 className="m-0 text-lg font-extrabold text-white">AN-NAHEEM ACADEMY</h2>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-100 ring-1 ring-emerald-300/40">
            <CheckCircle2 size={14} /> Payment Verified
          </span>
        </div>
      </div>

      <div className="space-y-5 p-6 max-[520px]:p-4">
        {accessCode?.code && (
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="m-0 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">
                  <KeyRound size={14} /> Unique Result Access Code
                </p>
                <p className="mt-2 mb-0 font-mono text-2xl font-black tracking-[0.16em] text-slate-900 max-[520px]:text-lg">
                  {accessCode.code}
                </p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="no-print inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            </div>
            <p className="mt-2.5 mb-0 flex items-center gap-1.5 text-xs font-medium text-emerald-900">
              <Mail size={13} className="shrink-0" />
              <span>
                {accessCode.deliveryStatus === 'sent'
                  ? `Sent to ${accessCode.deliveredToEmail || accessCode.deliveredToPhone || 'registered contact'}.`
                  : accessCode.deliveryDetail || 'Save or copy this code now. You will enter it on the Result Access page.'}
              </span>
            </p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="m-0 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Student</p>
            <p className="mt-1 mb-0 text-sm font-bold text-slate-900">{receipt.student?.fullName || 'N/A'}</p>
            <p className="mt-0.5 mb-0 text-xs text-slate-600">
              {receipt.student?.admissionNumber} {receipt.student?.className ? `• ${receipt.student.className}` : ''}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="m-0 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Academic Period</p>
            <p className="mt-1 mb-0 text-sm font-bold text-slate-900">{receipt.session?.name || 'N/A'}</p>
            <p className="mt-0.5 mb-0 text-xs text-slate-600">{receipt.term?.name || 'N/A'}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
            <Receipt size={14} /> Transaction Summary
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="text-slate-500">Transaction Reference</span>
              <span className="font-mono text-xs font-bold text-slate-900">{receipt.reference}</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="text-slate-500">Gateway Reference</span>
              <span className="font-mono text-xs font-semibold text-slate-700">{receipt.gatewayTransactionId || receipt.reference}</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="text-slate-500">Payment Method</span>
              <span className="font-semibold capitalize text-slate-900">
                {receipt.gateway === 'moniepoint' ? 'Moniepoint bank transfer' : receipt.gateway}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="text-slate-500">Amount Paid</span>
              <span className="text-base font-black text-[#1e3a8a]">{formatCurrency(receipt.amount, receipt.currency)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="text-slate-500">Date Verified</span>
              <span className="text-xs font-semibold text-slate-700">
                {receipt.paidAt ? new Date(receipt.paidAt).toLocaleString() : 'Just now'}
              </span>
            </div>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer size={14} /> Print Receipt
          </button>
          {onProceedToResult && (
            <button
              type="button"
              onClick={onProceedToResult}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1e3a8a] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#1e40af]"
            >
              Proceed to Result Access Page
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
