import { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileClock,
  FileText,
  MessageSquare,
  PlaneTakeoff,
  PlusCircle,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useTeacherLeave from '@/hooks/useTeacherLeave'
import LeaveForm from '@/components/teacher/LeaveForm'
import PageHeader from '@/components/ui/PageHeader'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import EmptyState from '@/components/ui/EmptyState'
import { cn, formatDate } from '@/utils/helpers'

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const STATUS_RANK = {
  approved: 3,
  pending: 2,
  rejected: 1,
}

const LEAVE_TYPE_META = {
  casual: { label: 'Casual Leave', color: '#0284c7' },
  sick: { label: 'Sick Leave', color: '#10b981' },
  emergency: { label: 'Emergency Leave', color: '#f59e0b' },
  earned: { label: 'Earned Leave', color: '#00bc7d' },
  without_pay: { label: 'Without Pay', color: '#64748b' },
}

const toLocalDateKey = (date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const TeacherLeave = () => {
  usePageTitle('Leave & Calendar')

  const formSectionRef = useRef(null)
  const { toastSuccess, toastError } = useToast()
  const {
    applications,
    balances,
    session,
    workingDays,
    holidays,
    loading,
    error,
    saving,
    stats,
    reload,
    applyLeave,
    cancelLeave,
  } = useTeacherLeave()

  const todayKey = useMemo(() => toLocalDateKey(new Date()), [])

  const [cancelTarget, setCancelTarget] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey)
  const [prefillSelection, setPrefillSelection] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })

  const calendarDays = useMemo(
    () => buildMonthCalendar(calendarMonth, workingDays, holidays, applications, todayKey),
    [applications, calendarMonth, holidays, workingDays, todayKey]
  )

  const selectedDayInfo = useMemo(
    () => calendarDays.find((d) => d.key === selectedDayKey) || null,
    [calendarDays, selectedDayKey]
  )

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'all') return applications
    return applications.filter((app) => app.status === statusFilter)
  }, [applications, statusFilter])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await reload()
    } catch (err) {
      toastError(err?.response?.data?.message || err?.message || 'Unable to refresh leave records.')
    } finally {
      setRefreshing(false)
    }
  }

  const handleApply = async (payload) => {
    try {
      await applyLeave(payload)
      toastSuccess('Leave application submitted.')
    } catch (err) {
      toastError(err?.message || 'Unable to submit leave application.')
      throw err
    }
  }

  const handleCancel = async () => {
    if (!cancelTarget) return
    try {
      await cancelLeave(cancelTarget.id)
      toastSuccess('Leave application cancelled.')
      setCancelTarget(null)
    } catch (err) {
      toastError(err?.message || 'Unable to cancel leave application.')
    }
  }

  const handlePrefillDate = (dateKey) => {
    setPrefillSelection({ date: dateKey, token: Date.now() })
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        icon={PlaneTakeoff}
        title="Leave & Calendar"
        subtitle="Submit leave requests, track quotas, and inspect school holidays & schedules"
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            {session?.name && (
              <Badge variant="blue" size="md">
                Session: {session.name}
              </Badge>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={refreshing || loading}
              onClick={handleRefresh}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* ── Error Banner ── */}
      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="xs" variant="secondary" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      )}

      {/* ── Leave Balances Strip ── */}
      {(loading || balances.length > 0) && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
              Remaining Leave Quotas
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              <span>Total: <strong className="text-text-primary">{stats.total}</strong></span>
              <span className="text-amber-600 dark:text-amber-400">Pending: <strong>{stats.pending}</strong></span>
              <span className="text-emerald-600 dark:text-emerald-400">Approved: <strong>{stats.approved}</strong></span>
              <span className="text-rose-600 dark:text-rose-400">Rejected: <strong>{stats.rejected}</strong></span>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 animate-pulse">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-[var(--color-surface-raised)]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {balances.map((bal) => (
                <BalanceCard key={bal.leave_type} balance={bal} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Main Workspace: Form + Spacious Leave Calendar ── */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(360px,460px)_minmax(0,1fr)]">
        {/* Apply Leave Form */}
        <section
          ref={formSectionRef}
          className="rounded-2xl border p-5 sm:p-6 shadow-sm h-fit"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        >
          <div className="mb-5 pb-3.5 border-b flex items-center gap-2.5" style={{ borderColor: 'var(--color-border)' }}>
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-brand) 12%, transparent)',
                color: 'var(--color-brand)',
              }}
            >
              <FileClock size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-text-primary leading-tight">Apply Leave</h2>
              <p className="text-xs text-text-secondary mt-0.5">Select dates and submit for approval</p>
            </div>
          </div>

          <LeaveForm
            workingDays={workingDays}
            holidays={holidays}
            balances={balances}
            prefillSelection={prefillSelection}
            onSubmit={handleApply}
            saving={saving}
          />
        </section>

        {/* Interactive Leave Calendar */}
        <section
          className="rounded-2xl border p-5 sm:p-6 shadow-sm flex flex-col gap-4"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-2.5">
              <div
                className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-brand) 12%, transparent)',
                  color: 'var(--color-brand)',
                }}
              >
                <CalendarDays size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-text-primary leading-tight">
                  {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">
                  Click any date to inspect schedule or apply leave
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                aria-label="Previous Month"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors hover:bg-[var(--color-surface-raised)]"
                style={{
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-secondary)',
                  backgroundColor: 'var(--color-surface)',
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const today = new Date()
                  setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1))
                  setSelectedDayKey(toLocalDateKey(today))
                }}
                className="h-9 rounded-xl border px-3.5 text-xs font-semibold transition-colors hover:bg-[var(--color-surface-raised)]"
                style={{
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-primary)',
                  backgroundColor: 'var(--color-surface)',
                }}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                aria-label="Next Month"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors hover:bg-[var(--color-surface-raised)]"
                style={{
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-secondary)',
                  backgroundColor: 'var(--color-surface)',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* 7-column Grid */}
          <div className="rounded-2xl border p-3 sm:p-4" style={{ borderColor: 'var(--color-border)' }}>
            <div className="mb-2 grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
              {WEEKDAY_LABELS.map((label) => (
                <div key={label} className="py-1.5">{label}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {calendarDays.map((day) => {
                const isSelected = day.key === selectedDayKey
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => {
                      setSelectedDayKey(day.key)
                      if (!day.isCurrentMonth) {
                        setCalendarMonth(new Date(day.date.getFullYear(), day.date.getMonth(), 1))
                      }
                    }}
                    title={day.tooltip}
                    className={cn(
                      'min-h-[68px] sm:min-h-[78px] rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-all',
                      day.cellClass,
                      !day.isCurrentMonth && 'opacity-40',
                      isSelected && 'ring-2 ring-[var(--color-brand)] ring-offset-1 dark:ring-offset-slate-900',
                      day.isToday && !isSelected && 'border-[var(--color-brand)]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={cn(
                          'text-xs font-bold h-5 w-5 rounded-full flex items-center justify-center shrink-0',
                          day.isToday ? 'text-white' : day.numClass
                        )}
                        style={day.isToday ? { backgroundColor: 'var(--color-brand)' } : undefined}
                      >
                        {day.date.getDate()}
                      </span>

                      {day.isToday ? (
                        <span
                          className="hidden sm:inline-block rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--color-brand) 14%, transparent)',
                            color: 'var(--color-brand)',
                          }}
                        >
                          Today
                        </span>
                      ) : day.hasLeaveMarker && day.isNonWorking ? (
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: day.leaveDotColor }}
                          title="Part of a leave request range"
                        />
                      ) : null}
                    </div>

                    <div className="mt-1.5 w-full">
                      <p className={cn('text-[10px] sm:text-[11px] font-semibold truncate leading-tight', day.labelClass)}>
                        {day.shortLabel}
                      </p>
                      {day.subLabel && (
                        <p className={cn('text-[9px] sm:text-[10px] truncate mt-0.5 leading-tight', day.subLabelClass)}>
                          {day.subLabel}
                        </p>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Selected Day Details Bar */}
          {selectedDayInfo && (
            <div
              className="rounded-xl border px-4 py-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-text-primary">
                    {formatDate(selectedDayInfo.key, 'long')}
                  </span>
                  <Badge variant={selectedDayInfo.badgeVariant} size="xs" dot>
                    {selectedDayInfo.detailTag}
                  </Badge>
                </div>
                <p className="text-xs text-text-secondary">
                  {selectedDayInfo.detailSummary}
                </p>
              </div>

              {selectedDayInfo.canApply && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={PlusCircle}
                  onClick={() => handlePrefillDate(selectedDayInfo.key)}
                  className="shrink-0"
                >
                  Apply for This Date
                </Button>
              )}
            </div>
          )}

          {/* Color Legend */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pt-1">
            {[
              { label: 'Approved Leave', dotClass: 'bg-emerald-500' },
              { label: 'Pending Leave', dotClass: 'bg-amber-500' },
              { label: 'Rejected Leave', dotClass: 'bg-rose-500' },
              { label: 'School Holiday', dotClass: 'bg-violet-500' },
              { label: 'Working Day', dotClass: 'bg-[var(--color-brand)]' },
              { label: 'Weekend / Off Day', dotClass: 'bg-slate-400' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border px-3 py-2 flex items-center gap-2"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
              >
                <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', item.dotClass)} />
                <span className="text-xs font-medium text-text-primary truncate">{item.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ── Leave Applications History ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3.5 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <div>
            <h2 className="text-base font-bold text-text-primary">Leave Applications</h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Track approval status, admin review remarks, or cancel pending / upcoming requests.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'all', label: 'All', count: stats.total },
              { key: 'pending', label: 'Pending', count: stats.pending },
              { key: 'approved', label: 'Approved', count: stats.approved },
              { key: 'rejected', label: 'Rejected', count: stats.rejected },
              { key: 'cancelled', label: 'Cancelled', count: stats.cancelled },
            ].map((tab) => {
              const active = statusFilter === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all',
                    active ? 'text-white shadow-sm' : 'hover:bg-[var(--color-surface-raised)]'
                  )}
                  style={{
                    backgroundColor: active ? 'var(--color-brand)' : 'transparent',
                    borderColor: active ? 'var(--color-brand)' : 'var(--color-border)',
                    color: active ? '#fff' : 'var(--color-text-secondary)',
                  }}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-md text-[10px] font-bold',
                      active ? 'bg-white/20 text-white' : 'bg-[var(--color-surface-raised)] text-text-muted'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-3">
          {loading ? (
            [...Array(3)].map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-[var(--color-surface-raised)]" />
            ))
          ) : filteredApplications.length === 0 ? (
            <EmptyState
              icon={FileClock}
              title={statusFilter === 'all' ? 'No leave applications yet' : `No ${statusFilter} leave applications`}
              description={
                statusFilter === 'all'
                  ? 'Your submitted leave requests will appear here.'
                  : 'Switch the status tab above to view other requests.'
              }
            />
          ) : (
            filteredApplications.map((application) => {
              const fromIso = String(application.from_date || '').slice(0, 10)
              const toIso = String(application.to_date || '').slice(0, 10)
              const canCancel =
                application.status === 'pending' ||
                (application.status === 'approved' && fromIso >= todayKey)

              return (
                <article
                  key={application.id}
                  className="rounded-2xl border p-4 sm:p-5 transition-colors hover:border-[var(--color-brand)]/35 space-y-3"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusVariant(application.status)} size="xs" dot className="capitalize">
                          {application.status}
                        </Badge>
                        <Badge variant="blue" size="xs" className="capitalize">
                          {application.leave_type.replace('_', ' ')} Leave
                        </Badge>
                        <Badge variant="grey" size="xs">
                          {Number(application.days_count || 0)} day{Number(application.days_count) === 1 ? '' : 's'}
                        </Badge>
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-text-primary">
                        {formatDate(fromIso, 'long')}
                        {toIso !== fromIso ? ` to ${formatDate(toIso, 'long')}` : ''}
                      </h3>

                      <p className="text-xs sm:text-sm leading-relaxed text-text-secondary break-words whitespace-pre-line">
                        {application.reason}
                      </p>

                      {application.document_path && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border bg-[var(--color-surface)] border-[var(--color-border)] text-text-secondary">
                          <FileText size={13} className="shrink-0" />
                          <span className="truncate max-w-xs">{application.document_path}</span>
                        </div>
                      )}
                    </div>

                    {canCancel && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={XCircle}
                        onClick={() => setCancelTarget(application)}
                        className="shrink-0 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>

                  {/* Admin Review Metadata & Feedback Note */}
                  {(application.reviewed_by_name || application.review_note || application.reviewed_at) && (
                    <div
                      className="rounded-xl border px-3.5 py-2.5 text-xs space-y-1"
                      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-text-muted">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text-secondary">
                          <MessageSquare size={12} />
                          Reviewed{application.reviewed_by_name ? ` by ${application.reviewed_by_name}` : ''}
                        </span>
                        {application.reviewed_at && (
                          <span>{formatDate(application.reviewed_at, 'short')}</span>
                        )}
                      </div>
                      {application.review_note && (
                        <p className="text-text-primary font-medium leading-relaxed">
                          “{application.review_note}”
                        </p>
                      )}
                    </div>
                  )}
                </article>
              )
            })
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={saving}
        title="Cancel leave application?"
        description={
          cancelTarget?.status === 'approved'
            ? `This will cancel your approved ${cancelTarget?.leave_type?.replace('_', ' ') || 'leave'} request and restore ${cancelTarget?.days_count || 0} day(s) back to your quota.`
            : `This will withdraw your pending ${cancelTarget?.leave_type?.replace('_', ' ') || 'leave'} request.`
        }
        confirmLabel="Cancel Leave"
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
//  SUB-COMPONENTS & CALENDAR BUILDER
// ─────────────────────────────────────────────────────────────────────────────

const BalanceCard = ({ balance }) => {
  const meta = LEAVE_TYPE_META[balance.leave_type] || {
    label: balance.leave_type?.replace('_', ' ') || 'Leave',
    color: 'var(--color-brand)',
  }
  const total = Number(balance.total_allowed || 0)
  const used = Number(balance.used || 0)
  const remaining = Number(balance.remaining || 0)
  const pct = total > 0 ? Math.min(100, Math.round((remaining / total) * 100)) : 0

  return (
    <div
      className="rounded-2xl border p-4 shadow-sm space-y-2.5"
      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider truncate" style={{ color: 'var(--color-text-muted)' }}>
          {meta.label}
        </span>
        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <p className="text-2xl font-bold leading-none" style={{ color: remaining > 0 ? 'var(--color-text-primary)' : '#dc2626' }}>
          {remaining}
          <span className="text-xs font-medium ml-1" style={{ color: 'var(--color-text-muted)' }}>
            / {total} left
          </span>
        </p>
        <span className="text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
          {used} used
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: meta.color }}
        />
      </div>
    </div>
  )
}

const statusVariant = (status) => {
  if (status === 'approved') return 'green'
  if (status === 'rejected') return 'red'
  if (status === 'pending') return 'amber'
  return 'grey'
}

const pickPriorityLeave = (applications, dateKey) => {
  const matches = (applications || []).filter((app) => {
    if (!app || app.status === 'cancelled' || !STATUS_RANK[app.status]) return false
    const fromIso = String(app.from_date || '').slice(0, 10)
    const toIso = String(app.to_date || '').slice(0, 10)
    return fromIso && toIso && dateKey >= fromIso && dateKey <= toIso
  })
  if (!matches.length) return null
  return matches.sort((a, b) => (STATUS_RANK[b.status] || 0) - (STATUS_RANK[a.status] || 0))[0]
}

const buildMonthCalendar = (monthDate, workingDays, holidays, applications, todayKey) => {
  const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0)
  const gridStart = new Date(monthStart)
  gridStart.setDate(monthStart.getDate() - monthStart.getDay())
  const gridEnd = new Date(monthEnd)
  gridEnd.setDate(monthEnd.getDate() + (6 - monthEnd.getDay()))

  const holidayMap = new Map(
    (holidays || []).map((holiday) => [
      holiday.holiday_date ? String(holiday.holiday_date).slice(0, 10) : '',
      holiday,
    ])
  )

  const result = []

  for (let cursor = new Date(gridStart); cursor <= gridEnd; cursor.setDate(cursor.getDate() + 1)) {
    const currentDate = new Date(cursor)
    const key = toLocalDateKey(currentDate)
    const dayKey = DAY_KEYS[currentDate.getDay()]
    const matchingLeave = pickPriorityLeave(applications, key)
    const holiday = holidayMap.get(key)
    const isWorkingDay = workingDays?.[dayKey] ?? (dayKey !== 'saturday' && dayKey !== 'sunday')
    const isNonWorking = Boolean(holiday) || !isWorkingDay
    const isToday = key === todayKey
    const isCurrentMonth = currentDate.getMonth() === monthDate.getMonth()

    const leaveTypeLabel = matchingLeave
      ? `${matchingLeave.leave_type.replace('_', ' ')}`
      : null

    let shortLabel = isWorkingDay ? 'Working' : 'Off Day'
    let subLabel = holiday?.name || null
    let cellClass = 'bg-[var(--color-surface-raised)] border-[var(--color-border)] hover:border-[var(--color-brand)]/40'
    let numClass = 'text-text-secondary'
    let labelClass = 'text-text-muted'
    let subLabelClass = 'text-text-muted'
    let detailTag = isWorkingDay ? 'Working School Day' : 'Weekend / Off Day'
    let badgeVariant = isWorkingDay ? 'green' : 'grey'
    let detailSummary = isWorkingDay
      ? 'Regular scheduled school working day.'
      : 'Non-working weekend / off day (does not deduct leave balance).'

    if (holiday) {
      shortLabel = 'Holiday'
      subLabel = holiday.name || 'School Holiday'
      cellClass = 'bg-violet-50/80 dark:bg-violet-950/30 border-violet-200/80 dark:border-violet-900/50 hover:border-violet-400'
      numClass = 'text-violet-900 dark:text-violet-200'
      labelClass = 'text-violet-700 dark:text-violet-300'
      subLabelClass = 'text-violet-600/90 dark:text-violet-300/80'
      detailTag = 'School Holiday'
      badgeVariant = 'purple'
      detailSummary = `${holiday.name || 'Declared holiday'} — non-working day.`
    } else if (isWorkingDay && matchingLeave?.status === 'approved') {
      shortLabel = 'Approved'
      subLabel = leaveTypeLabel
      cellClass = 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-900/50 hover:border-emerald-400'
      numClass = 'text-emerald-900 dark:text-emerald-200'
      labelClass = 'text-emerald-700 dark:text-emerald-300'
      subLabelClass = 'text-emerald-600 dark:text-emerald-300/80'
      detailTag = 'Approved Leave'
      badgeVariant = 'green'
      detailSummary = `${leaveTypeLabel} leave approved (${formatDate(String(matchingLeave.from_date).slice(0, 10), 'short')} – ${formatDate(String(matchingLeave.to_date).slice(0, 10), 'short')}): ${matchingLeave.reason}`
    } else if (isWorkingDay && matchingLeave?.status === 'pending') {
      shortLabel = 'Pending'
      subLabel = leaveTypeLabel
      cellClass = 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/50 hover:border-amber-400'
      numClass = 'text-amber-900 dark:text-amber-200'
      labelClass = 'text-amber-700 dark:text-amber-300'
      subLabelClass = 'text-amber-700/80 dark:text-amber-300/80'
      detailTag = 'Pending Approval'
      badgeVariant = 'amber'
      detailSummary = `${leaveTypeLabel} leave awaiting review (${formatDate(String(matchingLeave.from_date).slice(0, 10), 'short')} – ${formatDate(String(matchingLeave.to_date).slice(0, 10), 'short')}).`
    } else if (isWorkingDay && matchingLeave?.status === 'rejected') {
      shortLabel = 'Rejected'
      subLabel = leaveTypeLabel
      cellClass = 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-900/50 hover:border-rose-400'
      numClass = 'text-rose-900 dark:text-rose-200'
      labelClass = 'text-rose-700 dark:text-rose-300'
      subLabelClass = 'text-rose-600/90 dark:text-rose-300/80'
      detailTag = 'Rejected Leave'
      badgeVariant = 'red'
      detailSummary = `${leaveTypeLabel} leave was rejected${matchingLeave.review_note ? ` — "${matchingLeave.review_note}"` : '.'}`
    } else if (isWorkingDay) {
      shortLabel = 'Working'
      cellClass = 'bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-brand)]/50'
      numClass = 'text-text-primary'
      labelClass = 'text-[var(--color-brand)]'
    }

    const leaveDotColor =
      matchingLeave?.status === 'approved'
        ? '#10b981'
        : matchingLeave?.status === 'pending'
          ? '#f59e0b'
          : matchingLeave?.status === 'rejected'
            ? '#ef4444'
            : null

    const canApply = isWorkingDay && !holiday && (!matchingLeave || matchingLeave.status === 'rejected')

    result.push({
      key,
      date: currentDate,
      shortLabel,
      subLabel,
      cellClass,
      numClass,
      labelClass,
      subLabelClass,
      detailTag,
      badgeVariant,
      detailSummary,
      isToday,
      isCurrentMonth,
      isNonWorking,
      hasLeaveMarker: Boolean(matchingLeave),
      leaveDotColor,
      canApply,
      tooltip: `${key}: ${detailTag}${subLabel ? ` (${subLabel})` : ''}`,
    })
  }

  return result
}

export default TeacherLeave
