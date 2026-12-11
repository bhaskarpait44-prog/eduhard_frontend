import { useState } from 'react'
import { KeyRound, Eye, EyeOff, Lock, LogOut, AlertCircle, ShieldAlert } from 'lucide-react'
import useAuthStore from '@/store/authStore'
import useToast from '@/hooks/useToast'
import { changePassword } from '@/api/auth'

const PasswordInput = ({ id, label, value, onChange, show, onToggle, placeholder, autoComplete }) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
      {label}
    </label>
    <div className="relative">
      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--color-text-muted)' }} />
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
        className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm outline-none transition-all"
        style={{
          backgroundColor: 'var(--color-bg)',
          border: '1.5px solid var(--color-border)',
          color: 'var(--color-text-primary)',
        }}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:opacity-80"
        style={{ color: 'var(--color-text-muted)' }}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  </div>
)

const ForcePasswordChangeModal = () => {
  const user = useAuthStore((s) => s.user)
  const setForcePasswordChange = useAuthStore((s) => s.setForcePasswordChange)
  const logout = useAuthStore((s) => s.logout)
  const { toastSuccess } = useToast()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!currentPassword) {
      setError('Enter your current or temporary password.')
      return
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await changePassword({ currentPassword, newPassword })
      setForcePasswordChange(false)
      toastSuccess('Password updated! You can now continue.')
    } catch (err) {
      setError(err?.message || 'Failed to update password. Please verify your current password.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: 'var(--color-bg)' }}>
      <div
        className="w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-xl space-y-6"
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h1 className="text-lg font-bold" style={{ color: 'var(--color-text-primary)' }}>
              Password Change Required
            </h1>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              Signed in as <strong>{user?.name || user?.email}</strong>. Please set a new personal password before continuing to your portal.
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl text-xs bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900/50">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordInput
            id="force-current-password"
            label="Current / Temporary Password"
            value={currentPassword}
            onChange={setCurrentPassword}
            show={showCurrent}
            onToggle={() => setShowCurrent((v) => !v)}
            placeholder="Enter current password"
            autoComplete="current-password"
          />

          <PasswordInput
            id="force-new-password"
            label="New Password (min 8 chars)"
            value={newPassword}
            onChange={setNewPassword}
            show={showNew}
            onToggle={() => setShowNew((v) => !v)}
            placeholder="Enter a strong new password"
            autoComplete="new-password"
          />

          <PasswordInput
            id="force-confirm-password"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            show={showConfirm}
            onToggle={() => setShowConfirm((v) => !v)}
            placeholder="Re-enter new password"
            autoComplete="new-password"
          />

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={logout}
              disabled={isSubmitting}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50"
              style={{
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-secondary)',
                backgroundColor: 'var(--color-surface-raised)',
              }}
            >
              <LogOut size={14} />
              Sign Out
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-opacity disabled:opacity-50"
              style={{ backgroundColor: 'var(--color-brand)' }}
            >
              <KeyRound size={14} />
              {isSubmitting ? 'Updating...' : 'Update Password & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ForcePasswordChangeModal
