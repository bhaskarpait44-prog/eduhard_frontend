import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BookOpen, CalendarRange, Clock3, Printer, RefreshCw } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import PageHeader from '@/components/ui/PageHeader'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import * as teacherApi from '@/api/teacherApi'
import TimetableGrid from '@/components/teacher/TimetableGrid'
import TimetableToday from '@/components/shared/TimetableToday'
import ExamDutyTimetable from '@/components/teacher/ExamDutyTimetable'
import { formatTime } from '@/utils/helpers'
import { downloadBlob } from '@/utils/downloadBlob'

const getLocalDateString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const renderTimeRange = (slot) => {
  if (!slot) return '--'
  return `${formatTime(slot.start_time)} – ${formatTime(slot.end_time)}`
}

const TeacherTimetable = () => {
  usePageTitle('Timetable')

  const navigate = useNavigate()
  const { toastError } = useToast()
  const [session, setSession] = useState(null)
  const [timetable, setTimetable] = useState([])
  const [todaySchedule, setTodaySchedule] = useState([])
  const [isHoliday, setIsHoliday] = useState(false)
  const [holidayName, setHolidayName] = useState('')
  const [examDuties, setExamDuties] = useState([])
  const [currentPeriod, setCurrentPeriod] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [downloading, setDownloading] = useState(false)
  const [view, setView] = useState('weekly')

  const handleDownloadPdf = async () => {
    setDownloading(true)
    try {
      const todayKey = getLocalDateString()
      if (view === 'exams') {
        const response = await teacherApi.downloadTeacherExamTimetablePdf()
        downloadBlob(response, `teacher_exam_duties_${todayKey}.pdf`)
      } else {
        const response = await teacherApi.downloadTeacherTimetablePdf()
        downloadBlob(response, `teacher_timetable_${todayKey}.pdf`)
      }
    } catch (err) {
      toastError(err?.response?.data?.message || err?.message || 'Failed to download timetable PDF.')
    } finally {
      setDownloading(false)
    }
  }

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    const results = await Promise.allSettled([
      teacherApi.getTeacherTimetable(),
      teacherApi.getTeacherTimetableToday(),
      teacherApi.getTeacherCurrentPeriod(),
      teacherApi.getTeacherExamTimetable(),
    ])
    const [weeklyRes, todayRes, currentRes, examRes] = results

    if (weeklyRes.status === 'fulfilled') {
      setTimetable(weeklyRes.value?.data?.timetable || [])
      if (weeklyRes.value?.data?.session) setSession(weeklyRes.value.data.session)
    }
    if (todayRes.status === 'fulfilled') {
      setTodaySchedule(todayRes.value?.data?.schedule || [])
      setIsHoliday(!!todayRes.value?.data?.is_holiday)
      setHolidayName(todayRes.value?.data?.holiday_name || '')
    }
    if (currentRes.status === 'fulfilled') {
      setCurrentPeriod(currentRes.value?.data?.current_period || null)
    }
    if (examRes.status === 'fulfilled') {
      setExamDuties(examRes.value?.data?.timetable || [])
    }

    const failed = results.filter((r) => r.status === 'rejected')
    if (failed.length > 0) {
      const reason = failed[0].reason
      const msg = reason?.response?.data?.message || reason?.message || 'Unable to load some timetable sections.'
      setError(msg)
      if (!silent) toastError(msg)
    }
    setLoading(false)
  }, [toastError])

  const refreshLiveStatus = useCallback(async () => {
    const [todayRes, currentRes] = await Promise.allSettled([
      teacherApi.getTeacherTimetableToday(),
      teacherApi.getTeacherCurrentPeriod(),
    ])
    if (todayRes.status === 'fulfilled') {
      setTodaySchedule(todayRes.value?.data?.schedule || [])
      setIsHoliday(!!todayRes.value?.data?.is_holiday)
      setHolidayName(todayRes.value?.data?.holiday_name || '')
    }
    if (currentRes.status === 'fulfilled') {
      setCurrentPeriod(currentRes.value?.data?.current_period || null)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Auto-refresh live current/next period status every 60s
  useEffect(() => {
    const timer = window.setInterval(() => {
      refreshLiveStatus().catch(() => {})
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [refreshLiveStatus])

  const nextPeriod = useMemo(() =>
    todaySchedule.find((slot) => slot.status === 'upcoming') || null,
  [todaySchedule])

  const completedCount = useMemo(() =>
    todaySchedule.filter((s) => s.status === 'done' || s.status === 'completed').length,
  [todaySchedule])

  const totalToday = todaySchedule.length

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">

      {/* Page Header */}
      <PageHeader
        title="Timetable"
        subtitle="Weekly class timetable, live today schedule, and exam duties"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            {session?.name && <Badge variant="blue">Active Session: {session.name}</Badge>}
            <Button
              variant="secondary"
              icon={RefreshCw}
              onClick={() => loadAll(true)}
              loading={loading}
              size="sm"
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              icon={Printer}
              onClick={handleDownloadPdf}
              loading={downloading}
              size="sm"
            >
              {view === 'exams' ? 'Print Exam Duties' : 'Print Timetable'}
            </Button>
          </div>
        }
      />

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="xs" variant="secondary" onClick={() => loadAll()}>
            Retry
          </Button>
        </div>
      )}

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <PeriodCard
          label="Current Period"
          icon={Clock3}
          accent="#00bc7d"
          accentBg="var(--color-sidebar-hover)"
          primary={isHoliday ? 'School Holiday' : currentPeriod ? currentPeriod.subject_name : 'No active period'}
          secondary={
            isHoliday
              ? (holidayName || 'Declared Holiday')
              : currentPeriod
                ? `${currentPeriod.class_name} ${currentPeriod.section_name}  ·  ${renderTimeRange(currentPeriod)}`
                : 'You are free right now'
          }
          live={!isHoliday && Boolean(currentPeriod)}
        />
        <PeriodCard
          label="Next Up"
          icon={CalendarRange}
          accent="#f59e0b"
          accentBg="rgba(245,158,11,0.1)"
          primary={isHoliday ? 'No classes today' : nextPeriod ? nextPeriod.subject_name : 'No upcoming period'}
          secondary={
            isHoliday
              ? (holidayName || 'Holiday break')
              : nextPeriod
                ? `${nextPeriod.class_name} ${nextPeriod.section_name}  ·  ${renderTimeRange(nextPeriod)}`
                : 'No more classes today'
          }
        />
        <ProgressCard
          done={completedCount}
          total={totalToday}
          slots={timetable.length}
        />
      </div>

      {/* ── View Switcher ── */}
      <div
        className="flex flex-wrap gap-2 p-4 rounded-2xl"
        style={{
          backgroundColor : 'var(--color-surface)',
          border          : '1px solid var(--color-border)',
        }}
      >
        {[
          { key: 'weekly', label: 'Class Schedule' },
          { key: 'exams',  label: 'Exam Duties' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setView(tab.key)}
            className="rounded-xl px-5 py-2 text-sm font-bold transition-all"
            style={{
              backgroundColor: view === tab.key ? 'var(--color-brand)' : 'var(--color-sidebar-hover)',
              color: view === tab.key ? '#fff' : 'var(--color-brand)',
              boxShadow: view === tab.key ? '0 4px 12px rgba(0, 188, 125, 0.2)' : 'none',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      {loading ? (
        <LoadingState />
      ) : view === 'exams' ? (
        <section className="space-y-4">
          <SectionHeader
            title="Exam & Invigilation Schedule"
            description="Your assigned invigilation duties and exam supervision responsibilities."
          />
          <ExamDutyTimetable duties={examDuties} />
        </section>
      ) : !timetable.length && !todaySchedule.length ? (
        <EmptyTimetable />
      ) : (
        <>
          {/* Mobile — today only */}
          <section className="space-y-3 lg:hidden">
            <SectionHeader
              title="Today's Classes"
              description="Your schedule for the rest of the day."
            />
            <TimetableToday
              schedule={todaySchedule}
              currentPeriodId={currentPeriod?.id || null}
              onNavigate={navigate}
              isTeacher={true}
              isHoliday={isHoliday}
              holidayName={holidayName}
            />
          </section>

          {/* Desktop — full week grid */}
          <section className="hidden space-y-3 lg:block">
            <SectionHeader
              title="Weekly Schedule"
              description="Full teaching week — current period is highlighted."
            />
            {/* ── Colorful subject legend ── */}
            <SubjectLegend slots={timetable} />
            <TimetableGrid slots={timetable} currentPeriodId={currentPeriod?.id || null} />
          </section>

          {/* Desktop — today snapshot */}
          <section className="hidden space-y-3 lg:block">
            <SectionHeader
              title="Today's Snapshot"
              description="Quick overview of today's classes alongside your weekly grid."
            />
            <TimetableToday
              schedule={todaySchedule}
              currentPeriodId={currentPeriod?.id || null}
              onNavigate={navigate}
              isTeacher={true}
              isHoliday={isHoliday}
              holidayName={holidayName}
            />
          </section>
        </>
      )}
    </div>
  )
}

// ─── Subject colour map ───────────────────────────────────────────────────────
// Keys must match subject_name values from your API exactly (case-sensitive).
// Add more entries as needed; unknown subjects fall back to slate grey.

const SUBJECT_COLORS = {
  'Physics':      '#6366f1',
  'Chemistry':    '#10b981',
  'Mathematics':  '#f59e0b',
  'Math':         '#f59e0b',
  'English':      '#3b82f6',
  'Biology':      '#ec4899',
  'History':      '#f97316',
  'Geography':    '#84cc16',
  'Computer Sc':  '#a855f7',
  'Computer':     '#a855f7',
  'Hindi':        '#ef4444',
  'Assamese':     '#ef4444',
  'Economics':    '#06b6d4',
  'Political Sc': '#d946ef',
  'Physical Ed':  '#22c55e',
  'Art':          '#ec4899',
  'English Oral': '#ec4899',
  'English Writing': '#d946ef',
  'Rhymes':       '#06b6d4',
  'Drawing':      '#eab308',
}
const SUBJECT_COLOR_FALLBACK = '#64748b'

export const getSubjectColor = (name) => SUBJECT_COLORS[name] || SUBJECT_COLOR_FALLBACK

// ─── Subject legend strip ─────────────────────────────────────────────────────

const SubjectLegend = ({ slots = [] }) => {
  const subjects = useMemo(() =>
    [...new Set(slots.filter(s => !s.is_break && s.subject_name).map(s => s.subject_name))].sort(),
  [slots])

  if (!subjects.length) return null

  return (
    <div style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: 8,
      padding: '10px 14px',
      borderRadius: 12,
      border: '1px solid var(--color-border)',
      backgroundColor: 'var(--color-surface)',
    }}>
      {subjects.map(subj => (
        <span key={subj} style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--color-text-secondary)',
        }}>
          <span style={{
            display: 'inline-block',
            width: 10, height: 10,
            borderRadius: '50%',
            background: getSubjectColor(subj),
            flexShrink: 0,
          }} />
          {subj}
        </span>
      ))}
    </div>
  )
}

// ─── Period stat card ─────────────────────────────────────────────────────────
// Unchanged from original — only the subject name badge gets a colour dot

const PeriodCard = ({ label, icon: Icon, accent, accentBg, primary, secondary, live = false }) => (
  <div
    className="relative overflow-hidden rounded-xl border p-4"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div
      className="absolute left-0 top-0 h-full w-1 rounded-l-xl"
      style={{ backgroundColor: accent }}
      aria-hidden="true"
    />
    <div className="ml-3">
      <div className="flex items-center gap-2 mb-2">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-lg"
          style={{ backgroundColor: accentBg }}
        >
          <Icon size={14} style={{ color: accent }} />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>
          {label}
        </p>
        {live && (
          <span className="ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: 'rgba(16,185,129,0.12)', color: '#10b981' }}>
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            LIVE
          </span>
        )}
      </div>

      {/* Subject name with colour dot */}
      <div className="flex items-center gap-1.5">
        {live && (
          <span style={{
            display: 'inline-block',
            width: 8, height: 8,
            borderRadius: '50%',
            background: getSubjectColor(primary),
            flexShrink: 0,
          }} />
        )}
        <p className="text-base font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
          {primary}
        </p>
      </div>

      <p className="mt-0.5 text-xs truncate" style={{ color: 'var(--color-text-secondary)' }}>
        {secondary}
      </p>
    </div>
  </div>
)

// ─── Progress card ────────────────────────────────────────────────────────────
// Unchanged from original

const ProgressCard = ({ done, total, slots }) => {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div
      className="relative overflow-hidden rounded-xl border p-4"
      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
    >
      <div
        className="absolute left-0 top-0 h-full w-1 rounded-l-xl"
        style={{ backgroundColor: 'var(--color-brand)' }}
        aria-hidden="true"
      />
      <div className="ml-3">
        <div className="flex items-center gap-2 mb-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--color-sidebar-hover)' }}
          >
            <BookOpen size={14} style={{ color: '#00bc7d' }} />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>
            Today's Progress
          </p>
        </div>

        <div className="flex items-baseline gap-1.5">
          <p className="text-base font-semibold" style={{ color: 'var(--color-text-primary)' }}>
            {done} / {total} classes
          </p>
          <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>done</p>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${pct}%`, backgroundColor: '#00bc7d' }}
          />
        </div>

        <p className="mt-1.5 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          {slots} weekly slots in session
        </p>
      </div>
    </div>
  )
}

// ─── Section header ───────────────────────────────────────────────────────────
// Unchanged from original

const SectionHeader = ({ title, description }) => (
  <div>
    <h2 className="text-base font-semibold" style={{ color: 'var(--color-text-primary)' }}>
      {title}
    </h2>
    <p className="mt-0.5 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
      {description}
    </p>
  </div>
)

// ─── States ───────────────────────────────────────────────────────────────────
// Unchanged from original

const LoadingState = () => (
  <div
    className="animate-pulse rounded-2xl border p-10 text-center"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div className="mx-auto h-4 w-32 rounded-lg" style={{ backgroundColor: 'var(--color-surface-raised)' }} />
    <div className="mx-auto mt-3 h-3 w-48 rounded-lg" style={{ backgroundColor: 'var(--color-surface-raised)' }} />
  </div>
)

const EmptyTimetable = () => (
  <div
    className="rounded-2xl border p-12 text-center"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div
      className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
      style={{ backgroundColor: 'var(--color-surface-raised)' }}
    >
      <AlertTriangle size={20} style={{ color: 'var(--color-text-muted)' }} />
    </div>
    <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
      No timetable configured
    </p>
    <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
      No timetable slots are set up for this session yet.
    </p>
  </div>
)

export default TeacherTimetable
