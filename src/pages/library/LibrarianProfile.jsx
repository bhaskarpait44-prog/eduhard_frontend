import { useEffect, useState, useCallback } from 'react'
import { Eye, EyeOff, Mail, Phone, MapPin, ShieldCheck, KeyRound, Clock, RefreshCw } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import axios from '@/api/axios'
import { formatDate, getFileUrl, getInitials } from '@/utils/helpers'
import useToast from '@/hooks/useToast'
import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'

const PasswordField = ({ label, value, onChange, hint, error }) => {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input
        label={label}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        hint={hint}
        error={error}
        className="pr-10"
        required
      />
      <button
        type="button"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        className="absolute right-3 top-[34px] p-1 rounded-lg hover:bg-black/5 transition-colors"
        style={{ color: 'var(--color-text-muted)' }}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

const LibrarianProfile = () => {
  usePageTitle('My Profile')
  const { toastSuccess, toastError } = useToast()
  const [profile, setProfile] = useState(null)
  const [permissions, setPermissions] = useState([])
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const fetchProfile = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/auth/me')
      setProfile(data?.user || data || null)
      setPermissions(Array.isArray(data?.permissions) ? data.permissions : [])
    } catch (err) {
      console.error('Failed to fetch profile', err)
      toastError(err.message || 'Failed to load profile')
    } finally {
      setLoading(false)
    }
  }, [toastError])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (saving) return

    if (passwords.newPassword.length < 8) {
      return toastError('New password must be at least 8 characters long')
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      return toastError('Passwords do not match')
    }

    if (passwords.newPassword === passwords.currentPassword) {
      return toastError('New password must be different from the current password')
    }

    setSaving(true)
    try {
      const res = await axios.post('/auth/change-password', passwords)
      toastSuccess(res.message || 'Password changed successfully')
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
      fetchProfile()
    } catch (err) {
      toastError(err.message || 'Failed to change password')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-pulse">
        <div className="h-52 rounded-[28px] bg-surface-raised border border-border" />
        <div className="h-32 rounded-[28px] bg-surface-raised border border-border" />
        <div className="h-64 rounded-[28px] bg-surface-raised border border-border" />
      </div>
    )
  }

  const mismatchError =
    passwords.confirmPassword && passwords.newPassword !== passwords.confirmPassword
      ? 'Passwords do not match'
      : undefined

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Identity & Details Card */}
      <div className="bg-surface border border-border rounded-[28px] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile?.profile_photo ? (
              <img
                src={getFileUrl(profile.profile_photo)}
                alt={profile.name || 'Profile'}
                className="w-16 h-16 rounded-2xl object-cover border border-border shrink-0"
              />
            ) : (
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-brand) 14%, transparent)',
                  color: 'var(--color-brand)',
                }}
              >
                {getInitials(profile?.name) || 'L'}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-text-primary">{profile?.name || 'Librarian'}</h1>
                <Badge variant="brand" className="capitalize">{profile?.role || 'librarian'}</Badge>
                {profile?.is_active !== false && <Badge variant="success">Active</Badge>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-muted">
                {profile?.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail size={14} />
                    {profile.email}
                  </span>
                )}
                {profile?.phone && (
                  <a
                    href={`tel:${profile.phone}`}
                    className="inline-flex items-center gap-1.5 hover:underline"
                    style={{ color: 'var(--color-brand)' }}
                  >
                    <Phone size={14} />
                    {profile.phone}
                  </a>
                )}
              </div>
            </div>
          </div>

          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={fetchProfile}>
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border text-sm">
          <div>
            <p className="text-text-muted text-xs">Employee ID</p>
            <p className="font-medium text-text-primary mt-0.5">{profile?.employee_id || '--'}</p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Department</p>
            <p className="font-medium text-text-primary mt-0.5">{profile?.department || '--'}</p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Designation</p>
            <p className="font-medium text-text-primary mt-0.5">{profile?.designation || '--'}</p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Joined</p>
            <p className="font-medium text-text-primary mt-0.5">
              {profile?.joining_date ? formatDate(profile.joining_date) : '--'}
            </p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Gender</p>
            <p className="font-medium text-text-primary mt-0.5 capitalize">{profile?.gender || '--'}</p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Date of Birth</p>
            <p className="font-medium text-text-primary mt-0.5">
              {profile?.date_of_birth ? formatDate(profile.date_of_birth) : '--'}
            </p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Qualification</p>
            <p className="font-medium text-text-primary mt-0.5">
              {profile?.highest_qualification || '--'}
              {profile?.specialization ? ` (${profile.specialization})` : ''}
            </p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Experience</p>
            <p className="font-medium text-text-primary mt-0.5">
              {profile?.years_of_experience != null ? `${profile.years_of_experience} yr(s)` : '--'}
            </p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Last Login</p>
            <p className="font-medium text-text-primary mt-0.5 inline-flex items-center gap-1">
              <Clock size={13} className="text-text-muted" />
              {profile?.last_login_at ? formatDate(profile.last_login_at) : '--'}
            </p>
          </div>
          <div>
            <p className="text-text-muted text-xs">Password Updated</p>
            <p className="font-medium text-text-primary mt-0.5">
              {profile?.last_password_change ? formatDate(profile.last_password_change) : '--'}
            </p>
          </div>
        </div>

        {profile?.address && (
          <div className="pt-4 border-t border-border text-sm">
            <p className="text-text-muted text-xs inline-flex items-center gap-1">
              <MapPin size={13} /> Address
            </p>
            <p className="font-medium text-text-primary mt-0.5">{profile.address}</p>
          </div>
        )}
      </div>

      {/* Permissions Card */}
      <div className="bg-surface border border-border rounded-[28px] p-6">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck size={18} style={{ color: 'var(--color-brand)' }} />
          <h2 className="text-lg font-bold text-text-primary">Assigned Permissions</h2>
        </div>
        {permissions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {permissions.map((perm) => (
              <Badge key={perm} variant="neutral">
                {perm}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted">No extra module permissions assigned.</p>
        )}
      </div>

      {/* Change Password Card */}
      <div className="bg-surface border border-border rounded-[28px] p-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound size={18} style={{ color: 'var(--color-brand)' }} />
          <h2 className="text-lg font-bold text-text-primary">Change Password</h2>
        </div>
        <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
          <PasswordField
            label="Current Password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords(p => ({ ...p, currentPassword: e.target.value }))}
          />
          <PasswordField
            label="New Password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords(p => ({ ...p, newPassword: e.target.value }))}
            hint="At least 8 characters, different from your current password."
          />
          <PasswordField
            label="Confirm New Password"
            value={passwords.confirmPassword}
            onChange={(e) => setPasswords(p => ({ ...p, confirmPassword: e.target.value }))}
            error={mismatchError}
          />
          <Button type="submit" variant="primary" loading={saving}>Change Password</Button>
        </form>
      </div>
    </div>
  )
}

export default LibrarianProfile
