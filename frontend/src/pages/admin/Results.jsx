import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import {
  Edit3,
  Save,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  FileText,
  RefreshCw,
  UserCheck,
  Info,
  X,
  KeyRound,
  LoaderCircle,
  History,
  Eye,
  RotateCcw
} from 'lucide-react';
import { api } from '../../services/api.js';
import ResultSheetView from '../../components/ResultSheetView.jsx';
import {
  parseCsvRows,
  buildCsvTemplateContent,
  downloadCsvFile
} from '../../utils/csv.js';

const panel = 'min-w-0 rounded-lg border border-line bg-panel p-[18px] shadow-panel max-[520px]:p-3.5';
const formGrid = 'grid gap-3.5';
const primaryButton = 'flex items-center justify-center gap-2 rounded-[7px] border-0 bg-primary px-4 py-[11px] font-extrabold text-white transition hover:bg-primary-dark cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const secondaryButton = 'flex items-center justify-center gap-2 rounded-[7px] border border-line bg-surface px-4 py-[10px] font-bold text-ink transition hover:bg-slate-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

function getStudentClassId(student) {
  const classId = student?.class_id;
  if (!classId) return '';
  if (typeof classId === 'string') return classId;
  return String(classId.id || classId._id || '');
}

export default function Results() {
  const [activeTab, setActiveTab] = useState('csv'); // 'csv' | 'manual' | 'history'
  const [lookups, setLookups] = useState({ students: [], subjects: [], sessions: [], terms: [], classes: [] });
  const [filters, setFilters] = useState({ classId: '', studentId: '', sessionId: '', termId: '', attendance: '', principalRemark: '' });
  const [scores, setScores] = useState({});
  const [message, setMessage] = useState('');
  const [loadingSavedResults, setLoadingSavedResults] = useState(false);
  const [hasSavedResults, setHasSavedResults] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adminAccessCode, setAdminAccessCode] = useState('');
  const [adminResultPreview, setAdminResultPreview] = useState(null);
  const [checkingAdminResult, setCheckingAdminResult] = useState(false);
  const [nextTermStart, setNextTermStart] = useState('');
  const [savingNextTermStart, setSavingNextTermStart] = useState(false);
  const [nextTermMessage, setNextTermMessage] = useState('');

  // CSV Upload States
  const [csvFile, setCsvFile] = useState(null);
  const [csvText, setCsvText] = useState('');
  const [csvParsed, setCsvParsed] = useState({ entries: [], errors: [] });
  const [csvSessionId, setCsvSessionId] = useState('');
  const [csvTermId, setCsvTermId] = useState('');
  const [csvClassFilter, setCsvClassFilter] = useState('all');
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvSuccessResult, setCsvSuccessResult] = useState(null);
  const [csvErrorMessage, setCsvErrorMessage] = useState('');
  const [csvPreview, setCsvPreview] = useState(null);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [showPreviewTable, setShowPreviewTable] = useState(true);
  const [uploadHistory, setUploadHistory] = useState([]);
  const [uploadHistoryError, setUploadHistoryError] = useState('');
  const [uploadHistoryLoading, setUploadHistoryLoading] = useState(false);
  const [selectedUploadBatch, setSelectedUploadBatch] = useState(null);
  const fileInputRef = useRef(null);

  const selectedStudent = lookups.students.find((student) => student.id === filters.studentId);
  const selectedClass = lookups.classes.find((item) => item.id === filters.classId)
    || lookups.classes.find((item) => item.id === getStudentClassId(selectedStudent));
  const studentsInSelectedClass = useMemo(
    () => filters.classId
      ? lookups.students.filter((student) => getStudentClassId(student) === filters.classId)
      : [],
    [filters.classId, lookups.students]
  );
  const selectedClassName = selectedClass?.class_name
    || selectedStudent?.class_name
    || selectedStudent?.class_id?.class_name
    || '';
  const selectedClassLevel = /^SS\s*[1-3]$/i.test(selectedClassName) ? 'senior' : 'junior';
  const visibleSubjects = useMemo(
    () => lookups.subjects.filter((subject) => (subject.class_levels || ['junior']).includes(selectedClassLevel)),
    [lookups.subjects, selectedClassLevel]
  );

  useEffect(() => {
    Promise.all([
      api('/students'),
      api('/subjects'),
      api('/sessions'),
      api('/terms'),
      api('/classes').catch(() => [])
    ])
      .then(([students, subjects, sessions, terms, classes]) => {
        const currentSession = sessions.find((s) => s.is_current) || sessions[0];
        const currentTerm = terms.find((t) => t.is_current) || terms[0];
        const firstStudent = students[0];

        setLookups({ students, subjects, sessions, terms, classes });
        setFilters({
          classId: getStudentClassId(firstStudent),
          studentId: firstStudent?.id || '',
          sessionId: currentSession?.id || '',
          termId: currentTerm?.id || '',
          attendance: '',
          principalRemark: ''
        });
        setCsvSessionId(currentSession?.id || '');
        setCsvTermId(currentTerm?.id || '');
      })
      .catch((err) => {
        setMessage(err.message || 'Unable to load students, subjects, sessions, and terms.');
      });
  }, []);

  useEffect(() => {
    api('/admin/next-term-start')
      .then((data) => setNextTermStart(data.nextTermStart || ''))
      .catch((err) => setNextTermMessage(err.message || 'Unable to load the next term date.'));
  }, []);

  useEffect(() => {
    if (activeTab === 'history') loadUploadHistory();
  }, [activeTab]);

  async function saveNextTermStart(event) {
    event.preventDefault();
    setSavingNextTermStart(true);
    setNextTermMessage('');
    try {
      const data = await api('/admin/next-term-start', {
        method: 'PUT',
        body: JSON.stringify({ nextTermStart })
      });
      setNextTermStart(data.nextTermStart || '');
      setAdminResultPreview((current) => current ? { ...current, nextTermStart: data.nextTermStart || '' } : current);
      setNextTermMessage('Next term date saved.');
    } catch (err) {
      setNextTermMessage(err.message || 'Unable to save the next term date.');
    } finally {
      setSavingNextTermStart(false);
    }
  }

  const normalizeSubjectId = (id) => {
    if (!id) return null;
    return typeof id === 'object' && id.id ? id.id : String(id);
  };

  const requestIdRef = useRef(0);

  const loadSavedResults = useCallback(async (studentId, sessionId, termId, subjects, { silent = false } = {}) => {
    if (!studentId || !sessionId || !termId || !subjects.length) {
      requestIdRef.current += 1;
      setScores({});
      setHasSavedResults(false);
      setLoadingSavedResults(false);
      return;
    }

    if (!silent) setLoadingSavedResults(true);
    const currentId = ++requestIdRef.current;
    try {
      const rows = await api(`/results/student/${studentId}?sessionId=${sessionId}&termId=${termId}`);
      if (currentId !== requestIdRef.current) return;

      const nextScores = {};
      rows.forEach((row) => {
        const subjectId = normalizeSubjectId(row.subject_id)
          || normalizeSubjectId(subjects.find((s) => s.subject_name === row.subject_name)?.id);
        if (!subjectId) return;
        nextScores[subjectId] = {
          firstCa: row.first_ca ?? '',
          secondCa: row.second_ca ?? '',
          exam: row.exam ?? ''
        };
      });

      setScores(nextScores);
      setHasSavedResults(rows.length > 0);
      setFilters((current) => ({
        ...current,
        attendance: rows[0]?.attendance ?? '',
        principalRemark: rows[0]?.principal_remark ?? ''
      }));
      if (!silent) {
        setMessage(rows.length
          ? 'Loaded saved results for selected student. You can edit and save changes.'
          : 'No saved results found for this selection.');
      }
    } catch (err) {
      if (!silent) {
        setHasSavedResults(false);
        setScores({});
        setMessage(err.message || 'Unable to load saved results.');
      }
    } finally {
      if (!silent) setLoadingSavedResults(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'manual') {
      loadSavedResults(filters.studentId, filters.sessionId, filters.termId, lookups.subjects);
    }
  }, [filters.classId, filters.studentId, filters.sessionId, filters.termId, lookups.subjects, activeTab, loadSavedResults]);

  useEffect(() => {
    setAdminResultPreview(null);
    setMessage('');
  }, [filters.studentId, filters.sessionId, filters.termId]);

  const totals = useMemo(() => {
    return Object.fromEntries(Object.entries(scores).map(([subjectId, row]) => {
      const total = Number(row.firstCa || 0) + Number(row.secondCa || 0) + Number(row.exam || 0);
      return [subjectId, total];
    }));
  }, [scores]);

  function updateScore(subjectId, key, value) {
    setScores((current) => ({
      ...current,
      [subjectId]: { ...current[subjectId], [key]: value }
    }));
  }

  // -------------------------------------------------------------
  // Manual submission handler
  // -------------------------------------------------------------
  async function submitManual(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    const existingRows = await api(`/results/student/${filters.studentId}?sessionId=${filters.sessionId}&termId=${filters.termId}`).catch(() => []);
    const existingMap = {};
    existingRows.forEach((row) => {
      const sid = row.subject_id?.id || row.subject_id || lookups.subjects.find((s) => s.subject_name === row.subject_name)?.id;
      if (sid) {
        existingMap[sid] = {
          firstCa: row.first_ca ?? 0,
          secondCa: row.second_ca ?? 0,
          exam: row.exam ?? 0
        };
      }
    });

    const existingAttendance = existingRows[0]?.attendance ?? '';
    const existingPrincipal = existingRows[0]?.principal_remark ?? '';
    const payload = {
      ...filters,
      attendance: filters.attendance !== '' ? filters.attendance : existingAttendance,
      principalRemark: filters.principalRemark !== '' ? filters.principalRemark : existingPrincipal,
      scores: visibleSubjects
        .filter((subject) => {
          const sid = subject.id;
          const input = scores[sid] || {};
          const existing = existingMap[sid] || {};
          const hasInput =
            (input.firstCa !== undefined && input.firstCa !== '') ||
            (input.secondCa !== undefined && input.secondCa !== '') ||
            (input.exam !== undefined && input.exam !== '');
          const hasExisting = existing.firstCa != null || existing.secondCa != null || existing.exam != null;
          return hasInput || hasExisting;
        })
        .map((subject) => {
          const sid = subject.id;
          const input = scores[sid] || {};
          const existing = existingMap[sid] || {};
          return {
            subjectId: sid,
            firstCa: input.firstCa !== undefined && input.firstCa !== '' ? String(input.firstCa) : existing.firstCa,
            secondCa: input.secondCa !== undefined && input.secondCa !== '' ? String(input.secondCa) : existing.secondCa,
            exam: input.exam !== undefined && input.exam !== '' ? String(input.exam) : existing.exam
          };
        })
    };

    try {
      await api('/results/bulk', { method: 'POST', body: JSON.stringify(payload) });
      setMessage('Results saved successfully');
      setHasSavedResults(true);
      await loadSavedResults(filters.studentId, filters.sessionId, filters.termId, lookups.subjects, { silent: true });
    } catch (err) {
      console.error(err);
      setMessage(err.message || 'Failed to save results');
    } finally {
      setSaving(false);
    }
  }

  async function checkAdminResult() {
    setCheckingAdminResult(true);
    setMessage('');
    setAdminResultPreview(null);

    try {
      const result = await api('/admin/results/check', {
        method: 'POST',
        body: JSON.stringify({
          accessCode: adminAccessCode,
          studentId: filters.studentId,
          sessionId: filters.sessionId,
          termId: filters.termId
        })
      });
      setAdminResultPreview(result);
      setMessage('Admin result access verified.');
    } catch (error) {
      setMessage(error.message || 'Unable to check this student result.');
    } finally {
      setCheckingAdminResult(false);
    }
  }

  // -------------------------------------------------------------
  // CSV Template Download
  // -------------------------------------------------------------
  const handleDownloadTemplate = (includeStudents = true) => {
    try {
      let filteredStudents = lookups.students;
      if (includeStudents && csvClassFilter !== 'all') {
        filteredStudents = lookups.students.filter(
          (s) => s.class_id === csvClassFilter || s.class_name === csvClassFilter || s.class_id?.id === csvClassFilter
        );
      }

      const csvContent = buildCsvTemplateContent({
        students: filteredStudents,
        subjects: lookups.subjects,
        includeStudents,
        className: lookups.classes.find((item) => item.id === csvClassFilter)?.class_name || 'JSS 1'
      });

      const sessionObj = lookups.sessions.find((s) => s.id === csvSessionId);
      const termObj = lookups.terms.find((t) => t.id === csvTermId);
      const cleanSession = (sessionObj?.session_name || 'session').replace(/[^a-zA-Z0-9]/g, '_');
      const cleanTerm = (termObj?.term_name || 'term').replace(/[^a-zA-Z0-9]/g, '_');

      const filename = includeStudents
        ? `results_template_${cleanSession}_${cleanTerm}.csv`
        : 'results_sample_template.csv';

      downloadCsvFile(csvContent, filename);
    } catch (err) {
      setCsvErrorMessage(err.message || 'Failed to generate CSV template');
    }
  };

  // -------------------------------------------------------------
  // CSV File Selection & Client-Side Parse
  // -------------------------------------------------------------
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setCsvErrorMessage('Please select a valid .csv file');
      return;
    }

    setCsvFile(file);
    setCsvErrorMessage('');
    setCsvSuccessResult(null);
    setCsvPreview(null);
    setOverwriteExisting(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result || '';
        setCsvText(text);
        const { entries, errors } = parseCsvRows(text);
        setCsvParsed({ entries, errors });
      } catch (err) {
        setCsvErrorMessage(err.message || 'Error parsing CSV file');
        setCsvParsed({ entries: [], errors: [] });
      }
    };
    reader.readAsText(file);
  };

  const handleClearCsv = () => {
    setCsvFile(null);
    setCsvText('');
    setCsvParsed({ entries: [], errors: [] });
    setCsvErrorMessage('');
    setCsvSuccessResult(null);
    setCsvPreview(null);
    setOverwriteExisting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Distinct students detected in parsed CSV
  const distinctStudentsCount = useMemo(() => {
    const set = new Set();
    csvParsed.entries.forEach((e) => {
      if (e.admissionNumber) set.add(e.admissionNumber);
    });
    return set.size;
  }, [csvParsed.entries]);

  // Distinct subjects detected in parsed CSV
  const distinctSubjectsCount = useMemo(() => {
    const set = new Set();
    csvParsed.entries.forEach((e) => {
      if (e.subject) set.add(e.subject);
    });
    return set.size;
  }, [csvParsed.entries]);

  const createCsvFormData = () => {
    const formData = new FormData();
    if (csvFile) formData.append('csvFile', csvFile);
    else formData.append('csvText', csvText);
    formData.append('fileName', csvFile?.name || 'pasted-results.csv');
    formData.append('sessionId', csvSessionId);
    formData.append('termId', csvTermId);
    formData.append('classId', csvClassFilter === 'all' ? '' : csvClassFilter);
    return formData;
  };

  const handlePreviewCsv = async () => {
    if (!csvFile && !csvText) {
      setCsvErrorMessage('Please select a CSV file first');
      return;
    }

    if (!csvSessionId || !csvTermId) {
      setCsvErrorMessage('Select an academic session and term before previewing the CSV.');
      return;
    }

    setCsvUploading(true);
    setCsvErrorMessage('');

    try {
      const preview = await api('/results/upload-csv/preview', {
        method: 'POST',
        body: createCsvFormData()
      });
      setCsvPreview(preview);
      setOverwriteExisting(false);
    } catch (err) {
      const details = Array.isArray(err.data?.errors) ? err.data.errors : [];
      setCsvErrorMessage([err.message || 'CSV upload failed', ...details].join('\n'));
    } finally {
      setCsvUploading(false);
    }
  };

  const handleConfirmCsvUpload = async () => {
    if (!csvPreview) return;
    setCsvUploading(true);
    setCsvErrorMessage('');

    try {
      const formData = createCsvFormData();
      formData.append('confirmUpload', 'true');
      formData.append('overwriteExisting', String(overwriteExisting));
      formData.append('reviewToken', csvPreview.reviewToken);
      const result = await api('/results/upload-csv/confirm', {
        method: 'POST',
        body: formData
      });

      setCsvSuccessResult(result);
      setCsvPreview(null);
      setCsvFile(null);
      setCsvText('');
      setCsvParsed({ entries: [], errors: [] });
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadUploadHistory();
    } catch (err) {
      if (err.data?.preview) setCsvPreview(err.data.preview);
      setCsvErrorMessage(err.message || 'CSV upload failed');
    } finally {
      setCsvUploading(false);
    }
  };

  async function loadUploadHistory() {
    setUploadHistoryLoading(true);
    setUploadHistoryError('');
    try {
      const batches = await api('/results/upload-batches');
      setUploadHistory(batches);
    } catch (err) {
      setUploadHistoryError(err.message || 'Unable to load upload history.');
    } finally {
      setUploadHistoryLoading(false);
    }
  }

  async function viewUploadBatch(batchId) {
    setUploadHistoryError('');
    try {
      const batch = await api(`/results/upload-batches/${batchId}`);
      setSelectedUploadBatch(batch);
    } catch (err) {
      setUploadHistoryError(err.message || 'Unable to load upload details.');
    }
  }

  async function downloadBatchReport(batchId) {
    setUploadHistoryError('');
    try {
      const report = await api(`/results/upload-batches/${batchId}/report`);
      const escapeCsv = (value) => {
        const text = value == null ? '' : String(value);
        return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
      };
      const rows = [
        ['row_number', 'student_name', 'admission_number', 'class', 'subject', 'status', 'error', 'recommended_action']
      ];
      report.rows.forEach((row) => {
        const issues = row.errors?.length ? row.errors : [{ description: '', recommendedAction: '' }];
        issues.forEach((item) => rows.push([
          row.rowNumber,
          row.studentName,
          row.admissionNumber,
          row.className,
          row.subject,
          row.status,
          item.description,
          item.recommendedAction
        ]));
      });
      downloadCsvFile(rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n'), `validation-report-${batchId}.csv`);
    } catch (err) {
      setUploadHistoryError(err.message || 'Unable to download validation report.');
    }
  }

  async function rollbackUploadBatch(batchId) {
    if (!window.confirm('Roll back this entire upload batch? Results changed after the upload will block rollback.')) return;
    setUploadHistoryError('');
    try {
      await api(`/results/upload-batches/${batchId}/rollback`, { method: 'POST' });
      await loadUploadHistory();
      if (selectedUploadBatch?.batchId === batchId) {
        await viewUploadBatch(batchId);
      }
    } catch (err) {
      setUploadHistoryError(err.message || 'Unable to roll back this upload batch.');
    }
  }

  function handleManualClassChange(classId) {
    setFilters((current) => ({
      ...current,
      classId,
      studentId: '',
      attendance: '',
      principalRemark: ''
    }));
    setScores({});
    setHasSavedResults(false);
    setMessage('');
  }

  // Inspect student in manual mode
  const handleInspectStudent = (studentId) => {
    const student = lookups.students.find((item) => item.id === studentId);
    setFilters((cur) => ({
      ...cur,
      classId: getStudentClassId(student) || cur.classId,
      studentId: studentId || cur.studentId,
      sessionId: csvSessionId || cur.sessionId,
      termId: csvTermId || cur.termId
    }));
    setActiveTab('manual');
  };

  return (
    <section className="space-y-6">
      <form onSubmit={saveNextTermStart} className={`${panel} flex flex-wrap items-end gap-3 bg-white`}>
        <div className="min-w-[220px] flex-1">
          <label htmlFor="next-term-start" className="mb-1 block text-xs font-bold text-slate-600">Next time begins</label>
          <input id="next-term-start" type="date" value={nextTermStart} onChange={(event) => setNextTermStart(event.target.value)} className="w-full" />
          {nextTermMessage && <p className="mb-0 mt-1 text-xs font-semibold text-slate-600">{nextTermMessage}</p>}
        </div>
        <button type="submit" disabled={savingNextTermStart} className={primaryButton}>
          <Save size={16} /> {savingNextTermStart ? 'Saving...' : 'Save Next Term Date'}
        </button>
      </form>
      {/* Top Header */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-ink">Result Management</h1>
          <p className="text-sm text-slate-500">
            Upload results for individual students in bulk via CSV or enter them manually.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex rounded-lg border border-line bg-surface p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('csv')}
            className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'csv'
                ? 'bg-primary text-white shadow-xs'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <FileSpreadsheet size={16} />
            Bulk CSV Upload
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'manual'
                ? 'bg-primary text-white shadow-xs'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <Edit3 size={16} />
            Enter / Edit Results
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'history'
                ? 'bg-primary text-white shadow-xs'
                : 'text-slate-600 hover:text-ink'
            }`}
          >
            <History size={16} />
            Upload History
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* TAB 1: CSV BULK UPLOAD                                     */}
      {/* ========================================================= */}
      {activeTab === 'csv' && (
        <div className="space-y-6">
          {/* Card 1: Configuration & Template Download */}
          <div className={`${panel} space-y-5 bg-white`}>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Download className="text-primary" size={20} />
                <h2 className="text-base font-bold text-ink">Step 1: Download CSV Template</h2>
              </div>
              <span className="rounded bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                Individual Student Compatible
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Select the academic session, term, and optional class. Then download the CSV template pre-filled with your
              enrolled students or download a clean sample template. Open in Excel, enter the CA and Exam scores, save, and upload.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Academic Session</label>
                <select
                  value={csvSessionId}
                  onChange={(e) => {
                    setCsvSessionId(e.target.value);
                    setCsvPreview(null);
                  }}
                  className="w-full"
                >
                  {lookups.sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.session_name} {s.is_current ? '(Current)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Term</label>
                <select
                  value={csvTermId}
                  onChange={(e) => {
                    setCsvTermId(e.target.value);
                    setCsvPreview(null);
                  }}
                  className="w-full"
                >
                  {lookups.terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.term_name} {t.is_current ? '(Current)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Selected class (optional)</label>
                <select
                  value={csvClassFilter}
                  onChange={(e) => {
                    setCsvClassFilter(e.target.value);
                    setCsvPreview(null);
                  }}
                  className="w-full"
                >
                  <option value="all">All Classes ({lookups.students.length} students)</option>
                  {lookups.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Template action buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleDownloadTemplate(true)}
                className={primaryButton}
              >
                <Download size={16} />
                Download Template (With Enrolled Students)
              </button>

              <button
                type="button"
                onClick={() => handleDownloadTemplate(false)}
                className={secondaryButton}
              >
                <FileText size={16} />
                Download Blank Sample CSV
              </button>
            </div>

            {/* Quick Scoring Guidelines */}
            <div className="rounded-lg border border-sky-100 bg-sky-50/70 p-3.5 text-xs text-sky-900">
              <div className="flex items-center gap-2 font-bold mb-1">
                <Info size={15} />
                <span>Score Rules & Grading Scale</span>
              </div>
              <p className="leading-relaxed">
                <strong>1st CA:</strong> 0 - 20 &bull; <strong>2nd CA:</strong> 0 - 20 &bull; <strong>Exam:</strong> 0 - 60 &bull; <strong>Total:</strong> 0 - 100.
                <br />
                Grades: <strong>A</strong> (&ge;70), <strong>B</strong> (&ge;60), <strong>C</strong> (&ge;50), <strong>D</strong> (&ge;45), <strong>E</strong> (&ge;40), <strong>F</strong> (&lt;40).
                Attendance and Principal Remark are optional per student.
              </p>
            </div>
          </div>

          {/* Card 2: Upload CSV File */}
          <div className={`${panel} space-y-5 bg-white`}>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Upload className="text-primary" size={20} />
                <h2 className="text-base font-bold text-ink">Step 2: Upload Completed CSV</h2>
              </div>
              {csvFile && (
                <button
                  type="button"
                  onClick={handleClearCsv}
                  className="flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800"
                >
                  <X size={14} /> Clear File
                </button>
              )}
            </div>

            {/* Dropzone / File Picker */}
            <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/50 p-6 text-center transition hover:border-primary hover:bg-slate-50">
              <FileSpreadsheet className="mb-2 text-primary/70" size={36} />
              <p className="text-sm font-bold text-ink">Choose a CSV file or drag and drop here</p>
              <p className="mt-1 text-xs text-slate-500">Only standard comma-separated .csv files are supported</p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv,application/vnd.ms-excel"
                onChange={handleFileChange}
                className="mt-4 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-primary-dark cursor-pointer"
              />
            </div>

            {/* File Info & Statistics Bar */}
            {csvFile && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3 text-xs">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet size={16} className="text-primary" />
                  <span className="font-bold text-ink">{csvFile.name}</span>
                  <span className="text-slate-400">({(csvFile.size / 1024).toFixed(1)} KB)</span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded bg-slate-200 px-2 py-0.5 font-bold text-slate-700">
                    {distinctStudentsCount} Individual Student{distinctStudentsCount === 1 ? '' : 's'}
                  </span>
                  <span className="rounded bg-slate-200 px-2 py-0.5 font-bold text-slate-700">
                    {csvParsed.entries.length} Subject Scores
                  </span>
                  <span className="rounded bg-slate-200 px-2 py-0.5 font-bold text-slate-700">
                    {distinctSubjectsCount} Subjects
                  </span>
                </div>
              </div>
            )}

            {/* Validation Feedback */}
            {csvParsed.errors.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                <div className="flex items-center gap-2 font-bold mb-1.5 text-rose-900">
                  <AlertCircle size={16} />
                  <span>Found {csvParsed.errors.length} formatting issue(s) in CSV:</span>
                </div>
                <ul className="list-inside list-disc space-y-1">
                  {csvParsed.errors.slice(0, 10).map((err, i) => (
                    <li key={i}>{typeof err === 'string' ? err : `Row ${err.row}: ${err.message}`}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* General Error Message */}
            {csvErrorMessage && (
              <div className="whitespace-pre-line rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-700">
                {csvErrorMessage}
              </div>
            )}

            {/* Preview Button */}
            {(csvFile || csvText) && !csvPreview && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePreviewCsv}
                  disabled={csvUploading}
                  className={primaryButton}
                >
                  <RefreshCw size={16} className={csvUploading ? 'animate-spin' : ''} />
                  {csvUploading ? 'Validating CSV...' : 'Validate & Preview Results'}
                </button>

                {csvParsed.entries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPreviewTable(!showPreviewTable)}
                    className={secondaryButton}
                  >
                    {showPreviewTable ? 'Hide Local Preview' : 'Show Local Preview'} ({csvParsed.entries.length} rows)
                  </button>
                )}
              </div>
            )}

            {/* Parsed Rows Preview Table */}
            {showPreviewTable && !csvPreview && csvParsed.entries.length > 0 && (
              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Previewing Parsed Records (First {Math.min(15, csvParsed.entries.length)} of {csvParsed.entries.length} rows)
                </h3>
                <div className="responsive-table max-h-80 overflow-y-auto rounded-lg border border-line">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Admission No</th>
                        <th>Subject</th>
                        <th>1st CA (20)</th>
                        <th>2nd CA (20)</th>
                        <th>Exam (60)</th>
                        <th>Attendance</th>
                        <th>Principal Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {csvParsed.entries.slice(0, 15).map((entry, idx) => (
                        <tr key={idx}>
                          <td data-label="#">{entry.rowNumber || idx + 1}</td>
                          <td data-label="Admission No" className="font-bold text-ink">
                            {entry.admissionNumber}
                          </td>
                          <td data-label="Subject">{entry.subject}</td>
                          <td data-label="1st CA">{entry.firstCa}</td>
                          <td data-label="2nd CA">{entry.secondCa}</td>
                          <td data-label="Exam">{entry.exam}</td>
                          <td data-label="Attendance">{entry.attendance ?? '-'}</td>
                          <td data-label="Remark" className="truncate max-w-[180px]">
                            {entry.principalRemark || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {csvPreview && (
            <div className="space-y-4 rounded-lg border border-sky-200 bg-sky-50/70 p-4">
              <div>
                <h3 className="text-sm font-extrabold text-sky-950">Review complete CSV preview</h3>
                <p className="mt-1 text-xs text-sky-900">
                  Source values are preserved as supplied. No database changes have been made yet.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:grid-cols-7">
                {[
                  ['Students', csvPreview.summary.totalStudents],
                  ['Subjects', csvPreview.summary.totalSubjects],
                  ['Result records', csvPreview.summary.totalRecords],
                  ['Valid', csvPreview.summary.validRecords],
                  ['Invalid', csvPreview.summary.invalidRecords],
                  ['Duplicates', csvPreview.summary.duplicateRecords],
                  ['Missing values', csvPreview.summary.missingValues]
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border border-sky-100 bg-white px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase text-slate-500">{label}</div>
                    <div className="mt-0.5 font-extrabold text-ink">{value}</div>
                  </div>
                ))}
              </div>

              <div className="responsive-table max-h-[34rem] overflow-auto rounded-lg border border-line bg-white">
                <table>
                  <thead>
                    <tr>
                      <th>Row number</th>
                      <th>Student name</th>
                      <th>Admission number</th>
                      <th>Class</th>
                      <th>Subject</th>
                      <th>1st CA</th>
                      <th>2nd CA</th>
                      <th>Exam</th>
                      <th>Status</th>
                      <th>Error description</th>
                      <th>Recommended action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...(csvPreview.globalErrors || []), ...(csvPreview.rows || [])].map((row, index) => {
                      const descriptions = (row.errors || []).map((item) => item.description).filter(Boolean);
                      const actions = (row.errors || []).map((item) => item.recommendedAction).filter(Boolean);
                      return (
                        <tr key={`${row.rowNumber}-${index}`}>
                          <td data-label="Row number">{row.rowNumber}</td>
                          <td data-label="Student name">{row.studentName || '-'}</td>
                          <td data-label="Admission number">{row.admissionNumber || '-'}</td>
                          <td data-label="Class">{row.className || '-'}</td>
                          <td data-label="Subject">{row.subject || '-'}</td>
                          <td data-label="1st CA">{row.firstCa ?? ''}</td>
                          <td data-label="2nd CA">{row.secondCa ?? ''}</td>
                          <td data-label="Exam">{row.exam ?? ''}</td>
                          <td data-label="Status" className={row.status === 'invalid' ? 'font-bold text-rose-700' : row.status === 'existing' ? 'font-bold text-amber-700' : 'font-bold text-emerald-700'}>
                            {row.status || 'Invalid'}
                          </td>
                          <td data-label="Error description" className="min-w-[220px] whitespace-normal">
                            {descriptions.length ? descriptions.join(' ') : '—'}
                          </td>
                          <td data-label="Recommended action" className="min-w-[220px] whitespace-normal">
                            {actions.length ? actions.join(' ') : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {csvPreview.summary.existingRecords > 0 && (
                <label className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                  <input
                    type="checkbox"
                    checked={overwriteExisting}
                    onChange={(event) => setOverwriteExisting(event.target.checked)}
                  />
                  <span>
                    I explicitly authorize overwriting {csvPreview.summary.existingRecords} existing result record(s).
                    Leave unchecked to preserve those records and reject these duplicate rows.
                  </span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleConfirmCsvUpload}
                  disabled={csvUploading}
                  className={primaryButton}
                >
                  <Upload size={16} />
                  {csvUploading
                    ? 'Saving confirmed results...'
                    : `Confirm & Upload ${csvPreview.summary.validRecords} valid record(s)`}
                </button>
                <button type="button" onClick={handleClearCsv} disabled={csvUploading} className={secondaryButton}>
                  Cancel upload
                </button>
                <p className="m-0 text-xs text-slate-600">
                  Invalid rows are retained in the report and are not saved.
                </p>
              </div>
            </div>
          )}

          {/* Success Banner Card */}
          {csvSuccessResult && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-5 shadow-xs">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 text-emerald-600 flex-shrink-0" size={24} />
                <div className="space-y-3 flex-1">
                  <div>
                    <h3 className="text-base font-extrabold text-emerald-950">
                      Results Uploaded Successfully!
                    </h3>
                    <p className="text-xs font-medium text-emerald-800 mt-0.5">
                      {csvSuccessResult.message}
                    </p>
                  </div>

                  {/* Summary Pills */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                      👥 {csvSuccessResult.studentsCount} Students Updated
                    </span>
                    <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                      📚 {csvSuccessResult.resultsCount} Subject Records Saved
                    </span>
                    {csvSuccessResult.sessionName && (
                      <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                        Session: {csvSuccessResult.sessionName}
                      </span>
                    )}
                    {csvSuccessResult.termName && (
                      <span className="rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                        Term: {csvSuccessResult.termName}
                      </span>
                    )}
                  </div>

                  {/* List of Updated Individual Students */}
                  {csvSuccessResult.students && csvSuccessResult.students.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-emerald-200/60">
                      <p className="text-xs font-bold text-emerald-900">Updated Individual Students:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {csvSuccessResult.students.map((st) => (
                          <div
                            key={st.id}
                            className="flex items-center justify-between rounded bg-white/90 px-3 py-1.5 text-xs border border-emerald-100 shadow-xs"
                          >
                            <div>
                              <div className="font-bold text-ink">{st.name}</div>
                              <div className="text-[11px] text-slate-500">{st.admissionNumber} {st.className ? `(${st.className})` : ''}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleInspectStudent(st.id)}
                              className="text-xs font-bold text-primary hover:underline ml-2"
                            >
                              Edit Scores
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('manual')}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
                    >
                      <UserCheck size={15} />
                      Open Single Student Editor
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-5">
          <div className={`${panel} space-y-4 bg-white`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div>
                <h2 className="text-base font-bold text-ink">CSV Upload History</h2>
                <p className="mt-1 text-xs text-slate-500">Review imports, download reports, and safely roll back a batch.</p>
              </div>
              <button type="button" onClick={loadUploadHistory} disabled={uploadHistoryLoading} className={secondaryButton}>
                <RefreshCw size={15} className={uploadHistoryLoading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>

            {uploadHistoryError && <p className="m-0 rounded-md bg-rose-50 p-3 text-xs font-bold text-rose-700">{uploadHistoryError}</p>}
            {uploadHistoryLoading && <p className="m-0 text-sm text-slate-500">Loading upload history...</p>}
            {!uploadHistoryLoading && uploadHistory.length === 0 && (
              <p className="m-0 text-sm text-slate-500">No CSV upload batches have been recorded.</p>
            )}

            {uploadHistory.length > 0 && (
              <div className="responsive-table overflow-x-auto rounded-lg border border-line">
                <table>
                  <thead>
                    <tr>
                      <th>File name</th>
                      <th>Class</th>
                      <th>Session</th>
                      <th>Term</th>
                      <th>Uploaded</th>
                      <th>Rejected</th>
                      <th>Administrator</th>
                      <th>Upload date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uploadHistory.map((batch) => (
                      <tr key={batch.batchId}>
                        <td data-label="File name">{batch.fileName}</td>
                        <td data-label="Class">{batch.className || '-'}</td>
                        <td data-label="Session">{batch.sessionName}</td>
                        <td data-label="Term">{batch.termName}</td>
                        <td data-label="Uploaded">{batch.uploadedCount}</td>
                        <td data-label="Rejected">{batch.rejectedCount}</td>
                        <td data-label="Administrator">{batch.uploadedBy}</td>
                        <td data-label="Upload date">{batch.uploadedAt ? new Date(batch.uploadedAt).toLocaleString() : '-'}</td>
                        <td data-label="Status" className="font-bold">{batch.status}</td>
                        <td data-label="Actions">
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => viewUploadBatch(batch.batchId)} className="text-xs font-bold text-primary hover:underline">
                              <Eye size={14} className="mr-1 inline" />View
                            </button>
                            <button type="button" onClick={() => downloadBatchReport(batch.batchId)} className="text-xs font-bold text-primary hover:underline">
                              <Download size={14} className="mr-1 inline" />Report
                            </button>
                            <button
                              type="button"
                              onClick={() => rollbackUploadBatch(batch.batchId)}
                              disabled={batch.status === 'rolled_back'}
                              className="text-xs font-bold text-rose-700 hover:underline disabled:opacity-40"
                            >
                              <RotateCcw size={14} className="mr-1 inline" />Rollback
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedUploadBatch && (
            <div className={`${panel} space-y-4 bg-white`}>
              <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
                <div>
                  <h3 className="text-base font-bold text-ink">Batch details: {selectedUploadBatch.fileName}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedUploadBatch.batchId} · {selectedUploadBatch.uploadedRecords?.length || 0} saved · {selectedUploadBatch.rejectedCount} rejected
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedUploadBatch(null)} className={secondaryButton}>Close</button>
              </div>

              <h4 className="m-0 text-xs font-bold uppercase tracking-wide text-slate-600">Uploaded records</h4>
              <div className="responsive-table max-h-80 overflow-auto rounded-lg border border-line">
                <table>
                  <thead><tr><th>Row</th><th>Student</th><th>Admission</th><th>Class</th><th>Subject</th><th>1st CA</th><th>2nd CA</th><th>Exam</th><th>Total</th><th>Status</th></tr></thead>
                  <tbody>
                    {(selectedUploadBatch.uploadedRecords || []).map((record, index) => (
                      <tr key={`${record.rowNumber}-${index}`}>
                        <td>{record.rowNumber}</td><td>{record.studentName}</td><td>{record.admissionNumber}</td><td>{record.className}</td><td>{record.subject}</td>
                        <td>{record.firstCa}</td><td>{record.secondCa}</td><td>{record.exam}</td><td>{record.total}</td><td>{record.status}</td>
                      </tr>
                    ))}
                    {!selectedUploadBatch.uploadedRecords?.length && <tr><td colSpan="10">No records were saved in this batch.</td></tr>}
                  </tbody>
                </table>
              </div>

              <h4 className="m-0 text-xs font-bold uppercase tracking-wide text-slate-600">Validation report</h4>
              <div className="responsive-table max-h-80 overflow-auto rounded-lg border border-line">
                <table>
                  <thead><tr><th>Row</th><th>Student</th><th>Admission</th><th>Subject</th><th>Status</th><th>Error</th><th>Recommended action</th></tr></thead>
                  <tbody>
                    {(selectedUploadBatch.rows || []).map((row, index) => (
                      <tr key={`${row.rowNumber}-${index}`}>
                        <td>{row.rowNumber}</td><td>{row.studentName || '-'}</td><td>{row.admissionNumber || '-'}</td><td>{row.subject || '-'}</td><td>{row.status}</td>
                        <td>{(row.errors || []).map((item) => item.description).join(' ') || '—'}</td>
                        <td>{(row.errors || []).map((item) => item.recommendedAction).join(' ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: MANUAL SINGLE STUDENT ENTRY & EDIT                  */}
      {/* ========================================================= */}
      {activeTab === 'manual' && (
        <div className="space-y-4">
        <form className={`${panel} ${formGrid} bg-white`} onSubmit={submitManual}>
          <div className="flex flex-col gap-1 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold text-ink">Enter or Edit Student Results</h2>
            <p className="text-xs text-slate-500">
              {hasSavedResults
                ? 'Saved scores are loaded. Edit them and select Update Results to save your changes.'
                : 'Select a student, session, and term to load saved scores or enter new results.'}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-3 max-[1280px]:grid-cols-2 max-[760px]:grid-cols-1">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Session</label>
              <select
                required
                value={filters.sessionId}
                onChange={(e) => setFilters({ ...filters, sessionId: e.target.value })}
              >
                {lookups.sessions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.session_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Term</label>
              <select
                required
                value={filters.termId}
                onChange={(e) => setFilters({ ...filters, termId: e.target.value })}
              >
                {lookups.terms.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.term_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Filter by Class</label>
              <select
                required
                value={filters.classId}
                onChange={(event) => handleManualClassChange(event.target.value)}
              >
                <option value="" disabled>Select a class</option>
                {lookups.classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.class_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Student</label>
              <select
                required
                disabled={!filters.classId || studentsInSelectedClass.length === 0}
                value={filters.studentId}
                onChange={(e) => setFilters({ ...filters, studentId: e.target.value })}
              >
                <option value="" disabled>
                  {!filters.classId
                    ? 'Select a class first'
                    : studentsInSelectedClass.length
                      ? 'Select a student'
                      : 'No students in this class'}
                </option>
                {studentsInSelectedClass.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.first_name} {item.last_name} ({item.admission_number})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Attendance (Days)</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 95"
                value={filters.attendance}
                onChange={(e) => setFilters({ ...filters, attendance: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Principal's Remark</label>
            <textarea
              placeholder="Enter principal or class teacher remark for this student..."
              value={filters.principalRemark}
              onChange={(e) => setFilters({ ...filters, principalRemark: e.target.value })}
            />
          </div>

          <div className="mb-3 rounded-xl bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-600 sm:hidden">
            Use the responsive row view on mobile to enter scores.
          </div>

          {loadingSavedResults && (
            <p className="m-0 text-sm font-semibold text-slate-500 flex items-center gap-2">
              <RefreshCw className="animate-spin" size={16} /> Loading saved results...
            </p>
          )}

          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>1st CA (20)</th>
                  <th>2nd CA (20)</th>
                  <th>Exam (60)</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {visibleSubjects.map((subject) => (
                  <tr key={subject.id}>
                    <td data-label="Subject">{subject.subject_name}</td>
                    <td data-label="1st CA">
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={scores[subject.id]?.firstCa ?? ''}
                        onChange={(e) => updateScore(subject.id, 'firstCa', e.target.value)}
                      />
                    </td>
                    <td data-label="2nd CA">
                      <input
                        type="number"
                        min="0"
                        max="20"
                        value={scores[subject.id]?.secondCa ?? ''}
                        onChange={(e) => updateScore(subject.id, 'secondCa', e.target.value)}
                      />
                    </td>
                    <td data-label="Exam">
                      <input
                        type="number"
                        min="0"
                        max="60"
                        value={scores[subject.id]?.exam ?? ''}
                        onChange={(e) => updateScore(subject.id, 'exam', e.target.value)}
                      />
                    </td>
                    <td data-label="Total">
                      <strong>{totals[subject.id] || 0}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {message && <p className="m-0 font-bold text-primary-dark">{message}</p>}

          <button type="submit" className={primaryButton} disabled={saving || loadingSavedResults}>
            {hasSavedResults ? <Edit3 size={18} /> : <Save size={18} />}
            {saving ? 'Saving...' : hasSavedResults ? 'Update Results' : 'Save Results'}
          </button>
        </form>
          <div className={`${panel} space-y-3 bg-slate-50`}>
            <div className="flex items-center gap-2">
              <KeyRound className="text-primary" size={18} />
              <h3 className="m-0 text-sm font-bold text-ink">Admin-only Result Check</h3>
            </div>
            <p className="m-0 text-xs text-slate-600">
              Enter the admin result access code to view this student's result without the public payment check.
              Admin login is still required.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="password"
                autoComplete="off"
                value={adminAccessCode}
                onChange={(event) => setAdminAccessCode(event.target.value)}
                placeholder="Enter admin result access code"
                aria-label="Admin result access code"
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                className={secondaryButton}
                onClick={checkAdminResult}
                disabled={
                  checkingAdminResult ||
                  !adminAccessCode.trim() ||
                  !filters.studentId ||
                  !filters.sessionId ||
                  !filters.termId
                }
              >
                {checkingAdminResult ? <LoaderCircle className="animate-spin" size={16} /> : <KeyRound size={16} />}
                {checkingAdminResult ? 'Checking...' : 'Check Result'}
              </button>
            </div>
          </div>

          {adminResultPreview && (
            <ResultSheetView
              profile={adminResultPreview.student}
              sessionName={adminResultPreview.session?.session_name}
              termName={adminResultPreview.term?.term_name}
              result={adminResultPreview}
              subjectNames={adminResultPreview.subjects?.map((subject) => subject.subject_name) || []}
              accessCodeInfo={{ maxUses: 0 }}
            />
          )}
        </div>
      )}
    </section>
  );
}
