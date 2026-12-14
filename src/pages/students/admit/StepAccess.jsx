import { useState } from 'react'
import {
  KeyRound,
  Mail,
  UserSquare2,
  GraduationCap,
  Users,
  Eye,
  EyeOff,
  Sparkles,
  ShieldCheck,
  Info,
} from 'lucide-react'
import Button from '@/components/ui/Button'
import { SectionHeading } from './StepIdentity'

const DetailRow = ({ icon: Icon, label, value, hint, emptyText = 'Not provided' }) => (
  <div
    className="rounded-xl p-3.5 border"
    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
  >
    <div className="flex items-start gap-3">
      <div
        className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl shrink-0"
        style={{ backgroundColor: 'rgba(99, 102, 241, 0.12)', color: 'var(--color-brand)' }}
      >
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
          {label}
        </p>
        <p
          className="mt-0.5 break-all text-sm font-semibold"
          style={{ color: value ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}
        >
          {value || <span className="italic font-normal">{emptyText}</span>}
        </p>
        {hint ? (
          <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  </div>
)

const PasswordControl = ({
  idPrefix,
  label,
  useCustom,
  onToggleCustom,
  value,
  onChange,
  showPassword,
  onToggleShow,
  error,
  autoDescription,
}) => (
  <div
    className="rounded-xl p-3.5 border space-y-3"
    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
  >
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <KeyRound size={15} style={{ color: 'var(--color-brand)' }} />
        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
          {label}
        </span>
      </div>
      <div className="inline-flex rounded-lg p-0.5 border" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
        <button
          type="button"
          onClick={() => onToggleCustom(false)}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
            !useCustom ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 dark:text-gray-300'
          }`}
        >
          Auto-generate
        </button>
        <button
          type="button"
          onClick={() => onToggleCustom(true)}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
            useCustom ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 dark:text-gray-300'
          }`}
        >
          Custom
        </button>
      </div>
    </div>

    {!useCustom ? (
      <div className="flex items-start gap-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
        <Sparkles size={14} className="text-indigo-500 shrink-0 mt-0.5" />
        <span>{autoDescription}</span>
      </div>
    ) : (
      <div className="space-y-1.5">
        <div className="relative">
          <input
            id={`${idPrefix}_password`}
            type={showPassword ? 'text' : 'password'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
            className="w-full pr-10 pl-3 py-2 text-sm rounded-xl border outline-none transition-all focus:ring-2 focus:ring-indigo-500/20"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              borderColor: error ? '#ef4444' : 'var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
          />
          <button
            type="button"
            onClick={onToggleShow}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/5"
            style={{ color: 'var(--color-text-muted)' }}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
        {error ? (
          <p className="text-xs font-medium text-red-500">{error}</p>
        ) : (
          <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
            Use at least 8 characters. The family can change it anytime after login.
          </p>
        )}
      </div>
    )}
  </div>
)

const StepAccess = ({ defaultValues, onBack, onNext }) => {
  const [useCustomStudentPwd, setUseCustomStudentPwd] = useState(Boolean(defaultValues.password))
  const [studentPassword, setStudentPassword] = useState(defaultValues.password || '')
  const [showStudentPwd, setShowStudentPwd] = useState(false)

  const [useCustomParentPwd, setUseCustomParentPwd] = useState(Boolean(defaultValues.parent_password))
  const [parentPassword, setParentPassword] = useState(defaultValues.parent_password || '')
  const [showParentPwd, setShowParentPwd] = useState(false)

  const [errors, setErrors] = useState({})

  const parentLoginEmail = defaultValues.parent_email || defaultValues.guardian_email || defaultValues.mother_email || ''
  const parentEmailSource = defaultValues.parent_email
    ? "Using Father's / Primary Parent Email"
    : defaultValues.guardian_email
      ? "Using Guardian's Email"
      : defaultValues.mother_email
        ? "Using Mother's Email"
        : ''

  const handleContinue = () => {
    const nextErrors = {}
    if (useCustomStudentPwd && studentPassword.trim().length < 8) {
      nextErrors.student = 'Student password must be at least 8 characters'
    }
    if (useCustomParentPwd && parentPassword.trim().length < 8) {
      nextErrors.parent = 'Parent password must be at least 8 characters'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    onNext({
      ...defaultValues,
      password: useCustomStudentPwd ? studentPassword.trim() : '',
      parent_password: useCustomParentPwd ? parentPassword.trim() : '',
    })
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl shadow-indigo-500/5">
        <SectionHeading
          title="Portal Access Setup"
          subtitle="Configure how the student and parent will sign in after admission"
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Student Portal Access Card */}
          <div
            className="rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-2.5 pb-2.5 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'rgba(99, 102, 241, 0.14)', color: 'var(--color-brand)' }}
              >
                <GraduationCap size={17} />
              </div>
              <div>
                <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                  Student Portal Login
                </h4>
                <p className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Student signs in with Admission No. or Email
                </p>
              </div>
            </div>

            <DetailRow
              icon={UserSquare2}
              label="Admission Number (Primary ID)"
              value={defaultValues.admission_no}
              hint="Always enabled for student sign-in."
            />

            <DetailRow
              icon={Mail}
              label="Student Email (Optional ID)"
              value={defaultValues.email}
              emptyText="Not provided — student will log in using Admission No."
              hint={defaultValues.email ? 'Student can also sign in using this email address.' : null}
            />

            <PasswordControl
              idPrefix="student"
              label="Student Password"
              useCustom={useCustomStudentPwd}
              onToggleCustom={(flag) => {
                setUseCustomStudentPwd(flag)
                setErrors((prev) => ({ ...prev, student: null }))
              }}
              value={studentPassword}
              onChange={(val) => {
                setStudentPassword(val)
                if (errors.student) setErrors((prev) => ({ ...prev, student: null }))
              }}
              showPassword={showStudentPwd}
              onToggleShow={() => setShowStudentPwd((s) => !s)}
              error={errors.student}
              autoDescription="A secure random password will be generated on admission and shown once on the completion screen."
            />
          </div>

          {/* Parent Portal Access Card */}
          <div
            className="rounded-2xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-2.5 pb-2.5 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              >
                <Users size={17} />
              </div>
              <div>
                <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                  Parent Portal Login
                </h4>
                <p className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Family dashboard, fee payments & ward updates
                </p>
              </div>
            </div>

            <DetailRow
              icon={Mail}
              label="Parent Login Email"
              value={parentLoginEmail}
              hint={parentEmailSource || 'Required to create or link the family account.'}
            />

            <div
              className="rounded-xl p-3.5 border flex items-start gap-2.5 text-xs"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                borderColor: 'rgba(16, 185, 129, 0.25)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <Info size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                If this email already belongs to a parent account at your school, this student will automatically link to that family login (existing password stays unchanged).
              </span>
            </div>

            <PasswordControl
              idPrefix="parent"
              label="New Parent Account Password"
              useCustom={useCustomParentPwd}
              onToggleCustom={(flag) => {
                setUseCustomParentPwd(flag)
                setErrors((prev) => ({ ...prev, parent: null }))
              }}
              value={parentPassword}
              onChange={(val) => {
                setParentPassword(val)
                if (errors.parent) setErrors((prev) => ({ ...prev, parent: null }))
              }}
              showPassword={showParentPwd}
              onToggleShow={() => setShowParentPwd((s) => !s)}
              error={errors.parent}
              autoDescription="For new parent accounts, a secure random password is generated automatically and shown on completion."
            />
          </div>
        </div>

        <div
          className="rounded-2xl p-4 flex items-start gap-3"
          style={{ backgroundColor: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.2)' }}
        >
          <ShieldCheck size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            Nothing is saved to the database yet. On the next step, you can review all admission details before confirming and viewing final login credentials.
          </p>
        </div>
      </div>

      <div className="flex justify-between items-center bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm mt-6">
        <Button variant="secondary" type="button" onClick={onBack}>← Back</Button>
        <Button type="button" onClick={handleContinue} className="shadow-lg shadow-indigo-500/20">
          Review Details →
        </Button>
      </div>
    </div>
  )
}

export default StepAccess
