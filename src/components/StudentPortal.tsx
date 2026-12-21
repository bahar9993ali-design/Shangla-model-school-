import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Mail,
  Menu,
  Printer,
  Receipt,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ActiveSession, AttendanceStatus, SchoolStore } from '../types/school';
import {
  buildEventLetterText,
  buildFeesLetterText,
  computeStudentResult,
  formatAttendanceDate,
  formatPKR,
  getFeeRemaining,
  getPakistanDateISO,
  getPakistanDateShort,
} from '../utils/storage';
import { PrintDocumentType, PrintSlipModal } from './PrintSlipModal';
import { SchoolLogo } from './SchoolLogo';
import { WhatsAppPreview } from './WhatsAppPreview';

interface StudentPortalProps {
  store: SchoolStore;
  session: ActiveSession;
  onOpenPasswordModal: () => void;
  onLogout: () => void;
}

type StudentTab = 'RESULT' | 'FEES' | 'ATTENDANCE' | 'LETTERS';

export function StudentPortal({
  store,
  session,
  onOpenPasswordModal,
  onLogout,
}: StudentPortalProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<StudentTab>('RESULT');
  const [printModal, setPrintModal] = useState<{ open: boolean; type: PrintDocumentType }>({
    open: false,
    type: 'RESULT',
  });

  // Strict privacy: a Student can ONLY see their own matched record (never other students' names, fees, or phone numbers).
  const matched = useMemo(() => {
    if (session.studentClassId && session.studentId) {
      const cls = store.classes.find((c) => c.id === session.studentClassId);
      const st = cls?.students.find((s) => s.id === session.studentId);
      if (cls && st) return { cls, st };
    }
    const normalized = session.name.trim().toLowerCase();
    if (!normalized) return null;
    for (const cls of store.classes) {
      if (session.studentClassId && cls.id !== session.studentClassId) continue;
      const found = cls.students.find(
        (s) => s.name.trim().length > 0 && s.name.trim().toLowerCase() === normalized,
      );
      if (found) return { cls, st: found };
    }
    return null;
  }, [store.classes, session.studentClassId, session.studentId, session.name]);

  const activeClass = matched?.cls || null;
  const activeStudent = matched?.st || null;

  const result =
    activeClass && activeStudent
      ? computeStudentResult(activeStudent, activeClass.subjects)
      : null;
  const remainingFee = activeStudent
    ? getFeeRemaining(activeStudent.fee.totalFee, activeStudent.fee.paidAmount)
    : 0;

  const attendanceSummary = useMemo(() => {
    if (!activeClass || !activeStudent || !activeClass.attendance) {
      return {
        records: [] as Array<{ date: string; status: AttendanceStatus }>,
        presentCount: 0,
        absentCount: 0,
        todayStatus: null as AttendanceStatus | null,
      };
    }
    const todayISO = getPakistanDateISO();
    const records: Array<{ date: string; status: AttendanceStatus }> = [];
    let presentCount = 0;
    let absentCount = 0;

    for (const [date, dayMap] of Object.entries(activeClass.attendance)) {
      const status = dayMap?.[activeStudent.id];
      if (status === 'PRESENT' || status === 'ABSENT') {
        records.push({ date, status });
        if (status === 'PRESENT') presentCount += 1;
        else absentCount += 1;
      }
    }

    records.sort((a, b) => b.date.localeCompare(a.date));
    const todayStatus = activeClass.attendance[todayISO]?.[activeStudent.id] || null;
    return { records, presentCount, absentCount, todayStatus };
  }, [activeClass, activeStudent]);

  const navigateAndClose = (tab: StudentTab) => {
    setActiveTab(tab);
    setMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F4] text-[#17211E]">
      {/* Compact single-line header: Logo + School Name | ☰ Menu */}
      <header className="no-print sticky top-0 z-30 border-b border-[#DCE3DF] bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <SchoolLogo size={32} className="shrink-0" />
            <span className="truncate font-display text-base font-bold text-[#155E4B] sm:text-lg">
              {store.schoolName}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Open menu"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] px-3 text-xs font-semibold text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer whitespace-nowrap shrink-0"
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>

        {/* Collapsible ☰ Menu (auto-closes on click) */}
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 top-14 z-20 bg-[#0D2B23]/25"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Student menu"
              className="absolute right-4 top-[52px] z-30 w-60 overflow-hidden rounded-xl border border-[#DCE3DF] bg-white p-1.5 shadow-xl sm:right-6"
            >
              <div className="border-b border-[#EDF1EE] px-3 py-2 text-[11px] text-[#52635D]">
                <p className="font-semibold text-[#17211E] truncate">{session.name}</p>
                <p className="font-mono tabular-nums">{session.loginTimePKT}</p>
              </div>
              <button
                type="button"
                onClick={() => navigateAndClose('RESULT')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeTab === 'RESULT'
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Results
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose('FEES')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeTab === 'FEES'
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <Receipt className="h-4 w-4" aria-hidden="true" />
                Fees Slip
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose('ATTENDANCE')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeTab === 'ATTENDANCE'
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                Attendance
              </button>
              <button
                type="button"
                onClick={() => navigateAndClose('LETTERS')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeTab === 'LETTERS'
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Letters
              </button>
              <div className="my-1 h-px bg-[#EDF1EE]" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPasswordModal();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#17211E] hover:bg-[#F4F6F4] cursor-pointer"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Change Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Logout
              </button>
            </nav>
          </>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
        {!activeStudent || !activeClass ? (
          <div className="rounded-2xl border border-[#DCE3DF] bg-white p-8 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-[#155E4B]" aria-hidden="true" />
            <h1 className="mt-3 font-display text-2xl font-bold text-[#17211E]">
              Record Protected
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#52635D]">
              No exact registered student matched <strong className="text-[#17211E]">&ldquo;{session.name}&rdquo;</strong>.
              For privacy protection, other students&rsquo; names, fees, and WhatsApp numbers are
              hidden. Please logout and sign in with your exact registered full name and class.
            </p>
            <button
              type="button"
              onClick={onLogout}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#155E4B] px-5 text-sm font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Back to Login
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Student & Class Head Card (Strictly Read-Only) */}
            <div className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#155E4B]">
                    {activeStudent.name}
                  </h1>
                  <p className="mt-0.5 text-xs text-[#52635D]">
                    Father: <strong className="text-[#17211E]">{activeStudent.fatherName || '—'}</strong> ·
                    Class <strong className="text-[#17211E]">{activeClass.name}</strong> (Roll #
                    {activeStudent.rollNumber})
                  </p>
                </div>
                <p className="text-xs text-[#52635D]">
                  Class Teacher:{' '}
                  <strong className="text-[#17211E]">{activeClass.teacherName}</strong>
                </p>
              </div>
              <div className="mt-3 border-t border-[#EDF1EE] pt-2.5 text-xs text-[#52635D]">
                <span className="font-semibold text-[#17211E]">
                  Subjects ({activeClass.subjects.length}):{' '}
                </span>
                <span>{activeClass.subjects.join(', ')}</span>
              </div>
            </div>

            {/* 1. RESULT VIEW CARD */}
            {activeTab === 'RESULT' && result && (
              <div className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1EE] pb-3.5">
                  <div>
                    <p className="text-xs text-[#52635D]">{activeClass.examTitle}</p>
                    <h2 className="font-display text-xl font-bold text-[#17211E]">
                      My Result Card
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintModal({ open: true, type: 'RESULT' })}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs font-semibold text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Print
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                    <p className="text-[11px] text-[#52635D]">Total</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#17211E] sm:text-lg">
                      {result.obtained}/{result.total}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                    <p className="text-[11px] text-[#52635D]">Percentage</p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#155E4B] sm:text-lg">
                      {result.percentage}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                    <p className="text-[11px] text-[#52635D]">Grade</p>
                    <p className="mt-0.5 font-display text-lg font-bold text-[#A67C2E] sm:text-xl">
                      {result.grade}
                    </p>
                  </div>
                </div>

                <div className="mt-4 overflow-hidden rounded-xl border border-[#DCE3DF]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                      <tr>
                        <th className="px-4 py-2.5">Subject</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Obtained</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF1EE]">
                      {activeClass.subjects.map((subj) => {
                        const m = activeStudent.marks[subj];
                        return (
                          <tr key={subj}>
                            <td className="px-4 py-2.5 font-medium text-[#17211E]">{subj}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#52635D]">
                              100
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#17211E]">
                              {m === '' || m === undefined ? '—' : m}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. FEES SLIP VIEW (Strictly Read-Only — ZERO edit controls) */}
            {activeTab === 'FEES' && (
              <div className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1EE] pb-3.5">
                  <div>
                    <p className="text-xs text-[#52635D]">{activeStudent.fee.monthName}</p>
                    <h2 className="font-display text-xl font-bold text-[#17211E]">
                      My Fees Slip
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        activeStudent.fee.isPaid
                          ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                          : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                      }`}
                    >
                      {activeStudent.fee.isPaid ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          PAID
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          UNPAID
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPrintModal({ open: true, type: 'FEE_SLIP' })}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs font-semibold text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      Print
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-4">
                    <p className="text-xs text-[#52635D]">Monthly Fees</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#17211E]">
                      {formatPKR(activeStudent.fee.totalFee)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-4">
                    <p className="text-xs text-[#52635D]">Jama Hui (Paid)</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#166534]">
                      {formatPKR(activeStudent.fee.paidAmount)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-4">
                    <p className="text-xs text-[#52635D]">Baqi (Remaining)</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#B45309]">
                      {formatPKR(remainingFee)}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-[#52635D]">
                  Month: <strong className="text-[#17211E]">{activeStudent.fee.monthName}</strong> ·
                  Updated: {activeStudent.fee.updatedAtPKT}
                </p>
              </div>
            )}

            {/* 3. READ-ONLY ATTENDANCE VIEW */}
            {activeTab === 'ATTENDANCE' && (
              <div className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1EE] pb-3.5">
                  <div>
                    <p className="text-xs text-[#52635D]">Class {activeClass.name} · View Only</p>
                    <h2 className="font-display text-xl font-bold text-[#17211E]">
                      My Attendance Record
                    </h2>
                  </div>
                  <div className="text-xs text-[#52635D]">
                    Today ({formatAttendanceDate(getPakistanDateISO())}):{' '}
                    {attendanceSummary.todayStatus === 'PRESENT' ? (
                      <strong className="text-[#166534]">Present</strong>
                    ) : attendanceSummary.todayStatus === 'ABSENT' ? (
                      <strong className="text-[#991B1B]">Absent</strong>
                    ) : (
                      <strong className="text-[#52635D]">Not Marked</strong>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                    <p className="text-[11px] font-medium text-[#52635D]">Days Recorded</p>
                    <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#17211E]">
                      {attendanceSummary.records.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] p-3">
                    <p className="text-[11px] font-medium text-[#166534]">Present</p>
                    <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#166534]">
                      {attendanceSummary.presentCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
                    <p className="text-[11px] font-medium text-[#991B1B]">Absent</p>
                    <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#991B1B]">
                      {attendanceSummary.absentCount}
                    </p>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto rounded-xl border border-[#DCE3DF]">
                  <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#DCE3DF] bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendanceSummary.records.length === 0 ? (
                        <tr>
                          <td
                            colSpan={2}
                            className="px-4 py-6 text-center text-xs text-[#52635D]"
                          >
                            No attendance records marked yet.
                          </td>
                        </tr>
                      ) : (
                        attendanceSummary.records.map((entry) => (
                          <tr
                            key={entry.date}
                            className="border-b border-[#EDF1EE] last:border-b-0"
                          >
                            <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#17211E]">
                              {formatAttendanceDate(entry.date)}
                            </td>
                            <td className="px-4 py-2.5">
                              {entry.status === 'PRESENT' ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Present
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
                                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  Absent
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 4. SCHOOL LETTERS */}
            {activeTab === 'LETTERS' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
                  <p className="text-xs font-semibold text-[#A67C2E]">Letter A</p>
                  <h2 className="mt-0.5 mb-3 font-display text-lg font-bold text-[#17211E]">
                    Monthly Fees Letter
                  </h2>
                  <WhatsAppPreview
                    message={buildFeesLetterText(store, activeClass, activeStudent)}
                    senderTitle={store.schoolName}
                    showLetterhead
                    principalName={store.principalName}
                    dateLabel={getPakistanDateShort()}
                  />
                </section>

                <section className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
                  <p className="text-xs font-semibold text-[#A67C2E]">Letter B</p>
                  <h2 className="mt-0.5 mb-3 font-display text-lg font-bold text-[#17211E]">
                    Exam / Event Announcement
                  </h2>
                  <WhatsAppPreview
                    message={buildEventLetterText(store, activeClass, activeStudent)}
                    senderTitle={store.schoolName}
                    showLetterhead
                    principalName={store.principalName}
                    dateLabel={activeClass.letters.eventDate || getPakistanDateShort()}
                  />
                </section>
              </div>
            )}
          </div>
        )}
      </main>

      {activeClass && activeStudent && printModal.open && (
        <PrintSlipModal
          isOpen={printModal.open}
          type={printModal.type}
          store={store}
          schoolClass={activeClass}
          student={activeStudent}
          onClose={() => setPrintModal({ ...printModal, open: false })}
        />
      )}
    </div>
  );
}
