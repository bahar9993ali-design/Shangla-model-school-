import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { LockoutState, SchoolStore, UserRole } from '../types/school';
import { MAX_FAILED_ATTEMPTS, sanitizePlainText } from '../utils/security';
import { getPakistanDateTime } from '../utils/storage';
import { SchoolLogo } from './SchoolLogo';

const CAMPUS_IMAGE_URL = '/src/assets/images/school_campus_hero_1797885521269.jpg';

interface LoginScreenProps {
  store: SchoolStore;
  onLogin: (payload: {
    role: UserRole;
    name: string;
    password: string;
    studentClassId?: string;
  }) => { ok: boolean; error?: string };
}

export function LoginScreen({ store, onLogin }: LoginScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pktNow, setPktNow] = useState(getPakistanDateTime());
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      setPktNow(getPakistanDateTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const lockState: LockoutState =
    selectedRole === UserRole.TEACHER
      ? store.security.teacherLock
      : store.security.studentLock;

  const lockRemainingSec = selectedRole
    ? Math.max(0, Math.ceil((lockState.lockedUntilMs - nowMs) / 1000))
    : 0;
  const isLocked = lockRemainingSec > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedRole) return;
    if (isLocked) {
      setError(`Too many wrong attempts. Please wait ${lockRemainingSec}s.`);
      return;
    }

    const cleanName = sanitizePlainText(name, 80).trim();
    if (!cleanName) {
      setError('Please enter your full name to continue.');
      return;
    }
    if (!password.trim()) {
      setError('Please enter your password to login.');
      return;
    }

    const result = onLogin({
      role: selectedRole,
      name: cleanName,
      password: password.trim(),
      studentClassId: selectedClassId || undefined,
    });

    if (!result.ok) {
      setError(result.error || 'Incorrect password. Please try again.');
      setPassword('');
    }
  };

  const handlePickRole = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    setName('');
    setPassword('');
    setSelectedClassId('');
    setShowPassword(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F4] text-[#17211E]">
      {/* Slim single-line top bar */}
      <header className="border-b border-[#DCE3DF] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <SchoolLogo size={32} className="shrink-0" />
            <span className="truncate font-display text-base font-bold tracking-tight text-[#155E4B] sm:text-lg">
              {store.schoolName}
            </span>
          </div>
          <span className="hidden shrink-0 font-mono text-[11px] tabular-nums text-[#52635D] sm:inline">
            {pktNow}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Campus visual */}
          <div className="relative overflow-hidden rounded-2xl border border-[#DCE3DF] bg-[#155E4B] lg:col-span-6">
            {!imgFailed ? (
              <img
                src={CAMPUS_IMAGE_URL}
                alt="Shangla Model High School campus in Shangla valley"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-56 w-full object-cover object-[center_28%] sm:h-72 lg:h-full"
              />
            ) : (
              <div className="flex h-56 w-full items-center justify-center bg-gradient-to-br from-[#155E4B] via-[#0F4738] to-[#1D352E] sm:h-72 lg:h-full">
                <SchoolLogo size={90} />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D2B23]/92 via-[#0D2B23]/38 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white">
              <p className="text-xs font-medium text-[#D4B26A]">
                Alpuri, District Shangla · Nursery to 8th
              </p>
              <h1
                className="mt-1.5 font-display text-2xl font-bold leading-tight sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {store.schoolName}
              </h1>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/85 sm:text-sm">
                Private school SMS portal. Student records, WhatsApp numbers, and fees are kept
                protected behind login.
              </p>
            </div>
          </div>

          {/* Login card */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE3DF] bg-white p-5 sm:p-7 lg:col-span-6">
            <div>
              {!selectedRole ? (
                <>
                  <h2
                    className="font-display text-2xl font-bold text-[#17211E]"
                    style={{ textWrap: 'balance' }}
                  >
                    Sign In to Your Portal
                  </h2>
                  <p className="mt-1.5 text-sm text-[#52635D]">
                    Choose Teacher Staff Room or Student Login to continue.
                  </p>

                  <div className="mt-6 space-y-3.5">
                    <button
                      type="button"
                      onClick={() => handlePickRole(UserRole.TEACHER)}
                      className="class-card-wave flex min-h-[72px] w-full items-center justify-between gap-4 rounded-xl border border-[#155E4B] bg-[#155E4B] px-5 py-3.5 text-left text-white cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
                          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div>
                          <span className="block text-sm font-semibold sm:text-base">
                            Teacher Staff Room Login
                          </span>
                          <span className="block text-xs text-white/80">
                            Manage classes, results, fees & bulk WhatsApp
                          </span>
                        </div>
                      </div>
                      <Lock className="h-4 w-4 shrink-0 text-[#D4B26A]" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePickRole(UserRole.STUDENT)}
                      className="class-card-wave flex min-h-[72px] w-full items-center justify-between gap-4 rounded-xl border border-[#DCE3DF] bg-[#F4F6F4] px-5 py-3.5 text-left text-[#17211E] cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE3DF] bg-white text-[#155E4B]">
                          <GraduationCap className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div>
                          <span className="block text-sm font-semibold sm:text-base">
                            Student Login
                          </span>
                          <span className="block text-xs text-[#52635D]">
                            View your result card, fee slip & letters
                          </span>
                        </div>
                      </div>
                      <BookOpen className="h-4 w-4 shrink-0 text-[#52635D]" aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole(null);
                      setError('');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52635D] hover:text-[#155E4B] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back
                  </button>

                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#17211E]">
                      {selectedRole === UserRole.TEACHER
                        ? 'Teacher Staff Room Login'
                        : 'Student Login'}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#52635D]">
                      Protected login · {MAX_FAILED_ATTEMPTS} wrong attempts lock login for 1 minute
                    </p>
                  </div>

                  {selectedRole === UserRole.STUDENT && (
                    <div>
                      <label
                        htmlFor="login-class-filter"
                        className="mb-1 block text-xs font-medium text-[#17211E]"
                      >
                        Class
                      </label>
                      <select
                        id="login-class-filter"
                        value={selectedClassId}
                        onChange={(e) => setSelectedClassId(e.target.value)}
                        disabled={isLocked}
                        className="min-h-[42px] w-full rounded-lg border border-[#DCE3DF] bg-white px-3 text-sm text-[#17211E] focus:border-[#155E4B] disabled:opacity-60"
                      >
                        <option value="">All Classes (Nursery – 8th)</option>
                        {store.classes.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            Class {cls.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-full-name"
                      className="mb-1 block text-xs font-medium text-[#17211E]"
                    >
                      {selectedRole === UserRole.TEACHER ? 'Teacher Name' : 'Student Full Name'}{' '}
                      <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="login-full-name"
                      type="text"
                      required
                      disabled={isLocked}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setError('');
                      }}
                      placeholder={
                        selectedRole === UserRole.TEACHER
                          ? 'Enter your full name'
                          : 'Enter registered student name'
                      }
                      className="min-h-[42px] w-full rounded-lg border border-[#DCE3DF] bg-white px-3.5 text-sm text-[#17211E] placeholder:text-[#869690] focus:border-[#155E4B] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1 block text-xs font-medium text-[#17211E]"
                    >
                      Password <span className="text-[#B91C1C]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        disabled={isLocked}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError('');
                        }}
                        placeholder="Enter portal password"
                        className="min-h-[42px] w-full rounded-lg border border-[#DCE3DF] bg-white px-3.5 pr-11 font-mono text-sm text-[#17211E] placeholder:font-sans placeholder:text-[#869690] focus:border-[#155E4B] disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isLocked && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
                    >
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Login blocked for <span className="font-mono tabular-nums">{lockRemainingSec}s</span> due to 5 wrong password attempts.
                      </span>
                    </div>
                  )}

                  {!isLocked && error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLocked}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#155E4B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4738] disabled:bg-[#869690] cursor-pointer disabled:cursor-not-allowed"
                  >
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    {isLocked
                      ? `Locked (${lockRemainingSec}s)`
                      : selectedRole === UserRole.TEACHER
                        ? 'Enter Staff Room'
                        : 'View Student Portal'}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1EE] pt-3.5 text-[11px] text-[#52635D]">
              <span>Protected with hashed passcodes & encrypted storage</span>
              <span className="font-mono tabular-nums text-[#17211E]">{pktNow}</span>
            </div>
          </div>
        </section>

        {/* Compact public class list (no sensitive student/phone/fee data exposed!) */}
        <section className="mt-8">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#17211E]">
              Classes (Nursery to 8th)
            </h2>
            <span className="text-xs text-[#52635D]">No sections · Sign in to view records</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {store.classes.map((cls) => (
              <div
                key={cls.id}
                className="class-card-wave rounded-xl border border-[#DCE3DF] bg-white px-4 py-3 text-center"
              >
                <p className="font-display text-base font-bold text-[#155E4B]">
                  Class {cls.name}
                </p>
                <p className="mt-0.5 text-[11px] text-[#52635D]">Single Group</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
