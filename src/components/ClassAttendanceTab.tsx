import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Copy,
  ExternalLink,
  RotateCcw,
  Send,
  SkipForward,
  X,
  XCircle,
} from 'lucide-react';
import { AttendanceStatus, SchoolClass, SchoolStore } from '../types/school';
import { isSafeWhatsAppUrl } from '../utils/security';
import {
  buildAbsentBulkQueue,
  buildAbsentWhatsAppText,
  buildAttendanceReportText,
  buildSafeWhatsAppHref,
  formatAttendanceDate,
  formatDisplayPhone,
  getPakistanDateISO,
  isFilledStudent,
  sanitizeWhatsAppNumber,
} from '../utils/storage';
import { WhatsAppPreview } from './WhatsAppPreview';

interface ClassAttendanceTabProps {
  store: SchoolStore;
  schoolClass: SchoolClass;
  onUpdateClass: (updated: SchoolClass, toastMsg?: string) => void;
  onNotify: (msg: string) => void;
}

export function ClassAttendanceTab({
  store,
  schoolClass,
  onUpdateClass,
  onNotify,
}: ClassAttendanceTabProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() => getPakistanDateISO());
  const [reportOpen, setReportOpen] = useState(false);

  // Absent Bulk Sender Queue modal state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentKeys, setSentKeys] = useState<Set<string>>(() => new Set());
  const [skippedKeys, setSkippedKeys] = useState<Set<string>>(() => new Set());

  const dayRecord = schoolClass.attendance?.[selectedDate] || {};
  const displayDate = formatAttendanceDate(selectedDate);

  const sortedStudents = useMemo(
    () => [...schoolClass.students].sort((a, b) => a.rollNumber - b.rollNumber),
    [schoolClass.students],
  );

  const report = useMemo(
    () => buildAttendanceReportText(store, schoolClass, selectedDate),
    [store, schoolClass, selectedDate],
  );

  const bulkData = useMemo(
    () => buildAbsentBulkQueue(schoolClass, selectedDate),
    [schoolClass, selectedDate],
  );

  const handleMarkStatus = (studentId: string, studentName: string, status: AttendanceStatus) => {
    const existingAll = schoolClass.attendance || {};
    const existingDay = existingAll[selectedDate] || {};
    onUpdateClass(
      {
        ...schoolClass,
        attendance: {
          ...existingAll,
          [selectedDate]: {
            ...existingDay,
            [studentId]: status,
          },
        },
      },
      `${studentName.trim() || 'Student'} marked ${status === 'PRESENT' ? 'Present' : 'Absent'} (${displayDate}).`,
    );
  };

  const handleOpenBulkAbsent = () => {
    setCurrentIndex(0);
    setSentKeys(new Set());
    setSkippedKeys(new Set());
    setBulkOpen(true);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied for WhatsApp.`);
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  const totalQueue = bulkData.queue.length;
  const safeIdx = totalQueue > 0 ? Math.min(currentIndex, totalQueue - 1) : 0;
  const activeItem = totalQueue > 0 ? bulkData.queue[safeIdx] : null;
  const sentCount = bulkData.queue.filter((item) => sentKeys.has(item.key)).length;
  const rawBulkHref = activeItem
    ? buildSafeWhatsAppHref(activeItem.cleanPhone, activeItem.message)
    : '#';
  const safeBulkHref = isSafeWhatsAppUrl(rawBulkHref) ? rawBulkHref : '#';

  const reportWaShareHref = `https://wa.me/?text=${encodeURIComponent(report.text)}`;
  const safeReportHref = isSafeWhatsAppUrl(reportWaShareHref) ? reportWaShareHref : '#';

  return (
    <div className="space-y-4">
      {/* Register Top Controls: Date Picker + Counts + Attendance Report button */}
      <div className="rounded-xl border border-[#DCE3DF] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="attendance-date-picker"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17211E] whitespace-nowrap"
              >
                <Calendar className="h-4 w-4 text-[#155E4B]" aria-hidden="true" />
                Date:
              </label>
              <input
                id="attendance-date-picker"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="min-h-[38px] rounded-lg border border-[#DCE3DF] bg-white px-3 font-mono text-xs font-medium text-[#17211E] focus:border-[#155E4B]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-semibold tabular-nums text-[#166534]">
                Present: {report.presentCount}
              </span>
              <span aria-hidden="true" className="text-[#DCE3DF]">·</span>
              <span className="font-semibold tabular-nums text-[#991B1B]">
                Absent: {report.absentCount}
              </span>
              <span aria-hidden="true" className="text-[#DCE3DF]">·</span>
              <span className="tabular-nums text-[#52635D]">
                Unmarked: {report.unmarkedCount}
              </span>
              <span aria-hidden="true" className="text-[#DCE3DF]">·</span>
              <span className="font-mono tabular-nums text-[#155E4B]">
                {sortedStudents.length} rows
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#155E4B] bg-[#E8F2EE] px-4 text-xs font-semibold text-[#155E4B] hover:bg-[#155E4B] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Attendance Report
          </button>
        </div>
      </div>

      {/* Attendance Register Table */}
      <div className="overflow-hidden rounded-xl border border-[#DCE3DF] bg-white">
        {sortedStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#52635D]">
            No students in Class {schoolClass.name} yet. Add students in the Students tab first.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-[#DCE3DF] bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                <tr>
                  <th className="w-16 px-3 py-2.5">Roll No</th>
                  <th className="px-3 py-2.5">Student Name</th>
                  <th className="px-3 py-2.5">Father Name</th>
                  <th className="px-3 py-2.5">Parent WhatsApp</th>
                  <th className="px-3 py-2.5">Sarbarah WhatsApp</th>
                  <th className="px-3 py-2.5 text-center">Present / Absent</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Date</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Notice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {sortedStudents.map((st) => {
                  const isFilled = isFilledStudent(st);
                  const displayName = isFilled ? st.name : `Roll #${st.rollNumber}`;
                  const status = dayRecord[st.id];
                  const isPresent = status === 'PRESENT';
                  const isAbsent = status === 'ABSENT';
                  const rawPhone = st.parentWhatsapp.trim() || st.sarbarahWhatsapp.trim();
                  const cleanPhone = sanitizeWhatsAppNumber(rawPhone);
                  const absentText = buildAbsentWhatsAppText(
                    schoolClass,
                    { ...st, name: displayName },
                    selectedDate,
                  );
                  const rawHref = cleanPhone
                    ? buildSafeWhatsAppHref(cleanPhone, absentText)
                    : '#';
                  const safeHref = isSafeWhatsAppUrl(rawHref) ? rawHref : null;

                  return (
                    <tr
                      key={st.id}
                      className={
                        isAbsent
                          ? 'bg-[#FEF2F2]/45 hover:bg-[#FEF2F2]/70'
                          : isPresent
                            ? 'bg-[#F0FDF4]/45 hover:bg-[#F0FDF4]/70'
                            : isFilled
                              ? 'hover:bg-[#F9FBFA]'
                              : 'bg-[#FAFBFB]/75 hover:bg-[#F4F6F4]'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#52635D]">
                        #{st.rollNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        {isFilled ? (
                          <span className="font-semibold text-[#17211E]">{st.name}</span>
                        ) : (
                          <span className="text-xs italic text-[#869690]">— Empty slot —</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#17211E]">
                        {st.fatherName || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#17211E]">
                        {formatDisplayPhone(st.parentWhatsapp)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#17211E]">
                        {formatDisplayPhone(st.sarbarahWhatsapp)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMarkStatus(st.id, displayName, 'PRESENT')}
                            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isPresent
                                ? 'border-[#15803D] bg-[#16A34A] text-white'
                                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] hover:bg-[#DCFCE7]'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Present
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkStatus(st.id, displayName, 'ABSENT')}
                            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isAbsent
                                ? 'border-[#B91C1C] bg-[#DC2626] text-white'
                                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]'
                            }`}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Absent
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#52635D] whitespace-nowrap">
                        {displayDate}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {isAbsent ? (
                          safeHref ? (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#128C7E] px-2.5 text-xs font-semibold text-white hover:bg-[#075E54]"
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              WhatsApp
                            </a>
                          ) : (
                            <span className="text-[11px] text-[#869690]">No number</span>
                          )
                        ) : (
                          <span className="text-[11px] text-[#869690]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Big bottom bulk Absent WhatsApp button */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-[#DCE3DF] bg-white p-4 sm:flex-row sm:items-center">
        <div className="text-xs text-[#52635D]">
          <p className="font-semibold text-[#17211E]">
            Bulk Absent WhatsApp Queue — {displayDate}
          </p>
          <p className="mt-0.5 tabular-nums">
            {report.absentCount} absent student{report.absentCount === 1 ? '' : 's'} ·{' '}
            {bulkData.queue.length} unique Parent & Sarbarah numbers ready (duplicates removed,
            blanks skipped).
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenBulkAbsent}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#075E54] cursor-pointer whitespace-nowrap"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send Absent Message To All — 1 Click
        </button>
      </div>

      {/* Attendance Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendance-report-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCE3DF] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#DCE3DF] px-5 py-4">
              <div>
                <h2 id="attendance-report-title" className="font-display text-xl font-bold text-[#17211E]">
                  Attendance Report — Class {schoolClass.name}
                </h2>
                <p className="text-xs text-[#52635D]">{displayDate}</p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3">
                  <p className="text-[11px] font-medium text-[#166534]">Present Today</p>
                  <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#166534]">
                    {report.presentCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
                  <p className="text-[11px] font-medium text-[#991B1B]">Absent Today</p>
                  <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#991B1B]">
                    {report.absentCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                  <p className="text-[11px] font-medium text-[#52635D]">Not Marked</p>
                  <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#17211E]">
                    {report.unmarkedCount}
                  </p>
                </div>
              </div>

              <WhatsAppPreview
                message={report.text}
                senderTitle={store.schoolName}
                showLetterhead
                principalName={store.principalName}
                dateLabel={displayDate}
              />

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={safeReportHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-4 text-sm font-semibold text-white hover:bg-[#075E54]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send Report on WhatsApp
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyText(report.text, 'Attendance Report')}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-4 text-xs font-semibold text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Absent WhatsApp Queue Modal */}
      {bulkOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/55 p-3 sm:p-5 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-absent-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#DCE3DF] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE3DF] px-5 py-3.5">
              <div>
                <h2 id="bulk-absent-title" className="font-display text-lg font-bold text-[#17211E] sm:text-xl">
                  Send Absent Message To All — 1 Click
                </h2>
                <p className="mt-0.5 text-xs text-[#52635D]">
                  Class {schoolClass.name} · {displayDate} · {bulkData.absentStudentsCount} Absent ·{' '}
                  {bulkData.duplicatesRemoved} Duplicates Removed · {bulkData.blankSkipped} Empty
                  Skipped
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                aria-label="Close absent queue"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {totalQueue === 0 || !activeItem ? (
                <div className="rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] p-8 text-center">
                  <p className="text-base font-semibold text-[#17211E]">
                    No absent WhatsApp numbers ready for {displayDate}.
                  </p>
                  <p className="mt-1.5 text-sm text-[#52635D]">
                    Mark students as <strong>Absent</strong> and ensure Parent or Sarbarah WhatsApp
                    numbers are entered. Empty numbers are skipped automatically.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between text-xs font-medium text-[#52635D]">
                          <span>Absent Queue Progress</span>
                          <span className="font-mono font-semibold tabular-nums text-[#155E4B]">
                            {safeIdx + 1}/{totalQueue}
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EDF1EE]">
                          <div
                            className="h-full rounded-full bg-[#155E4B] transition-all duration-200"
                            style={{ width: `${(sentCount / totalQueue) * 100}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] tabular-nums text-[#52635D]">
                          {sentCount} sent · {skippedKeys.size} skipped ·{' '}
                          {totalQueue - sentCount - skippedKeys.size} remaining
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/60 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium text-[#991B1B]">
                              Absent · Roll #{activeItem.rollNumber} · {activeItem.recipientLabel}
                            </p>
                            <p className="mt-0.5 font-display text-xl font-bold text-[#17211E]">
                              {activeItem.studentName}
                            </p>
                          </div>
                          {sentKeys.has(activeItem.key) && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Sent
                            </span>
                          )}
                        </div>
                        <p className="mt-2 font-mono text-sm font-semibold tabular-nums text-[#155E4B]">
                          +{activeItem.cleanPhone}
                        </p>
                        <p className="text-[11px] text-[#52635D]">Saved as: {activeItem.rawPhone}</p>
                      </div>

                      <div className="space-y-2">
                        <a
                          href={safeBulkHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setSentKeys((prev) => {
                              const next = new Set(prev);
                              next.add(activeItem.key);
                              return next;
                            });
                            onNotify(
                              `Marked absent notice sent to ${activeItem.studentName} (${activeItem.recipientLabel}).`,
                            );
                            if (safeIdx + 1 < totalQueue) setCurrentIndex(safeIdx + 1);
                          }}
                          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#075E54]"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          Send Next ({safeIdx + 1}/{totalQueue})
                          <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                        </a>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                            disabled={safeIdx === 0}
                            className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            Prev
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyText(activeItem.message, 'Absent Notice')}
                            className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSkippedKeys((prev) => {
                                const next = new Set(prev);
                                next.add(activeItem.key);
                                return next;
                              });
                              if (safeIdx + 1 < totalQueue) setCurrentIndex(safeIdx + 1);
                            }}
                            className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
                          >
                            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                            Skip
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#EDF1EE] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentIndex(0);
                          setSentKeys(new Set());
                          setSkippedKeys(new Set());
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52635D] hover:text-[#155E4B] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset Queue
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkOpen(false)}
                        className="text-xs font-medium text-[#52635D] hover:text-[#17211E] cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4 lg:col-span-7">
                    <WhatsAppPreview
                      message={activeItem.message}
                      senderTitle={store.schoolName}
                      showLetterhead
                      principalName={store.principalName}
                      dateLabel={displayDate}
                    />
                    <div className="rounded-xl border border-[#DCE3DF] bg-white">
                      <div className="border-b border-[#EDF1EE] px-4 py-2 text-xs font-semibold text-[#17211E]">
                        Absent Recipients ({totalQueue} unique)
                      </div>
                      <div className="max-h-40 divide-y divide-[#F4F6F4] overflow-y-auto">
                        {bulkData.queue.map((item, idx) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setCurrentIndex(idx)}
                            className={`flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-xs cursor-pointer ${
                              idx === safeIdx ? 'bg-[#E8F2EE]' : 'hover:bg-[#F4F6F4]'
                            }`}
                          >
                            <span className="truncate">
                              <span className="mr-2 font-mono tabular-nums text-[#52635D]">
                                {idx + 1}/{totalQueue}
                              </span>
                              <strong className="text-[#17211E]">{item.studentName}</strong>{' '}
                              <span className="text-[#52635D]">({item.recipientLabel})</span>
                            </span>
                            <span className="shrink-0 font-mono tabular-nums text-[#52635D]">
                              +{item.cleanPhone}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
