import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  PhoneCall,
  Search,
  TrendingUp,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useAttendance from '@/hooks/useAttendance'
import PageHeader from '@/components/ui/PageHeader'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { cn, formatDate } from '@/utils/helpers'
import { downloadAttendanceSummaryPdf } from '@/api/attendanceApi'
import useSessionStore from '@/store/sessionStore'

// ─────────────────────────────────────────────────────────────────────────────
//  STRUCTURAL COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

// eslint-disable-next-line no-unused-vars
const StatCard = ({ label, value, sub, color, icon: Icon }) => (
  <div
    className="rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-sm transition-shadow hover:shadow-md"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div className="flex items-center justify-between gap-2">
      <span
        className="text-[11px] font-bold uppercase tracking-wider truncate"
        style={{ color: 'var(--color-text-muted)' }}
      >
        {label}
      </span>
      <div
        className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
        style={{ backgroundColor: `${color}15`, color }}
      >
        <Icon size={18} />
      </div>
    </div>
    <div>
      <p className="text-3xl font-bold leading-none tracking-tight" style={{ color: 'var(--color-text-primary)' }}>
        {value}
      </p>
      {sub && (
        <p className="text-xs font-medium mt-2 truncate" style={{ color: 'var(--color-text-secondary)' }}>
          {sub}
        </p>
      )}
    </div>
  </div>
)

const ReportCard = ({
  title,
  subtitle,
  count,
  onExport,
  onExportPdf,
  exportDisabled = false,
  accent = 'var(--color-brand)',
  children,
}) => (
  <div
    className="rounded-2xl border overflow-hidden flex flex-col shadow-sm h-full"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div
      className="px-5 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-1 h-9 rounded-full shrink-0 mt-0.5" style={{ background: accent }} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-text-primary tracking-tight truncate">{title}</h2>
            {typeof count === 'number' && (
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-bold border"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {count}
              </span>
            )}
          </div>
          <p className="text-xs font-medium truncate mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onExportPdf && (
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            onClick={onExportPdf}
            disabled={exportDisabled}
          >
            PDF
          </Button>
        )}
        {onExport && (
          <Button
            variant="secondary"
            size="sm"
            icon={FileSpreadsheet}
            onClick={onExport}
            disabled={exportDisabled}
          >
            CSV
          </Button>
        )}
      </div>
    </div>
    <div className="p-5 flex-1 flex flex-col">{children}</div>
  </div>
)

const PanelSkeleton = () => (
  <div className="flex flex-col gap-3 h-full animate-pulse">
    {[...Array(5)].map((_, i) => (
      <div key={i} className="h-14 rounded-xl bg-[var(--color-surface-raised)]" />
    ))}
  </div>
)

// eslint-disable-next-line no-unused-vars
const EmptyPanel = ({ text, icon: Icon = TriangleAlert }) => (
  <div
    className="flex-1 min-h-[220px] border border-dashed rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-3"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
  >
    <div
      className="h-12 w-12 rounded-xl flex items-center justify-center border"
      style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
    >
      <Icon size={22} />
    </div>
    <p className="text-sm font-medium max-w-xs" style={{ color: 'var(--color-text-secondary)' }}>
      {text}
    </p>
  </div>
)

// ─────────────────────────────────────────────────────────────────────────────
//  REPORT PANELS
// ─────────────────────────────────────────────────────────────────────────────

const SummaryTable = ({ rows, threshold }) => {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('pct_asc')

  const displayedRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q
      ? rows.filter((r) =>
          `${r.first_name} ${r.last_name}`.toLowerCase().includes(q) ||
          String(r.roll_number || '').toLowerCase().includes(q)
        )
      : rows

    return [...filtered].sort((a, b) => {
      if (sortBy === 'roll') {
        const ra = Number.parseInt(String(a.roll_number || ''), 10)
        const rb = Number.parseInt(String(b.roll_number || ''), 10)
        if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb
        return String(a.roll_number || '').localeCompare(String(b.roll_number || ''))
      }
      if (sortBy === 'pct_desc') return Number(b.percentage || 0) - Number(a.percentage || 0)
      return Number(a.percentage || 0) - Number(b.percentage || 0)
    })
  }, [rows, search, sortBy])

  if (!rows.length) return <EmptyPanel text="No attendance records found for this range." icon={Users} />

  return (
    <div className="space-y-3 flex-1 flex flex-col">
      {/* Mini Filter + Sort Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[180px] group">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-[var(--color-brand)] transition-colors"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter student or roll..."
            className="h-9 w-full rounded-xl pl-8 pr-8 text-xs font-medium bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand)] transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-muted hover:text-text-primary"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            setSortBy((prev) => (prev === 'pct_asc' ? 'roll' : prev === 'roll' ? 'pct_desc' : 'pct_asc'))
          }
          className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors hover:bg-[var(--color-surface-raised)]"
          style={{
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-surface)',
            color: 'var(--color-text-secondary)',
          }}
          title="Click to cycle sort order"
        >
          <ArrowUpDown size={13} />
          <span>
            {sortBy === 'pct_asc' ? 'Lowest %' : sortBy === 'roll' ? 'Roll Order' : 'Highest %'}
          </span>
        </button>
      </div>

      {/* Scrollable Table */}
      <div
        className="overflow-auto max-h-[380px] rounded-xl border"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <table className="w-full text-left border-collapse">
          <thead
            className="sticky top-0 z-10"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
              {[
                { label: 'Roll', align: 'center' },
                { label: 'Student', align: 'left' },
                { label: 'Days', align: 'center' },
                { label: 'Pres', align: 'center' },
                { label: 'Abs', align: 'center' },
                { label: 'Rate', align: 'center' },
                { label: 'Status', align: 'center' },
              ].map((col) => (
                <th
                  key={col.label}
                  className={cn(
                    'px-3 py-3 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap',
                    col.align === 'center' ? 'text-center' : 'text-left'
                  )}
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
            {displayedRows.map((row) => {
              const pct = Number(row.percentage || 0)
              const hasDays = Number(row.total_days || 0) > 0
              const toneColor = !hasDays
                ? 'var(--color-text-muted)'
                : pct >= threshold
                  ? '#10b981'
                  : pct >= threshold - 10
                    ? '#f59e0b'
                    : '#ef4444'
              const badgeVariant = !hasDays ? 'grey' : pct >= threshold ? 'green' : pct >= threshold - 10 ? 'amber' : 'red'
              const statusLabel = !hasDays ? 'N/A' : pct >= threshold ? 'Good' : pct >= threshold - 10 ? 'Warning' : 'Critical'

              return (
                <tr
                  key={row.enrollment_id}
                  className="hover:bg-[var(--color-surface-raised)]/60 transition-colors group"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <td className="px-3 py-3 text-center text-xs font-mono font-semibold" style={{ color: 'var(--color-text-muted)' }}>
                    #{row.roll_number || '--'}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-text-primary group-hover:text-[var(--color-brand)] transition-colors truncate">
                        {row.first_name} {row.last_name}
                      </span>
                      <span className="text-[11px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
                        ID {row.student_id}
                        {(row.late > 0 || row.half_day > 0) && (
                          <> · L:{row.late || 0} H:{row.half_day || 0}</>
                        )}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center text-xs font-bold text-text-secondary">
                    {row.total_days || 0}
                  </td>
                  <td className="px-3 py-3 text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {row.present || 0}
                  </td>
                  <td className="px-3 py-3 text-center text-xs font-bold text-rose-600 dark:text-rose-400">
                    {row.absent || 0}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-xs font-bold" style={{ color: toneColor }}>
                        {hasDays ? `${pct.toFixed(0)}%` : '—'}
                      </span>
                      <div
                        className="h-1.5 w-14 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--color-surface-raised)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: toneColor }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <Badge variant={badgeVariant} size="xs">{statusLabel}</Badge>
                  </td>
                </tr>
              )
            })}
            {displayedRows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-text-muted">
                  No students match "{search}".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const DailySummaryPanel = ({ rows }) => {
  if (!rows.length) {
    return <EmptyPanel text="No daily attendance entries found for the selected date range." icon={Activity} />
  }

  return (
    <div className="flex flex-col gap-3.5 max-h-[428px] overflow-y-auto pr-1">
      {rows.map((row) => {
        const pct = Math.min(100, Math.max(0, Number(row.percentage || 0)))
        const barColor =
          pct >= 90
            ? '#10b981'
            : pct >= 75
              ? 'var(--color-brand)'
              : pct >= 60
                ? '#f59e0b'
                : '#ef4444'

        return (
          <div
            key={row.date}
            className="rounded-xl border px-3.5 py-2.5 transition-colors hover:border-[var(--color-brand)]/40"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div className="flex justify-between items-center mb-2 gap-2">
              <span className="text-xs font-semibold text-text-primary">
                {formatDate(row.date, 'short')}
              </span>
              <span className="text-xs font-bold" style={{ color: barColor }}>
                {row.present}/{row.total}
                <span className="mx-1.5 font-normal opacity-50" style={{ color: 'var(--color-text-muted)' }}>·</span>
                {pct.toFixed(0)}%
              </span>
            </div>
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

const BelowThresholdTable = ({ rows, threshold }) => {
  if (!rows.length) {
    return <EmptyPanel text={`All students meet the ${threshold}% attendance target.`} icon={CheckCircle2} />
  }

  return (
    <div className="grid grid-cols-1 gap-3 max-h-[380px] overflow-y-auto pr-1">
      {rows.map((row) => {
        const percentage = Number(row.percentage || 0)
        const totalDays = Number(row.total_days || 0)
        const effectivePresentDays = (percentage * totalDays) / 100
        const daysShort = percentage >= threshold ? 0 : Math.ceil((threshold * totalDays) / 100 - effectivePresentDays)

        return (
          <div
            key={row.enrollment_id}
            className="rounded-xl border p-4 transition-colors bg-rose-50/40 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-900/40"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border shrink-0"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    #{row.roll_number || '--'}
                  </span>
                  <p className="text-sm font-bold text-text-primary truncate">
                    {row.first_name} {row.last_name}
                  </p>
                </div>
                <p className="text-xs font-medium mt-1" style={{ color: 'var(--color-text-secondary)' }}>
                  {totalDays} working day{totalDays === 1 ? '' : 's'} evaluated
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="text-2xl font-bold text-rose-600 dark:text-rose-400 leading-none">
                  {percentage.toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Progress bar with threshold marker */}
            <div className="mt-3 relative">
              <div
                className="h-2 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--color-surface)' }}
              >
                <div
                  className="h-full rounded-full bg-rose-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
                />
              </div>
              <div
                className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-text-primary/50"
                style={{ left: `${Math.min(100, Math.max(0, threshold))}%` }}
                title={`${threshold}% target`}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                <TriangleAlert size={13} />
                {Math.max(0, daysShort)} day{daysShort === 1 ? '' : 's'} short of {threshold}%
              </span>
              <span className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                Target: {threshold}%
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

const ChronicAbsentees = ({ rows, onAlert }) => {
  if (!rows.length) {
    return <EmptyPanel text="No chronic absentees (3+ consecutive absent days) detected." icon={Users} />
  }

  return (
    <div className="grid grid-cols-1 gap-3 max-h-[380px] overflow-y-auto pr-1">
      {rows.map((row) => {
        const contactNumber = row.father_phone || row.mother_phone
        const dates = Array.isArray(row.dates) ? row.dates : []

        return (
          <div
            key={row.enrollment_id}
            className="rounded-xl border p-4 transition-colors bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/70 dark:border-amber-900/40 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {row.roll_number && (
                  <span
                    className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border shrink-0"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    #{row.roll_number}
                  </span>
                )}
                <p className="text-sm font-bold text-text-primary truncate">
                  {row.first_name} {row.last_name}
                </p>
              </div>
              <Badge variant="red" size="xs" dot className="w-fit shrink-0">
                {row.consecutive_absent_days} Consecutive Days
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              {row.father_phone && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <PhoneCall size={13} className="text-emerald-600 dark:text-emerald-400" />
                  Father: <strong className="text-text-primary">{row.father_phone}</strong>
                </span>
              )}
              {row.mother_phone && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <PhoneCall size={13} className="text-emerald-600 dark:text-emerald-400" />
                  Mother: <strong className="text-text-primary">{row.mother_phone}</strong>
                </span>
              )}
              {!contactNumber && (
                <span className="text-xs italic" style={{ color: 'var(--color-text-muted)' }}>
                  No parent contact on file
                </span>
              )}
            </div>

            {dates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <CalendarDays size={13} className="text-amber-600 dark:text-amber-400 shrink-0 mr-0.5" />
                {dates.slice(0, 8).map((d) => (
                  <span
                    key={d}
                    className="px-2 py-0.5 rounded-md text-[11px] font-medium border"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    {formatDate(d, 'short')}
                  </span>
                ))}
                {dates.length > 8 && (
                  <span className="text-[11px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
                    +{dates.length - 8} more
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="primary"
                size="sm"
                disabled={!contactNumber}
                onClick={() => contactNumber && window.open(`tel:${contactNumber}`, '_self')}
                icon={PhoneCall}
                className="flex-1 sm:flex-none"
              >
                Call Parent
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled
                title="Automated alerts coming soon"
                icon={BellRing}
                onClick={onAlert}
                className="flex-1 sm:flex-none opacity-60"
              >
                Notify (Soon)
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
//  MAIN PAGE
// ─────────────────────────────────────────────────────────────────────────────

const AttendanceReports = () => {
  usePageTitle('Attendance Reports')

  const { toastError, toastInfo, toastSuccess } = useToast()
  const {
    assignmentOptions,
    loadingAssignments,
    reportData,
    loadingReports,
    loadReports,
    loadRegister,
    registerData,
  } = useAttendance()

  const [assignmentKey, setAssignmentKey] = useState('')
  const [fromDate, setFromDate] = useState(firstOfMonth())
  const [toDate, setToDate] = useState(today())
  const [threshold, setThreshold] = useState('75')
  const [downloading, setDownloading] = useState(false)
  const [reportErrorState, setReportErrorState] = useState(null)

  const { currentSession, fetchCurrentSession } = useSessionStore()

  useEffect(() => {
    fetchCurrentSession().catch(() => {})
  }, [fetchCurrentSession])

  const reportAssignments = useMemo(
    () => dedupeAssignmentsForReports(assignmentOptions),
    [assignmentOptions]
  )

  const effectiveAssignmentKey = useMemo(() => {
    if (!reportAssignments.length) return ''
    const flatOptions = reportAssignments.flatMap((g) => g.options || [g])
    if (assignmentKey && flatOptions.some((o) => o.value === assignmentKey)) return assignmentKey
    return flatOptions[0]?.value || ''
  }, [reportAssignments, assignmentKey])

  const selectedSection = useMemo(() => {
    if (!effectiveAssignmentKey) return null
    const [classId, sectionId] = effectiveAssignmentKey.split(':')
    return assignmentOptions.find((assignment) =>
      String(assignment.class_id) === String(classId) &&
      String(assignment.section_id) === String(sectionId)
    ) || null
  }, [effectiveAssignmentKey, assignmentOptions])

  const isInvalidRange = Boolean(fromDate && toDate && fromDate > toDate)

  const isMultiMonth = useMemo(() => {
    if (!fromDate || !toDate) return false
    return fromDate.slice(0, 7) !== toDate.slice(0, 7)
  }, [fromDate, toDate])

  const requestKey = selectedSection && fromDate && toDate
    ? `${selectedSection.class_id}:${selectedSection.section_id}:${fromDate}:${toDate}:${threshold}`
    : ''

  const reportError = isInvalidRange
    ? 'From Date cannot be after To Date.'
    : (reportErrorState && reportErrorState.key === requestKey ? reportErrorState.message : null)

  const triggerLoad = useCallback(() => {
    if (!selectedSection || !fromDate || !toDate || fromDate > toDate) return
    const activeKey = `${selectedSection.class_id}:${selectedSection.section_id}:${fromDate}:${toDate}:${threshold}`
    setReportErrorState(null)

    const [fromYear, fromMonth] = fromDate.slice(0, 7).split('-')

    loadReports({
      summaryParams: {
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from: fromDate,
        to: toDate,
      },
      thresholdParams: {
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from: fromDate,
        to: toDate,
        threshold,
      },
      chronicParams: {
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from: fromDate,
        to: toDate,
      },
    }).catch((error) => {
      const msg = error?.message || 'Failed to load attendance reports.'
      setReportErrorState({ key: activeKey, message: msg })
      toastError(msg)
    })

    loadRegister({
      class_id: selectedSection.class_id,
      section_id: selectedSection.section_id,
      month: String(Number(fromMonth)),
      year: String(Number(fromYear)),
    }).catch(() => {})
  }, [selectedSection, fromDate, toDate, threshold, loadReports, loadRegister, toastError])

  useEffect(() => {
    if (!selectedSection || !fromDate || !toDate || fromDate > toDate) return
    const activeKey = `${selectedSection.class_id}:${selectedSection.section_id}:${fromDate}:${toDate}:${threshold}`
    const [fromYear, fromMonth] = fromDate.slice(0, 7).split('-')

    loadReports({
      summaryParams: {
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from: fromDate,
        to: toDate,
      },
      thresholdParams: {
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from: fromDate,
        to: toDate,
        threshold,
      },
      chronicParams: {
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from: fromDate,
        to: toDate,
      },
    })
      .then(() => {
        setReportErrorState((prev) => (prev?.key === activeKey ? null : prev))
      })
      .catch((error) => {
        const msg = error?.message || 'Failed to load attendance reports.'
        setReportErrorState({ key: activeKey, message: msg })
        toastError(msg)
      })

    loadRegister({
      class_id: selectedSection.class_id,
      section_id: selectedSection.section_id,
      month: String(Number(fromMonth)),
      year: String(Number(fromYear)),
    }).catch(() => {})
  }, [selectedSection, fromDate, toDate, threshold, loadReports, loadRegister, toastError])

  const dailySummary = useMemo(
    () => buildDailySummary(registerData?.students || [], fromDate, toDate),
    [registerData, fromDate, toDate],
  )

  // Derived average rate (exclude students with 0 working days)
  const avgAtt = useMemo(() => {
    const activeRows = (reportData.summary || []).filter((r) => Number(r.total_days || 0) > 0)
    if (!activeRows.length) return '—'
    const val = activeRows.reduce((a, r) => a + Number(r.percentage || 0), 0) / activeRows.length
    return `${val.toFixed(0)}%`
  }, [reportData.summary])

  const datePresets = useMemo(() => {
    const nowStr = today()
    const now = new Date()
    const last7 = shiftDays(now, -6)
    const last30 = shiftDays(now, -29)
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0)
    const items = [
      { key: 'this_month', label: 'This Month', from: firstOfMonth(), to: nowStr },
      { key: 'last_month', label: 'Last Month', from: toIsoDate(prevMonthStart), to: toIsoDate(prevMonthEnd) },
      { key: 'last_7', label: 'Last 7 Days', from: last7, to: nowStr },
      { key: 'last_30', label: 'Last 30 Days', from: last30, to: nowStr },
    ]
    if (currentSession?.start_date) {
      const sessionStart = String(currentSession.start_date).slice(0, 10)
      const sessionEndRaw = currentSession.end_date ? String(currentSession.end_date).slice(0, 10) : nowStr
      const sessionEnd = sessionEndRaw > nowStr ? nowStr : sessionEndRaw
      if (sessionStart <= sessionEnd) {
        items.push({ key: 'session', label: 'Session YTD', from: sessionStart, to: sessionEnd })
      }
    }
    return items
  }, [currentSession])

  const handleDownloadSummary = async () => {
    const sessionId = registerData?.session_id || currentSession?.id
    if (!sessionId || !selectedSection || isInvalidRange) return
    setDownloading(true)
    try {
      const response = await downloadAttendanceSummaryPdf({
        session_id: sessionId,
        class_id: selectedSection.class_id,
        section_id: selectedSection.section_id,
        from_date: fromDate,
        to_date: toDate,
      })

      const blob = response.data || response
      if (blob.type === 'application/json') {
        const text = await blob.text()
        const errorData = JSON.parse(text)
        throw new Error(errorData.message || 'Failed to generate PDF')
      }

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `Attendance_Summary_${selectedSection.class_name}_${selectedSection.section_name}_${fromDate}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => window.URL.revokeObjectURL(url), 1000)
      toastSuccess('Summary report downloaded.')
    } catch (err) {
      let msg = err?.message || 'Failed to download attendance summary.'
      if (err?.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await err.response.data.text())
          msg = parsed?.message || msg
        } catch {
          // Ignore non-JSON error blob
        }
      } else if (err?.response?.data?.message) {
        msg = err.response.data.message
      }
      toastError(msg)
    } finally {
      setDownloading(false)
    }
  }

  // ── Empty State for Reports page ──
  if (!loadingAssignments && reportAssignments.length === 0) {
    return (
      <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
        <PageHeader
          icon={BarChart3}
          title="Attendance Reports"
          subtitle="Section attendance analytics, risk tracking, and chronic absentees"
        />
        <EmptyState
          icon={BarChart3}
          title="No assigned classes"
          description="You can view attendance reports once assigned."
        />
      </div>
    )
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        icon={BarChart3}
        title="Attendance Reports"
        subtitle="Section attendance analytics, risk tracking, and chronic absentees"
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            {currentSession?.name && (
              <Badge variant="blue" size="md">
                Session: {currentSession.name}
              </Badge>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              onClick={handleDownloadSummary}
              loading={downloading}
              disabled={!(registerData?.session_id || currentSession?.id) || loadingReports || isInvalidRange}
            >
              Export PDF
            </Button>
          </div>
        }
      />

      {reportError && (
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{reportError}</span>
          </div>
          {!isInvalidRange && (
            <Button size="xs" variant="secondary" onClick={triggerLoad}>
              Retry
            </Button>
          )}
        </div>
      )}

      {/* ── Filters & Quick Presets ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-surface)',
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12 items-end">
          <div className="xl:col-span-4">
            <Select
              label="Assigned Section"
              value={effectiveAssignmentKey}
              onChange={(e) => setAssignmentKey(e.target.value)}
              options={reportAssignments}
              placeholder={loadingAssignments ? 'Loading…' : 'Select section'}
              className="h-[42px]"
            />
          </div>
          <div className="xl:col-span-3">
            <Input
              type="date"
              label="From Date"
              value={fromDate}
              max={today()}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="xl:col-span-3">
            <Input
              type="date"
              label="To Date"
              value={toDate}
              min={fromDate || undefined}
              max={today()}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <div className="xl:col-span-2">
            <Input
              type="number"
              label="Threshold (%)"
              min="50"
              max="100"
              step="5"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              style={{ height: '42px' }}
            />
          </div>
        </div>

        {/* Quick Date Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider mr-1" style={{ color: 'var(--color-text-muted)' }}>
              Quick Range:
            </span>
            {datePresets.map((preset) => {
              const active = fromDate === preset.from && toDate === preset.to
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    setFromDate(preset.from)
                    setToDate(preset.to)
                  }}
                  className={cn(
                    'px-3 py-1 rounded-xl text-xs font-semibold border transition-all',
                    active ? 'text-white shadow-sm' : 'hover:bg-[var(--color-surface-raised)]'
                  )}
                  style={{
                    backgroundColor: active ? 'var(--color-brand)' : 'transparent',
                    borderColor: active ? 'var(--color-brand)' : 'var(--color-border)',
                    color: active ? '#fff' : 'var(--color-text-secondary)',
                  }}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          {selectedSection && (
            <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
              {formatDate(fromDate, 'short')} – {formatDate(toDate, 'short')}
            </span>
          )}
        </div>
      </section>

      {/* ── STAT STRIP ── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Class Size"
          value={reportData.summary.length}
          sub="In Selected Section"
          color="#6366f1"
          icon={Users}
        />
        <StatCard
          label="Average Rate"
          value={avgAtt}
          sub="Across Date Range"
          color="#10b981"
          icon={TrendingUp}
        />
        <StatCard
          label="Under Target"
          value={reportData.belowThreshold.length}
          sub={`Below ${threshold}% Threshold`}
          color="#ef4444"
          icon={AlertCircle}
        />
        <StatCard
          label="Chronic Absents"
          value={reportData.chronicAbsentees.length}
          sub="3+ Consecutive Days"
          color="#f59e0b"
          icon={Activity}
        />
      </div>

      {/* ── REPORT GRID ── */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ReportCard
          title="Student-wise Summary"
          subtitle="Detailed attendance breakdown per student"
          count={reportData.summary.length}
          accent="#6366f1"
          exportDisabled={!reportData.summary.length || loadingReports}
          onExport={() => exportSummaryCsv(reportData.summary)}
          onExportPdf={handleDownloadSummary}
        >
          {loadingAssignments || loadingReports
            ? <PanelSkeleton />
            : <SummaryTable rows={reportData.summary} threshold={Number(threshold)} />}
        </ReportCard>

        <ReportCard
          title="Daily Attendance Trend"
          subtitle={isMultiMonth ? 'Single-month view required for day-wise trend' : 'Day-wise class attendance rate'}
          count={isMultiMonth ? undefined : dailySummary.length}
          accent="#10b981"
          exportDisabled={!dailySummary.length || loadingReports || isMultiMonth}
          onExport={isMultiMonth ? undefined : () => exportDailyCsv(dailySummary)}
        >
          {loadingAssignments || loadingReports ? (
            <PanelSkeleton />
          ) : isMultiMonth ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center p-8 text-center bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 rounded-2xl">
              <History size={32} className="text-amber-500 mb-3" />
              <p className="text-sm font-bold text-text-primary">Multi-Month Range Selected</p>
              <p className="text-xs text-text-secondary mt-1 max-w-sm leading-relaxed">
                Daily trends display records within a single calendar month. Select a single-month range (like "This Month") to inspect daily bars.
              </p>
            </div>
          ) : (
            <DailySummaryPanel rows={dailySummary} />
          )}
        </ReportCard>

        <ReportCard
          title="Risk Analysis"
          subtitle={`Students currently below ${threshold}% attendance`}
          count={reportData.belowThreshold.length}
          accent="#ef4444"
          exportDisabled={!reportData.belowThreshold.length || loadingReports}
          onExport={() => exportBelowThresholdCsv(reportData.belowThreshold, Number(threshold))}
        >
          {loadingAssignments || loadingReports
            ? <PanelSkeleton />
            : <BelowThresholdTable rows={reportData.belowThreshold} threshold={Number(threshold)} />}
        </ReportCard>

        <ReportCard
          title="Chronic Absentee Log"
          subtitle="Students with 3+ consecutive days absent"
          count={reportData.chronicAbsentees.length}
          accent="#f59e0b"
          exportDisabled={!reportData.chronicAbsentees.length || loadingReports}
          onExport={() => exportChronicCsv(reportData.chronicAbsentees)}
        >
          {loadingAssignments || loadingReports ? (
            <PanelSkeleton />
          ) : (
            <ChronicAbsentees
              rows={reportData.chronicAbsentees}
              onAlert={() => toastInfo('Alert will be sent via automated notification system.')}
            />
          )}
        </ReportCard>
      </section>
    </div>
  )
}

export default AttendanceReports

// ─────────────────────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const toIsoDate = (dateObj) =>
  `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`

const shiftDays = (dateObj, deltaDays) => {
  const copy = new Date(dateObj)
  copy.setDate(copy.getDate() + deltaDays)
  return toIsoDate(copy)
}

const firstOfMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

const today = () => toIsoDate(new Date())

const dedupeAssignmentsForReports = (assignments) => {
  const grouped = {}
  assignments.forEach((a) => {
    const key = `${a.class_id}:${a.section_id}`
    if (!grouped[key]) {
      grouped[key] = {
        class_name: a.class_name,
        section_name: a.section_name,
        subjects: [],
        is_class_teacher: false,
      }
    }
    if (a.is_class_teacher) grouped[key].is_class_teacher = true
    if (a.subject_name && !grouped[key].subjects.includes(a.subject_name)) {
      grouped[key].subjects.push(a.subject_name)
    }
  })

  const classTeacherOptions = []
  const subjectTeacherOptions = []

  Object.entries(grouped).forEach(([key, info]) => {
    let label = `${info.class_name} ${info.section_name}`
    const details = []
    if (info.is_class_teacher) details.push('Class Teacher')
    if (info.subjects.length > 0) details.push(...info.subjects)

    if (details.length > 0) {
      label += ` · ${details.join(', ')}`
    }

    const option = { value: key, label }
    if (info.is_class_teacher) {
      classTeacherOptions.push(option)
    } else {
      subjectTeacherOptions.push(option)
    }
  })

  const result = []
  if (classTeacherOptions.length > 0) {
    result.push({
      label: 'Class Teacher Sections',
      options: classTeacherOptions,
    })
  }
  if (subjectTeacherOptions.length > 0) {
    result.push({
      label: 'Subject Teacher Sections',
      options: subjectTeacherOptions,
    })
  }

  return result
}

const buildDailySummary = (students, fromDate, toDate) => {
  const map = new Map()
  students.forEach((student) => {
    ;(student.records || []).forEach((record) => {
      if (record.status === 'holiday') return
      if (fromDate && record.date < fromDate) return
      if (toDate && record.date > toDate) return
      if (!map.has(record.date)) map.set(record.date, { date: record.date, present: 0, total: 0 })
      const current = map.get(record.date)
      current.total += 1
      if (record.status === 'present' || record.status === 'late') current.present += 1
      if (record.status === 'half_day') current.present += 0.5
    })
  })
  return [...map.values()]
    .map((row) => ({ ...row, percentage: row.total ? (row.present / row.total) * 100 : 0 }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

const downloadCsv = (filename, rows) => {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const exportSummaryCsv = (rows) => {
  downloadCsv('attendance-summary.csv', [
    ['Roll', 'Name', 'Total Days', 'Present', 'Absent', 'Late', 'Half Day', 'Percentage'],
    ...rows.map((row) => [
      row.roll_number || '',
      `${row.first_name} ${row.last_name}`,
      row.total_days || 0,
      row.present || 0,
      row.absent || 0,
      row.late || 0,
      row.half_day || 0,
      Number(row.percentage || 0).toFixed(2),
    ]),
  ])
}

const exportBelowThresholdCsv = (rows, threshold) => {
  downloadCsv(`attendance-below-${threshold}.csv`, [
    ['Roll', 'Name', 'Percentage', 'Total Days'],
    ...rows.map((row) => [
      row.roll_number || '',
      `${row.first_name} ${row.last_name}`,
      Number(row.percentage || 0).toFixed(2),
      row.total_days || 0,
    ]),
  ])
}

const exportChronicCsv = (rows) => {
  downloadCsv('attendance-chronic-absentees.csv', [
    ['Roll', 'Name', 'Consecutive Days', 'Dates', 'Father Phone', 'Mother Phone'],
    ...rows.map((row) => [
      row.roll_number || '',
      `${row.first_name} ${row.last_name}`,
      row.consecutive_absent_days || 0,
      Array.isArray(row.dates) ? row.dates.join(' | ') : '',
      row.father_phone || '',
      row.mother_phone || '',
    ]),
  ])
}

const exportDailyCsv = (rows) => {
  downloadCsv('attendance-daily-summary.csv', [
    ['Date', 'Present Equivalent', 'Total', 'Percentage'],
    ...rows.map((row) => [row.date, row.present, row.total, row.percentage.toFixed(2)]),
  ])
}
