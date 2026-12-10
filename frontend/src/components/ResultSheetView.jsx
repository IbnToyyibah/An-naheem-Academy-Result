import { Printer } from 'lucide-react';
import EmptyState from './EmptyState.jsx';
import StatCard from './StatCard.jsx';
import { assetUrl } from '../services/api.js';

export default function ResultSheetView({
  profile,
  sessionName,
  termName,
  result,
  subjectNames = [],
  loading = false,
  accessCodeInfo = null,
  headerActions = null
}) {
  const rows = result?.results || [];
  const summary = result?.summary || {};
  const classLevel = /^SS\s*[1-3]$/i.test(profile?.class_name || '') ? 'senior' : 'junior';

  const resolvedSubjects = subjectNames.length
    ? subjectNames
    : rows.map((row) => row.subject_name).filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="print-header hidden border-b border-slate-200 pb-3 mb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/Annaheem.jpeg.png" alt="Annaheem Academy logo" className="h-12 w-12 object-contain" />
            <div>
              <h1 className="m-0 text-xl font-black uppercase leading-none tracking-[0.16em] text-blue-900">AN-NAHEEM ACADEMY</h1>
              <p className="m-0 mt-1 text-md font-semibold text-black">Knowledge, Discipline & Excellence</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="m-0 text-[12px] font-black uppercase tracking-[0.18em] text-black">Term Result Sheet</h2>
            <p className="m-0 mt-1 text-[10px] text-slate-600">
              Session: <span className="font-semibold text-slate-900">{sessionName || 'N/A'}</span>
            </p>
            <p className="m-0 text-[10px] text-slate-600">
              Term: <span className="font-semibold text-slate-900">{termName || 'N/A'}</span>
            </p>
          </div>
        </div>
        <StatCard label="Next time begins" value={result?.nextTermStart ? new Date(`${result.nextTermStart}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'To be announced'} valueClassName="mt-2 block text-md font-semibold max-[520px]:text-base" />
        <div className="mt-3 grid grid-cols-[auto_1fr_1fr_1fr_1fr] items-center gap-3 text-[10px]">
          {profile?.passport_path ? (
            <img
              src={assetUrl(profile.passport_path)}
              alt="Student passport"
              className="h-12 w-12 rounded-lg object-cover"
            />
          ) : (
            <div className="h-12 w-12 rounded-lg bg-slate-100" />
          )}
          <div>
            <span className="block uppercase tracking-[0.14em] text-red-700">Student</span>
            <span className="font-bold text-black">{profile?.first_name} {profile?.last_name}</span>
          </div>
          <div>
            <span className="block uppercase tracking-[0.14em] text-slate-500">Admission</span>
            <span className="font-bold text-black">{profile?.admissionNumber || profile?.admission_number}</span>
          </div>
          <div>
            <span className="block uppercase tracking-[0.14em] text-slate-500">Class</span>
            <span className="font-bold text-black">{profile?.class_name || 'N/A'}</span>
          </div>
          <div>
            <span className="block uppercase tracking-[0.14em] text-slate-500">Gender</span>
            <span className="font-bold capitalize text-black">{profile?.gender || 'N/A'}</span>
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_14px_36px_rgba(15,23,42,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 max-[520px]:px-3">
          <div>
            <h2 className="m-0 text-base font-black text-slate-900">
              Result Sheet — {sessionName || 'Session'} ({termName || 'Term'})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {profile?.first_name} {profile?.last_name} ({profile?.admissionNumber || profile?.admission_number}) • {profile?.class_name || classLevel.toUpperCase()}
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {accessCodeInfo && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                Code Verified {accessCodeInfo.maxUses > 0 ? `(${accessCodeInfo.usageCount}/${accessCodeInfo.maxUses} uses)` : ''}
              </span>
            )}
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-black transition hover:bg-slate-100"
              onClick={() => window.print()}
            >
              <Printer size={13} /> Print Result
            </button>
            {headerActions}
          </div>
        </div>

        <div className="px-4 py-4 max-[520px]:px-3">
          <div className="responsive-table overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-sm text-slate-700">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3 text-left font-bold">Subject</th>
                  <th className="whitespace-nowrap px-3 py-3 text-left font-bold">1st CA</th>
                  <th className="whitespace-nowrap px-3 py-3 text-left font-bold">2nd CA</th>
                  <th className="whitespace-nowrap px-3 py-3 text-left font-bold">Exam</th>
                  <th className="whitespace-nowrap px-3 py-3 text-left font-bold">Total</th>
                  <th className="whitespace-nowrap px-3 py-3 text-left font-bold">Grade</th>
                  <th className="px-3 py-3 text-left font-bold">Remark</th>
                </tr>
              </thead>
              <tbody>
                {resolvedSubjects.map((subjectName, index) => {
                  const row = rows.find((r) => r.subject_name === subjectName) || {};
                  return (
                    <tr key={row.id || subjectName} className={`${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'} transition hover:bg-slate-100/80`}>
                      <td data-label="Subject" className="px-3 py-3 font-semibold text-slate-900">{subjectName}</td>
                      <td data-label="1st CA" className="px-3 py-3">{row.first_ca ?? ''}</td>
                      <td data-label="2nd CA" className="px-3 py-3">{row.second_ca ?? ''}</td>
                      <td data-label="Exam" className="px-3 py-3">{row.exam ?? ''}</td>
                      <td data-label="Total" className="px-3 py-3 font-semibold text-slate-900">{row.total ?? ''}</td>
                      <td data-label="Grade" className="px-3 py-3 font-semibold text-slate-900">{row.grade ?? ''}</td>
                      <td data-label="Remark" className="px-3 py-3 text-slate-600">{row.remark ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!rows.length && !loading && (
            <div className="p-10 text-center text-slate-500">
              <EmptyState title="No result scores uploaded yet for this selection" />
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4 print:gap-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm print:p-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 print:text-[10px]">Total Score</p>
          <p className="mt-2 text-xl font-black text-slate-900 print:text-sm print:mt-1">{summary.totalScore || 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm print:p-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 print:text-[10px]">Average Score</p>
          <p className="mt-2 text-xl font-black text-slate-900 print:text-sm print:mt-1">{summary.averageScore || 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm print:p-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 print:text-[10px]">Position</p>
          <p className="mt-2 text-xl font-black text-slate-900 print:text-sm print:mt-1">{summary.position || 'Pending'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm print:p-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 print:text-[10px]">Attendance</p>
          <p className="mt-2 text-xl font-black text-slate-900 print:text-sm print:mt-1">{summary.attendance || 'Pending'}</p>
        </div>
      </section>

      <div className="rounded-2xl border border-line bg-white/80 px-4 py-3 text-sm text-slate-700 print:mt-3 print:px-0 print:py-0">
        Principal's Remark: <span className="font-bold text-slate-900">{summary.principalRemark || 'Pending'}</span>
      </div>

      <div className="mt-4 hidden justify-between gap-12 text-xs print:flex print-signatures">
        <div className="flex flex-1 flex-col items-center">
          <div className="h-7 w-40 border-b border-slate-900" />
          <span className="mt-1.5 font-bold text-slate-700">Class Teacher's Signature</span>
        </div>
        <div className="flex flex-1 flex-col items-center">
          <div className="h-7 w-40 border-b border-slate-900" />
          <span className="mt-1.5 font-bold text-slate-700">Principal's Signature</span>
        </div>
      </div>
    </div>
  );
}
