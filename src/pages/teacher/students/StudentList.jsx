import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  LayoutGrid,
  List,
  MessageSquarePlus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingDown,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useTeacherStudents from '@/hooks/useTeacherStudents'
import useToast from '@/hooks/useToast'
import PageHeader from '@/components/ui/PageHeader'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import { cn, getFileUrl, getInitials } from '@/utils/helpers'
import { ROUTES } from '@/constants/app'

// ─────────────────────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────────────────────

const getStudentHealth = (student) => {
  const hasAtt = Number(student.working_days || 0) > 0
  const hasRes = student.last_result_percentage != null
  const att = Number(student.attendance_percentage || 0)
  const res = Number(student.last_result_percentage || 0)

  if (!hasAtt && !hasRes) {
    return { key: 'pending', label: 'No Data', badge: 'grey' }
  }
  if ((hasAtt && att < 75) || (hasRes && res < 40)) {
    return { key: 'critical', label: 'Critical', badge: 'red' }
  }
  if ((hasAtt && att < 85) || (hasRes && res < 60)) {
    return { key: 'warning', label: 'Warning', badge: 'amber' }
  }
  return { key: 'good', label: 'Good', badge: 'green' }
}

const compareRoll = (a, b) => {
  const ra = Number.parseInt(String(a.roll_number || ''), 10)
  const rb = Number.parseInt(String(b.roll_number || ''), 10)
  if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb
  const strCmp = String(a.roll_number || '').localeCompare(String(b.roll_number || ''))
  if (strCmp !== 0) return strCmp
  return `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
}

const downloadStudentsCsv = (rows) => {
  const headers = [
    'Roll No',
    'Admission No',
    'Name',
    'Class',
    'Section',
    'Gender',
    'Attendance %',
    'Working Days',
    'Last Result %',
    'Status',
  ]
  const csvRows = rows.map((row) => {
    const hasAtt = Number(row.working_days || 0) > 0
    const health = getStudentHealth(row)
    return [
      row.roll_number || '',
      row.admission_no || '',
      `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      row.class_name || '',
      row.section_name || '',
      row.gender || '',
      hasAtt ? Number(row.attendance_percentage || 0).toFixed(0) : 'N/A',
      row.working_days ?? 0,
      row.last_result_percentage != null ? Number(row.last_result_percentage).toFixed(0) : 'N/A',
      health.label,
    ]
  })
  const csv = [headers, ...csvRows]
    .map((line) => line.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', 'my-students-list.csv')
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// ─────────────────────────────────────────────────────────────────────────────
//  MAIN PAGE
// ─────────────────────────────────────────────────────────────────────────────

const StudentList = () => {
  usePageTitle('Student List')

  const location = useLocation()
  const navigate = useNavigate()
  const { toastError } = useToast()
  const {
    students,
    sections,
    subjects,
    classTeacherSections,
    loadingList,
    error,
    fetchStudents,
  } = useTeacherStudents()

  const incomingNavKey = location.state?.class_id && location.state?.section_id
    ? `${location.state.class_id}:${location.state.section_id}`
    : ''
  const [prevNavKey, setPrevNavKey] = useState(incomingNavKey)

  const [search, setSearch] = useState('')
  const [sectionKey, setSectionKey] = useState(incomingNavKey)
  const [subjectId, setSubjectId] = useState('')
  const [gender, setGender] = useState('')
  const [attendanceRange, setAttendanceRange] = useState('')
  const [resultStatus, setResultStatus] = useState('')
  const [sortBy, setSortBy] = useState('roll')
  const [viewMode, setViewMode] = useState('table')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [refreshing, setRefreshing] = useState(false)

  if (incomingNavKey !== prevNavKey) {
    setPrevNavKey(incomingNavKey)
    if (incomingNavKey) {
      setSectionKey(incomingNavKey)
      setPage(1)
    }
  }

  const flatSections = useMemo(() => {
    const classTeacherSet = new Set(classTeacherSections || [])
    return sections.flatMap((group) =>
      (group.options || [group]).map((opt) => ({
        ...opt,
        isClassTeacher: classTeacherSet.has(opt.value),
      }))
    )
  }, [sections, classTeacherSections])

  // Scope Subject options to the selected section if one is chosen
  const scopedSubjects = useMemo(() => {
    if (!sectionKey) {
      return subjects.map((s) => ({ value: String(s.value), label: s.label }))
    }
    const [cid] = sectionKey.split(':')
    return subjects
      .filter((s) => {
        if (Array.isArray(s.section_keys)) return s.section_keys.includes(sectionKey)
        return String(s.class_id) === String(cid)
      })
      .map((s) => ({ value: String(s.value), label: s.label }))
  }, [subjects, sectionKey])

  const effectiveSubjectId = useMemo(() => {
    if (!subjectId) return ''
    return scopedSubjects.some((s) => s.value === String(subjectId)) ? subjectId : ''
  }, [subjectId, scopedSubjects])

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = students.filter((student) => {
      const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase()
      const searchText = `${fullName} ${student.roll_number || ''} ${student.admission_no || ''}`.toLowerCase()
      const matchesSearch = !q || searchText.includes(q)
      const matchesSection = !sectionKey || `${student.class_id}:${student.section_id}` === sectionKey

      const studentSubjectIds = String(student.subject_ids || '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
      const matchesSubject = !effectiveSubjectId || studentSubjectIds.includes(String(effectiveSubjectId))

      const matchesGender = !gender || String(student.gender || '').toLowerCase() === gender

      const hasAtt = Number(student.working_days || 0) > 0
      const attendanceValue = Number(student.attendance_percentage || 0)
      const matchesAttendance = !attendanceRange || (
        attendanceRange === 'below75' ? (hasAtt && attendanceValue < 75) :
        attendanceRange === '75to90' ? (hasAtt && attendanceValue >= 75 && attendanceValue < 90) :
        (hasAtt && attendanceValue >= 90)
      )

      const hasRes = student.last_result_percentage != null
      const resultValue = Number(student.last_result_percentage || 0)
      const matchesResult = !resultStatus || (
        resultStatus === 'none' ? !hasRes :
        resultStatus === 'good' ? (hasRes && resultValue >= 60) :
        resultStatus === 'warning' ? (hasRes && resultValue >= 40 && resultValue < 60) :
        (hasRes && resultValue < 40)
      )

      return matchesSearch && matchesSection && matchesSubject && matchesGender && matchesAttendance && matchesResult
    })

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') {
        return `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
      }
      if (sortBy === 'att_asc') {
        const wa = Number(a.working_days || 0) > 0 ? Number(a.attendance_percentage || 0) : 999
        const wb = Number(b.working_days || 0) > 0 ? Number(b.attendance_percentage || 0) : 999
        return wa !== wb ? wa - wb : compareRoll(a, b)
      }
      if (sortBy === 'att_desc') {
        const wa = Number(a.working_days || 0) > 0 ? Number(a.attendance_percentage || 0) : -1
        const wb = Number(b.working_days || 0) > 0 ? Number(b.attendance_percentage || 0) : -1
        return wb !== wa ? wb - wa : compareRoll(a, b)
      }
      if (sortBy === 'res_desc') {
        const ra = a.last_result_percentage != null ? Number(a.last_result_percentage) : -1
        const rb = b.last_result_percentage != null ? Number(b.last_result_percentage) : -1
        return rb !== ra ? rb - ra : compareRoll(a, b)
      }
      // Default: section + roll
      const secCmp = `${a.class_name} ${a.section_name}`.localeCompare(`${b.class_name} ${b.section_name}`)
      return secCmp !== 0 ? secCmp : compareRoll(a, b)
    })
  }, [students, search, sectionKey, effectiveSubjectId, gender, attendanceRange, resultStatus, sortBy])

  const kpis = useMemo(() => {
    const onlineCount = filteredStudents.filter((s) => s.is_online).length
    const below75Count = filteredStudents.filter(
      (s) => Number(s.working_days || 0) > 0 && Number(s.attendance_percentage || 0) < 75
    ).length
    const criticalCount = filteredStudents.filter(
      (s) => getStudentHealth(s).key === 'critical'
    ).length
    return {
      total: filteredStudents.length,
      allTotal: students.length,
      onlineCount,
      below75Count,
      criticalCount,
    }
  }, [filteredStudents, students.length])

  const hasActiveFilters = Boolean(
    search.trim() || sectionKey || effectiveSubjectId || gender || attendanceRange || resultStatus
  )

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize))
  const safePage = Math.max(1, Math.min(page, totalPages))
  const paginatedStudents = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredStudents.slice(start, start + pageSize)
  }, [filteredStudents, safePage, pageSize])

  const resetFilters = () => {
    setSearch('')
    setSectionKey('')
    setSubjectId('')
    setGender('')
    setAttendanceRange('')
    setResultStatus('')
    setPage(1)
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await fetchStudents()
    } catch (err) {
      toastError(err?.response?.data?.message || err?.message || 'Unable to refresh student list.')
    } finally {
      setRefreshing(false)
    }
  }

  const openProfile = (studentId) => {
    navigate(ROUTES.TEACHER_STUDENT_DETAIL.replace(':id', String(studentId)))
  }

  const openAddRemark = (e, studentId) => {
    e.stopPropagation()
    navigate(`${ROUTES.TEACHER_STUDENT_REMARKS}?student=${studentId}`)
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        icon={Users}
        title="Student Directory"
        subtitle="Browse, filter, and monitor students across your assigned sections"
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              icon={FileSpreadsheet}
              onClick={() => downloadStudentsCsv(filteredStudents)}
              disabled={!filteredStudents.length || loadingList}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={refreshing || loadingList}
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

      {/* ── KPI Strip ── */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Students"
          value={loadingList ? '—' : kpis.total}
          sub={hasActiveFilters ? `Filtered from ${kpis.allTotal}` : 'Across Assigned Sections'}
          icon={Users}
          color="#0284c7"
        />
        <StatCard
          label="Online Now"
          value={loadingList ? '—' : kpis.onlineCount}
          sub="Active Portal Sessions"
          icon={UserCheck}
          color="#00bc7d"
        />
        <StatCard
          label="Below 75% Att."
          value={loadingList ? '—' : kpis.below75Count}
          sub="Attendance Warning"
          icon={TrendingDown}
          color="#f59e0b"
        />
        <StatCard
          label="Needs Attention"
          value={loadingList ? '—' : kpis.criticalCount}
          sub="Critical Attendance or Marks"
          icon={AlertTriangle}
          color="#ef4444"
        />
      </section>

      {/* ── Filter & Search Panel ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={16} style={{ color: 'var(--color-brand)' }} />
            <h2 className="text-sm font-bold text-text-primary">Filter &amp; Sort Students</h2>
          </div>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="xs"
              icon={RotateCcw}
              onClick={resetFilters}
              className="text-rose-600 dark:text-rose-400"
            >
              Clear All Filters
            </Button>
          )}
        </div>

        {/* Quick Section Switch Chips when teacher teaches multiple sections */}
        {flatSections.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <button
              type="button"
              onClick={() => {
                setSectionKey('')
                setPage(1)
              }}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all',
                !sectionKey ? 'text-white shadow-sm' : 'hover:bg-[var(--color-surface-raised)]'
              )}
              style={{
                backgroundColor: !sectionKey ? 'var(--color-brand)' : 'transparent',
                borderColor: !sectionKey ? 'var(--color-brand)' : 'var(--color-border)',
                color: !sectionKey ? '#fff' : 'var(--color-text-secondary)',
              }}
            >
              All Sections ({students.length})
            </button>
            {flatSections.map((sec) => {
              const active = sectionKey === sec.value
              return (
                <button
                  key={sec.value}
                  type="button"
                  onClick={() => {
                    setSectionKey(sec.value)
                    setPage(1)
                  }}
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
                  {sec.isClassTeacher && (
                    <span
                      className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-white' : 'bg-emerald-500')}
                      title="Class Teacher"
                    />
                  )}
                  <span>{sec.label}</span>
                </button>
              )
            })}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 items-end">
          {/* Search */}
          <div className="flex flex-col gap-1.5 xl:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
              Search
            </label>
            <div className="relative group">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-[var(--color-brand)] transition-colors"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Name, roll no, or admission no..."
                className="h-[42px] w-full rounded-xl pl-10 pr-8 text-sm font-medium bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand)] transition-colors"
                style={{ borderWidth: '1.5px' }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('')
                    setPage(1)
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-text-muted hover:text-text-primary"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <Select
            label="Section"
            value={sectionKey}
            onChange={(e) => {
              setSectionKey(e.target.value)
              setPage(1)
            }}
            options={sections}
            placeholder="All sections"
            className="h-[42px]"
          />

          <Select
            label="Subject"
            value={effectiveSubjectId}
            onChange={(e) => {
              setSubjectId(e.target.value)
              setPage(1)
            }}
            options={scopedSubjects}
            placeholder="All subjects"
            className="h-[42px]"
          />

          <Select
            label="Attendance"
            value={attendanceRange}
            onChange={(e) => {
              setAttendanceRange(e.target.value)
              setPage(1)
            }}
            options={[
              { value: 'below75', label: 'Below 75%' },
              { value: '75to90', label: '75% to 89%' },
              { value: '90plus', label: '90% and above' },
            ]}
            placeholder="All ranges"
            className="h-[42px]"
          />

          <Select
            label="Exam Status"
            value={resultStatus}
            onChange={(e) => {
              setResultStatus(e.target.value)
              setPage(1)
            }}
            options={[
              { value: 'good', label: 'Good (60%+)' },
              { value: 'warning', label: 'Average (40–59%)' },
              { value: 'critical', label: 'Needs Help (< 40%)' },
              { value: 'none', label: 'No Result Yet' },
            ]}
            placeholder="All results"
            className="h-[42px]"
          />
        </div>

        {/* Secondary filter row: Gender + Sort + Active tag */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-40">
              <Select
                value={gender}
                onChange={(e) => {
                  setGender(e.target.value)
                  setPage(1)
                }}
                options={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                  { value: 'other', label: 'Other' },
                ]}
                placeholder="All genders"
                className="h-9 text-xs"
              />
            </div>

            <div className="w-48">
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                options={[
                  { value: 'roll', label: 'Sort: Roll Order' },
                  { value: 'name', label: 'Sort: Name (A–Z)' },
                  { value: 'att_asc', label: 'Sort: Attendance (Low)' },
                  { value: 'att_desc', label: 'Sort: Attendance (High)' },
                  { value: 'res_desc', label: 'Sort: Last Result (High)' },
                ]}
                placeholder="Sort order"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {hasActiveFilters && (
            <Badge variant="blue" dot>
              Filtered: {filteredStudents.length} of {students.length} students
            </Badge>
          )}
        </div>
      </section>

      {/* ── Results Card ── */}
      <section
        className="rounded-2xl border shadow-sm overflow-hidden"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        {/* Header Toolbar */}
        <div
          className="px-5 py-4 border-b flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div>
            <h2 className="text-base font-bold text-text-primary">My Students</h2>
            <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              {loadingList
                ? 'Loading assigned students...'
                : `Showing ${paginatedStudents.length} of ${filteredStudents.length} student${filteredStudents.length === 1 ? '' : 's'}`}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
              aria-label="Rows per page"
              className="h-9 px-3 rounded-xl text-xs font-semibold border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-raised)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-primary)',
              }}
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>

            <div
              className="inline-flex items-center p-1 rounded-xl border"
              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
            >
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Table View"
                aria-label="Table View"
                className={cn(
                  'p-1.5 rounded-lg transition-all',
                  viewMode === 'table' ? 'bg-[var(--color-surface)] text-[var(--color-brand)] shadow-sm' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                <List size={16} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                title="Cards Grid View"
                aria-label="Cards Grid View"
                className={cn(
                  'p-1.5 rounded-lg transition-all',
                  viewMode === 'cards' ? 'bg-[var(--color-surface)] text-[var(--color-brand)] shadow-sm' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                <LayoutGrid size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        {loadingList ? (
          <ListSkeleton viewMode={viewMode} />
        ) : filteredStudents.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={GraduationCap}
              title={hasActiveFilters ? 'No matching students' : 'No students assigned'}
              description={
                hasActiveFilters
                  ? 'No students match your current search or filter settings.'
                  : 'Students enrolled in your assigned sections will appear here.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" icon={RotateCcw} onClick={resetFilters}>
                    Reset Filters
                  </Button>
                ) : null
              }
            />
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                >
                  {['Student', 'Class / Section', 'Gender', 'Attendance', 'Last Result', 'Status', 'Actions'].map(
                    (col, idx) => (
                      <th
                        key={col}
                        className={cn(
                          'px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap',
                          idx === 6 ? 'text-right' : 'text-left'
                        )}
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {col}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {paginatedStudents.map((record) => {
                  const fullName = `${record.first_name || ''} ${record.last_name || ''}`.trim()
                  const hasAtt = Number(record.working_days || 0) > 0
                  const att = Number(record.attendance_percentage || 0)
                  const health = getStudentHealth(record)

                  return (
                    <tr
                      key={record.enrollment_id}
                      onClick={() => openProfile(record.id)}
                      className="cursor-pointer transition-colors hover:bg-[var(--color-surface-raised)]/60 group"
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <StudentAvatar
                            photoPath={record.photo_path}
                            name={fullName}
                            isOnline={record.is_online}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-text-primary group-hover:text-[var(--color-brand)] transition-colors truncate">
                                {fullName}
                              </span>
                              {record.is_online && (
                                <Badge variant="green" size="xs" dot>Online</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                              <span className="font-mono font-semibold text-text-secondary">
                                Roll #{record.roll_number || '--'}
                              </span>
                              {record.admission_no && (
                                <>
                                  <span>·</span>
                                  <span className="font-mono">{record.admission_no}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-text-primary">
                          {record.class_name} {record.section_name}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="text-xs font-medium capitalize" style={{ color: 'var(--color-text-secondary)' }}>
                          {record.gender || '--'}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {hasAtt ? (
                          <div className="flex items-center gap-2.5 min-w-[105px]">
                            <div
                              className="h-1.5 w-14 rounded-full overflow-hidden shrink-0"
                              style={{ backgroundColor: 'var(--color-surface-raised)' }}
                            >
                              <div
                                className={cn(
                                  'h-full rounded-full',
                                  att < 75 ? 'bg-rose-500' : att < 85 ? 'bg-amber-500' : 'bg-emerald-500'
                                )}
                                style={{ width: `${Math.min(100, Math.max(0, att))}%` }}
                              />
                            </div>
                            <span
                              className={cn(
                                'text-xs font-bold',
                                att < 75
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : att < 85
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              )}
                            >
                              {att.toFixed(0)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                            --
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {record.last_result_percentage != null ? (
                          <span className="text-xs font-bold text-text-primary">
                            {Number(record.last_result_percentage).toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                            No result
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge variant={health.badge} size="xs" dot>
                          {health.label}
                        </Badge>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={MessageSquarePlus}
                            onClick={(e) => openAddRemark(e, record.id)}
                            title="Add student remark"
                          >
                            Remark
                          </Button>
                          <Button
                            variant="primary"
                            size="xs"
                            iconRight={<ExternalLink size={12} />}
                            onClick={() => openProfile(record.id)}
                          >
                            Profile
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {paginatedStudents.map((record) => {
              const fullName = `${record.first_name || ''} ${record.last_name || ''}`.trim()
              const hasAtt = Number(record.working_days || 0) > 0
              const att = Number(record.attendance_percentage || 0)
              const health = getStudentHealth(record)

              return (
                <div
                  key={record.enrollment_id}
                  onClick={() => openProfile(record.id)}
                  className="rounded-2xl border p-4 cursor-pointer transition-all hover:shadow-md hover:border-[var(--color-brand)]/40 flex flex-col justify-between gap-4"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <StudentAvatar
                        photoPath={record.photo_path}
                        name={fullName}
                        isOnline={record.is_online}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-text-primary truncate">{fullName}</p>
                        <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--color-text-secondary)' }}>
                          {record.class_name} {record.section_name} · Roll #{record.roll_number || '--'}
                        </p>
                        {record.admission_no && (
                          <p className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                            Adm: {record.admission_no}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={health.badge} size="xs" dot className="shrink-0">
                      {health.label}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                        Attendance
                      </span>
                      <p
                        className={cn(
                          'text-base font-bold mt-0.5',
                          !hasAtt
                            ? 'text-text-muted'
                            : att < 75
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        )}
                      >
                        {hasAtt ? `${att.toFixed(0)}%` : '--'}
                      </p>
                    </div>
                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                        Last Result
                      </span>
                      <p className="text-base font-bold mt-0.5 text-text-primary">
                        {record.last_result_percentage != null
                          ? `${Number(record.last_result_percentage).toFixed(0)}%`
                          : '--'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={MessageSquarePlus}
                      onClick={(e) => openAddRemark(e, record.id)}
                    >
                      Add Remark
                    </Button>
                    <Button
                      variant="primary"
                      size="xs"
                      iconRight={<ExternalLink size={12} />}
                      onClick={(e) => {
                        e.stopPropagation()
                        openProfile(record.id)
                      }}
                    >
                      View Profile
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination Footer */}
        {!loadingList && filteredStudents.length > 0 && (
          <div
            className="px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
          >
            <p className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              Page <strong style={{ color: 'var(--color-text-primary)' }}>{safePage}</strong> of{' '}
              <strong style={{ color: 'var(--color-text-primary)' }}>{totalPages}</strong> ({filteredStudents.length} total)
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="xs"
                icon={ChevronLeft}
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="xs"
                iconRight={<ChevronRight size={13} />}
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
//  UI SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

// eslint-disable-next-line no-unused-vars
const StatCard = ({ label, value, sub, icon: Icon, color }) => (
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
      <p className="text-[11px] font-bold uppercase tracking-wider truncate" style={{ color: 'var(--color-text-muted)' }}>
        {label}
      </p>
      <p className="text-2xl font-bold leading-tight mt-0.5 text-text-primary">{value}</p>
      <p className="text-[11px] truncate" style={{ color: 'var(--color-text-secondary)' }}>
        {sub}
      </p>
    </div>
  </div>
)

const StudentAvatar = ({ photoPath, name, isOnline, size = 'md' }) => {
  const [imgError, setImgError] = useState(false)
  const url = photoPath ? getFileUrl(photoPath) : ''
  const sizeClass = size === 'lg' ? 'h-12 w-12 text-xs' : 'h-10 w-10 text-xs'

  return (
    <div className="relative shrink-0">
      {url && !imgError ? (
        <img
          src={url}
          alt={name}
          onError={() => setImgError(true)}
          className={cn(sizeClass, 'rounded-xl object-cover border')}
          style={{ borderColor: 'var(--color-border)' }}
        />
      ) : (
        <div
          className={cn(sizeClass, 'rounded-xl flex items-center justify-center font-bold border')}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-brand) 12%, var(--color-surface-raised))',
            borderColor: 'color-mix(in srgb, var(--color-brand) 22%, var(--color-border))',
            color: 'var(--color-brand-dark)',
          }}
        >
          {getInitials(name)}
        </div>
      )}
      {isOnline && (
        <span
          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 rounded-full"
          style={{ borderColor: 'var(--color-surface)' }}
          title="Online now"
        />
      )}
    </div>
  )
}

const ListSkeleton = ({ viewMode }) => (
  <div className="p-5 space-y-3 animate-pulse">
    {viewMode === 'cards' ? (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...Array(6)].map((_, idx) => (
          <div key={idx} className="h-44 rounded-2xl bg-[var(--color-surface-raised)]" />
        ))}
      </div>
    ) : (
      [...Array(7)].map((_, idx) => (
        <div key={idx} className="h-14 rounded-xl bg-[var(--color-surface-raised)]" />
      ))
    )}
  </div>
)

export default StudentList
