import { useMemo, useState } from 'react';
import { Copy, Save, Send } from 'lucide-react';
import { BulkMessageType, SchoolClass, SchoolStore } from '../types/school';
import { sanitizeMultilineText, sanitizePlainText } from '../utils/security';
import {
  buildEventLetterText,
  buildFeesLetterText,
  DEFAULT_FEES_LETTER_TEMPLATE,
  getPakistanDateShort,
  isFilledStudent,
} from '../utils/storage';
import { WhatsAppPreview } from './WhatsAppPreview';

interface ClassLettersTabProps {
  store: SchoolStore;
  schoolClass: SchoolClass;
  onUpdateClass: (updated: SchoolClass, toastMsg?: string) => void;
  onOpenBulk: (type: BulkMessageType) => void;
  onNotify: (msg: string) => void;
}

const EVENT_PRESETS = [
  {
    label: 'Test Tomorrow',
    title: 'Upcoming Class Test Notice',
    body: 'Your test is tomorrow, please be prepared. All students are requested to bring their complete stationery and arrive on time.',
  },
  {
    label: 'Annual Exam Schedule',
    title: 'Annual Examination Notice',
    body: 'Final exams are starting next week. Please ensure daily revision at home and clear any pending dues before the exam begins.',
  },
  {
    label: 'Parent-Teacher Meeting',
    title: 'Parent-Teacher Meeting',
    body: 'A Parent-Teacher Meeting will be held this Saturday from 9:00 AM to 1:00 PM at the school campus. Your presence is warmly requested.',
  },
  {
    label: 'School Holiday',
    title: 'School Holiday Announcement',
    body: 'School will remain closed tomorrow. Regular classes will resume on the following working day as per routine timetable.',
  },
];

export function ClassLettersTab({
  store,
  schoolClass,
  onUpdateClass,
  onOpenBulk,
  onNotify,
}: ClassLettersTabProps) {
  const [feesTemplate, setFeesTemplate] = useState(schoolClass.letters.feesLetterTemplate);
  const [eventTitle, setEventTitle] = useState(schoolClass.letters.eventTitle);
  const [eventDate, setEventDate] = useState(
    schoolClass.letters.eventDate || getPakistanDateShort(),
  );
  const [eventBody, setEventBody] = useState(schoolClass.letters.eventLetterBody);
  const [previewStudentId, setPreviewStudentId] = useState(schoolClass.students[0]?.id || '');

  const [lastClassId, setLastClassId] = useState(schoolClass.id);
  if (schoolClass.id !== lastClassId) {
    setLastClassId(schoolClass.id);
    setFeesTemplate(schoolClass.letters.feesLetterTemplate);
    setEventTitle(schoolClass.letters.eventTitle);
    setEventDate(schoolClass.letters.eventDate || getPakistanDateShort());
    setEventBody(schoolClass.letters.eventLetterBody);
    setPreviewStudentId(schoolClass.students[0]?.id || '');
  }

  const previewStudent = useMemo(
    () =>
      schoolClass.students.find((s) => s.id === previewStudentId) ||
      schoolClass.students[0] || {
        id: 'sample',
        rollNumber: 1,
        name: 'Hamza Khan',
        fatherName: 'Sher Zaman',
        parentWhatsapp: '',
        sarbarahWhatsapp: '',
        marks: {},
        fee: {
          monthName: 'December 2026',
          totalFee: schoolClass.defaultMonthlyFee,
          paidAmount: 0,
          isPaid: false,
          updatedAtPKT: '',
        },
      },
    [schoolClass, previewStudentId],
  );

  const draftClass: SchoolClass = useMemo(
    () => ({
      ...schoolClass,
      letters: {
        feesLetterTemplate: sanitizeMultilineText(feesTemplate),
        eventTitle: sanitizePlainText(eventTitle, 120),
        eventDate: sanitizePlainText(eventDate, 60),
        eventLetterBody: sanitizeMultilineText(eventBody),
      },
    }),
    [schoolClass, feesTemplate, eventTitle, eventDate, eventBody],
  );

  const feesPreviewText = buildFeesLetterText(store, draftClass, previewStudent);
  const eventPreviewText = buildEventLetterText(store, draftClass, previewStudent);

  const handleSaveLetters = (label: string) => {
    onUpdateClass(
      draftClass,
      `${label} saved for Class ${schoolClass.name}.`,
    );
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied for WhatsApp.`);
    } catch {
      onNotify('Could not copy automatically.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#DCE3DF] bg-white px-4 py-3">
        <p className="text-xs text-[#52635D]">
          Use <span className="font-mono text-[#17211E]">*Bold*</span> and{' '}
          <span className="font-mono text-[#17211E]">_Italic_</span> · Scripts/HTML are blocked
          automatically.
        </p>
        {schoolClass.students.some(isFilledStudent) && (
          <div className="flex items-center gap-2">
            <label htmlFor="preview-st" className="text-xs text-[#52635D] whitespace-nowrap">
              Preview:
            </label>
            <select
              id="preview-st"
              value={previewStudentId}
              onChange={(e) => setPreviewStudentId(e.target.value)}
              className="h-8 rounded-lg border border-[#DCE3DF] bg-white px-2 text-xs font-medium text-[#17211E]"
            >
              {schoolClass.students.filter(isFilledStudent).map((st) => (
                <option key={st.id} value={st.id}>
                  #{st.rollNumber} {st.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Letter A: FEES LETTER */}
      <section className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF1EE] pb-3.5">
          <div>
            <p className="text-xs font-semibold text-[#A67C2E]">Letter A</p>
            <h3 className="font-display text-lg font-bold text-[#17211E]">
              Monthly Fees Letter — Class {schoolClass.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateClass(draftClass);
              onOpenBulk(BulkMessageType.FEES_LETTER);
            }}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#128C7E] px-4 text-xs font-semibold text-white hover:bg-[#075E54] cursor-pointer whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send To All — 1 Click
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <textarea
              aria-label="Fees letter template"
              rows={8}
              value={feesTemplate}
              onChange={(e) => setFeesTemplate(e.target.value)}
              className="w-full rounded-lg border border-[#DCE3DF] bg-white p-3 font-mono text-xs leading-relaxed text-[#17211E] focus:border-[#155E4B]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveLetters('Fees Letter')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#155E4B] px-3.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Letter
              </button>
              <button
                type="button"
                onClick={() => handleCopy(feesPreviewText, 'Fees Letter')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => setFeesTemplate(DEFAULT_FEES_LETTER_TEMPLATE)}
                className="min-h-[38px] px-2 text-xs font-medium text-[#52635D] hover:text-[#155E4B] cursor-pointer"
              >
                Default
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <WhatsAppPreview
              message={feesPreviewText}
              senderTitle={store.schoolName}
              showLetterhead
              principalName={store.principalName}
              dateLabel={getPakistanDateShort()}
            />
          </div>
        </div>
      </section>

      {/* Letter B: EXAM / EVENT / ANNOUNCEMENT LETTER */}
      <section className="rounded-2xl border border-[#DCE3DF] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EDF1EE] pb-3.5">
          <div>
            <p className="text-xs font-semibold text-[#A67C2E]">Letter B</p>
            <h3 className="font-display text-lg font-bold text-[#17211E]">
              Exam / Event / Announcement Letter — Class {schoolClass.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateClass(draftClass);
              onOpenBulk(BulkMessageType.EVENT_LETTER);
            }}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#128C7E] px-4 text-xs font-semibold text-white hover:bg-[#075E54] cursor-pointer whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send To All — 1 Click
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {EVENT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setEventTitle(preset.title);
                setEventBody(preset.body);
              }}
              className="min-h-[32px] rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] px-2.5 text-xs font-medium text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                aria-label="Letter heading"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Heading"
                className="min-h-[38px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
              />
              <input
                type="text"
                aria-label="Letter date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                placeholder="Date"
                className="min-h-[38px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
              />
            </div>
            <textarea
              aria-label="Announcement body"
              rows={6}
              value={eventBody}
              onChange={(e) => setEventBody(e.target.value)}
              placeholder="Your test is tomorrow, please be prepared."
              className="w-full rounded-lg border border-[#DCE3DF] bg-white p-3 text-sm leading-relaxed text-[#17211E] focus:border-[#155E4B]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveLetters('Announcement Letter')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#155E4B] px-3.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Letter
              </button>
              <button
                type="button"
                onClick={() => handleCopy(eventPreviewText, 'Announcement Letter')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <WhatsAppPreview
              message={eventPreviewText}
              senderTitle={store.schoolName}
              showLetterhead
              principalName={store.principalName}
              dateLabel={eventDate}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
