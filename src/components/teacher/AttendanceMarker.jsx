import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Info,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import Modal from '@/components/ui/Modal'
import { cn, formatDate, getFileUrl, getInitials } from '@/utils/helpers'

const getTodayLocalDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Status options — colours reference CSS tokens defined in index.css
const STATUS_OPTIONS = [
  {
    key: 'present',
    label: 'P',
    full: 'Present',
    tone: 'var(--color-status-present)',
    tint: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.30)',
  },
  {
    key: 'absent',
    label: 'A',
    full: 'Absent',
    tone: 'var(--color-status-absent)',
    tint: 'rgba(239, 68, 68, 0.12)',
    border: 'rgba(239, 68, 68, 0.30)',
  },
  {
    key: 'late',
    label: 'L',
    full: 'Late',
    tone: 'var(--color-status-late)',
    tint: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.30)',
  },
  {
    key: 'half_day',
    label: 'H',
    full: 'Half Day',
    tone: 'var(--color-status-half-day)',
    tint: 'rgba(59, 130, 246, 0.12)',
    border: 'rgba(59, 130, 246, 0.30)',
  },
]

const QUICK_UPDATE_REASONS = [
  'Wrong status marked earlier',
  'Student came late to class',
  'Correction after checking register',
  'Medical or office correction',
]

const STATUS_BY_KEY = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.key, o]))

const AttendanceMarker = ({
  assignments = [],
  attendanceStatus = [],
  context,
  setContext,
  payload,
  loadingStudents,
  savingAttendance,
  error = null,
  onLoad,
  onSubmit,
}) => {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [viewMode, setViewMode] = useState('grid')
  const [records, setRecords] = useState({})
  const [reason, setReason] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submittingConfirm, setSubmittingConfirm] = useState(false)
  const [prevPayload, setPrevPayload] = useState(null)

  if (payload !== prevPayload) {
    setPrevPayload(payload)
    const next = {}
    ;(payload?.students || []).forEach((student) => {
      next[student.enrollment_id] = {
        status: student.status || 'present',
        initialStatus: student.status || 'present',
        note: '',
        name: `${student.first_name} ${student.last_name}`.trim(),
        roll_number: student.roll_number,
        attendance_id: student.attendance_id,
      }
    })
    setRecords(next)
    setReason('')
    setQuery('')
    setStatusFilter('all')
    setSubmittingConfirm(false)
  }

  const sectionStatusMap = useMemo(() => {
    const map = new Map()
    ;(attendanceStatus || []).forEach((row) => {
      map.set(`${row.class_id}:${row.section_id}`, row)
    })
    return map
  }, [attendanceStatus])

  const selectedAssignment = useMemo(() => (
    assignments.find((assignment) =>
      String(assignment.class_id) === String(context.class_id) &&
      String(assignment.section_id) === String(context.section_id) &&
      String(assignment.subject_id || '') === String(context.subject_id || '') &&
      (assignment.is_class_teacher ? 'class_teacher' : 'subject_teacher') === context.assignment_role
    ) || null
  ), [assignments, context])

  const counts = useMemo(() => {
    const initial = { present: 0, absent: 0, late: 0, half_day: 0, dirty: 0 }
    Object.values(records).forEach((record) => {
      initial[record.status] = (initial[record.status] || 0) + 1
      if (record.status !== record.initialStatus) {
        initial.dirty += 1
      }
    })
    return initial
  }, [records])

  const exceptionsCount = counts.absent + counts.late + counts.half_day
  const totalStudentsCount = (payload?.students || []).length
  const effectivePresentCount = counts.present + counts.late + counts.half_day * 0.5
  const livePresentRate = totalStudentsCount > 0 ? Math.round((effectivePresentCount / totalStudentsCount) * 100) : 0

  const filteredStudents = useMemo(() => {
    const students = payload?.students || []
    return students.filter((student) => {
      const currentStatus = records[student.enrollment_id]?.status || 'present'
      if (statusFilter === 'exceptions' && currentStatus === 'present') return false
      if (statusFilter !== 'all' && statusFilter !== 'exceptions' && currentStatus !== statusFilter) return false

      if (!query.trim()) return true
      const q = query.trim().toLowerCase()
      return (
        `${student.first_name} ${student.last_name}`.toLowerCase().includes(q) ||
        String(student.roll_number || '').toLowerCase().includes(q) ||
        String(student.student_id || '').toLowerCase().includes(q)
      )
    })
  }, [payload, records, statusFilter, query])

  const exceptionList = useMemo(() => (
    (payload?.students || [])
      .map((student) => {
        const rec = records[student.enrollment_id]
        const status = rec?.status || 'present'
        return {
          enrollment_id: student.enrollment_id,
          name: `${student.first_name} ${student.last_name}`.trim(),
          roll_number: student.roll_number,
          status,
        }
      })
      .filter((item) => item.status !== 'present')
  ), [payload, records])

  const assignmentChoices = assignments.map((assignment) => ({
    value: `${assignment.is_class_teacher ? 'class_teacher' : 'subject_teacher'}:${assignment.class_id}:${assignment.section_id}:${assignment.subject_id || ''}`,
    label: assignment.is_class_teacher
      ? `${assignment.class_name} ${assignment.section_name} · Class Teacher`
      : assignment.is_invigilator_today
      ? `${assignment.class_name} ${assignment.section_name} · Invigilator`
      : `${assignment.class_name} ${assignment.section_name} · ${assignment.subject_name}`,
  }))

  const hasStudents = totalStudentsCount > 0
  const hasLoadedPayload = !!payload
  const needsReason = !!payload?.requires_reason
  const isDisableMarking = !!payload?.is_holiday || !!payload?.is_non_working_day || !!payload?.is_on_leave
  const canSubmit = hasStudents && !isDisableMarking

  const handleAssignmentChange = (value) => {
    const [role, classId, sectionId, subjectId] = value.split(':')
    setContext((prev) => ({
      ...prev,
      assignment_role: role,
      class_id: classId,
      section_id: sectionId,
      subject_id: role === 'class_teacher' ? '' : subjectId || '',
    }))
  }

  const handleQuickChipSelect = (assignment) => {
    setContext((prev) => ({
      ...prev,
      assignment_role: assignment.is_class_teacher ? 'class_teacher' : 'subject_teacher',
      class_id: String(assignment.class_id),
      section_id: String(assignment.section_id),
      subject_id: assignment.is_class_teacher ? '' : String(assignment.subject_id || ''),
    }))
  }

  const handleLoad = () => {
    const params = {
      class_id: context.class_id,
      section_id: context.section_id,
      date: context.date,
    }
    if (context.assignment_role !== 'class_teacher' && context.subject_id) {
      params.subject_id = context.subject_id
    }
    onLoad(params)
  }

  const setStatusForStudent = (enrollmentId, status) => {
    setRecords((prev) => ({
      ...prev,
      [enrollmentId]: { ...prev[enrollmentId], status },
    }))
  }

  const bulkSet = (status) => {
    setRecords((prev) => {
      const next = { ...prev }
      Object.keys(next).forEach((id) => {
        next[id] = { ...next[id], status }
      })
      return next
    })
  }

  const resetToDefaults = () => {
    const next = {}
    ;(payload?.students || []).forEach((student) => {
      next[student.enrollment_id] = {
        status: student.status || 'present',
        initialStatus: student.status || 'present',
        note: '',
        name: `${student.first_name} ${student.last_name}`.trim(),
        roll_number: student.roll_number,
        attendance_id: student.attendance_id,
      }
    })
    setRecords(next)
  }

  const submitPayload = () => ({
    class_id: Number(context.class_id),
    section_id: Number(context.section_id),
    date: context.date,
    ...(context.assignment_role !== 'class_teacher' && context.subject_id ? { subject_id: Number(context.subject_id) } : {}),
    ...(reason.trim() ? { reason: reason.trim() } : {}),
    records: Object.entries(records).map(([enrollmentId, record]) => ({
      enrollment_id: Number(enrollmentId),
      status: record.status,
    })),
  })

  const currentSelectionValue = `${context.assignment_role}:${context.class_id}:${context.section_id}:${context.subject_id || ''}`

  return (
    <div className="space-y-6">
      {/* ── Selection & Context Panel ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-5"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        {/* Quick section switcher when teacher handles multiple sections */}
        {assignments.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <span className="text-[11px] font-semibold uppercase tracking-wider mr-1" style={{ color: 'var(--color-text-muted)' }}>
              Quick Switch:
            </span>
            {assignments.map((assignment) => {
              const isSelected =
                String(assignment.class_id) === String(context.class_id) &&
                String(assignment.section_id) === String(context.section_id) &&
                String(assignment.subject_id || '') === String(context.subject_id || '')
              const st = sectionStatusMap.get(`${assignment.class_id}:${assignment.section_id}`)
              const isDoneToday = st
                ? Number(st.total_students || 0) > 0 && Number(st.marked_students || 0) >= Number(st.total_students || 0)
                : Boolean(assignment.today_attendance_marked)

              return (
                <button
                  key={`${assignment.class_id}:${assignment.section_id}:${assignment.subject_id || 'ct'}`}
                  type="button"
                  onClick={() => handleQuickChipSelect(assignment)}
                  className={cn(
                    'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all',
                    isSelected
                      ? 'text-white shadow-sm'
                      : 'hover:border-[var(--color-brand)]/40'
                  )}
                  style={{
                    backgroundColor: isSelected ? 'var(--color-brand)' : 'var(--color-surface-raised)',
                    borderColor: isSelected ? 'var(--color-brand)' : 'var(--color-border)',
                    color: isSelected ? '#fff' : 'var(--color-text-primary)',
                  }}
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full shrink-0',
                      isSelected
                        ? 'bg-white'
                        : isDoneToday
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                    )}
                  />
                  <span>{assignment.class_name} {assignment.section_name}</span>
                  {st && Number(st.total_students || 0) > 0 && (
                    <span className={cn('text-[10px] font-medium', isSelected ? 'text-white/80' : 'text-text-muted')}>
                      ({st.marked_students}/{st.total_students})
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-end">
          <div className="md:col-span-5">
            <Select
              label="Assigned Class"
              value={currentSelectionValue}
              onChange={(e) => handleAssignmentChange(e.target.value)}
              options={assignmentChoices}
              className="h-[42px]"
            />
          </div>

          <div className="md:col-span-4">
            <Input
              type="date"
              label="Attendance Date"
              value={context.date}
              onChange={(e) => setContext((prev) => ({ ...prev, date: e.target.value }))}
              max={getTodayLocalDate()}
              required
            />
          </div>

          <div className="md:col-span-3">
            <Button
              fullWidth
              icon={RefreshCw}
              loading={loadingStudents}
              disabled={!context.class_id || !context.section_id || (context.assignment_role !== 'class_teacher' && !context.subject_id)}
              onClick={handleLoad}
              className="h-[42px]"
            >
              {hasLoadedPayload ? 'Refresh Roster' : 'Load Students'}
            </Button>
          </div>
        </div>

        {/* Context Metadata Strip */}
        {selectedAssignment && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="green" dot>
                {selectedAssignment.is_class_teacher ? 'Full Day · Class Teacher' : 'Subject Attendance'}
              </Badge>
              <Badge variant="grey">
                <Users size={12} />
                {hasLoadedPayload ? `${totalStudentsCount} Active Students` : `${selectedAssignment.student_count || 0} Students`}
              </Badge>
              {selectedAssignment.subject_name && !selectedAssignment.is_class_teacher && (
                <Badge variant="blue">
                  <BookOpen size={12} />
                  {selectedAssignment.subject_name}
                </Badge>
              )}
              {context.date && (
                <Badge variant="grey">
                  <CalendarDays size={12} />
                  {formatDate(context.date, 'long')}
                </Badge>
              )}
            </div>

            {hasLoadedPayload && !loadingStudents && (
              <div>
                {isDisableMarking ? (
                  <Badge variant="red" dot>Marking Locked</Badge>
                ) : payload?.is_submitted ? (
                  <Badge variant="green" dot>Submitted &amp; Saved</Badge>
                ) : payload?.is_partially_submitted ? (
                  <Badge variant="amber" dot>Partially Marked</Badge>
                ) : (
                  <Badge variant="grey" dot>Not Submitted Yet</Badge>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Status / Guard Banners ── */}
      {error && (
        <Banner tone="error" icon={AlertTriangle} title="Access Restricted" message={error} />
      )}

      {payload?.already_marked && !isDisableMarking && (
        <Banner
          tone="warning"
          icon={Info}
          title="Attendance Already Recorded"
          message="This date already has saved records. Modifying statuses and submitting will update the register and record an audit log entry."
        />
      )}

      {payload?.is_holiday && (
        <Banner
          tone="error"
          icon={CalendarDays}
          title={`Holiday: ${payload?.holiday?.name || 'School Holiday'}`}
          message="Attendance marking is locked because this date is marked as a holiday."
        />
      )}

      {payload?.is_non_working_day && (
        <Banner
          tone="error"
          icon={CalendarDays}
          title="Non-Working Day"
          message={`Attendance marking is disabled for ${formatDate(payload?.date, 'long')} as it is configured as a non-working day.`}
        />
      )}

      {payload?.is_on_leave && (
        <Banner
          tone="error"
          icon={CalendarDays}
          title="Approved Leave Active"
          message="You are on approved leave for the selected date, so attendance marking is locked."
        />
      )}

      {/* ── Loading Skeleton ── */}
      {loadingStudents && <MarkerSkeleton />}

      {/* ── Empty State ── */}
      {!loadingStudents && hasLoadedPayload && !hasStudents && (
        <EmptyState
          icon={Users}
          title="No Students Enrolled"
          description="No active student enrollments were found for the selected section and date."
        />
      )}

      {/* ── Main Roster Section ── */}
      {!loadingStudents && hasStudents && (
        <section
          className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-5"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        >
          {/* Toolbar Row 1: Filter Tabs + Search + View Switch */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
            {/* Status Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: 'All', count: totalStudentsCount },
                { key: 'exceptions', label: 'Exceptions', count: exceptionsCount },
                { key: 'present', label: 'Present', count: counts.present },
                { key: 'absent', label: 'Absent', count: counts.absent },
                { key: 'late', label: 'Late', count: counts.late },
                { key: 'half_day', label: 'Half Day', count: counts.half_day },
              ].map((tab) => {
                const active = statusFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all',
                      active
                        ? 'text-white shadow-sm'
                        : 'hover:bg-[var(--color-surface-raised)]'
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
                        active ? 'bg-white/20 text-white' : 'bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Search & View Switcher */}
            <div className="flex items-center gap-2.5 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-64 group">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-[var(--color-brand)] transition-colors"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search student or roll..."
                  className="h-10 w-full rounded-xl pl-10 pr-8 text-sm font-medium bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand)] transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-text-muted hover:text-text-primary"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div
                className="inline-flex items-center p-1 rounded-xl border shrink-0"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Card Grid View"
                  className={cn(
                    'p-1.5 rounded-lg transition-all',
                    viewMode === 'grid' ? 'bg-[var(--color-surface)] text-[var(--color-brand)] shadow-sm' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  title="Compact List View"
                  className={cn(
                    'p-1.5 rounded-lg transition-all',
                    viewMode === 'list' ? 'bg-[var(--color-surface)] text-[var(--color-brand)] shadow-sm' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  <List size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Toolbar Row 2: Quick Bulk Actions & Helper Tip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={CheckCircle2}
                disabled={isDisableMarking}
                onClick={() => bulkSet('present')}
                className="text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50"
              >
                Mark All Present
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={AlertTriangle}
                disabled={isDisableMarking}
                onClick={() => bulkSet('absent')}
                className="text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50"
              >
                Mark All Absent
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                disabled={isDisableMarking || counts.dirty === 0}
                onClick={resetToDefaults}
              >
                Reset Changes
              </Button>
            </div>

            <div className="flex items-center gap-3 text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              <span>
                Showing <strong style={{ color: 'var(--color-text-primary)' }}>{filteredStudents.length}</strong> of {totalStudentsCount} students
              </span>
              {counts.dirty > 0 && (
                <Badge variant="amber" size="xs" dot>
                  {counts.dirty} unsaved change{counts.dirty !== 1 ? 's' : ''}
                </Badge>
              )}
            </div>
          </div>

          {/* ── Student Cards or Compact List ── */}
          {filteredStudents.length > 0 ? (
            viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredStudents.map((student) => {
                  const rec = records[student.enrollment_id]
                  const currentStatus = rec?.status || 'present'
                  const isDirty = rec && rec.status !== rec.initialStatus
                  const config = STATUS_BY_KEY[currentStatus] || STATUS_OPTIONS[0]
                  const fullName = `${student.first_name} ${student.last_name}`.trim()

                  return (
                    <div
                      key={student.enrollment_id}
                      className="rounded-2xl border p-4 transition-all duration-200 hover:shadow-md flex flex-col justify-between gap-4"
                      style={{
                        borderColor: currentStatus === 'present' && !isDirty ? 'var(--color-border)' : config.border,
                        backgroundColor: currentStatus === 'present' ? 'var(--color-surface)' : `color-mix(in srgb, ${config.tone} 5%, var(--color-surface))`,
                        borderLeftWidth: '4px',
                        borderLeftColor: isDisableMarking ? 'var(--color-border)' : config.tone,
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <StudentAvatar photoPath={student.photo_path} name={fullName} />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-text-primary truncate leading-snug" title={fullName}>
                              {fullName}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border"
                                style={{
                                  backgroundColor: 'var(--color-surface-raised)',
                                  borderColor: 'var(--color-border)',
                                  color: 'var(--color-text-secondary)',
                                }}
                              >
                                Roll {student.roll_number ? `#${student.roll_number}` : '--'}
                              </span>
                              <span className="text-[11px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
                                ID {student.student_id}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isDirty ? (
                            <Badge variant="amber" size="xs">Edited</Badge>
                          ) : student.attendance_id ? (
                            <Badge variant="green" size="xs">Saved</Badge>
                          ) : (
                            <Badge variant="grey" size="xs">New</Badge>
                          )}
                        </div>
                      </div>

                      <StatusSelector
                        currentStatus={currentStatus}
                        disabled={isDisableMarking}
                        onSelect={(key) => setStatusForStudent(student.enrollment_id, key)}
                      />
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {filteredStudents.map((student) => {
                  const rec = records[student.enrollment_id]
                  const currentStatus = rec?.status || 'present'
                  const isDirty = rec && rec.status !== rec.initialStatus
                  const config = STATUS_BY_KEY[currentStatus] || STATUS_OPTIONS[0]
                  const fullName = `${student.first_name} ${student.last_name}`.trim()

                  return (
                    <div
                      key={student.enrollment_id}
                      className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between transition-colors"
                      style={{
                        backgroundColor: currentStatus === 'present' ? 'var(--color-surface)' : `color-mix(in srgb, ${config.tone} 4%, var(--color-surface))`,
                        borderLeft: `4px solid ${isDisableMarking ? 'var(--color-border)' : config.tone}`,
                        borderBottomColor: 'var(--color-border)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className="inline-flex h-9 min-w-[44px] px-2 items-center justify-center rounded-xl text-xs font-mono font-bold shrink-0 border"
                          style={{
                            backgroundColor: 'var(--color-surface-raised)',
                            borderColor: 'var(--color-border)',
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          {student.roll_number ? `#${student.roll_number}` : '--'}
                        </span>
                        <StudentAvatar photoPath={student.photo_path} name={fullName} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-text-primary truncate">{fullName}</p>
                            {isDirty ? (
                              <Badge variant="amber" size="xs">Edited</Badge>
                            ) : student.attendance_id ? (
                              <Badge variant="green" size="xs">Saved</Badge>
                            ) : null}
                          </div>
                          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                            Student ID: {student.student_id}
                          </p>
                        </div>
                      </div>

                      <div className="w-full sm:w-[272px] shrink-0">
                        <StatusSelector
                          currentStatus={currentStatus}
                          disabled={isDisableMarking}
                          compact
                          onSelect={(key) => setStatusForStudent(student.enrollment_id, key)}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          ) : (
            <div
              className="rounded-2xl border border-dashed p-12 text-center flex flex-col items-center gap-3"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
            >
              <div className="h-12 w-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-text-muted)' }}>
                <Search size={22} />
              </div>
              <div>
                <p className="text-sm font-bold text-text-primary">No matching students</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  Try clearing your search query or switching the status filter tab.
                </p>
              </div>
              {(query || statusFilter !== 'all') && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery('')
                    setStatusFilter('all')
                  }}
                >
                  Show All Students
                </Button>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Sticky Submission Bar ── */}
      {!loadingStudents && hasStudents && (
        <div className="sticky bottom-4 z-20">
          <div
            className="rounded-2xl border px-5 py-4 shadow-xl backdrop-blur-xl"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <Counter label="Present" count={counts.present} color="var(--color-status-present)" />
                <Counter label="Absent" count={counts.absent} color="var(--color-status-absent)" />
                <Counter label="Late" count={counts.late} color="var(--color-status-late)" />
                <Counter label="Half Day" count={counts.half_day} color="var(--color-status-half-day)" />
                <span
                  className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border"
                  style={{
                    backgroundColor: 'var(--color-surface-raised)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {livePresentRate}% Attendance Rate
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {counts.dirty > 0 && (
                  <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {counts.dirty} modified
                  </span>
                )}
                <Button
                  icon={savingAttendance ? Loader2 : Send}
                  loading={savingAttendance}
                  disabled={!canSubmit}
                  onClick={() => setConfirmOpen(true)}
                  className="h-11 px-7 text-sm font-semibold shadow-md"
                >
                  {payload?.already_marked ? 'Update Attendance' : 'Submit Attendance'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirmation Modal ── */}
      <Modal
        open={confirmOpen}
        onClose={() => !submittingConfirm && setConfirmOpen(false)}
        title={needsReason ? 'Confirm Attendance Update' : 'Confirm Attendance Submission'}
        size="md"
        footer={(
          <>
            <Button
              variant="secondary"
              disabled={submittingConfirm}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={submittingConfirm}
              disabled={needsReason && (!reason.trim() || reason.trim().length < 10)}
              onClick={async () => {
                setSubmittingConfirm(true)
                try {
                  await onSubmit(submitPayload())
                  setConfirmOpen(false)
                } catch (err) {
                  console.error('File attendance error:', err)
                } finally {
                  setSubmittingConfirm(false)
                }
              }}
              icon={Check}
            >
              Confirm &amp; Save
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Saving attendance for{' '}
            <strong style={{ color: 'var(--color-text-primary)' }}>
              {selectedAssignment?.class_name} {selectedAssignment?.section_name}
            </strong>{' '}
            on <strong style={{ color: 'var(--color-text-primary)' }}>{formatDate(context.date, 'long')}</strong>.
            Absence alerts will be triggered for marked absentees.
          </p>

          {/* Visual 4-count grid */}
          <div className="grid grid-cols-4 gap-2.5">
            {STATUS_OPTIONS.map((opt) => (
              <div
                key={opt.key}
                className="rounded-xl border px-3 py-2.5 text-center"
                style={{
                  backgroundColor: opt.tint,
                  borderColor: opt.border,
                }}
              >
                <p className="text-lg font-bold leading-none" style={{ color: opt.tone }}>
                  {counts[opt.key] || 0}
                </p>
                <p className="text-[11px] font-semibold mt-1" style={{ color: opt.tone }}>
                  {opt.full}
                </p>
              </div>
            ))}
          </div>

          {/* Exceptions Preview */}
          {exceptionList.length > 0 ? (
            <div
              className="rounded-xl border p-3.5 space-y-2"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                Students Marked Absent / Late / Half Day ({exceptionList.length})
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {exceptionList.slice(0, 12).map((item) => {
                  const cfg = STATUS_BY_KEY[item.status]
                  return (
                    <span
                      key={item.enrollment_id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: cfg?.border || 'var(--color-border)',
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      <span className="font-bold" style={{ color: cfg?.tone }}>{cfg?.label}</span>
                      <span>{item.name}</span>
                      {item.roll_number && (
                        <span className="text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
                          #{item.roll_number}
                        </span>
                      )}
                    </span>
                  )
                })}
                {exceptionList.length > 12 && (
                  <span className="text-xs font-medium px-2 py-1" style={{ color: 'var(--color-text-muted)' }}>
                    +{exceptionList.length - 12} more
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>All {totalStudentsCount} students are marked Present.</span>
            </div>
          )}

          {needsReason && (
            <div className="space-y-3 rounded-xl border p-4 border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/25">
              <div className="flex items-center justify-between gap-2 text-amber-800 dark:text-amber-300">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <Info size={14} /> Why are you changing this attendance?
                </span>
                <span
                  className={cn(
                    'text-[11px] font-semibold',
                    reason.trim().length >= 10 ? 'text-emerald-700 dark:text-emerald-300' : '',
                  )}
                >
                  {reason.trim().length < 10
                    ? `Type ${10 - reason.trim().length} more letter${10 - reason.trim().length === 1 ? '' : 's'}`
                    : 'Looks good'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_UPDATE_REASONS.map((preset) => {
                  const isSelected = reason.trim() === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReason(preset)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        isSelected ? 'text-white' : '',
                      )}
                      style={{
                        backgroundColor: isSelected ? 'var(--color-brand)' : 'var(--color-surface)',
                        borderColor: isSelected ? 'var(--color-brand)' : 'var(--color-border)',
                        color: isSelected ? '#fff' : 'var(--color-text-primary)',
                      }}
                    >
                      {preset}
                    </button>
                  )
                })}
              </div>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Tap a quick reason above or type your reason (e.g. Student came late)..."
                className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none border border-amber-200 dark:border-amber-800 focus:border-[var(--color-brand)] transition-colors bg-[var(--color-surface)] text-[var(--color-text-primary)]"
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}

const StatusSelector = ({ currentStatus, disabled, compact = false, onSelect }) => (
  <div className="grid grid-cols-4 gap-1.5">
    {STATUS_OPTIONS.map((option) => {
      const selected = currentStatus === option.key
      return (
        <button
          key={option.key}
          type="button"
          disabled={disabled}
          aria-pressed={selected}
          onClick={() => !disabled && onSelect(option.key)}
          className={cn(
            'rounded-xl border font-semibold transition-all flex items-center justify-center',
            compact ? 'h-9 flex-row gap-1 px-2 text-xs' : 'h-11 flex-col gap-0.5 px-1 text-xs',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
            !disabled && 'active:scale-95',
            disabled && !selected && 'opacity-40 cursor-not-allowed'
          )}
          style={{
            borderColor: selected ? option.tone : option.border,
            backgroundColor: selected ? option.tone : (disabled ? 'var(--color-surface-raised)' : option.tint),
            color: selected ? '#fff' : (disabled ? 'var(--color-text-muted)' : option.tone),
            boxShadow: selected ? `0 3px 10px color-mix(in srgb, ${option.tone} 28%, transparent)` : 'none',
            cursor: disabled ? 'not-allowed' : 'pointer',
          }}
          title={option.full}
          aria-label={option.full}
        >
          <span className="text-xs font-bold leading-none">{option.label}</span>
          {!compact && (
            <span className={cn('text-[10px] font-medium leading-none', selected ? 'text-white/90' : 'opacity-85')}>
              {option.full}
            </span>
          )}
        </button>
      )
    })}
  </div>
)

const StudentAvatar = ({ photoPath, name, size = 'md' }) => {
  const [imgError, setImgError] = useState(false)
  const url = photoPath ? getFileUrl(photoPath) : ''
  const sizeClass = size === 'sm' ? 'h-9 w-9 text-xs rounded-xl' : 'h-11 w-11 text-xs rounded-xl'

  if (url && !imgError) {
    return (
      <img
        src={url}
        alt={name}
        onError={() => setImgError(true)}
        className={cn(sizeClass, 'shrink-0 object-cover border')}
        style={{ borderColor: 'var(--color-border)' }}
      />
    )
  }

  return (
    <div
      className={cn(sizeClass, 'shrink-0 flex items-center justify-center font-bold border')}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-brand) 12%, var(--color-surface-raised))',
        borderColor: 'color-mix(in srgb, var(--color-brand) 22%, var(--color-border))',
        color: 'var(--color-brand-dark)',
      }}
    >
      {getInitials(name)}
    </div>
  )
}

const Counter = ({ label, count, color }) => (
  <div className="flex items-center gap-2">
    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
    <span className="text-xs font-bold" style={{ color }}>
      {count || 0} <span className="font-semibold opacity-90">{label}</span>
    </span>
  </div>
)

// eslint-disable-next-line no-unused-vars
const Banner = ({ tone, icon: Icon, title, message }) => {
  const styles = {
    warning: 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200',
    error: 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200',
    success: 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200',
  }
  const iconStyles = {
    warning: 'bg-amber-100/80 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300',
    error: 'bg-rose-100/80 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300',
    success: 'bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300',
  }
  return (
    <div className={cn('rounded-2xl border px-5 py-4 flex items-start gap-4 shadow-sm', styles[tone])}>
      <div className={cn('h-10 w-10 shrink-0 rounded-xl flex items-center justify-center', iconStyles[tone])}>
        <Icon size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug">{title}</p>
        <p className="text-xs sm:text-sm opacity-90 mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
  )
}

const MarkerSkeleton = () => (
  <section
    className="rounded-2xl border p-6 space-y-5 animate-pulse"
    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
  >
    <div className="flex flex-wrap justify-between gap-3">
      <div className="flex gap-2">
        {[...Array(5)].map((_, idx) => (
          <div key={idx} className="h-8 w-20 rounded-xl bg-[var(--color-surface-raised)]" />
        ))}
      </div>
      <div className="h-10 w-64 rounded-xl bg-[var(--color-surface-raised)]" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {[...Array(6)].map((_, idx) => (
        <div key={idx} className="h-36 rounded-2xl bg-[var(--color-surface-raised)]" />
      ))}
    </div>
  </section>
)

export default AttendanceMarker
