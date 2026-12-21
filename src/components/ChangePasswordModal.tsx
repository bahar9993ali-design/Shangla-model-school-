import React, { useState } from 'react';
import { Clock, KeyRound, X } from 'lucide-react';
import { LoginLogEntry, UserRole } from '../types/school';

interface ChangePasswordModalProps {
  isOpen: boolean;
  role: UserRole;
  loginHistory: LoginLogEntry[];
  onClose: () => void;
  onChangePassword: (oldPassword: string, newPassword: string) => { ok: boolean; error?: string };
}

export function ChangePasswordModal({
  isOpen,
  role,
  loginHistory,
  onClose,
  onChangePassword,
}: ChangePasswordModalProps) {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!oldPassword.trim() || !newPassword.trim()) {
      setError('Please enter both your old password and new password.');
      return;
    }
    if (newPassword.trim().length < 4) {
      setError('New password must be at least 4 characters long.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError('New password and confirm password do not match.');
      return;
    }

    const res = onChangePassword(oldPassword.trim(), newPassword.trim());
    if (!res.ok) {
      setError(res.error || 'Old password is incorrect.');
      return;
    }

    setSuccess('Password updated and saved successfully.');
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const recentLogs = loginHistory.filter((entry) =>
    role === UserRole.TEACHER ? true : entry.role === UserRole.STUDENT,
  ).slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2B23]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DCE3DF] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8F2EE] text-[#155E4B]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="change-password-title" className="font-display text-xl font-bold text-[#17211E]">
                Change Password
              </h2>
              <p className="text-xs text-[#52635D]">
                {role === UserRole.TEACHER ? 'Teacher Staff Room Account' : 'Student Portal Account'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52635D] hover:bg-[#EDF1EE] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="old-pw" className="mb-1 block text-xs font-medium text-[#17211E]">
              Old Password
            </label>
            <input
              id="old-pw"
              type="password"
              value={oldPassword}
              onChange={(e) => {
                setOldPassword(e.target.value);
                setError('');
                setSuccess('');
              }}
              placeholder="Enter current password"
              className="min-h-[42px] w-full rounded-lg border border-[#DCE3DF] bg-white px-3.5 font-mono text-sm placeholder:font-sans placeholder:text-[#869690] focus:border-[#155E4B]"
            />
          </div>

          <div>
            <label htmlFor="new-pw" className="mb-1 block text-xs font-medium text-[#17211E]">
              New Password
            </label>
            <input
              id="new-pw"
              type="password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setError('');
                setSuccess('');
              }}
              placeholder="Enter new password"
              className="min-h-[42px] w-full rounded-lg border border-[#DCE3DF] bg-white px-3.5 font-mono text-sm placeholder:font-sans placeholder:text-[#869690] focus:border-[#155E4B]"
            />
          </div>

          <div>
            <label htmlFor="confirm-pw" className="mb-1 block text-xs font-medium text-[#17211E]">
              Confirm New Password
            </label>
            <input
              id="confirm-pw"
              type="password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
                setSuccess('');
              }}
              placeholder="Re-enter new password"
              className="min-h-[42px] w-full rounded-lg border border-[#DCE3DF] bg-white px-3.5 font-mono text-sm placeholder:font-sans placeholder:text-[#869690] focus:border-[#155E4B]"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#166534]">
              {success}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="min-h-[42px] flex-1 rounded-lg bg-[#155E4B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F4738] cursor-pointer"
            >
              Save New Password
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-[#DCE3DF] px-4 py-2 text-sm font-medium text-[#17211E] hover:bg-[#EDF1EE] cursor-pointer"
            >
              Close
            </button>
          </div>
        </form>

        {recentLogs.length > 0 && (
          <div className="mt-6 border-t border-[#EDF1EE] pt-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#17211E]">
              <Clock className="h-3.5 w-3.5 text-[#52635D]" aria-hidden="true" />
              Recent Login Times (PKT Asia/Karachi)
            </div>
            <div className="space-y-1.5">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 border-b border-[#F4F6F4] py-1.5 text-xs last:border-b-0"
                >
                  <span className="truncate font-medium text-[#17211E]">
                    {log.name} ·{' '}
                    <span className="font-normal text-[#52635D]">
                      {log.role === UserRole.TEACHER ? 'Teacher' : 'Student'}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#52635D]">
                    {log.loginTimePKT}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
