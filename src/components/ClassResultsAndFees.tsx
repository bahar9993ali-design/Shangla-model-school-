import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Plus,
  Printer,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import {
  BulkMessageType,
  SchoolClass,
  SchoolStore,
  StudentRecord,
} from '../types/school';
import { isSafeWhatsAppUrl, sanitizePlainText } from '../utils/security';
import {
  buildSafeWhatsAppHref,
  computeStudentResult,
  formatPKR,
  getFeeRemaining,
  getPakistanDateTime,
  isFilledStudent,
  MONTHS_LIST,
  sanitizeWhatsAppNumber,
} from '../utils/storage';
import { PrintDocumentType } from './PrintSlipModal';

interface ClassResultsTabProps {
  store: SchoolStore;
  schoolClass: SchoolClass;
  onUpdateClass: (updated: SchoolClass, toastMsg?: string) => void;
  onOpenBulk: (type: BulkMessageType) => void;
  onOpenPrint: (type: PrintDocumentType, student: StudentRecord) => void;
}

export function ClassResultsTab({
  store,
  schoolClass,
  onUpdateClass,
  onOpenBulk,
  onOpenPrint,
}: ClassResultsTabProps) {
  const [draftExamTitle, setDraftExamTitle] = useState(schoolClass.examTitle);
  const [newSubject, setNewSubject] = useState('');
  const [draftStudents, setDraftStudents] = useState<StudentRecord[]>(() =>
    [...schoolClass.students].sort((a, b) => a.rollNumber - b.rollNumber),
  );
  const [subjects, setSubjects] = useState<string[]>(schoolClass.subjects);
  const [dirty, setDirty] = useState(false);

  const classKey = useMemo(
    () =>
      JSON.stringify({
        id: schoolClass.id,
        examTitle: schoolClass.examTitle,
        subjects: schoolClass.subjects,
        students: schoolClass.students.map((s) => [
          s.id,
          s.rollNumber,
          s.name,
          s.fatherName,
          s.parentWhatsapp,
          s.sarbarahWhatsapp,
        ]),
      }),
    [schoolClass],
  );
  const [lastClassKey, setLastClassKey] = useState(classKey);
  if (classKey !== lastClassKey) {
    setLastClassKey(classKey);
    setDraftExamTitle(schoolClass.examTitle);
    setSubjects(schoolClass.subjects);
    setDraftStudents((prev) => {
      const prevMarks = new Map(prev.map((p) => [p.id, p.marks]));
      return [...schoolClass.students]
        .sort((a, b) => a.rollNumber - b.rollNumber)
        .map((s) => ({
          ...s,
          marks: dirty && prevMarks.has(s.id) ? prevMarks.get(s.id)! : s.marks,
        }));
    });
  }

  const handleMarkChange = (studentId: string, subject: string, rawVal: string) => {
    let parsed: number | '' = '';
    if (rawVal.trim() !== '') {
      const num = Number(rawVal);
      if (!Number.isNaN(num)) {
        parsed = Math.min(100, Math.max(0, Math.round(num)));
      }
    }
    setDraftStudents((prev) =>
      prev.map((st) =>
        st.id === studentId
          ? {
              ...st,
              marks: {
                ...st.marks,
                [subject]: parsed,
              },
            }
          : st,
      ),
    );
    setDirty(true);
  };

  const handleAddSubject = () => {
    const clean = sanitizePlainText(newSubject, 40).trim();
    if (!clean) return;
    if (subjects.some((s) => s.toLowerCase() === clean.toLowerCase())) return;
    setSubjects((prev) => [...prev, clean]);
    setNewSubject('');
    setDirty(true);
  };

  const handleRemoveSubject = (subjectName: string) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((s) => s !== subjectName));
    setDirty(true);
  };

  const handleSaveResults = () => {
    onUpdateClass(
      {
        ...schoolClass,
        examTitle: sanitizePlainText(draftExamTitle, 80).trim() || 'Monthly Test',
        subjects,
        students: draftStudents,
      },
      `Results saved for Class ${schoolClass.name}. Student view cards updated.`,
    );
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#DCE3DF] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exam-title-input"
                className="mb-1 block text-xs font-medium text-[#52635D]"
              >
                Exam / Test Title
              </label>
              <input
                id="exam-title-input"
                type="text"
                value={draftExamTitle}
                onChange={(e) => {
                  setDraftExamTitle(e.target.value);
                  setDirty(true);
                }}
                placeholder="e.g., December Monthly Test"
                className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm text-[#17211E] focus:border-[#155E4B]"
              />
            </div>

            <div>
              <label
                htmlFor="add-subject-input"
                className="mb-1 block text-xs font-medium text-[#52635D]"
              >
                Add Subject (/100 Marks)
              </label>
              <div className="flex gap-2">
                <input
                  id="add-subject-input"
                  type="text"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubject();
                    }
                  }}
                  placeholder="e.g., Computer"
                  className="min-h-[40px] flex-1 rounded-lg border border-[#DCE3DF] px-3 text-sm text-[#17211E] focus:border-[#155E4B]"
                />
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] px-3 text-xs font-semibold text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveResults}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#155E4B] px-4 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer whitespace-nowrap"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {dirty ? 'Save Results *' : 'Save Results'}
            </button>
            <button
              type="button"
              onClick={() => onOpenBulk(BulkMessageType.RESULT_SUMMARY)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 text-xs font-semibold text-white hover:bg-[#075E54] cursor-pointer whitespace-nowrap"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Results — 1 Click
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#EDF1EE] pt-3 text-xs text-[#52635D]">
          <span className="font-semibold text-[#17211E]">
            Subjects ({subjects.length} × 100 = {subjects.length * 100}):
          </span>
          {subjects.map((subj) => (
            <span key={subj} className="inline-flex items-center gap-1 text-[#17211E]">
              <span>{subj}</span>
              {subjects.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveSubject(subj)}
                  aria-label={`Remove ${subj}`}
                  className="text-[#869690] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#DCE3DF] bg-white">
        {draftStudents.length === 0 ? (
          <div className="p-10 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-[#869690]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#17211E]">No students yet</p>
            <p className="mt-1 text-xs text-[#52635D]">Add students first to enter marks.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-[#DCE3DF] bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                <tr>
                  <th className="w-14 px-3 py-2.5">Roll</th>
                  <th className="min-w-[150px] px-3 py-2.5">Student</th>
                  {subjects.map((subj) => (
                    <th key={subj} className="px-2 py-2.5 text-center whitespace-nowrap">
                      {subj}
                      <span className="block text-[10px] font-normal text-[#869690]">/100</span>
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Total</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">%</th>
                  <th className="px-3 py-2.5 text-center whitespace-nowrap">Grade</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {draftStudents.map((st) => {
                  const res = computeStudentResult(st, subjects);
                  const gradeColor =
                    res.grade === 'A+' || res.grade === 'A'
                      ? 'text-[#166534]'
                      : res.grade === 'B' || res.grade === 'C'
                        ? 'text-[#155E4B]'
                        : res.grade === 'D' || res.grade === 'E'
                          ? 'text-[#B45309]'
                          : res.grade === 'F'
                            ? 'text-[#B91C1C]'
                            : 'text-[#869690]';

                  const isFilled = isFilledStudent(st);
                  return (
                    <tr
                      key={st.id}
                      className={isFilled ? 'hover:bg-[#F9FBFA]' : 'bg-[#FAFBFB]/75 hover:bg-[#F4F6F4]'}
                    >
                      <td className="px-3 py-2 font-mono text-xs tabular-nums text-[#52635D]">
                        #{st.rollNumber}
                      </td>
                      <td className="px-3 py-2">
                        {isFilled ? (
                          <>
                            <p className="font-semibold text-[#17211E]">{st.name}</p>
                            <p className="text-[11px] text-[#52635D]">{st.fatherName || '—'}</p>
                          </>
                        ) : (
                          <p className="text-xs italic text-[#869690]">— Empty slot —</p>
                        )}
                      </td>
                      {subjects.map((subj) => {
                        const val = st.marks[subj];
                        return (
                          <td key={subj} className="px-1.5 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={val === undefined ? '' : val}
                              onChange={(e) => handleMarkChange(st.id, subj, e.target.value)}
                              aria-label={`${st.name || `Roll ${st.rollNumber}`} ${subj} marks`}
                              className="h-8 w-14 rounded-md border border-[#DCE3DF] bg-white text-center font-mono text-xs font-medium tabular-nums text-[#17211E] focus:border-[#155E4B]"
                              placeholder="—"
                            />
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-mono text-xs font-semibold tabular-nums text-[#17211E] whitespace-nowrap">
                        {res.obtained}/{res.total}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-semibold tabular-nums text-[#155E4B] whitespace-nowrap">
                        {res.percentage}%
                      </td>
                      <td className={`px-3 py-2 text-center font-display text-sm font-bold ${gradeColor}`}>
                        {res.grade}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenPrint('RESULT', st)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#DCE3DF] bg-white px-2.5 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="text-[11px] text-[#52635D]">
        Click Save Results to update Student View Cards automatically ({store.schoolName}).
      </p>
    </div>
  );
}

interface ClassFeesTabProps {
  store: SchoolStore;
  schoolClass: SchoolClass;
  onUpdateClass: (updated: SchoolClass, toastMsg?: string) => void;
  onOpenBulk: (type: BulkMessageType) => void;
  onOpenPrint: (type: PrintDocumentType, student: StudentRecord) => void;
}

export function ClassFeesTab({
  store,
  schoolClass,
  onUpdateClass,
  onOpenBulk,
  onOpenPrint,
}: ClassFeesTabProps) {
  const [draftStudents, setDraftStudents] = useState<StudentRecord[]>(() =>
    [...schoolClass.students].sort((a, b) => a.rollNumber - b.rollNumber),
  );
  const [classMonthlyFee, setClassMonthlyFee] = useState(String(schoolClass.defaultMonthlyFee));
  const [bulkMonth, setBulkMonth] = useState(
    schoolClass.students[0]?.fee.monthName || 'December 2026',
  );
  const [dirty, setDirty] = useState(false);

  const classKey = useMemo(
    () =>
      JSON.stringify({
        id: schoolClass.id,
        defaultFee: schoolClass.defaultMonthlyFee,
        students: schoolClass.students.map((s) => [
          s.id,
          s.rollNumber,
          s.name,
          s.fatherName,
          s.parentWhatsapp,
          s.sarbarahWhatsapp,
          s.fee.totalFee,
          s.fee.paidAmount,
          s.fee.isPaid,
          s.fee.monthName,
        ]),
      }),
    [schoolClass],
  );
  const [lastClassKey, setLastClassKey] = useState(classKey);
  if (classKey !== lastClassKey) {
    setLastClassKey(classKey);
    setDraftStudents([...schoolClass.students].sort((a, b) => a.rollNumber - b.rollNumber));
    setClassMonthlyFee(String(schoolClass.defaultMonthlyFee));
    setBulkMonth(schoolClass.students[0]?.fee.monthName || 'December 2026');
    setDirty(false);
  }

  const summary = useMemo(() => {
    let totalDue = 0;
    let totalCollected = 0;
    let paidCount = 0;
    let filledCount = 0;
    for (const st of draftStudents) {
      if (!isFilledStudent(st)) continue;
      filledCount += 1;
      totalDue += Number(st.fee.totalFee) || 0;
      totalCollected += Number(st.fee.paidAmount) || 0;
      if (st.fee.isPaid) paidCount += 1;
    }
    return {
      totalDue,
      totalCollected,
      remaining: Math.max(0, totalDue - totalCollected),
      paidCount,
      unpaidCount: filledCount - paidCount,
      filledCount,
    };
  }, [draftStudents]);

  const updateFeeField = (studentId: string, patch: Partial<StudentRecord['fee']>) => {
    setDraftStudents((prev) =>
      prev.map((st) =>
        st.id === studentId
          ? {
              ...st,
              fee: {
                ...st.fee,
                ...patch,
                updatedAtPKT: getPakistanDateTime(),
              },
            }
          : st,
      ),
    );
    setDirty(true);
  };

  const handleTogglePaid = (st: StudentRecord) => {
    const nextPaid = !st.fee.isPaid;
    updateFeeField(st.id, {
      isPaid: nextPaid,
      paidAmount: nextPaid ? st.fee.totalFee : 0,
    });
  };

  const handleApplyClassFeeAll = () => {
    const feeValue = Math.max(0, Number(classMonthlyFee) || 0);
    const nowPKT = getPakistanDateTime();
    setDraftStudents((prev) =>
      prev.map((st) => ({
        ...st,
        fee: {
          ...st.fee,
          totalFee: feeValue,
          monthName: bulkMonth,
          paidAmount: st.fee.isPaid ? feeValue : Math.min(st.fee.paidAmount, feeValue),
          isPaid: st.fee.isPaid || (st.fee.paidAmount >= feeValue && feeValue > 0),
          updatedAtPKT: nowPKT,
        },
      })),
    );
    setDirty(true);
  };

  const handleSaveAllFees = () => {
    const feeValue = Math.max(0, Number(classMonthlyFee) || schoolClass.defaultMonthlyFee);
    onUpdateClass(
      {
        ...schoolClass,
        defaultMonthlyFee: feeValue,
        students: draftStudents,
      },
      `Class ${schoolClass.name} fees saved (${formatPKR(feeValue)}/month). Student fee slips updated.`,
    );
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      {/* Compact fee summary */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-[#DCE3DF] bg-white px-4 py-3">
          <p className="text-[11px] text-[#52635D]">Total Fees</p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#17211E]">
            {formatPKR(summary.totalDue)}
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE3DF] bg-white px-4 py-3">
          <p className="text-[11px] text-[#52635D]">Paid (Jama)</p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#166534]">
            {formatPKR(summary.totalCollected)}
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE3DF] bg-white px-4 py-3">
          <p className="text-[11px] text-[#52635D]">Remaining (Baqi)</p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#B45309]">
            {formatPKR(summary.remaining)}
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE3DF] bg-white px-4 py-3">
          <p className="text-[11px] text-[#52635D]">Status</p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#17211E]">
            {summary.paidCount}P / {summary.unpaidCount}U
          </p>
        </div>
      </div>

      {/* Per-Class Monthly Fee & Month Control */}
      <div className="rounded-xl border border-[#DCE3DF] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label
                htmlFor="class-fee-input"
                className="mb-1 block text-xs font-medium text-[#52635D]"
              >
                Class {schoolClass.name} Fee (Rs.)
              </label>
              <input
                id="class-fee-input"
                type="number"
                min={0}
                value={classMonthlyFee}
                onChange={(e) => {
                  setClassMonthlyFee(e.target.value);
                  setDirty(true);
                }}
                className="min-h-[38px] w-28 rounded-lg border border-[#DCE3DF] px-3 font-mono text-sm font-semibold tabular-nums text-[#155E4B] focus:border-[#155E4B]"
              />
            </div>
            <div>
              <label
                htmlFor="bulk-month-select"
                className="mb-1 block text-xs font-medium text-[#52635D]"
              >
                Month
              </label>
              <select
                id="bulk-month-select"
                value={bulkMonth}
                onChange={(e) => setBulkMonth(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#DCE3DF] bg-white px-2.5 text-sm text-[#17211E] focus:border-[#155E4B]"
              >
                {MONTHS_LIST.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleApplyClassFeeAll}
              className="min-h-[38px] rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] px-3 text-xs font-semibold text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer whitespace-nowrap"
            >
              Apply Fee & Month to All
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAllFees}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#155E4B] px-4 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {dirty ? 'Save Fees *' : 'Save Fees'}
            </button>
            <button
              type="button"
              onClick={() => onOpenBulk(BulkMessageType.FEES_LETTER)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 text-xs font-semibold text-white hover:bg-[#075E54] cursor-pointer whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send To All — 1 Click
            </button>
          </div>
        </div>
      </div>

      {/* Fees Table */}
      <div className="overflow-hidden rounded-xl border border-[#DCE3DF] bg-white">
        {draftStudents.length === 0 ? (
          <div className="p-10 text-center">
            <FileSpreadsheet className="mx-auto h-8 w-8 text-[#869690]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#17211E]">No students in this class</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#DCE3DF] bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                <tr>
                  <th className="px-3 py-2.5">Roll / Student</th>
                  <th className="px-2.5 py-2.5">Month</th>
                  <th className="px-2.5 py-2.5 text-right">Monthly Fee</th>
                  <th className="px-2.5 py-2.5 text-right">Jama Hui</th>
                  <th className="px-2.5 py-2.5 text-right">Baqi</th>
                  <th className="px-2.5 py-2.5 text-center">Paid / Unpaid</th>
                  <th className="px-3 py-2.5 text-right">Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {draftStudents.map((st) => {
                  const remaining = getFeeRemaining(st.fee.totalFee, st.fee.paidAmount);
                  const cleanParent = sanitizeWhatsAppNumber(st.parentWhatsapp);
                  const rawHref = cleanParent
                    ? buildSafeWhatsAppHref(
                        cleanParent,
                        `*SHANGLA MODEL HIGH SCHOOL*\n_Fee Notice — ${st.fee.monthName}_\n\nDear Parent,\nYour child *${st.name}* of *Class ${schoolClass.name}* has a monthly fee balance of *${formatPKR(remaining > 0 ? remaining : st.fee.totalFee)}* (${st.fee.isPaid ? 'Paid' : 'Unpaid'}).\n\nFrom,\n*${store.principalName}*`,
                      )
                    : '#';
                  const safeHref = isSafeWhatsAppUrl(rawHref) ? rawHref : null;

                  const isFilled = isFilledStudent(st);
                  return (
                    <tr
                      key={st.id}
                      className={isFilled ? 'hover:bg-[#F9FBFA]' : 'bg-[#FAFBFB]/75 hover:bg-[#F4F6F4]'}
                    >
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-[#17211E]">
                          <span className="mr-1.5 font-mono text-xs text-[#52635D]">
                            #{st.rollNumber}
                          </span>
                          {isFilled ? (
                            st.name
                          ) : (
                            <span className="text-xs font-normal italic text-[#869690]">
                              — Empty slot —
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <select
                          value={st.fee.monthName}
                          onChange={(e) => updateFeeField(st.id, { monthName: e.target.value })}
                          aria-label={`${st.name || `Roll ${st.rollNumber}`} fee month`}
                          className="h-8 rounded-md border border-[#DCE3DF] bg-white px-2 text-xs text-[#17211E] focus:border-[#155E4B]"
                        >
                          {MONTHS_LIST.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2.5 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={st.fee.totalFee}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            updateFeeField(st.id, {
                              totalFee: val,
                              isPaid: st.fee.paidAmount >= val && val > 0,
                            });
                          }}
                          aria-label={`${st.name} monthly fee`}
                          className="h-8 w-20 rounded-md border border-[#DCE3DF] bg-white px-2 text-right font-mono text-xs tabular-nums text-[#17211E] focus:border-[#155E4B]"
                        />
                      </td>
                      <td className="px-2.5 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={st.fee.paidAmount}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            updateFeeField(st.id, {
                              paidAmount: val,
                              isPaid: val >= st.fee.totalFee && st.fee.totalFee > 0,
                            });
                          }}
                          aria-label={`${st.name} paid fee`}
                          className="h-8 w-20 rounded-md border border-[#DCE3DF] bg-white px-2 text-right font-mono text-xs tabular-nums text-[#166534] focus:border-[#155E4B]"
                        />
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-[#B45309] whitespace-nowrap">
                        {formatPKR(remaining)}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleTogglePaid(st)}
                          className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            st.fee.isPaid
                              ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534] hover:bg-[#DCFCE7]'
                              : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]'
                          }`}
                        >
                          {st.fee.isPaid ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Paid
                            </>
                          ) : (
                            <>
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              Unpaid
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenPrint('FEE_SLIP', st)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer whitespace-nowrap"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            Slip
                          </button>
                          {safeHref && (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send fee notice to Parent WhatsApp"
                              className="inline-flex min-h-[32px] items-center justify-center rounded-md bg-[#128C7E] px-2 text-xs font-medium text-white hover:bg-[#075E54]"
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
