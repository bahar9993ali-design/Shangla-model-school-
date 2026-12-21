import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Check,
  Edit3,
  KeyRound,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveSession,
  BulkMessageType,
  ClassTab,
  SchoolClass,
  SchoolStore,
  StudentRecord,
} from '../types/school';
import { sanitizePlainText } from '../utils/security';
import {
  createEmptyStudent,
  formatDisplayPhone,
  formatPKR,
  getFeeRemaining,
  getNextEmptyRollNumber,
  getPakistanDateTime,
  isFilledStudent,
  MAX_STUDENTS_PER_CLASS,
} from '../utils/storage';
import { BulkWhatsAppModal } from './BulkWhatsAppModal';
import { ClassAttendanceTab } from './ClassAttendanceTab';
import { ClassLettersTab } from './ClassLettersTab';
import { ClassFeesTab, ClassResultsTab } from './ClassResultsAndFees';
import { ClassSubjectsSection } from './ClassSubjectsSection';
import { PrintDocumentType, PrintSlipModal } from './PrintSlipModal';
import { SchoolLogo } from './SchoolLogo';

interface TeacherDashboardProps {
  store: SchoolStore;
  session: ActiveSession;
  onUpdateStore: (updater: (prev: SchoolStore) => SchoolStore, toastMsg?: string) => void;
  onResetDemoData: () => void;
  onOpenPasswordModal: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export function TeacherDashboard({
  store,
  session,
  onUpdateStore,
  onResetDemoData,
  onOpenPasswordModal,
  onLogout,
  onNotify,
}: TeacherDashboardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ClassTab>(ClassTab.STUDENTS);
  const [studentSearch, setStudentSearch] = useState('');

  // Class head edit state
  const [editingHead, setEditingHead] = useState(false);
  const [headTeacherName, setHeadTeacherName] = useState('');
  const [headSubjectName, setHeadSubjectName] = useState('');
  const [headDefaultFee, setHeadDefaultFee] = useState('');
  const [applyFeeToStudents, setApplyFeeToStudents] = useState(true);

  // Dedicated Subject-only inline edit state on Class Head
  const [editingSubjectOnly, setEditingSubjectOnly] = useState(false);
  const [subjectOnlyInput, setSubjectOnlyInput] = useState('');

  // Per-class card quick head edit (Nursery to 8th independently)
  const [editingCardClassId, setEditingCardClassId] = useState<string | null>(null);
  const [cardTeacherInput, setCardTeacherInput] = useState('');
  const [cardSubjectInput, setCardSubjectInput] = useState('');

  // Inline student row edit state (edit all 4 fields right inside the row)
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineDraft, setInlineDraft] = useState<{
    name: string;
    fatherName: string;
    parentWhatsapp: string;
    sarbarahWhatsapp: string;
  }>({ name: '', fatherName: '', parentWhatsapp: '', sarbarahWhatsapp: '' });

  // School settings modal
  const [showSchoolSettings, setShowSchoolSettings] = useState(false);
  const [principalInput, setPrincipalInput] = useState(store.principalName);
  const [addressInput, setAddressInput] = useState(store.address);
  const [confirmReset, setConfirmReset] = useState(false);

  // Student add modal (used by Add Student button & empty slots)
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [isNewStudent, setIsNewStudent] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Bulk WhatsApp & Print Modals
  const [bulkModal, setBulkModal] = useState<{ open: boolean; type: BulkMessageType }>({
    open: false,
    type: BulkMessageType.FEES_LETTER,
  });
  const [printModal, setPrintModal] = useState<{
    open: boolean;
    type: PrintDocumentType;
    student: StudentRecord | null;
  }>({
    open: false,
    type: 'RESULT',
    student: null,
  });

  const activeClass = useMemo(
    () => store.classes.find((c) => c.id === selectedClassId) || null,
    [store.classes, selectedClassId],
  );

  const openClass = (cls: SchoolClass, tab: ClassTab = ClassTab.STUDENTS) => {
    setSelectedClassId(cls.id);
    setActiveTab(tab);
    setStudentSearch('');
    setEditingHead(false);
    setEditingSubjectOnly(false);
    setEditingCardClassId(null);
    setInlineEditId(null);
    setPendingDeleteId(null);
    setMenuOpen(false);
  };

  // Menu navigation helper — auto-closes menu on every click!
  const handleMenuNavigate = (target: 'CLASSES' | ClassTab) => {
    setMenuOpen(false);
    if (target === 'CLASSES') {
      setSelectedClassId(null);
      setEditingHead(false);
      return;
    }
    const cls = activeClass || store.classes[0];
    if (cls) {
      setSelectedClassId(cls.id);
      setActiveTab(target);
      setEditingHead(false);
    }
  };

  const handleUpdateClass = (updated: SchoolClass, toastMsg?: string) => {
    onUpdateStore(
      (prev) => ({
        ...prev,
        classes: prev.classes.map((c) => (c.id === updated.id ? updated : c)),
      }),
      toastMsg,
    );
  };

  const formatCommaSubjects = (raw: string, fallback: string): string => {
    const cleaned = sanitizePlainText(raw, 200)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
    return cleaned || fallback;
  };

  const startEditSubjectOnly = (cls: SchoolClass) => {
    setEditingHead(false);
    setSubjectOnlyInput(cls.subjectName);
    setEditingSubjectOnly(true);
  };

  const saveSubjectOnly = (e: React.FormEvent, cls: SchoolClass) => {
    e.preventDefault();
    const formatted = formatCommaSubjects(subjectOnlyInput, cls.subjectName);
    handleUpdateClass(
      {
        ...cls,
        subjectName: formatted,
      },
      `Class ${cls.name} Subject saved: ${formatted}`,
    );
    setEditingSubjectOnly(false);
  };

  const startEditHead = (cls: SchoolClass) => {
    setEditingSubjectOnly(false);
    setHeadTeacherName(cls.teacherName);
    setHeadSubjectName(cls.subjectName);
    setHeadDefaultFee(String(cls.defaultMonthlyFee));
    setApplyFeeToStudents(true);
    setEditingHead(true);
  };

  const saveHead = (cls: SchoolClass) => {
    const newFee = Math.max(0, Number(headDefaultFee) || cls.defaultMonthlyFee);
    const nowPKT = getPakistanDateTime();
    const updatedStudents = applyFeeToStudents
      ? cls.students.map((st) => ({
          ...st,
          fee: {
            ...st.fee,
            totalFee: newFee,
            paidAmount: st.fee.isPaid ? newFee : Math.min(st.fee.paidAmount, newFee),
            updatedAtPKT: nowPKT,
          },
        }))
      : cls.students;

    handleUpdateClass(
      {
        ...cls,
        teacherName: sanitizePlainText(headTeacherName, 60).trim() || cls.teacherName,
        subjectName: formatCommaSubjects(headSubjectName, cls.subjectName),
        defaultMonthlyFee: newFee,
        students: updatedStudents,
      },
      `Class ${cls.name} updated (${formatPKR(newFee)}/mo).`,
    );
    setEditingHead(false);
  };

  const openAddStudent = (cls: SchoolClass, preferredRoll?: number) => {
    const roll = preferredRoll ?? getNextEmptyRollNumber(cls.students);
    if (!roll) {
      onNotify(`Class ${cls.name} has reached 100 students.`);
      return;
    }
    const empty = createEmptyStudent(
      cls.id,
      roll,
      cls.subjects,
      cls.defaultMonthlyFee,
      cls.students[0]?.fee.monthName || 'December 2026',
    );
    setIsNewStudent(true);
    setEditingStudent(empty);
  };

  const startEditCardHead = (e: React.MouseEvent, cls: SchoolClass) => {
    e.stopPropagation();
    setEditingCardClassId(cls.id);
    setCardTeacherInput(cls.teacherName);
    setCardSubjectInput(cls.subjectName);
  };

  const saveCardHead = (e: React.FormEvent, cls: SchoolClass) => {
    e.preventDefault();
    e.stopPropagation();
    const nextTeacher = sanitizePlainText(cardTeacherInput, 60).trim() || cls.teacherName;
    const nextSubject = formatCommaSubjects(cardSubjectInput, cls.subjectName);
    handleUpdateClass(
      {
        ...cls,
        teacherName: nextTeacher,
        subjectName: nextSubject,
      },
      `Class ${cls.name} saved — Sir: ${nextTeacher}, Subject: ${nextSubject}.`,
    );
    setEditingCardClassId(null);
  };

  const startInlineEdit = (st: StudentRecord) => {
    setPendingDeleteId(null);
    setInlineEditId(st.id);
    setInlineDraft({
      name: st.name,
      fatherName: st.fatherName,
      parentWhatsapp: st.parentWhatsapp,
      sarbarahWhatsapp: st.sarbarahWhatsapp,
    });
  };

  const cancelInlineEdit = () => {
    setInlineEditId(null);
  };

  const saveInlineEdit = (st: StudentRecord) => {
    if (!activeClass) return;
    const cleanName = sanitizePlainText(inlineDraft.name, 80).trim();
    if (!cleanName) {
      onNotify('Student Name cannot be empty.');
      return;
    }

    const updatedStudent: StudentRecord = {
      ...st,
      name: cleanName,
      fatherName: sanitizePlainText(inlineDraft.fatherName, 80).trim(),
      parentWhatsapp: sanitizePlainText(inlineDraft.parentWhatsapp, 25).trim(),
      sarbarahWhatsapp: sanitizePlainText(inlineDraft.sarbarahWhatsapp, 25).trim(),
    };

    handleUpdateClass(
      {
        ...activeClass,
        students: activeClass.students.map((item) =>
          item.id === st.id ? updatedStudent : item,
        ),
      },
      `${cleanName} saved! Updated in Class List, Attendance, Results, Fees Slip & Student View Card.`,
    );
    setInlineEditId(null);
  };

  const openEditStudent = (st: StudentRecord) => {
    startInlineEdit(st);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !editingStudent) return;
    const cleanName = sanitizePlainText(editingStudent.name, 80).trim();
    if (!cleanName) {
      onNotify('Student Name is required.');
      return;
    }

    const cleanStudent: StudentRecord = {
      ...editingStudent,
      name: cleanName,
      fatherName: sanitizePlainText(editingStudent.fatherName, 80).trim(),
      parentWhatsapp: sanitizePlainText(editingStudent.parentWhatsapp, 25).trim(),
      sarbarahWhatsapp: sanitizePlainText(editingStudent.sarbarahWhatsapp, 25).trim(),
    };

    const nextStudents = isNewStudent
      ? [
          ...activeClass.students.filter((s) => s.rollNumber !== cleanStudent.rollNumber),
          cleanStudent,
        ]
      : activeClass.students.map((s) => (s.id === cleanStudent.id ? cleanStudent : s));

    handleUpdateClass(
      {
        ...activeClass,
        students: nextStudents.sort((a, b) => a.rollNumber - b.rollNumber),
      },
      isNewStudent
        ? `${cleanStudent.name} added (Roll #${cleanStudent.rollNumber}).`
        : `${cleanStudent.name} updated.`,
    );
    setEditingStudent(null);
  };

  const handleDeleteStudent = (studentId: string, name: string) => {
    if (!activeClass) return;
    handleUpdateClass(
      {
        ...activeClass,
        students: activeClass.students.map((s) =>
          s.id === studentId
            ? {
                ...createEmptyStudent(
                  activeClass.id,
                  s.rollNumber,
                  activeClass.subjects,
                  activeClass.defaultMonthlyFee,
                  s.fee.monthName,
                ),
                id: s.id,
              }
            : s,
        ),
      },
      `${name || 'Student'} cleared from Class ${activeClass.name} (100 rows kept).`,
    );
    setPendingDeleteId(null);
  };

  const handleSaveSchoolSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStore(
      (prev) => ({
        ...prev,
        principalName: sanitizePlainText(principalInput, 80).trim() || prev.principalName,
        address: sanitizePlainText(addressInput, 140).trim() || prev.address,
      }),
      'School letterhead saved.',
    );
    setShowSchoolSettings(false);
  };

  const visibleSlots = useMemo(() => {
    if (!activeClass) return [];
    const sorted = [...activeClass.students].sort((a, b) => a.rollNumber - b.rollNumber);
    const q = studentSearch.trim().toLowerCase();

    return sorted
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.parentWhatsapp.includes(q) ||
          s.sarbarahWhatsapp.includes(q) ||
          String(s.rollNumber).includes(q)
        );
      })
      .map((student) => ({ rollNumber: student.rollNumber, student }));
  }, [activeClass, studentSearch]);

  const activeFilledCount = useMemo(
    () => (activeClass ? activeClass.students.filter(isFilledStudent).length : 0),
    [activeClass],
  );

  return (
    <div className="min-h-screen bg-[#F4F6F4] text-[#17211E]">
      {/* Compact single-line header: Logo + School Name | ☰ Menu */}
      <header className="no-print sticky top-0 z-30 border-b border-[#DCE3DF] bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => handleMenuNavigate('CLASSES')}
            className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
          >
            <SchoolLogo size={32} className="shrink-0" />
            <span className="truncate font-display text-base font-bold text-[#155E4B] sm:text-lg">
              {store.schoolName}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Open navigation menu"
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

        {/* Hidden Dropdown Menu (auto-closes on click!) */}
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 top-14 z-20 bg-[#0D2B23]/25"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Teacher staff room menu"
              className="absolute right-4 top-[52px] z-30 w-64 overflow-hidden rounded-xl border border-[#DCE3DF] bg-white p-1.5 shadow-xl sm:right-6"
            >
              <div className="border-b border-[#EDF1EE] px-3 py-2 text-[11px] text-[#52635D]">
                <p className="truncate font-semibold text-[#17211E]">{session.name} (Staff Room)</p>
                <p className="font-mono tabular-nums">{session.loginTimePKT}</p>
              </div>
              <button
                type="button"
                onClick={() => handleMenuNavigate('CLASSES')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  !activeClass
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                Classes
              </button>
              <button
                type="button"
                onClick={() => handleMenuNavigate(ClassTab.ATTENDANCE)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeClass && activeTab === ClassTab.ATTENDANCE
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                Attendance
              </button>
              <button
                type="button"
                onClick={() => handleMenuNavigate(ClassTab.RESULTS)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeClass && activeTab === ClassTab.RESULTS
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Results
              </button>
              <button
                type="button"
                onClick={() => handleMenuNavigate(ClassTab.FEES)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeClass && activeTab === ClassTab.FEES
                    ? 'bg-[#E8F2EE] text-[#155E4B]'
                    : 'text-[#17211E] hover:bg-[#F4F6F4]'
                }`}
              >
                <Receipt className="h-4 w-4" aria-hidden="true" />
                Fees Slip
              </button>
              <button
                type="button"
                onClick={() => handleMenuNavigate(ClassTab.LETTERS)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  activeClass && activeTab === ClassTab.LETTERS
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
                  setPrincipalInput(store.principalName);
                  setAddressInput(store.address);
                  setConfirmReset(false);
                  setShowSchoolSettings(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#17211E] hover:bg-[#F4F6F4] cursor-pointer"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                School Info
              </button>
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

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {!activeClass ? (
          /* ====================== COMPACT CLASS CARDS GRID (COLOR WAVE) ====================== */
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h1 className="font-display text-xl font-bold text-[#17211E] sm:text-2xl">
                Classes (Nursery – 8th)
              </h1>
              <span className="text-xs text-[#52635D]">Tap any card to open</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {store.classes.map((cls) => {
                const filledCount = cls.students.filter(isFilledStudent).length;
                const unpaidCount = cls.students.filter((s) => isFilledStudent(s) && !s.fee.isPaid).length;
                const isEditingCard = editingCardClassId === cls.id;

                if (isEditingCard) {
                  return (
                    <form
                      key={cls.id}
                      onSubmit={(e) => saveCardHead(e, cls)}
                      className="flex flex-col justify-between rounded-xl border border-[#155E4B] bg-white p-3.5 shadow-sm"
                    >
                      <div className="space-y-2">
                        <p className="font-display text-base font-bold text-[#155E4B]">
                          Class {cls.name}
                        </p>
                        <div>
                          <label className="block text-[10px] font-medium text-[#52635D]">
                            Sir ka Name
                          </label>
                          <input
                            type="text"
                            value={cardTeacherInput}
                            onChange={(e) => setCardTeacherInput(e.target.value)}
                            placeholder="e.g., Sir Shahid"
                            className="mt-0.5 h-8 w-full rounded-md border border-[#DCE3DF] px-2 text-xs text-[#17211E] focus:border-[#155E4B]"
                            autoFocus
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-[#52635D]">
                            Subject Name
                          </label>
                          <input
                            type="text"
                            value={cardSubjectInput}
                            onChange={(e) => setCardSubjectInput(e.target.value)}
                            placeholder="e.g., English, Urdu, Maths"
                            className="mt-0.5 h-8 w-full rounded-md border border-[#DCE3DF] px-2 text-xs text-[#17211E] focus:border-[#155E4B]"
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-1.5">
                        <button
                          type="submit"
                          className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md bg-[#155E4B] px-2 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
                        >
                          <Save className="h-3 w-3" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCardClassId(null)}
                          className="h-8 rounded-md border border-[#DCE3DF] px-2 text-xs text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={cls.id}
                    className="class-card-wave flex flex-col justify-between rounded-xl border border-[#DCE3DF] bg-white p-4 text-left"
                  >
                    <button
                      type="button"
                      onClick={() => openClass(cls)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-baseline justify-between gap-1.5">
                        <h2 className="font-display text-lg font-bold text-[#155E4B]">
                          {cls.name}
                        </h2>
                        <span className="font-mono text-[11px] tabular-nums text-[#52635D]">
                          {filledCount}/100
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-xs font-medium text-[#17211E]">
                        Sir: {cls.teacherName}
                      </p>
                      <p className="truncate text-[11px] text-[#52635D]">
                        Sub: {cls.subjectName}
                      </p>
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F4F6F4] pt-2 text-[11px]">
                      <span className="font-mono font-semibold tabular-nums text-[#155E4B]">
                        {formatPKR(cls.defaultMonthlyFee)}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={unpaidCount > 0 ? 'text-[#B45309]' : 'text-[#166534]'}>
                          {unpaidCount > 0 ? `${unpaidCount} due` : 'Paid'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => startEditCardHead(e, cls)}
                          className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[#DCE3DF] bg-[#F4F6F4] px-1.5 text-[11px] font-medium text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer"
                          title={`Edit Class ${cls.name} Sir & Subject`}
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ====================== CLASS WORKSPACE ====================== */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedClassId(null)}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-[#52635D] hover:text-[#155E4B] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Classes
              </button>

              <button
                type="button"
                onClick={() =>
                  setBulkModal({
                    open: true,
                    type:
                      activeTab === ClassTab.RESULTS
                        ? BulkMessageType.RESULT_SUMMARY
                        : activeTab === ClassTab.LETTERS
                          ? BulkMessageType.EVENT_LETTER
                          : BulkMessageType.FEES_LETTER,
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#128C7E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#075E54] cursor-pointer whitespace-nowrap sm:text-sm"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Send To All — 1 Click
              </button>
            </div>

            {/* Compact Class Head Card */}
            <div className="rounded-xl border border-[#DCE3DF] bg-white px-4 py-3.5 sm:px-5">
              {!editingHead ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <h1 className="font-display text-xl font-bold text-[#155E4B] sm:text-2xl">
                        Class {activeClass.name}
                      </h1>
                      <span className="font-mono text-xs tabular-nums text-[#52635D]">
                        {activeFilledCount} filled · 100 rows
                      </span>
                      <span aria-hidden="true" className="text-[#DCE3DF]">·</span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#A67C2E]">
                        Fee: {formatPKR(activeClass.defaultMonthlyFee)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-[#52635D]">
                      <span>
                        Sir: <strong className="text-[#17211E]">{activeClass.teacherName}</strong>
                      </span>
                      <span aria-hidden="true" className="text-[#DCE3DF]">·</span>
                      {!editingSubjectOnly ? (
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span>
                            Subject:{' '}
                            <strong className="text-[#17211E]">{activeClass.subjectName}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => startEditSubjectOnly(activeClass)}
                            className="inline-flex min-h-[26px] items-center gap-1 rounded-md border border-[#DCE3DF] bg-[#F4F6F4] px-2 text-[11px] font-semibold text-[#155E4B] hover:bg-[#E8F2EE] cursor-pointer whitespace-nowrap"
                            aria-label={`Edit Class ${activeClass.name} Subject`}
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                        </span>
                      ) : (
                        <form
                          onSubmit={(e) => saveSubjectOnly(e, activeClass)}
                          className="inline-flex flex-wrap items-center gap-1.5"
                        >
                          <label
                            htmlFor="head-subject-only-input"
                            className="text-xs font-medium text-[#52635D]"
                          >
                            Subject:
                          </label>
                          <input
                            id="head-subject-only-input"
                            type="text"
                            value={subjectOnlyInput}
                            onChange={(e) => setSubjectOnlyInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setEditingSubjectOnly(false);
                            }}
                            placeholder="e.g., English, Urdu, Maths, Science"
                            className="h-8 w-56 rounded-md border border-[#155E4B] bg-white px-2.5 text-xs font-medium text-[#17211E] focus:outline-none sm:w-72"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="inline-flex h-8 items-center gap-1 rounded-md bg-[#155E4B] px-2.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer whitespace-nowrap"
                          >
                            <Save className="h-3 w-3" aria-hidden="true" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubjectOnly(false)}
                            className="h-8 rounded-md border border-[#DCE3DF] bg-white px-2.5 text-xs text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditHead(activeClass)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE3DF] bg-[#F4F6F4] px-3 text-xs font-semibold text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer whitespace-nowrap"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit Head / Fee
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52635D]">
                        Sir / Teacher Name
                      </label>
                      <input
                        type="text"
                        value={headTeacherName}
                        onChange={(e) => setHeadTeacherName(e.target.value)}
                        className="min-h-[38px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52635D]">
                        Subject Name
                      </label>
                      <input
                        type="text"
                        value={headSubjectName}
                        onChange={(e) => setHeadSubjectName(e.target.value)}
                        className="min-h-[38px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#52635D]">
                        Class Monthly Fee (Rs.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={headDefaultFee}
                        onChange={(e) => setHeadDefaultFee(e.target.value)}
                        className="min-h-[38px] w-full rounded-lg border border-[#DCE3DF] px-3 font-mono text-sm tabular-nums focus:border-[#155E4B]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-[#52635D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyFeeToStudents}
                        onChange={(e) => setApplyFeeToStudents(e.target.checked)}
                        className="h-4 w-4 accent-[#155E4B]"
                      />
                      Apply new fee to all students in Class {activeClass.name}
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveHead(activeClass)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#155E4B] px-3.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingHead(false)}
                        className="min-h-[36px] rounded-lg border border-[#DCE3DF] px-3 text-xs font-medium text-[#52635D] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Independent 10-Slot Subjects Section (Teacher Staff Room only) */}
              <ClassSubjectsSection
                schoolClass={activeClass}
                onUpdateClass={handleUpdateClass}
                onNotify={onNotify}
              />
            </div>

            {/* Compact class tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#DCE3DF] bg-white p-1">
              {[
                { id: ClassTab.STUDENTS, label: 'Students (100)' },
                { id: ClassTab.ATTENDANCE, label: 'Attendance' },
                { id: ClassTab.RESULTS, label: 'Results' },
                { id: ClassTab.FEES, label: 'Fees Slip' },
                { id: ClassTab.LETTERS, label: 'Letters' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:flex-none sm:text-sm ${
                    activeTab === tab.id
                      ? 'bg-[#155E4B] text-white'
                      : 'text-[#52635D] hover:bg-[#EDF1EE] hover:text-[#17211E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* STUDENTS TAB — 100 Slots, 4 Fields in ONE Row (both WhatsApp numbers side by side) */}
            {activeTab === ClassTab.STUDENTS && (
              <div className="space-y-3">
                <div className="flex flex-col gap-2.5 rounded-xl border border-[#DCE3DF] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-xs">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#869690]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search name, father, number..."
                      className="min-h-[38px] w-full rounded-lg border border-[#DCE3DF] bg-white pl-9 pr-3 text-sm focus:border-[#155E4B]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#155E4B] bg-[#E8F2EE] px-3 text-xs font-semibold text-[#155E4B] whitespace-nowrap">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      All 100 Rows ({activeFilledCount} Filled)
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddStudent(activeClass)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#155E4B] px-3.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add Student
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#DCE3DF] bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-sm">
                      <thead className="border-b border-[#DCE3DF] bg-[#F4F6F4] text-xs font-semibold text-[#52635D]">
                        <tr>
                          <th className="w-16 px-3 py-2.5">#</th>
                          <th className="px-3 py-2.5">Student Name</th>
                          <th className="px-3 py-2.5">Father Name</th>
                          <th className="px-3 py-2.5">
                            WhatsApp Numbers (Parent · Sarbarah / Guardian)
                          </th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF1EE]">
                        {visibleSlots.map(({ student }) => {
                          const isFilled = isFilledStudent(student);
                          const isInlineEditing = inlineEditId === student.id;
                          const isConfirmingDelete = pendingDeleteId === student.id;
                          const rem = getFeeRemaining(student.fee.totalFee, student.fee.paidAmount);

                          if (isInlineEditing) {
                            return (
                              <tr key={student.id} className="bg-[#E8F2EE]/60">
                                <td className="px-3 py-2.5 font-mono text-xs font-semibold tabular-nums text-[#155E4B]">
                                  {student.rollNumber}
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="text"
                                    value={inlineDraft.name}
                                    onChange={(e) =>
                                      setInlineDraft((d) => ({ ...d, name: e.target.value }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveInlineEdit(student);
                                      if (e.key === 'Escape') cancelInlineEdit();
                                    }}
                                    aria-label="Edit Student Name"
                                    placeholder="Student Name"
                                    className="h-9 w-full min-w-[130px] rounded-md border border-[#155E4B] bg-white px-2 text-xs font-medium text-[#17211E] focus:outline-none"
                                    autoFocus
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="text"
                                    value={inlineDraft.fatherName}
                                    onChange={(e) =>
                                      setInlineDraft((d) => ({ ...d, fatherName: e.target.value }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveInlineEdit(student);
                                      if (e.key === 'Escape') cancelInlineEdit();
                                    }}
                                    aria-label="Edit Father Name"
                                    placeholder="Father Name"
                                    className="h-9 w-full min-w-[125px] rounded-md border border-[#DCE3DF] bg-white px-2 text-xs text-[#17211E] focus:border-[#155E4B]"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <input
                                      type="tel"
                                      value={inlineDraft.parentWhatsapp}
                                      onChange={(e) =>
                                        setInlineDraft((d) => ({
                                          ...d,
                                          parentWhatsapp: e.target.value,
                                        }))
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') saveInlineEdit(student);
                                        if (e.key === 'Escape') cancelInlineEdit();
                                      }}
                                      aria-label="Edit Parent WhatsApp Number"
                                      placeholder="Parent WhatsApp"
                                      className="h-9 w-32 rounded-md border border-[#DCE3DF] bg-white px-2 font-mono text-xs tabular-nums text-[#17211E] focus:border-[#155E4B]"
                                    />
                                    <input
                                      type="tel"
                                      value={inlineDraft.sarbarahWhatsapp}
                                      onChange={(e) =>
                                        setInlineDraft((d) => ({
                                          ...d,
                                          sarbarahWhatsapp: e.target.value,
                                        }))
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') saveInlineEdit(student);
                                        if (e.key === 'Escape') cancelInlineEdit();
                                      }}
                                      aria-label="Edit Sarbarah Guardian WhatsApp Number"
                                      placeholder="Sarbarah WhatsApp"
                                      className="h-9 w-32 rounded-md border border-[#DCE3DF] bg-white px-2 font-mono text-xs tabular-nums text-[#17211E] focus:border-[#155E4B]"
                                    />
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => saveInlineEdit(student)}
                                      className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-[#155E4B] px-2.5 text-xs font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
                                    >
                                      <Save className="h-3 w-3" aria-hidden="true" />
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelInlineEdit}
                                      className="inline-flex min-h-[32px] items-center rounded-md border border-[#DCE3DF] bg-white px-2 text-xs text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          }

                          return (
                            <tr
                              key={student.id}
                              className={isFilled ? 'hover:bg-[#F9FBFA]' : 'bg-[#FAFBFB]/80 hover:bg-[#F4F6F4]'}
                            >
                              <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#52635D]">
                                {student.rollNumber}
                              </td>
                              <td className="px-3 py-2.5">
                                {isFilled ? (
                                  <>
                                    <p className="font-semibold text-[#17211E]">{student.name}</p>
                                    <p className="text-[11px] text-[#52635D]">
                                      {student.fee.isPaid ? 'Paid' : `Due ${formatPKR(rem)}`}
                                    </p>
                                  </>
                                ) : (
                                  <p className="text-xs italic text-[#869690]">— Empty slot —</p>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-sm text-[#17211E]">
                                {student.fatherName || '—'}
                              </td>
                              {/* Both WhatsApp Numbers side-by-side inside ONE single row cell */}
                              <td className="px-3 py-2.5">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums">
                                  <span>
                                    <span className="font-sans text-[11px] text-[#52635D]">P: </span>
                                    <span className="text-[#17211E]">
                                      {formatDisplayPhone(student.parentWhatsapp)}
                                    </span>
                                  </span>
                                  <span>
                                    <span className="font-sans text-[11px] text-[#52635D]">S: </span>
                                    <span className="text-[#17211E]">
                                      {formatDisplayPhone(student.sarbarahWhatsapp)}
                                    </span>
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStudent(student.id, student.name)}
                                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[#B91C1C] px-2 text-xs font-semibold text-white cursor-pointer"
                                    >
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      Yes
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteId(null)}
                                      className="inline-flex min-h-[30px] items-center rounded-md border border-[#DCE3DF] bg-white px-2 text-xs text-[#52635D] cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditStudent(student)}
                                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#DCE3DF] bg-white px-2.5 text-xs font-medium text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer"
                                    >
                                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                                      {isFilled ? 'Edit' : 'Add / Edit'}
                                    </button>
                                    {isFilled && (
                                      <button
                                        type="button"
                                        onClick={() => setPendingDeleteId(student.id)}
                                        aria-label={`Clear ${student.name}`}
                                        className="inline-flex min-h-[30px] items-center justify-center rounded-md border border-[#DCE3DF] bg-white px-2 text-[#52635D] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}

                        {visibleSlots.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#52635D]">
                              No matching students found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p className="text-[11px] tabular-nums text-[#52635D]">
                  {activeFilledCount} filled ·{' '}
                  {MAX_STUDENTS_PER_CLASS - activeFilledCount} empty rows open of 100
                </p>
              </div>
            )}

            {activeTab === ClassTab.ATTENDANCE && (
              <ClassAttendanceTab
                store={store}
                schoolClass={activeClass}
                onUpdateClass={handleUpdateClass}
                onNotify={onNotify}
              />
            )}

            {activeTab === ClassTab.RESULTS && (
              <ClassResultsTab
                store={store}
                schoolClass={activeClass}
                onUpdateClass={handleUpdateClass}
                onOpenBulk={(type) => setBulkModal({ open: true, type })}
                onOpenPrint={(type, student) => setPrintModal({ open: true, type, student })}
              />
            )}

            {activeTab === ClassTab.FEES && (
              <ClassFeesTab
                store={store}
                schoolClass={activeClass}
                onUpdateClass={handleUpdateClass}
                onOpenBulk={(type) => setBulkModal({ open: true, type })}
                onOpenPrint={(type, student) => setPrintModal({ open: true, type, student })}
              />
            )}

            {activeTab === ClassTab.LETTERS && (
              <ClassLettersTab
                store={store}
                schoolClass={activeClass}
                onUpdateClass={handleUpdateClass}
                onOpenBulk={(type) => setBulkModal({ open: true, type })}
                onNotify={onNotify}
              />
            )}
          </div>
        )}
      </main>

      {/* Add / Edit Student Modal */}
      {editingStudent && activeClass && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveStudent}
            className="w-full max-w-md rounded-2xl border border-[#DCE3DF] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#17211E]">
                  {isNewStudent ? 'Add Student' : 'Edit Student'}
                </h2>
                <p className="text-xs text-[#52635D]">
                  Class {activeClass.name} · Roll #{editingStudent.rollNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                aria-label="Close student form"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#17211E]">
                  Student Name <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingStudent.name}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, name: e.target.value })
                  }
                  placeholder="Enter student full name"
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#17211E]">Father Name</label>
                <input
                  type="text"
                  value={editingStudent.fatherName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, fatherName: e.target.value })
                  }
                  placeholder="Enter father name"
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#17211E]">
                    Parent WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={editingStudent.parentWhatsapp}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, parentWhatsapp: e.target.value })
                    }
                    placeholder="0300-1234567"
                    className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 font-mono text-xs focus:border-[#155E4B]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#17211E]">
                    Sarbarah / Guardian
                  </label>
                  <input
                    type="tel"
                    value={editingStudent.sarbarahWhatsapp}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, sarbarahWhatsapp: e.target.value })
                    }
                    placeholder="0345-1234567"
                    className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 font-mono text-xs focus:border-[#155E4B]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#155E4B] px-4 text-sm font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Student
              </button>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="min-h-[40px] rounded-lg border border-[#DCE3DF] px-4 text-sm font-medium text-[#52635D] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* School Info Settings Modal */}
      {showSchoolSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveSchoolSettings}
            className="w-full max-w-md rounded-2xl border border-[#DCE3DF] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#17211E]">
                  School Letterhead Details
                </h2>
                <p className="text-xs text-[#52635D]">Shown on slips & WhatsApp letters</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSchoolSettings(false)}
                aria-label="Close settings"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#17211E]">
                  Principal Name
                </label>
                <input
                  type="text"
                  value={principalInput}
                  onChange={(e) => setPrincipalInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#17211E]">
                  School Address
                </label>
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#DCE3DF] px-3 text-sm focus:border-[#155E4B]"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="submit"
                className="min-h-[40px] flex-1 rounded-lg bg-[#155E4B] px-4 text-sm font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
              >
                Save Details
              </button>
              <button
                type="button"
                onClick={() => setShowSchoolSettings(false)}
                className="min-h-[40px] rounded-lg border border-[#DCE3DF] px-4 text-sm font-medium text-[#52635D] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="mt-5 border-t border-[#EDF1EE] pt-4">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Demo Data
                </button>
              ) : (
                <div className="space-y-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3">
                  <p className="text-xs font-medium text-[#991B1B]">
                    Restore 5 sample students + 95 empty slots per class?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetDemoData();
                        setShowSchoolSettings(false);
                        setSelectedClassId(null);
                      }}
                      className="rounded-md bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Yes, Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-md border border-[#DCE3DF] bg-white px-3 py-1.5 text-xs text-[#52635D] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {activeClass && bulkModal.open && (
        <BulkWhatsAppModal
          isOpen={bulkModal.open}
          store={store}
          schoolClass={activeClass}
          initialType={bulkModal.type}
          onClose={() => setBulkModal({ ...bulkModal, open: false })}
          onNotify={onNotify}
        />
      )}

      {activeClass && printModal.open && printModal.student && (
        <PrintSlipModal
          isOpen={printModal.open}
          type={printModal.type}
          store={store}
          schoolClass={activeClass}
          student={printModal.student}
          onClose={() => setPrintModal({ ...printModal, open: false, student: null })}
        />
      )}
    </div>
  );
}
