import {
  ActiveSession,
  BulkMessageType,
  BulkQueueItem,
  ComputedResult,
  SchoolClass,
  SchoolStore,
  StudentRecord,
  UserRole,
} from '../types/school';
import {
  decryptStoragePayload,
  DEFAULT_STUDENT_CREDENTIAL,
  DEFAULT_TEACHER_CREDENTIAL,
  encryptStoragePayload,
  sanitizePlainText,
  signSession,
} from './security';

export const STORAGE_KEY = 'smhs_sms_store_v2';
const LEGACY_STORAGE_KEY = 'smhs_sms_store_v1';
export const SESSION_KEY = 'smhs_sms_session_v2';
export const MAX_STUDENTS_PER_CLASS = 100;

export function isFilledStudent(student: StudentRecord): boolean {
  return Boolean(student.name && student.name.trim().length > 0);
}

export const CLASS_ORDER = [
  'Nursery',
  'KG',
  '1st',
  '2nd',
  '3rd',
  '4th',
  '5th',
  '6th',
  '7th',
  '8th',
] as const;

export const MONTHS_LIST = [
  'January 2027',
  'December 2026',
  'November 2026',
  'October 2026',
  'September 2026',
  'August 2026',
  'July 2026',
  'June 2026',
  'May 2026',
  'April 2026',
  'March 2026',
  'February 2026',
];

export function getPakistanDateTime(): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-PK', {
      timeZone: 'Asia/Karachi',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    return `${formatter.format(new Date())} PKT`;
  } catch {
    return `${new Date().toLocaleString()} PKT`;
  }
}

export function getPakistanDateShort(): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-PK', {
      timeZone: 'Asia/Karachi',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    return formatter.format(new Date());
  } catch {
    return new Date().toLocaleDateString();
  }
}

export function getPakistanDateISO(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '12';
    const d = parts.find((p) => p.type === 'day')?.value || '22';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatAttendanceDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
  if (!match) return isoDate || getPakistanDateShort();
  const [, year, monthStr, day] = match;
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${day}-${SHORT_MONTHS[monthIdx]}-${year}`;
}

export function buildAbsentWhatsAppText(
  schoolClass: SchoolClass,
  student: StudentRecord,
  isoDate: string,
): string {
  const dateDisplay = formatAttendanceDate(isoDate);
  return `*SHANGLA MODEL HIGH SCHOOL*
*Attendance Notice - Class: ${sanitizePlainText(schoolClass.name)}*
*Date: ${dateDisplay}*
*Dear Parent, Your child ${sanitizePlainText(student.name)} is Absent today. Please contact school. Thank you. - Principal*`;
}

export function buildAttendanceReportText(
  store: SchoolStore,
  schoolClass: SchoolClass,
  isoDate: string,
): {
  text: string;
  presentCount: number;
  absentCount: number;
  unmarkedCount: number;
  absentStudents: StudentRecord[];
} {
  const dayRecord = schoolClass.attendance?.[isoDate] || {};
  let presentCount = 0;
  let absentCount = 0;
  let unmarkedCount = 0;
  const absentStudents: StudentRecord[] = [];

  const sorted = [...schoolClass.students].sort((a, b) => a.rollNumber - b.rollNumber);
  for (const st of sorted) {
    const status = dayRecord[st.id];
    const filled = isFilledStudent(st);
    if (status === 'PRESENT') {
      presentCount += 1;
    } else if (status === 'ABSENT') {
      absentCount += 1;
      absentStudents.push(st);
    } else if (filled) {
      unmarkedCount += 1;
    }
  }

  const dateDisplay = formatAttendanceDate(isoDate);
  const filledCount = sorted.filter(isFilledStudent).length;
  const absentList =
    absentStudents.length > 0
      ? absentStudents
          .map(
            (s) =>
              `• Roll #${s.rollNumber}: *${sanitizePlainText(s.name.trim() || `Roll #${s.rollNumber}`)}*`,
          )
          .join('\n')
      : '_None — All marked students present._';

  const text = `*SHANGLA MODEL HIGH SCHOOL*
_Daily Attendance Report — Class ${sanitizePlainText(schoolClass.name)}_
*Date:* ${dateDisplay}
*Class Teacher:* ${sanitizePlainText(schoolClass.teacherName)}

*Total Students:* ${filledCount} (100 register slots)
*Present:* ${presentCount}
*Absent:* ${absentCount}${unmarkedCount > 0 ? `\n*Not Marked:* ${unmarkedCount}` : ''}

*Absent Students:*
${absentList}

From,
*${sanitizePlainText(store.principalName)}*
_Principal, Shangla Model High School_`;

  return {
    text,
    presentCount,
    absentCount,
    unmarkedCount,
    absentStudents,
  };
}

export function buildAbsentBulkQueue(
  schoolClass: SchoolClass,
  isoDate: string,
): {
  queue: BulkQueueItem[];
  duplicatesRemoved: number;
  blankSkipped: number;
  absentStudentsCount: number;
} {
  const dayRecord = schoolClass.attendance?.[isoDate] || {};
  const seenPhones = new Set<string>();
  const queue: BulkQueueItem[] = [];
  let duplicatesRemoved = 0;
  let blankSkipped = 0;
  let absentStudentsCount = 0;

  const sorted = [...schoolClass.students].sort((a, b) => a.rollNumber - b.rollNumber);
  for (const student of sorted) {
    if (dayRecord[student.id] !== 'ABSENT') continue;
    absentStudentsCount += 1;

    const message = buildAbsentWhatsAppText(schoolClass, student, isoDate);
    const contacts: Array<{ label: 'Parent' | 'Sarbarah / Guardian'; raw: string }> = [
      { label: 'Parent', raw: student.parentWhatsapp },
      { label: 'Sarbarah / Guardian', raw: student.sarbarahWhatsapp },
    ];

    for (const contact of contacts) {
      const clean = sanitizeWhatsAppNumber(contact.raw);
      if (!clean) {
        blankSkipped += 1;
        continue;
      }
      if (seenPhones.has(clean)) {
        duplicatesRemoved += 1;
        continue;
      }
      seenPhones.add(clean);
      queue.push({
        key: `abs-${isoDate}-${student.id}-${contact.label}-${clean}`,
        studentId: student.id,
        studentName: student.name,
        rollNumber: student.rollNumber,
        recipientLabel: contact.label,
        rawPhone: contact.raw.trim(),
        cleanPhone: clean,
        message,
        sent: false,
        skipped: false,
      });
    }
  }

  return {
    queue,
    duplicatesRemoved,
    blankSkipped,
    absentStudentsCount,
  };
}

export function sanitizeWhatsAppNumber(raw: string): string {
  if (!raw || !raw.trim()) return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.slice(1);
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = '92' + digits;
  }

  return digits.length >= 10 && digits.length <= 15 ? digits : '';
}

export function buildSafeWhatsAppHref(cleanPhone: string, message: string): string {
  const digitsOnly = cleanPhone.replace(/\D/g, '');
  if (digitsOnly.length < 10) return '#';
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
}

export function formatDisplayPhone(raw: string): string {
  const trimmed = sanitizePlainText(raw || '', 30).trim();
  if (!trimmed) return '—';
  return trimmed;
}

export function computeStudentResult(
  student: StudentRecord,
  subjects: string[],
): ComputedResult {
  let obtained = 0;
  let enteredCount = 0;
  const activeSubjects = subjects.length > 0 ? subjects : [];

  for (const subject of activeSubjects) {
    const value = student.marks[subject];
    if (value !== '' && value !== undefined && value !== null && !Number.isNaN(Number(value))) {
      obtained += Math.min(100, Math.max(0, Number(value)));
      enteredCount += 1;
    }
  }

  const total = activeSubjects.length * 100;
  const percentage = total > 0 ? (obtained / total) * 100 : 0;

  let grade = 'F';
  if (enteredCount === 0 && obtained === 0) {
    grade = '—';
  } else if (percentage >= 90) {
    grade = 'A+';
  } else if (percentage >= 80) {
    grade = 'A';
  } else if (percentage >= 70) {
    grade = 'B';
  } else if (percentage >= 60) {
    grade = 'C';
  } else if (percentage >= 50) {
    grade = 'D';
  } else if (percentage >= 40) {
    grade = 'E';
  } else {
    grade = 'F';
  }

  return {
    obtained,
    total,
    percentage: Math.round(percentage * 10) / 10,
    grade,
    enteredCount,
  };
}

export function getFeeRemaining(totalFee: number, paidAmount: number): number {
  return Math.max(0, (Number(totalFee) || 0) - (Number(paidAmount) || 0));
}

export function formatPKR(amount: number): string {
  return `Rs. ${(Number(amount) || 0).toLocaleString('en-PK')}`;
}

export function buildFeesLetterText(
  store: SchoolStore,
  schoolClass: SchoolClass,
  student: StudentRecord,
): string {
  const remaining = getFeeRemaining(student.fee.totalFee, student.fee.paidAmount);
  const amountToShow = remaining > 0 ? remaining : student.fee.totalFee;
  const today = getPakistanDateShort();

  return schoolClass.letters.feesLetterTemplate
    .replaceAll('[Name]', sanitizePlainText(student.name || 'Student'))
    .replaceAll('[FatherName]', sanitizePlainText(student.fatherName || 'Parent'))
    .replaceAll('[Class]', sanitizePlainText(schoolClass.name))
    .replaceAll('[Amount]', amountToShow.toLocaleString('en-PK'))
    .replaceAll('[TotalFee]', student.fee.totalFee.toLocaleString('en-PK'))
    .replaceAll('[Paid]', student.fee.paidAmount.toLocaleString('en-PK'))
    .replaceAll('[Remaining]', remaining.toLocaleString('en-PK'))
    .replaceAll('[Month]', sanitizePlainText(student.fee.monthName || 'this month'))
    .replaceAll('[Status]', student.fee.isPaid ? 'Paid' : 'Pending')
    .replaceAll('[Date]', today)
    .replaceAll('[Principal]', sanitizePlainText(store.principalName));
}

export function buildEventLetterText(
  store: SchoolStore,
  schoolClass: SchoolClass,
  student?: StudentRecord,
): string {
  const studentLine = student
    ? `Dear Parent of *${sanitizePlainText(student.name)}*,\n`
    : 'Dear Parent,\n';
  const title = sanitizePlainText(
    schoolClass.letters.eventTitle.trim() || 'Important School Announcement',
  );
  const dateText = sanitizePlainText(
    schoolClass.letters.eventDate.trim() || getPakistanDateShort(),
  );
  const body = sanitizePlainText(schoolClass.letters.eventLetterBody.trim(), 2000);

  return `*SHANGLA MODEL HIGH SCHOOL*
_${title}_

${studentLine}
Class: *${schoolClass.name}*
Date: _${dateText}_

${body}

With warm regards,
*${sanitizePlainText(store.principalName)}*
_Principal, Shangla Model High School_`;
}

export function buildResultWhatsAppText(
  store: SchoolStore,
  schoolClass: SchoolClass,
  student: StudentRecord,
): string {
  const result = computeStudentResult(student, schoolClass.subjects);
  const subjectLines = schoolClass.subjects
    .map((subj) => {
      const m = student.marks[subj];
      const displayMark = m === '' || m === undefined ? '—' : `${m}/100`;
      return `• ${sanitizePlainText(subj)}: *${displayMark}*`;
    })
    .join('\n');

  const today = getPakistanDateShort();

  return `*SHANGLA MODEL HIGH SCHOOL*
_Official Result Card — ${sanitizePlainText(schoolClass.examTitle)}_

Student: *${sanitizePlainText(student.name)}*
Father Name: _${sanitizePlainText(student.fatherName || '—')}_
Class: *${schoolClass.name}* (Roll #${student.rollNumber})
Class Teacher: _${sanitizePlainText(schoolClass.teacherName)}_

${subjectLines}

*Total:* ${result.obtained} / ${result.total}
*Percentage:* ${result.percentage}%
*Grade:* *${result.grade}*

From,
*${sanitizePlainText(store.principalName)}*
_Principal, Shangla Model High School_
_Date: ${today}_`;
}

export function buildBulkQueue(
  store: SchoolStore,
  schoolClass: SchoolClass,
  type: BulkMessageType,
): {
  queue: BulkQueueItem[];
  duplicatesRemoved: number;
  blankSkipped: number;
  totalCollected: number;
} {
  const seenPhones = new Set<string>();
  const queue: BulkQueueItem[] = [];
  let duplicatesRemoved = 0;
  let blankSkipped = 0;
  let totalCollected = 0;

  const sortedStudents = [...schoolClass.students]
    .filter(isFilledStudent)
    .sort((a, b) => a.rollNumber - b.rollNumber);

  for (const student of sortedStudents) {
    const message =
      type === BulkMessageType.FEES_LETTER
        ? buildFeesLetterText(store, schoolClass, student)
        : type === BulkMessageType.EVENT_LETTER
          ? buildEventLetterText(store, schoolClass, student)
          : buildResultWhatsAppText(store, schoolClass, student);

    const contacts: Array<{ label: 'Parent' | 'Sarbarah / Guardian'; raw: string }> = [
      { label: 'Parent', raw: student.parentWhatsapp },
      { label: 'Sarbarah / Guardian', raw: student.sarbarahWhatsapp },
    ];

    for (const contact of contacts) {
      totalCollected += 1;
      const clean = sanitizeWhatsAppNumber(contact.raw);
      if (!clean) {
        blankSkipped += 1;
        continue;
      }
      if (seenPhones.has(clean)) {
        duplicatesRemoved += 1;
        continue;
      }
      seenPhones.add(clean);
      queue.push({
        key: `${student.id}-${contact.label}-${clean}`,
        studentId: student.id,
        studentName: student.name,
        rollNumber: student.rollNumber,
        recipientLabel: contact.label,
        rawPhone: contact.raw.trim(),
        cleanPhone: clean,
        message,
        sent: false,
        skipped: false,
      });
    }
  }

  return {
    queue,
    duplicatesRemoved,
    blankSkipped,
    totalCollected,
  };
}

export const DEFAULT_FEES_LETTER_TEMPLATE = `*SHANGLA MODEL HIGH SCHOOL*
_Official Monthly Fee Notice_

Dear Parent,
Your child *[Name]* of *Class [Class]* has a monthly fee of *Rs. [Amount]* for _[Month]_. Kindly submit the fee at your earliest convenience.

From,
*[Principal]*
_Principal, Shangla Model High School_
_Date: [Date]_`;

export const MAX_SUBJECTS_PER_CLASS = 10;

export const DEFAULT_CLASS_SUBJECTS = [
  'English',
  'Urdu',
  'Maths',
  'Science',
  'Islamiyat',
  'Social Studies',
  'Computer',
  'Drawing',
];

// Exactly 10 single-group classes with per-class fees (Nursery 500, 1st 800, etc.)
const SEED_CLASS_META: Array<{
  name: string;
  teacher: string;
  subject: string;
  fee: number;
  subjects: string[];
}> = [
  {
    name: 'Nursery',
    teacher: 'Sir Tariq Mehmood',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 500,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: 'KG',
    teacher: 'Madam Saima Gul',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 600,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '1st',
    teacher: 'Sir Rashid Khan',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 800,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '2nd',
    teacher: 'Sir Naeem Ullah',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 900,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '3rd',
    teacher: 'Sir Fazal Karim',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 1000,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '4th',
    teacher: 'Sir Kamran Shah',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 1200,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '5th',
    teacher: 'Sir Waqar Ahmad',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 1400,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '6th',
    teacher: 'Sir Irfan Ullah',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 1600,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '7th',
    teacher: 'Sir Zeeshan Ali',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 1800,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
  {
    name: '8th',
    teacher: 'Sir Bilal Hussain',
    subject: DEFAULT_CLASS_SUBJECTS.join(', '),
    fee: 2000,
    subjects: [...DEFAULT_CLASS_SUBJECTS],
  },
];

// Exactly 5 random example students per class (remaining 95 slots stay empty!)
const SAMPLE_STUDENT_NAMES: Array<Array<{ name: string; father: string; p: string; g: string }>> = [
  [
    { name: 'Hamza Khan', father: 'Sher Zaman', p: '0300-5123401', g: '0345-5123402' },
    { name: 'Ayesha Bibi', father: 'Muhammad Iqbal', p: '0301-5123403', g: '0301-5123403' },
    { name: 'Ayan Ali', father: 'Fazal Wahab', p: '0344-5123404', g: '' },
    { name: 'Zoya Noor', father: 'Abdul Rashid', p: '', g: '0312-5123405' },
    { name: 'Saadullah', father: 'Qaiser Khan', p: '0333-5123406', g: '0333-5123407' },
  ],
  [
    { name: 'Hina Tariq', father: 'Tariq Saeed', p: '0300-6123401', g: '0346-6123402' },
    { name: 'Usman Ghani', father: 'Habib Ullah', p: '0302-6123403', g: '' },
    { name: 'Fatima Gul', father: 'Amir Nawab', p: '0345-6123404', g: '0345-6123404' },
    { name: 'Rehan Shah', father: 'Fida Hussain', p: '0313-6123405', g: '0300-6123406' },
    { name: 'Maham Bibi', father: 'Bakhtiar Ali', p: '', g: '' },
  ],
  [
    { name: 'Bilal Ahmad', father: 'Naseer Ahmad', p: '0300-7123401', g: '0345-7123402' },
    { name: 'Maryam Bibi', father: 'Saeed Ur Rehman', p: '0303-7123403', g: '' },
    { name: 'Arham Khan', father: 'Gulzar Khan', p: '0346-7123404', g: '0300-7123405' },
    { name: 'Sana Noor', father: 'Khalid Mehmood', p: '0315-7123406', g: '0315-7123406' },
    { name: 'Talha Jan', father: 'Jan Muhammad', p: '0334-7123407', g: '0302-7123408' },
  ],
  [
    { name: 'Danish Ali', father: 'Anwar Zeb', p: '0300-8123401', g: '0345-8123402' },
    { name: 'Khadija Bibi', father: 'Mian Gul', p: '0304-8123403', g: '0304-8123404' },
    { name: 'Hasnain Shah', father: 'Syed Akbar', p: '0347-8123405', g: '' },
    { name: 'Eman Fatima', father: 'Riaz Ahmad', p: '0316-8123406', g: '0345-8123407' },
    { name: 'Farhan Khan', father: 'Dawood Shah', p: '0335-8123408', g: '' },
  ],
  [
    { name: 'Hassan Raza', father: 'Raza Khan', p: '0300-9123401', g: '0345-9123402' },
    { name: 'Amina Bibi', father: 'Shaukat Ali', p: '0305-9123403', g: '0305-9123403' },
    { name: 'Salman Khan', father: 'Javed Iqbal', p: '0348-9123404', g: '0301-9123405' },
    { name: 'Laiba Noor', father: 'Zahid Hussain', p: '0317-9123406', g: '' },
    { name: 'Adnan Ullah', father: 'Rahmat Ullah', p: '0336-9123407', g: '0344-9123408' },
  ],
  [
    { name: 'Zubair Khan', father: 'Mumtaz Khan', p: '0300-4123401', g: '0345-4123402' },
    { name: 'Sadia Gul', father: 'Atta Ullah', p: '0306-4123403', g: '' },
    { name: 'Awais Ahmad', father: 'Bashir Ahmad', p: '0349-4123404', g: '0302-4123405' },
    { name: 'Nimra Shah', father: 'Imtiaz Shah', p: '0318-4123406', g: '0318-4123406' },
    { name: 'Faizan Ali', father: 'Nisar Ali', p: '0337-4123407', g: '0345-4123408' },
  ],
  [
    { name: 'Ibrahim Shah', father: 'Syed Noor', p: '0300-3123401', g: '0345-3123402' },
    { name: 'Zainab Bibi', father: 'Wali Muhammad', p: '0307-3123403', g: '0344-3123404' },
    { name: 'Umar Farooq', father: 'Farooq Khan', p: '0340-3123405', g: '' },
    { name: 'Hira Naz', father: 'Sajjad Ahmad', p: '0319-3123406', g: '0301-3123407' },
    { name: 'Waleed Khan', father: 'Pervez Khan', p: '0338-3123408', g: '0338-3123408' },
  ],
  [
    { name: 'Huzaifa Ali', father: 'Akram Khan', p: '0300-2123401', g: '0345-2123402' },
    { name: 'Sidra Bibi', father: 'Liaqat Ali', p: '0308-2123403', g: '0308-2123404' },
    { name: 'Kamran Zeb', father: 'Aurangzeb', p: '0341-2123405', g: '' },
    { name: 'Bushra Noor', father: 'Ishaq Khan', p: '0310-2123406', g: '0346-2123407' },
    { name: 'Sufyan Ahmad', father: 'Manzoor Ahmad', p: '0331-2123408', g: '0300-2123409' },
  ],
  [
    { name: 'Shoaib Khan', father: 'Aziz Ur Rehman', p: '0300-1123401', g: '0345-1123402' },
    { name: 'Iqra Bibi', father: 'Haji Kareem', p: '0309-1123403', g: '' },
    { name: 'Muneeb Shah', father: 'Qamar Shah', p: '0342-1123404', g: '0302-1123405' },
    { name: 'Kiran Gul', father: 'Rashid Gul', p: '0311-1123406', g: '0311-1123406' },
    { name: 'Aftab Alam', father: 'Alam Zeb', p: '0332-1123407', g: '0345-1123408' },
  ],
  [
    { name: 'Fawad Khan', father: 'Nawaz Khan', p: '0300-0123401', g: '0345-0123402' },
    { name: 'Hafsa Bibi', father: 'Maulana Sadiq', p: '0301-0123403', g: '0344-0123404' },
    { name: 'Taimoor Ali', father: 'Sultan Ali', p: '0343-0123405', g: '' },
    { name: 'Alina Noor', father: 'Tahir Mehmood', p: '0314-0123406', g: '0300-0123407' },
    { name: 'Haris Ahmad', father: 'Sabir Ahmad', p: '0330-0123408', g: '0330-0123408' },
  ],
];

export function createSeedStore(): SchoolStore {
  const currentMonth = 'December 2026';
  const nowPKT = getPakistanDateTime();
  const todayShort = getPakistanDateShort();

  const classes: SchoolClass[] = SEED_CLASS_META.map((meta, classIdx) => {
    const classId = `class-${meta.name.toLowerCase()}`;
    const sampleRows = SAMPLE_STUDENT_NAMES[classIdx] || [];

    const students: StudentRecord[] = Array.from(
      { length: MAX_STUDENTS_PER_CLASS },
      (_, sIdx) => {
        const rollNumber = sIdx + 1;
        const row = sampleRows[sIdx];
        if (!row) {
          return createEmptyStudent(
            classId,
            rollNumber,
            meta.subjects,
            meta.fee,
            currentMonth,
          );
        }

        const marks: Record<string, number | ''> = {};
        meta.subjects.forEach((subj, subjIdx) => {
          marks[subj] = 66 + ((classIdx * 7 + sIdx * 11 + subjIdx * 13) % 30);
        });

        const isPaid = sIdx % 2 === 0;
        const paidAmount = isPaid ? meta.fee : sIdx === 1 ? Math.round(meta.fee / 2) : 0;

        return {
          id: `${classId}-st-${rollNumber}`,
          rollNumber,
          name: row.name,
          fatherName: row.father,
          parentWhatsapp: row.p,
          sarbarahWhatsapp: row.g,
          marks,
          fee: {
            monthName: currentMonth,
            totalFee: meta.fee,
            paidAmount,
            isPaid,
            updatedAtPKT: nowPKT,
          },
        };
      },
    );

    return {
      id: classId,
      name: meta.name,
      teacherName: meta.teacher,
      subjectName: meta.subject,
      defaultMonthlyFee: meta.fee,
      examTitle: 'December Monthly Test',
      subjects: [...meta.subjects],
      students,
      letters: {
        feesLetterTemplate: DEFAULT_FEES_LETTER_TEMPLATE,
        eventTitle: 'Upcoming Class Test Notice',
        eventDate: todayShort,
        eventLetterBody:
          'Your test is tomorrow, please be prepared. All students must reach school on time in proper uniform with their stationery.',
      },
    };
  });

  return {
    schoolName: 'Shangla Model High School',
    principalName: 'Muhammad Tariq Khan',
    address: 'Main Bazaar, Alpuri, District Shangla, Khyber Pakhtunkhwa',
    phone: '+92 300 0000000',
    credentials: {
      teacher: { ...DEFAULT_TEACHER_CREDENTIAL },
      student: { ...DEFAULT_STUDENT_CREDENTIAL },
    },
    security: {
      teacherLock: { failedAttempts: 0, lockedUntilMs: 0 },
      studentLock: { failedAttempts: 0, lockedUntilMs: 0 },
    },
    classes,
    loginHistory: [],
  };
}

export function loadStore(): SchoolStore {
  try {
    // Clean out any legacy plaintext key if present
    if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }

    const encrypted = localStorage.getItem(STORAGE_KEY);
    if (!encrypted) {
      const seed = createSeedStore();
      saveStore(seed);
      return seed;
    }

    const decrypted = decryptStoragePayload(encrypted);
    if (!decrypted) {
      const seed = createSeedStore();
      saveStore(seed);
      return seed;
    }

    const parsed = JSON.parse(decrypted) as SchoolStore;
    if (!parsed.classes || !Array.isArray(parsed.classes) || parsed.classes.length === 0) {
      const seed = createSeedStore();
      saveStore(seed);
      return seed;
    }
    if (!parsed.credentials?.teacher?.hash || !parsed.credentials?.student?.hash) {
      parsed.credentials = {
        teacher: { ...DEFAULT_TEACHER_CREDENTIAL },
        student: { ...DEFAULT_STUDENT_CREDENTIAL },
      };
    }
    if (!parsed.security?.teacherLock || !parsed.security?.studentLock) {
      parsed.security = {
        teacherLock: { failedAttempts: 0, lockedUntilMs: 0 },
        studentLock: { failedAttempts: 0, lockedUntilMs: 0 },
      };
    }
    if (!Array.isArray(parsed.loginHistory)) {
      parsed.loginHistory = [];
    }

    let upgradedTo100 = false;
    parsed.classes = parsed.classes.map((cls) => {
      if (!Array.isArray(cls.students) || cls.students.length !== MAX_STUDENTS_PER_CLASS) {
        upgradedTo100 = true;
      }
      return ensure100StudentsForClass(cls);
    });

    if (upgradedTo100) {
      saveStore(parsed);
    }

    return parsed;
  } catch {
    return createSeedStore();
  }
}

export function saveStore(store: SchoolStore): void {
  try {
    const encrypted = encryptStoragePayload(JSON.stringify(store));
    localStorage.setItem(STORAGE_KEY, encrypted);
  } catch {
    // Handle storage quota silently
  }
}

export function loadSession(): ActiveSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const decrypted = decryptStoragePayload(raw);
    if (!decrypted) return null;
    const parsed = JSON.parse(decrypted) as ActiveSession;
    if (!parsed.role || !parsed.name || !parsed.loginTimePKT || !parsed.token || !parsed.integrity) {
      return null;
    }
    if (parsed.role !== UserRole.TEACHER && parsed.role !== UserRole.STUDENT) return null;
    const expected = signSession({
      role: parsed.role,
      name: parsed.name,
      loginTimePKT: parsed.loginTimePKT,
      token: parsed.token,
    });
    if (expected !== parsed.integrity) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: ActiveSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      const encrypted = encryptStoragePayload(JSON.stringify(session));
      sessionStorage.setItem(SESSION_KEY, encrypted);
    }
  } catch {
    // Handle storage quota silently
  }
}

export function ensure100StudentsForClass(cls: SchoolClass): SchoolClass {
  const byRoll = new Map<number, StudentRecord>();
  const existing = Array.isArray(cls.students) ? cls.students : [];
  for (const st of existing) {
    if (st.rollNumber >= 1 && st.rollNumber <= MAX_STUDENTS_PER_CLASS && !byRoll.has(st.rollNumber)) {
      byRoll.set(st.rollNumber, st);
    }
  }
  const defaultMonth = existing.find((s) => s.fee?.monthName)?.fee.monthName || 'December 2026';
  const defaultFee = Number(cls.defaultMonthlyFee) || 500;
  const subjects = Array.isArray(cls.subjects) && cls.subjects.length > 0 ? cls.subjects : DEFAULT_CLASS_SUBJECTS;

  const full100: StudentRecord[] = Array.from(
    { length: MAX_STUDENTS_PER_CLASS },
    (_, idx) => {
      const roll = idx + 1;
      const found = byRoll.get(roll);
      if (found) return found;
      return createEmptyStudent(cls.id, roll, subjects, defaultFee, defaultMonth);
    },
  );

  return {
    ...cls,
    students: full100,
  };
}

export function getNextEmptyRollNumber(students: StudentRecord[]): number | null {
  const byRoll = new Map<number, StudentRecord>();
  students.forEach((s) => byRoll.set(s.rollNumber, s));
  for (let i = 1; i <= MAX_STUDENTS_PER_CLASS; i++) {
    const existing = byRoll.get(i);
    if (!existing || !isFilledStudent(existing)) return i;
  }
  return null;
}

export function createEmptyStudent(
  classId: string,
  rollNumber: number,
  subjects: string[],
  defaultMonthlyFee: number,
  monthName = 'December 2026',
): StudentRecord {
  const marks: Record<string, number | ''> = {};
  subjects.forEach((subj) => {
    marks[subj] = '';
  });
  return {
    id: `${classId}-st-${rollNumber}`,
    rollNumber,
    name: '',
    fatherName: '',
    parentWhatsapp: '',
    sarbarahWhatsapp: '',
    marks,
    fee: {
      monthName,
      totalFee: defaultMonthlyFee,
      paidAmount: 0,
      isPaid: false,
      updatedAtPKT: getPakistanDateTime(),
    },
  };
}
