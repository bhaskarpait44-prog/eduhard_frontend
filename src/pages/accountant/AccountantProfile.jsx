import { useCallback, useEffect, useState } from 'react'
import {
  User,
  KeyRound,
  ShieldCheck,
  Calendar,
  Lock,
  BadgeCheck,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Hash,
  Clock,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency, formatDate, getFileUrl, getInitials, titleCase } from '@/utils/helpers'
import { PERMISSION_CATEGORIES } from '@/utils/permissions'
import useToast from '@/hooks/useToast'
import PageHeader from '@/components/ui/PageHeader'
import StatCard from '@/components/ui/StatCard'
import UICard from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import UIButton from '@/components/ui/Button'
import Input from '@/components/ui/Input'

const PERMISSION_LABELS = PERMISSION_CATEGORIES.reduce((map, cat) => {
  cat.permissions.forEach((p) => {
    map[p.name] = p.label
  })
  return map
}, {})

const formatPermissionLabel = (key) =>
  PERMISSION_LABELS[key] || titleCase(String(key).replace(/[._]/g, ' '))

const PasswordInput = ({ label, value, onChange, placeholder, hint, icon: IconComponent }) => {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input
        label={label}
        type={visible ? 'text' : 'password'}
        icon={IconComponent}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        hint={hint}
        className="pr-10"
        required
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-3 top-[34px] p-1 rounded-lg hover:bg-black/5 transition-colors"
        style={{ color: 'var(--color-text-muted)' }}
        aria-label={visible ? `Hide ${label}` : `Show ${label}`}
      >
        {visible ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  )
}

const AccountantProfile = () => {
  usePageTitle('My Profile')
  const { toastSuccess, toastError } = useToast()

  const [profile, setProfile] = useState(null)
  const [activity, setActivity] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [updating, setUpdating] = useState(false)

  const loadProfileData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [profileRes, activityRes] = await Promise.allSettled([
        accountantApi.getAccountantProfile(),
        accountantApi.getAccountantActivity(),
      ])

      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value?.data || null)
      } else {
        const msg =
          profileRes.reason?.response?.data?.message ||
          profileRes.reason?.message ||
          'Failed to load profile'
        setError(msg)
      }

      if (activityRes.status === 'fulfilled') {
        setActivity(activityRes.value?.data || null)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfileData()
  }, [loadProfileData])

  const handlePasswordUpdate = async (e) => {
    e.preventDefault()
    if (updating) return

    if (!passwords.current_password || !passwords.new_password || !passwords.confirm_password) {
      toastError('Please fill out all password fields.')
      return
    }
    if (passwords.new_password.length < 8) {
      toastError('New password must be at least 8 characters long.')
      return
    }
    if (passwords.new_password !== passwords.confirm_password) {
      toastError('New password and confirm password do not match.')
      return
    }
    if (passwords.new_password === passwords.current_password) {
      toastError('New password must be different from your current password.')
      return
    }

    setUpdating(true)
    try {
      await accountantApi.changeAccountantPassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      })
      toastSuccess('Password updated successfully')
      setPasswords({ current_password: '', new_password: '', confirm_password: '' })
      loadProfileData()
    } catch (err) {
      toastError(err?.response?.data?.message || err?.message || 'Failed to update password')
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Profile"
        subtitle="Account details, permissions, and security settings"
        action={
          <UIButton
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={loading}
            onClick={loadProfileData}
          >
            Refresh
          </UIButton>
        }
      />

      {error && (
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm"
          style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }}
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <UIButton size="xs" variant="secondary" onClick={loadProfileData}>
            Retry
          </UIButton>
        </div>
      )}

      {/* Profile Identity Card */}
      <UICard>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {profile?.profile_photo ? (
            <img
              src={getFileUrl(profile.profile_photo)}
              alt={profile.name}
              className="w-16 h-16 rounded-2xl object-cover border border-border shrink-0"
            />
          ) : (
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-lg font-bold shrink-0"
              style={{ backgroundColor: 'var(--color-brand)' }}
            >
              {profile?.name ? getInitials(profile.name) : <User size={28} />}
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                {loading && !profile ? 'Loading profile…' : (profile?.name || 'Account Profile')}
              </h1>
              <Badge variant="blue">{titleCase(profile?.role || 'accountant')}</Badge>
            </div>

            <div className="text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5" style={{ color: 'var(--color-text-muted)' }}>
              {profile?.employee_id && (
                <span className="inline-flex items-center gap-1">
                  <Hash size={13} /> {profile.employee_id}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <BadgeCheck size={14} /> {profile?.designation || '—'}
              </span>
              <span>{profile?.department || 'Finance & Accounts'}</span>
              <span className="inline-flex items-center gap-1">
                <Calendar size={14} /> Joined {profile?.joining_date ? formatDate(profile.joining_date) : '—'}
              </span>
            </div>

            <div className="text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5" style={{ color: 'var(--color-text-secondary)' }}>
              {profile?.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail size={13} style={{ color: 'var(--color-text-muted)' }} /> {profile.email}
                </span>
              )}
              {profile?.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={13} style={{ color: 'var(--color-text-muted)' }} /> {profile.phone}
                </span>
              )}
              {profile?.last_login_at && (
                <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--color-text-muted)' }}>
                  <Clock size={13} /> Last login {formatDate(profile.last_login_at)}
                </span>
              )}
            </div>
          </div>
        </div>
      </UICard>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Transactions"
          value={activity?.today?.transactions || 0}
          sub={`${formatCurrency(activity?.today?.amount || 0)} collected`}
          color="var(--color-brand)"
        />
        <StatCard
          label="Monthly Transactions"
          value={activity?.month?.transactions || 0}
          sub={`${formatCurrency(activity?.month?.amount || 0)} collected`}
          color="var(--color-success)"
        />

        {/* Permissions */}
        <div className="sm:col-span-2">
          <UICard
            title={
              <span className="inline-flex items-center gap-2">
                <ShieldCheck size={15} style={{ color: 'var(--color-brand)' }} />
                Authorized Permissions
              </span>
            }
          >
            <div className="flex flex-wrap gap-2 py-1">
              {(profile?.permissions || []).map((permission) => (
                <Badge key={permission} variant="green" dot={false}>
                  {formatPermissionLabel(permission)}
                </Badge>
              ))}
              {(!profile?.permissions || profile.permissions.length === 0) && (
                <span className="text-xs italic" style={{ color: 'var(--color-text-muted)' }}>
                  No permissions assigned.
                </span>
              )}
            </div>
          </UICard>
        </div>
      </div>

      {/* Change Password */}
      <UICard
        title={
          <span className="inline-flex items-center gap-2">
            <KeyRound size={15} style={{ color: 'var(--color-brand)' }} />
            Update Account Password
          </span>
        }
        headerAction={
          profile?.last_password_change ? (
            <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Last changed: {formatDate(profile.last_password_change)}
            </span>
          ) : null
        }
      >
        <form onSubmit={handlePasswordUpdate} className="space-y-4 max-w-3xl py-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <PasswordInput
              label="Current Password"
              icon={Lock}
              value={passwords.current_password}
              onChange={(e) => setPasswords((curr) => ({ ...curr, current_password: e.target.value }))}
              placeholder="Enter current password"
            />
            <PasswordInput
              label="New Password"
              icon={KeyRound}
              value={passwords.new_password}
              onChange={(e) => setPasswords((curr) => ({ ...curr, new_password: e.target.value }))}
              placeholder="Min. 8 characters"
              hint="Must be at least 8 characters"
            />
            <PasswordInput
              label="Confirm New Password"
              icon={KeyRound}
              value={passwords.confirm_password}
              onChange={(e) => setPasswords((curr) => ({ ...curr, confirm_password: e.target.value }))}
              placeholder="Re-enter new password"
            />
          </div>
          <div className="pt-1">
            <UIButton type="submit" loading={updating}>
              Update Password
            </UIButton>
          </div>
        </form>
      </UICard>
    </div>
  )
}

export default AccountantProfile
