export enum UserRole {
  TEACHER = 'TEACHER',
  STUDENT = 'STUDENT',
}

export enum ClassTab {
  STUDENTS = 'STUDENTS',
  ATTENDANCE = 'ATTENDANCE',
  RESULTS = 'RESULTS',
  FEES = 'FEES',
  LETTERS = 'LETTERS',
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT';

export enum BulkMessageType {
  FEES_LETTER = 'FEES_LETTER',
  EVENT_LETTER = 'EVENT_LETTER',
  RESULT_SUMMARY = 'RESULT_SUMMARY',
}

export interface HashedCredential {
  salt: string;
  hash: string; // Salted SHA-256 hex digest
}

export interface FeeRecord {
  monthName: string;
  totalFee: number;
  paidAmount: number;
  isPaid: boolean;
  updatedAtPKT: string;
}

export interface StudentRecord {
  id: string;
  rollNumber: number; // 1 to 100
  name: string;
  fatherName: string;
  parentWhatsapp: string;
  sarbarahWhatsapp: string;
  marks: Record<string, number | ''>; // subject name -> obtained marks (0-100)
  fee: FeeRecord;
}

export interface ClassLetters {
  feesLetterTemplate: string;
  eventTitle: string;
  eventDate: string;
  eventLetterBody: string;
}

export interface SchoolClass {
  id: string;
  name: string; // Nursery, KG, 1st..8th
  teacherName: string; // Sir ka Name
  subjectName: string; // Primary Subject
  defaultMonthlyFee: number;
  examTitle: string;
  subjects: string[]; // Each subject out of 100 marks
  students: StudentRecord[];
  letters: ClassLetters;
  attendance?: Record<string, Record<string, AttendanceStatus>>; // YYYY-MM-DD -> studentId -> status
}

export interface LoginLogEntry {
  id: string;
  name: string;
  role: UserRole;
  loginTimePKT: string;
  classId?: string;
  studentId?: string;
}

export interface AuthCredentials {
  teacher: HashedCredential;
  student: HashedCredential;
}

export interface LockoutState {
  failedAttempts: number;
  lockedUntilMs: number;
}

export interface SecurityState {
  teacherLock: LockoutState;
  studentLock: LockoutState;
}

export interface SchoolStore {
  schoolName: string;
  principalName: string;
  address: string;
  phone: string;
  credentials: AuthCredentials;
  security: SecurityState;
  classes: SchoolClass[];
  loginHistory: LoginLogEntry[];
}

export interface ActiveSession {
  role: UserRole;
  name: string;
  loginTimePKT: string;
  token: string;
  integrity: string;
  studentClassId?: string;
  studentId?: string;
}

export interface ComputedResult {
  obtained: number;
  total: number;
  percentage: number;
  grade: string;
  enteredCount: number;
}

export interface BulkQueueItem {
  key: string;
  studentId: string;
  studentName: string;
  rollNumber: number;
  recipientLabel: 'Parent' | 'Sarbarah / Guardian';
  rawPhone: string;
  cleanPhone: string;
  message: string;
  sent: boolean;
  skipped: boolean;
}
