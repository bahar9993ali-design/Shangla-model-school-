import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { LoginScreen } from './components/LoginScreen';
import { StudentPortal } from './components/StudentPortal';
import { TeacherDashboard } from './components/TeacherDashboard';
import { ActiveSession, SchoolStore, UserRole } from './types/school';
import {
  createHashedCredential,
  generateRandomHex,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  sanitizePlainText,
  signSession,
  verifyHashedCredential,
} from './utils/security';
import {
  createSeedStore,
  getPakistanDateTime,
  loadSession,
  loadStore,
  saveSession,
  saveStore,
} from './utils/storage';

export default function App() {
  const [store, setStore] = useState<SchoolStore>(() => loadStore());
  const [session, setSession] = useState<ActiveSession | null>(() => loadSession());
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  const notify = useCallback((message: string) => {
    setToast(sanitizePlainText(message, 160));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Protected mutation handler — only executes when a verified Teacher session is active
  const handleUpdateStore = useCallback(
    (updater: (prev: SchoolStore) => SchoolStore, toastMsg?: string) => {
      if (!session || session.role !== UserRole.TEACHER) {
        return;
      }
      setStore((prev) => updater(prev));
      if (toastMsg) {
        notify(toastMsg);
      }
    },
    [session, notify],
  );

  const handleLogin = useCallback(
    (payload: {
      role: UserRole;
      name: string;
      password: string;
      studentClassId?: string;
    }): { ok: boolean; error?: string } => {
      const now = Date.now();
      const lockKey = payload.role === UserRole.TEACHER ? 'teacherLock' : 'studentLock';
      const currentLock = store.security[lockKey];

      if (currentLock.lockedUntilMs > now) {
        const secs = Math.ceil((currentLock.lockedUntilMs - now) / 1000);
        return {
          ok: false,
          error: `Login blocked for ${secs}s due to ${MAX_FAILED_ATTEMPTS} wrong password attempts.`,
        };
      }

      const credential =
        payload.role === UserRole.TEACHER
          ? store.credentials.teacher
          : store.credentials.student;

      const isValid = verifyHashedCredential(payload.password, credential);

      if (!isValid) {
        const baseAttempts = currentLock.lockedUntilMs > 0 ? 0 : currentLock.failedAttempts;
        const nextAttempts = baseAttempts + 1;
        const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
        const nextLockedUntil = shouldLock ? now + LOCKOUT_DURATION_MS : 0;

        setStore((prev) => ({
          ...prev,
          security: {
            ...prev.security,
            [lockKey]: {
              failedAttempts: shouldLock ? 0 : nextAttempts,
              lockedUntilMs: nextLockedUntil,
            },
          },
        }));

        if (shouldLock) {
          return {
            ok: false,
            error: `5 wrong attempts! Login blocked for 60 seconds.`,
          };
        }
        const left = MAX_FAILED_ATTEMPTS - nextAttempts;
        return {
          ok: false,
          error: `Incorrect password. ${left} attempt${left === 1 ? '' : 's'} remaining before 1-minute lock.`,
        };
      }

      const cleanName = sanitizePlainText(payload.name, 80).trim();
      const loginTimePKT = getPakistanDateTime();
      const token = generateRandomHex(16);

      // For Student login, match strictly inside verified store (never leak other records)
      let matchedClassId = payload.studentClassId;
      let matchedStudentId: string | undefined;
      if (payload.role === UserRole.STUDENT) {
        const normalized = cleanName.toLowerCase();
        if (normalized) {
          for (const cls of store.classes) {
            if (payload.studentClassId && cls.id !== payload.studentClassId) continue;
            const st = cls.students.find(
              (s) => s.name.trim().length > 0 && s.name.trim().toLowerCase() === normalized,
            );
            if (st) {
              matchedClassId = cls.id;
              matchedStudentId = st.id;
              break;
            }
          }
        }
      }

      const integrity = signSession({
        role: payload.role,
        name: cleanName,
        loginTimePKT,
        token,
      });

      const newSession: ActiveSession = {
        role: payload.role,
        name: cleanName,
        loginTimePKT,
        token,
        integrity,
        studentClassId: matchedClassId,
        studentId: matchedStudentId,
      };

      setStore((prev) => ({
        ...prev,
        security: {
          ...prev.security,
          [lockKey]: { failedAttempts: 0, lockedUntilMs: 0 },
        },
        loginHistory: [
          {
            id: `log-${Date.now()}`,
            name: cleanName,
            role: payload.role,
            loginTimePKT,
            classId: matchedClassId,
            studentId: matchedStudentId,
          },
          ...prev.loginHistory,
        ].slice(0, 50),
      }));

      setSession(newSession);
      notify(`Signed in at ${loginTimePKT}.`);
      return { ok: true };
    },
    [store, notify],
  );

  const handleChangePassword = useCallback(
    (oldPassword: string, newPassword: string): { ok: boolean; error?: string } => {
      if (!session) return { ok: false, error: 'Not signed in.' };

      const roleKey = session.role === UserRole.TEACHER ? 'teacher' : 'student';
      const currentCred = store.credentials[roleKey];

      if (!verifyHashedCredential(oldPassword, currentCred)) {
        return {
          ok: false,
          error: 'Old password is incorrect. New password cannot be saved without old password.',
        };
      }

      const nextCred = createHashedCredential(newPassword);
      setStore((prev) => ({
        ...prev,
        credentials: {
          ...prev.credentials,
          [roleKey]: nextCred,
        },
      }));
      notify('New password hashed and saved securely.');
      return { ok: true };
    },
    [session, store.credentials, notify],
  );

  const handleResetDemoData = useCallback(() => {
    if (!session || session.role !== UserRole.TEACHER) return;
    const fresh = createSeedStore();
    fresh.credentials = store.credentials;
    fresh.security = store.security;
    setStore(fresh);
    notify('Classes restored to 5 sample students + 95 empty slots.');
  }, [session, store.credentials, store.security, notify]);

  const handleLogout = useCallback(() => {
    setPasswordModalOpen(false);
    setSession(null);
    notify('Signed out safely.');
  }, [notify]);

  // Strict login guard: unauthenticated visitors can NEVER access Teacher/Student pages
  const isAuthenticatedTeacher = session?.role === UserRole.TEACHER;
  const isAuthenticatedStudent = session?.role === UserRole.STUDENT;

  return (
    <>
      {!session && <LoginScreen store={store} onLogin={handleLogin} />}

      {isAuthenticatedTeacher && session && (
        <TeacherDashboard
          store={store}
          session={session}
          onUpdateStore={handleUpdateStore}
          onResetDemoData={handleResetDemoData}
          onOpenPasswordModal={() => setPasswordModalOpen(true)}
          onLogout={handleLogout}
          onNotify={notify}
        />
      )}

      {isAuthenticatedStudent && session && (
        <StudentPortal
          store={store}
          session={session}
          onOpenPasswordModal={() => setPasswordModalOpen(true)}
          onLogout={handleLogout}
        />
      )}

      {session && (
        <ChangePasswordModal
          isOpen={passwordModalOpen}
          role={session.role}
          loginHistory={store.loginHistory}
          onClose={() => setPasswordModalOpen(false)}
          onChangePassword={handleChangePassword}
        />
      )}

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-4 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-[#155E4B] bg-[#0F4738] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D4B26A]" aria-hidden="true" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </>
  );
}
