import { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { SchoolClass } from '../types/school';
import { sanitizePlainText } from '../utils/security';
import { MAX_SUBJECTS_PER_CLASS } from '../utils/storage';

interface SubjectSlotDraft {
  originalName: string | null; // Track original name so renaming preserves student marks
  name: string;
}

interface ClassSubjectsSectionProps {
  schoolClass: SchoolClass;
  onUpdateClass: (updated: SchoolClass, toastMsg?: string) => void;
  onNotify: (msg: string) => void;
}

function buildSlotsFromClass(subjects: string[]): SubjectSlotDraft[] {
  const slots: SubjectSlotDraft[] = [];
  for (let i = 0; i < MAX_SUBJECTS_PER_CLASS; i++) {
    const existing = subjects[i] || '';
    slots.push({
      originalName: existing || null,
      name: existing,
    });
  }
  return slots;
}

export function ClassSubjectsSection({
  schoolClass,
  onUpdateClass,
  onNotify,
}: ClassSubjectsSectionProps) {
  const [slots, setSlots] = useState<SubjectSlotDraft[]>(() =>
    buildSlotsFromClass(schoolClass.subjects),
  );
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [slotInput, setSlotInput] = useState('');
  const [dirty, setDirty] = useState(false);

  // Keep synced when switching classes or when subjects change externally
  const syncSignature = useMemo(
    () => `${schoolClass.id}::${schoolClass.subjects.join('|')}`,
    [schoolClass.id, schoolClass.subjects],
  );
  const [lastSignature, setLastSignature] = useState(syncSignature);
  if (syncSignature !== lastSignature) {
    setLastSignature(syncSignature);
    setSlots(buildSlotsFromClass(schoolClass.subjects));
    setEditingIndex(null);
    setSlotInput('');
    setDirty(false);
  }

  const filledCount = slots.filter((s) => s.name.trim() !== '').length;

  const startEditSlot = (index: number) => {
    setEditingIndex(index);
    setSlotInput(slots[index].name);
  };

  const applySlotEdit = (index: number) => {
    const clean = sanitizePlainText(slotInput, 50).trim();
    if (!clean) {
      onNotify('Please enter a subject name.');
      return;
    }
    const isDuplicate = slots.some(
      (s, i) => i !== index && s.name.trim().toLowerCase() === clean.toLowerCase(),
    );
    if (isDuplicate) {
      onNotify(`"${clean}" is already in Class ${schoolClass.name} subjects.`);
      return;
    }

    setSlots((prev) =>
      prev.map((slot, i) => (i === index ? { ...slot, name: clean } : slot)),
    );
    setEditingIndex(null);
    setSlotInput('');
    setDirty(true);
  };

  const handleDeleteSlot = (index: number) => {
    setSlots((prev) =>
      prev.map((slot, i) => (i === index ? { ...slot, name: '' } : slot)),
    );
    if (editingIndex === index) {
      setEditingIndex(null);
      setSlotInput('');
    }
    setDirty(true);
  };

  const handleAddSubjectClick = () => {
    const firstEmpty = slots.findIndex((s) => s.name.trim() === '');
    if (firstEmpty === -1) {
      onNotify(`Maximum ${MAX_SUBJECTS_PER_CLASS} subjects allowed per class.`);
      return;
    }
    setEditingIndex(firstEmpty);
    setSlotInput('');
  };

  const handleSaveSubjects = () => {
    // Finalize any open inline slot input first if non-empty
    const workingSlots = slots.map((s, i) => {
      if (i === editingIndex) {
        const typed = sanitizePlainText(slotInput, 50).trim();
        if (typed) return { ...s, name: typed };
      }
      return s;
    });

    const nextSubjects: string[] = [];
    const renameMap = new Map<string, string>(); // oldName -> newName

    for (const slot of workingSlots) {
      const cleanName = sanitizePlainText(slot.name, 50).trim();
      if (!cleanName) continue;
      if (nextSubjects.some((n) => n.toLowerCase() === cleanName.toLowerCase())) continue;
      nextSubjects.push(cleanName);
      if (slot.originalName && slot.originalName !== cleanName) {
        renameMap.set(slot.originalName, cleanName);
      }
    }

    if (nextSubjects.length === 0) {
      onNotify('Please keep at least 1 subject before saving.');
      return;
    }

    // Preserve student marks when a subject is renamed
    const updatedStudents = schoolClass.students.map((st) => {
      const nextMarks: Record<string, number | ''> = { ...st.marks };
      renameMap.forEach((newName, oldName) => {
        if (oldName in nextMarks && !(newName in nextMarks)) {
          nextMarks[newName] = nextMarks[oldName];
        }
      });
      return { ...st, marks: nextMarks };
    });

    onUpdateClass(
      {
        ...schoolClass,
        subjects: nextSubjects,
        subjectName: nextSubjects.join(', '),
        students: updatedStudents,
      },
      `Subjects saved for Class ${schoolClass.name} (${nextSubjects.length}/10). Updated in Results & Student View.`,
    );
    setEditingIndex(null);
    setSlotInput('');
    setDirty(false);
  };

  return (
    <section
      aria-label={`Class ${schoolClass.name} Subjects`}
      className="mt-3.5 border-t border-[#EDF1EE] pt-3.5"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="text-xs font-bold text-[#17211E]">
            Subjects — Class {schoolClass.name}
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-[#52635D]">
            {filledCount} / {MAX_SUBJECTS_PER_CLASS} slots
          </span>
        </div>

        <button
          type="button"
          onClick={handleAddSubjectClick}
          disabled={filledCount >= MAX_SUBJECTS_PER_CLASS}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#155E4B] bg-[#E8F2EE] px-2.5 text-xs font-semibold text-[#155E4B] hover:bg-[#155E4B] hover:text-white disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Subject
        </button>
      </div>

      {/* 10 Subject Slots Grid (independent per class) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {slots.map((slot, index) => {
          const isEditing = editingIndex === index;
          const isEmpty = slot.name.trim() === '';

          if (isEditing) {
            return (
              <div
                key={`subj-slot-${index}`}
                className="flex items-center gap-1 rounded-lg border border-[#155E4B] bg-[#E8F2EE]/55 px-2 py-1.5"
              >
                <span className="w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#155E4B]">
                  {index + 1}.
                </span>
                <input
                  type="text"
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applySlotEdit(index);
                    }
                    if (e.key === 'Escape') {
                      setEditingIndex(null);
                      setSlotInput('');
                    }
                  }}
                  placeholder="Subject name"
                  aria-label={`Subject slot ${index + 1}`}
                  className="h-7 min-w-0 flex-1 rounded border border-[#DCE3DF] bg-white px-2 text-xs text-[#17211E] focus:border-[#155E4B]"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => applySlotEdit(index)}
                  aria-label="Apply subject edit"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#155E4B] text-white hover:bg-[#0F4738] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingIndex(null);
                    setSlotInput('');
                  }}
                  aria-label="Cancel subject edit"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#DCE3DF] bg-white text-[#52635D] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          }

          return (
            <div
              key={`subj-slot-${index}`}
              className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                isEmpty
                  ? 'border-dashed border-[#DCE3DF] bg-[#FAFBFB] text-[#869690]'
                  : 'border-[#DCE3DF] bg-[#F4F6F4]/60 text-[#17211E]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="w-5 shrink-0 font-mono text-[11px] tabular-nums text-[#52635D]">
                  {index + 1}.
                </span>
                <span className="truncate text-xs font-medium">
                  {isEmpty ? '(Empty)' : slot.name}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {isEmpty ? (
                  <button
                    type="button"
                    onClick={() => startEditSlot(index)}
                    className="inline-flex h-6 items-center gap-0.5 rounded border border-[#DCE3DF] bg-white px-1.5 text-[11px] font-medium text-[#155E4B] hover:bg-[#E8F2EE] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startEditSlot(index)}
                      aria-label={`Edit subject ${slot.name}`}
                      className="inline-flex h-6 items-center gap-0.5 rounded border border-[#DCE3DF] bg-white px-1.5 text-[11px] font-medium text-[#17211E] hover:bg-[#E8F2EE] cursor-pointer"
                    >
                      <Edit3 className="h-2.5 w-2.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(index)}
                      aria-label={`Delete subject ${slot.name}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#DCE3DF] bg-white text-[#52635D] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Prominent Save Subjects Button */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-[#52635D]">
          {dirty
            ? 'Unsaved subject changes — click Save Subjects to update Results & Student View.'
            : `Saved independently for Class ${schoolClass.name} (does not affect other classes).`}
        </p>
        <button
          type="button"
          onClick={handleSaveSubjects}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#155E4B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4738] cursor-pointer whitespace-nowrap"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          Save Subjects
        </button>
      </div>
    </section>
  );
}
