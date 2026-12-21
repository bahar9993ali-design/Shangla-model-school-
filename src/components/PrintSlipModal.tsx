import { Printer, X } from 'lucide-react';
import { SchoolClass, SchoolStore, StudentRecord } from '../types/school';
import {
  computeStudentResult,
  formatPKR,
  getFeeRemaining,
  getPakistanDateShort,
} from '../utils/storage';
import { SchoolLogo } from './SchoolLogo';

export type PrintDocumentType = 'RESULT' | 'FEE_SLIP';

interface PrintSlipModalProps {
  isOpen: boolean;
  type: PrintDocumentType;
  store: SchoolStore;
  schoolClass: SchoolClass;
  student: StudentRecord;
  onClose: () => void;
}

export function PrintSlipModal({
  isOpen,
  type,
  store,
  schoolClass,
  student,
  onClose,
}: PrintSlipModalProps) {
  if (!isOpen) return null;

  const result = computeStudentResult(student, schoolClass.subjects);
  const remaining = getFeeRemaining(student.fee.totalFee, student.fee.paidAmount);
  const today = getPakistanDateShort();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE3DF] bg-white shadow-2xl">
        {/* Controls */}
        <div className="no-print flex items-center justify-between border-b border-[#DCE3DF] px-5 py-3.5">
          <p className="text-sm font-semibold text-[#17211E]">
            {type === 'RESULT' ? 'Printable Result View Card' : 'Printable Monthly Fee Slip'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#155E4B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Document
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Official School Letterhead Content */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-center border-b-2 border-[#155E4B] pb-4 text-center sm:flex-row sm:text-left sm:gap-4">
            <SchoolLogo size={64} className="shrink-0" />
            <div className="mt-2 sm:mt-0">
              <h2 className="font-display text-2xl font-bold text-[#155E4B]">
                {store.schoolName}
              </h2>
              <p className="text-xs text-[#52635D]">{store.address}</p>
              <p className="mt-1 text-xs font-semibold text-[#A67C2E]">
                {type === 'RESULT'
                  ? `Official Result Card — ${schoolClass.examTitle}`
                  : `Official Monthly Fee Slip — ${student.fee.monthName}`}
              </p>
            </div>
          </div>

          {/* Student Info */}
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-[#52635D]">Student Name</p>
              <p className="font-semibold text-[#17211E]">{student.name}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#52635D]">Father Name</p>
              <p className="font-semibold text-[#17211E]">{student.fatherName || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#52635D]">Class / Roll #</p>
              <p className="font-semibold tabular-nums text-[#17211E]">
                Class {schoolClass.name} · #{student.rollNumber}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#52635D]">Class Teacher</p>
              <p className="font-medium text-[#17211E]">{schoolClass.teacherName}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#52635D]">Subject Focus</p>
              <p className="font-medium text-[#17211E]">{schoolClass.subjectName}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#52635D]">Issue Date</p>
              <p className="font-medium text-[#17211E]">{today}</p>
            </div>
          </div>

          {type === 'RESULT' ? (
            <div className="mt-6">
              <div className="overflow-hidden rounded-lg border border-[#DCE3DF]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                    <tr>
                      <th className="px-4 py-2.5">Subject</th>
                      <th className="px-4 py-2.5 text-right">Total Marks</th>
                      <th className="px-4 py-2.5 text-right">Obtained Marks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1EE]">
                    {schoolClass.subjects.map((subj) => {
                      const val = student.marks[subj];
                      return (
                        <tr key={subj}>
                          <td className="px-4 py-2.5 font-medium text-[#17211E]">{subj}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#52635D]">
                            100
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#17211E]">
                            {val === '' || val === undefined ? '—' : val}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-[#DCE3DF] bg-[#F4F6F4] font-semibold">
                    <tr>
                      <td className="px-4 py-3 text-[#17211E]">Grand Total</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#52635D]">
                        {result.total}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#155E4B]">
                        {result.obtained}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                  <p className="text-[11px] text-[#52635D]">Total Obtained</p>
                  <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#17211E]">
                    {result.obtained}/{result.total}
                  </p>
                </div>
                <div className="rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                  <p className="text-[11px] text-[#52635D]">Percentage</p>
                  <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#155E4B]">
                    {result.percentage}%
                  </p>
                </div>
                <div className="rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] p-3">
                  <p className="text-[11px] text-[#52635D]">Grade</p>
                  <p className="mt-0.5 font-display text-lg font-bold text-[#A67C2E]">
                    {result.grade}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <div className="overflow-hidden rounded-lg border border-[#DCE3DF]">
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-[#EDF1EE]">
                    <tr>
                      <td className="bg-[#F4F6F4] px-4 py-3 font-medium text-[#52635D]">
                        Fee Month
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#17211E]">
                        {student.fee.monthName}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-[#F4F6F4] px-4 py-3 font-medium text-[#52635D]">
                        Total Monthly Fees
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#17211E]">
                        {formatPKR(student.fee.totalFee)}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-[#F4F6F4] px-4 py-3 font-medium text-[#52635D]">
                        Paid Amount (Jama)
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#166534]">
                        {formatPKR(student.fee.paidAmount)}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-[#F4F6F4] px-4 py-3 font-medium text-[#52635D]">
                        Remaining Balance (Baqi)
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#B45309]">
                        {formatPKR(remaining)}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-[#F4F6F4] px-4 py-3 font-medium text-[#52635D]">
                        Payment Status
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          student.fee.isPaid ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {student.fee.isPaid ? 'PAID' : 'UNPAID'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-[#52635D]">
                Last updated: {student.fee.updatedAtPKT}
              </p>
            </div>
          )}

          {/* Signatures */}
          <div className="mt-10 flex items-end justify-between border-t border-[#EDF1EE] pt-6 text-xs text-[#52635D]">
            <div>
              <div className="mb-1 h-px w-36 bg-[#869690]" />
              <p className="font-medium text-[#17211E]">Class Teacher</p>
              <p>{schoolClass.teacherName}</p>
            </div>
            <div className="text-right">
              <div className="mb-1 ml-auto h-px w-36 bg-[#869690]" />
              <p className="font-medium text-[#17211E]">{store.principalName}</p>
              <p>Principal · {today}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
