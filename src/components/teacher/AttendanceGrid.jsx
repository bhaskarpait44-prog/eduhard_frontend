import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Award,
  CalendarDays,
  CheckCircle2,
  FileSpreadsheet,
  Search,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import { cn } from '@/utils/helpers'

const STATUS_STYLE = {
  present: { label: 'P', title: 'Present', bg: 'rgba(16, 185, 129, 0.14)', color: '#10b981', border: 'rgba(16, 185, 129, 0.25)' },
  absent: { label: 'A', title: 'Absent', bg: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: 'rgba(239, 68, 68, 0.25)' },
  late: { label: 'L', title: 'Late', bg: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b', border: 'rgba(245, 158, 11, 0.25)' },
  half_day: { label: 'H', title: 'Half Day', bg: 'rgba(59, 130, 246, 0.14)', color: '#3b82f6', border: 'rgba(59, 130, 246, 0.25)' },
  holiday: { label: '-', title: 'Holiday / Non-Working Day', bg: 'var(--color-surface-raised)', color: 'var(--color-text-muted)', border: 'var(--color-border)' },
  not_marked: { label: '·', title: 'Not Marked', bg: 'rgba(148, 163, 184, 0.08)', color: 'var(--color-text-muted)', border: 'transparent' },
  future: { label: '', title: 'Upcoming Day', bg: 'transparent', color: 'var(--color-text-muted)', border: 'transparent' },
}

const LEGEND_ITEMS = [
  { key: 'present', text: 'Present' },
  { key: 'absent', text: 'Absent' },
  { key: 'late', text: 'Late' },
  { key: 'half_day', text: 'Half Day' },
  { key: 'holiday', text: 'Holiday / Off' },
  { key: 'not_marked', text: 'Unmarked' },
]

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const AttendanceGrid = ({
  registerData,
  loading,
}) => {
  const [searchQuery, setSearchQuery] = useState('')

  const month = registerData?.month || new Date().getMonth() + 1
  const year = registerData?.year || new Date().getFullYear()

  const { days, todayStr } = useMemo(() => {
    const count = new Date(year, month, 0).getDate()
    const now = new Date()
    const currentToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const nonWorkingDays = registerData?.non_working_days || [0]

    const list = [...Array(count)].map((_, index) => {
      const day = index + 1
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const dayDate = new Date(year, month - 1, day)
      const weekday = WEEKDAY_SHORT[dayDate.getDay()]
      const isFuture = date > currentToday
      const isToday = date === currentToday
      const weekend = nonWorkingDays.includes(dayDate.getDay())
      return { day, date, weekday, weekend, isFuture, isToday }
    })

    return { days: list, todayStr: currentToday }
  }, [month, year, registerData?.non_working_days])

  const monthLabel = useMemo(
    () => new Date(year, month - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
    [month, year]
  )

  const holidaySet = useMemo(
    () => new Set(registerData?.holidays || []),
    [registerData?.holidays]
  )

  const rows = useMemo(() => registerData?.students || [], [registerData?.students])
  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return rows
    const q = searchQuery.trim().toLowerCase()
    return rows.filter((student) => {
      const fullName = (student.student_name || `${student.first_name || ''} ${student.last_name || ''}`).toLowerCase()
      return fullName.includes(q) || String(student.roll_number || '').toLowerCase().includes(q)
    })
  }, [rows, searchQuery])

  const summary = useMemo(() => buildSummary(rows), [rows])
  const dailyTotals = useMemo(() => buildDailyTotals(rows), [rows])

  const kpis = useMemo(() => {
    const active = rows.map(computeStudentStats).filter((s) => s.total > 0)
    const avgRate = active.length
      ? `${(active.reduce((acc, s) => acc + s.percentage, 0) / active.length).toFixed(0)}%`
      : '—'
    const belowCount = active.filter((s) => s.percentage < 75).length
    const perfectCount = active.filter((s) => s.percentage === 100).length
    return { totalStudents: rows.length, avgRate, belowCount, perfectCount }
  }, [rows])

  const exportCsv = () => {
    const headers = ['Roll No', 'Name', ...days.map((day) => day.day), 'Present', 'Absent', 'Late', 'Half Day', 'Attendance %']
    const csvRows = rows.map((student) => {
      const recordMap = new Map((student.records || []).map((record) => [record.date, record]))
      const stats = computeStudentStats(student)
      return [
        student.roll_number || '',
        student.student_name || `${student.first_name || ''} ${student.last_name || ''}`.trim(),
        ...days.map((day) => {
          if (day.isFuture) return ''
          const record = recordMap.get(day.date)
          if (record) return STATUS_STYLE[record.status]?.label || ''
          if (holidaySet.has(day.date) || day.weekend) return '-'
          return '·'
        }),
        stats.present,
        stats.absent,
        stats.late,
        stats.halfDay,
        `${stats.percentage.toFixed(0)}%`,
      ]
    })

    downloadCsv(`attendance-register-${year}-${month}.csv`, [headers, ...csvRows])
  }

  return (
    <div className="space-y-6">
      {/* ── Monthly KPI Strip ── */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiMiniCard
          label="Enrolled Students"
          value={loading ? '—' : kpis.totalStudents}
          sub="Active in Section"
          icon={Users}
          color="#0284c7"
        />
        <KpiMiniCard
          label="Monthly Average"
          value={loading ? '—' : kpis.avgRate}
          sub={monthLabel}
          icon={TrendingUp}
          color="#10b981"
        />
        <KpiMiniCard
          label="Below 75%"
          value={loading ? '—' : kpis.belowCount}
          sub="Needs Attention"
          icon={AlertTriangle}
          color="#ef4444"
        />
        <KpiMiniCard
          label="100% Attendance"
          value={loading ? '—' : kpis.perfectCount}
          sub="Perfect Streak"
          icon={Award}
          color="#00bc7d"
        />
      </div>

      {/* ── Grid Container ── */}
      <section
        className="rounded-2xl border shadow-sm overflow-hidden"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        {/* Top Toolbar + Legend */}
        <div
          className="px-5 py-4 border-b flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-brand) 12%, transparent)',
                borderColor: 'color-mix(in srgb, var(--color-brand) 22%, var(--color-border))',
                color: 'var(--color-brand)',
              }}
            >
              <CalendarDays size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text-primary tracking-tight truncate">
                Monthly Grid View — {monthLabel}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                {LEGEND_ITEMS.map(({ key, text }) => {
                  const st = STATUS_STYLE[key]
                  return (
                    <span key={key} className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                      <span
                        className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold"
                        style={{ backgroundColor: st.bg, color: st.color, border: `1px solid ${st.border}` }}
                      >
                        {st.label}
                      </span>
                      <span>{text}</span>
                    </span>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative w-full sm:w-56 group">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-[var(--color-brand)] transition-colors"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter student..."
                className="h-9 w-full rounded-xl pl-9 pr-8 text-xs font-medium bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand)] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-muted hover:text-text-primary"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={FileSpreadsheet}
              onClick={exportCsv}
              disabled={!rows.length || loading}
            >
              Export CSV
            </Button>
          </div>
        </div>

        {/* Table Body / States */}
        {loading ? (
          <GridSkeleton />
        ) : rows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Users}
              title="No attendance register data"
              description="No active students or attendance records were found for this section and month."
            />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-text-primary">No matching students</p>
            <p className="text-xs text-text-secondary">
              No students match "{searchQuery}".
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  <th
                    className="sticky left-0 z-20 min-w-[210px] px-5 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      color: 'var(--color-text-muted)',
                      borderBottom: '1px solid var(--color-border)',
                      borderRight: '1px solid var(--color-border)',
                      boxShadow: '4px 0 8px -4px rgba(0,0,0,0.06)',
                    }}
                  >
                    Student
                  </th>
                  {days.map((day) => {
                    const isHoliday = holidaySet.has(day.date)
                    const isOff = day.weekend || isHoliday
                    return (
                      <th
                        key={day.date}
                        title={`${day.weekday}, ${day.date}${isHoliday ? ' (Holiday)' : day.weekend ? ' (Non-Working Day)' : ''}`}
                        className="min-w-[36px] px-0.5 py-2.5 text-center"
                        style={{
                          backgroundColor: day.isToday
                            ? 'color-mix(in srgb, var(--color-brand) 10%, var(--color-surface))'
                            : isOff
                              ? 'var(--color-surface-raised)'
                              : 'var(--color-surface)',
                          borderBottom: day.isToday
                            ? '2px solid var(--color-brand)'
                            : '1px solid var(--color-border)',
                        }}
                      >
                        <div className="flex flex-col items-center leading-tight">
                          <span
                            className={cn(
                              'text-[11px] font-bold',
                              day.isToday
                                ? 'text-[var(--color-brand)]'
                                : isOff
                                  ? 'text-rose-500 dark:text-rose-400'
                                  : 'text-text-primary'
                            )}
                          >
                            {day.day}
                          </span>
                          <span
                            className="text-[9px] font-medium uppercase mt-0.5"
                            style={{ color: isOff ? '#f43f5e99' : 'var(--color-text-muted)' }}
                          >
                            {day.weekday[0]}
                          </span>
                        </div>
                      </th>
                    )
                  })}
                  <th
                    className="min-w-[130px] px-4 py-3.5 text-center text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: 'var(--color-surface-raised)',
                      color: 'var(--color-text-muted)',
                      borderBottom: '1px solid var(--color-border)',
                      borderLeft: '1px solid var(--color-border)',
                    }}
                  >
                    Summary
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredRows.map((student, rowIdx) => {
                  const recordMap = new Map((student.records || []).map((record) => [record.date, record]))
                  const stats = computeStudentStats(student)
                  const fullName = student.student_name || `${student.first_name || ''} ${student.last_name || ''}`.trim()
                  const isLast = rowIdx === filteredRows.length - 1

                  return (
                    <tr key={student.enrollment_id} className="group transition-colors">
                      <td
                        className="sticky left-0 z-10 px-5 py-3 transition-colors group-hover:bg-[var(--color-surface-raised)]"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                          borderRight: '1px solid var(--color-border)',
                          boxShadow: '4px 0 8px -4px rgba(0,0,0,0.06)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <p className="text-sm font-semibold text-text-primary group-hover:text-[var(--color-brand)] transition-colors truncate">
                            {fullName}
                          </p>
                          <span
                            className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border"
                            style={{
                              backgroundColor: 'var(--color-surface-raised)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            #{student.roll_number || '--'}
                          </span>
                        </div>
                      </td>

                      {days.map((day) => {
                        const record = recordMap.get(day.date)
                        const isHoliday = holidaySet.has(day.date)
                        const isOff = day.weekend || isHoliday
                        const type = day.isFuture
                          ? 'future'
                          : record
                            ? record.status
                            : isOff
                              ? 'holiday'
                              : 'not_marked'
                        const style = STATUS_STYLE[type] || STATUS_STYLE.future
                        const tooltipText = record
                          ? `${fullName} · ${day.date}: ${style.title}${record.reason ? ` (${record.reason})` : ''}`
                          : `${day.date}: ${style.title}`

                        return (
                          <td
                            key={day.date}
                            className="px-0.5 py-1.5 text-center transition-colors group-hover:bg-[var(--color-surface-raised)]/50"
                            style={{
                              backgroundColor: day.isToday
                                ? 'color-mix(in srgb, var(--color-brand) 6%, transparent)'
                                : isOff
                                  ? 'var(--color-surface-raised)'
                                  : 'transparent',
                              borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                            }}
                          >
                            <div
                              title={tooltipText}
                              className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-bold transition-transform duration-150 hover:scale-110"
                              style={{
                                backgroundColor: style.bg,
                                color: style.color,
                                opacity: day.isFuture ? 0.35 : 1,
                                border: style.border !== 'transparent' ? `1px solid ${style.border}` : '1px solid transparent',
                              }}
                            >
                              {style.label}
                            </div>
                          </td>
                        )
                      })}

                      <td
                        className="px-4 py-2.5 text-center"
                        style={{
                          backgroundColor: 'var(--color-surface-raised)',
                          borderBottom: isLast ? 'none' : '1px solid var(--color-border)',
                          borderLeft: '1px solid var(--color-border)',
                        }}
                      >
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={cn(
                              'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold',
                              stats.total === 0
                                ? 'bg-slate-200/70 dark:bg-slate-800 text-text-muted'
                                : stats.percentage < 75
                                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            )}
                          >
                            {stats.total > 0 ? `${stats.percentage.toFixed(0)}%` : '—'}
                          </span>
                          <div className="flex items-center gap-2 text-[10px] font-semibold">
                            <span className="text-emerald-600 dark:text-emerald-400">P:{stats.present}</span>
                            <span className="text-rose-600 dark:text-rose-400">A:{stats.absent}</span>
                            {stats.late > 0 && <span className="text-amber-600 dark:text-amber-400">L:{stats.late}</span>}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}

                {/* Daily Attendance Rate Row */}
                <tr style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                  <td
                    className="sticky left-0 z-10 px-5 py-3.5"
                    style={{
                      backgroundColor: 'var(--color-surface-raised)',
                      borderTop: '1px solid var(--color-border)',
                      borderRight: '1px solid var(--color-border)',
                      boxShadow: '4px 0 8px -4px rgba(0,0,0,0.06)',
                    }}
                  >
                    <p className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                      Daily Attendance Rate
                    </p>
                  </td>
                  {days.map((day) => {
                    const total = dailyTotals[day.date] || { present: 0, total: 0 }
                    const pct = total.total ? (total.present / total.total) * 100 : 0
                    const isMarked = total.total > 0 && day.date <= todayStr
                    return (
                      <td
                        key={day.date}
                        className="px-0.5 py-2.5 text-center"
                        style={{ borderTop: '1px solid var(--color-border)' }}
                        title={isMarked ? `${day.date}: ${Math.round(pct)}% (${total.present}/${total.total})` : undefined}
                      >
                        <span
                          className={cn(
                            'text-[10px] font-bold',
                            !isMarked
                              ? 'text-text-muted opacity-50'
                              : pct < 80
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          )}
                        >
                          {isMarked ? `${Math.round(pct)}%` : '—'}
                        </span>
                      </td>
                    )
                  })}
                  <td
                    className="px-4 py-3 text-center"
                    style={{
                      borderTop: '1px solid var(--color-border)',
                      borderLeft: '1px solid var(--color-border)',
                    }}
                  >
                    <span className="text-xs font-bold text-text-primary">{kpis.avgRate}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Analytical Summary ── */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <SummaryCard
          icon={TrendingDown}
          title="Most Absences"
          subtitle="Highest absence counts this month"
          emptyText="No absences recorded this month."
          items={summary.mostAbsent.map((item) => ({
            name: item.name,
            roll: item.roll,
            detail: `${item.absent} Day${item.absent === 1 ? '' : 's'}`,
          }))}
          tone="warning"
        />
        <SummaryCard
          icon={AlertTriangle}
          title="Below 75% Target"
          subtitle="Students needing follow-up"
          emptyText="All students meet the 75% target."
          items={summary.belowThreshold.map((item) => ({
            name: item.name,
            roll: item.roll,
            detail: `${item.percentage.toFixed(0)}%`,
          }))}
          tone="error"
        />
        <SummaryCard
          icon={CheckCircle2}
          title="Perfect Attendance"
          subtitle="Maintaining 100% this month"
          emptyText="No 100% streaks recorded yet."
          items={summary.perfectAttendance.map((item) => ({
            name: item.name,
            roll: item.roll,
            detail: '100%',
          }))}
          tone="success"
        />
      </section>
    </div>
  )
}

// eslint-disable-next-line no-unused-vars
const KpiMiniCard = ({ label, value, sub, icon: Icon, color }) => (
  <div
    className="rounded-2xl border p-4 shadow-sm flex items-center gap-3.5"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div
      className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
      style={{ backgroundColor: `${color}15`, color }}
    >
      <Icon size={20} />
    </div>
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider truncate" style={{ color: 'var(--color-text-muted)' }}>
        {label}
      </p>
      <p className="text-2xl font-bold leading-tight mt-0.5" style={{ color: 'var(--color-text-primary)' }}>
        {value}
      </p>
      <p className="text-[11px] truncate" style={{ color: 'var(--color-text-secondary)' }}>
        {sub}
      </p>
    </div>
  </div>
)

// eslint-disable-next-line no-unused-vars
const SummaryCard = ({ icon: Icon, title, subtitle, emptyText, items, tone }) => {
  const tones = {
    warning: {
      color: '#f59e0b',
      bg: 'bg-amber-50/50 dark:bg-amber-950/20',
      border: 'border-amber-200/70 dark:border-amber-900/40',
      pill: 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300',
    },
    error: {
      color: '#ef4444',
      bg: 'bg-rose-50/50 dark:bg-rose-950/20',
      border: 'border-rose-200/70 dark:border-rose-900/40',
      pill: 'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300',
    },
    success: {
      color: '#10b981',
      bg: 'bg-emerald-50/50 dark:bg-emerald-950/20',
      border: 'border-emerald-200/70 dark:border-emerald-900/40',
      pill: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300',
    },
  }
  const config = tones[tone] || {
    color: 'var(--color-brand)',
    bg: 'bg-[var(--color-surface-raised)]',
    border: 'border-[var(--color-border)]',
    pill: 'bg-[var(--color-surface-raised)] text-[var(--color-text-primary)]',
  }

  return (
    <div className={cn('rounded-2xl border p-5 shadow-sm flex flex-col', config.bg, config.border)}>
      <div className="flex items-center gap-3.5 mb-4">
        <div
          className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border shadow-sm"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            color: config.color,
          }}
        >
          <Icon size={18} />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-text-primary leading-tight">{title}</h3>
          <p className="text-xs text-text-secondary mt-0.5 truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex-1 space-y-2.5">
        {items.length ? items.map((item, idx) => (
          <div
            key={`${item.name}-${idx}`}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border shadow-sm"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {item.roll && (
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                  style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-muted)' }}
                >
                  #{item.roll}
                </span>
              )}
              <span className="truncate">{item.name}</span>
            </div>
            <span className={cn('shrink-0 px-2 py-0.5 rounded-md text-[11px] font-bold', config.pill)}>
              {item.detail}
            </span>
          </div>
        )) : (
          <div
            className="h-full min-h-[96px] flex items-center justify-center px-4 py-6 border border-dashed rounded-xl text-center"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'color-mix(in srgb, var(--color-surface) 60%, transparent)' }}
          >
            <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
              {emptyText}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

const computeStudentStats = (student) => {
  if (student.percentage !== undefined) {
    return {
      present: student.present_count ?? 0,
      absent: student.absent_count ?? 0,
      late: student.late_count ?? 0,
      halfDay: student.half_day_count ?? 0,
      total: student.working_days ?? 0,
      percentage: Number(student.percentage ?? 0),
    }
  }
  const records = student.records || student.attendance || []
  const filteredRecords = records.filter((item) => item.status !== 'holiday')
  const present = filteredRecords.filter((item) => item.status === 'present').length
  const absent = filteredRecords.filter((item) => item.status === 'absent').length
  const late = filteredRecords.filter((item) => item.status === 'late').length
  const halfDay = filteredRecords.filter((item) => item.status === 'half_day').length
  const total = filteredRecords.length
  const effectivePresent = present + late + halfDay * 0.5
  const percentage = total ? (effectivePresent / total) * 100 : 0
  return { present, absent, late, halfDay, total, percentage }
}

const buildSummary = (rows) => {
  const normalized = rows.map((row) => {
    const stats = computeStudentStats(row)
    return {
      name: row.student_name || `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      roll: row.roll_number,
      absent: stats.absent,
      total: stats.total,
      percentage: stats.percentage,
    }
  })

  return {
    mostAbsent: normalized
      .filter((item) => item.absent > 0)
      .sort((a, b) => b.absent - a.absent)
      .slice(0, 5),
    belowThreshold: normalized
      .filter((item) => item.total > 0 && item.percentage < 75)
      .sort((a, b) => a.percentage - b.percentage)
      .slice(0, 5),
    perfectAttendance: normalized
      .filter((item) => item.total > 0 && item.percentage === 100)
      .slice(0, 5),
  }
}

const buildDailyTotals = (rows) => {
  const totals = {}
  rows.forEach((row) => {
    ;(row.records || []).forEach((record) => {
      if (record.status === 'holiday') return
      if (!totals[record.date]) totals[record.date] = { present: 0, total: 0 }
      totals[record.date].total += 1
      if (record.status === 'present' || record.status === 'late') totals[record.date].present += 1
      if (record.status === 'half_day') totals[record.date].present += 0.5
    })
  })
  return totals
}

const GridSkeleton = () => (
  <div className="p-6 space-y-4 animate-pulse">
    <div className="h-10 w-full rounded-xl bg-[var(--color-surface-raised)]" />
    {[...Array(7)].map((_, index) => (
      <div key={index} className="flex gap-2.5">
        <div className="h-10 w-52 shrink-0 rounded-xl bg-[var(--color-surface-raised)]" />
        {[...Array(14)].map((__, cellIndex) => (
          <div key={cellIndex} className="h-10 flex-1 rounded-xl bg-[var(--color-surface-raised)]" />
        ))}
      </div>
    ))}
  </div>
)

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

export default AttendanceGrid
