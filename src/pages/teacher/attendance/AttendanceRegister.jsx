import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Download, Table2 } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useAttendance from '@/hooks/useAttendance'
import PageHeader from '@/components/ui/PageHeader'
import EmptyState from '@/components/ui/EmptyState'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import AttendanceGrid from '@/components/teacher/AttendanceGrid'
import { downloadAttendanceRegisterPdf } from '@/api/attendanceApi'
import useSessionStore from '@/store/sessionStore'

const AttendanceRegister = () => {
  usePageTitle('Attendance Register')

  const { toastError, toastSuccess } = useToast()
  const {
    assignmentOptions,
    loadingAssignments,
    loadRegister,
    registerData,
    loadingRegister,
  } = useAttendance()
  const [assignmentKey, setAssignmentKey] = useState('')
  const [monthYear, setMonthYear] = useState(() => {
    const d = new Date()
    return `${d.getMonth() + 1}:${d.getFullYear()}`
  })
  const [downloading, setDownloading] = useState(false)
  const [errorState, setErrorState] = useState(null)

  const { currentSession, fetchCurrentSession } = useSessionStore()

  useEffect(() => {
    fetchCurrentSession().catch(() => {})
  }, [fetchCurrentSession])

  const sessionLimits = useMemo(() => {
    if (!currentSession?.start_date || !currentSession?.end_date) return null
    const [startYear, startMonth] = String(currentSession.start_date).slice(0, 7).split('-').map(Number)
    const [endYear, endMonth] = String(currentSession.end_date).slice(0, 7).split('-').map(Number)
    if (!startYear || !startMonth || !endYear || !endMonth) return null
    return { startYear, startMonth, endYear, endMonth }
  }, [currentSession])

  const monthYearOptions = useMemo(() => {
    if (!sessionLimits) {
      const curYear = new Date().getFullYear()
      const options = []
      for (let y = curYear - 1; y <= curYear + 1; y++) {
        for (let m = 1; m <= 12; m++) {
          options.push({
            value: `${m}:${y}`,
            label: `${new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long' })} ${y}`,
          })
        }
      }
      return options
    }

    const options = []
    const start = new Date(sessionLimits.startYear, sessionLimits.startMonth - 1, 1)
    const end = new Date(sessionLimits.endYear, sessionLimits.endMonth - 1, 1)

    const current = new Date(start)
    while (current <= end) {
      const m = current.getMonth() + 1
      const y = current.getFullYear()
      options.push({
        value: `${m}:${y}`,
        label: `${current.toLocaleString('en-IN', { month: 'long' })} ${y}`,
      })
      current.setMonth(current.getMonth() + 1)
    }

    return options
  }, [sessionLimits])

  const effectiveMonthYear = useMemo(() => {
    if (monthYearOptions.some((opt) => opt.value === monthYear)) return monthYear
    if (!monthYearOptions.length) return monthYear
    const today = new Date()
    const defaultVal = `${today.getMonth() + 1}:${today.getFullYear()}`
    return monthYearOptions.some((opt) => opt.value === defaultVal)
      ? defaultVal
      : monthYearOptions[0].value
  }, [monthYearOptions, monthYear])

  const [month, year] = useMemo(() => {
    if (!effectiveMonthYear) return ['', '']
    return effectiveMonthYear.split(':')
  }, [effectiveMonthYear])

  const currentMonthIdx = useMemo(
    () => monthYearOptions.findIndex((opt) => opt.value === effectiveMonthYear),
    [monthYearOptions, effectiveMonthYear]
  )
  const canPrevMonth = currentMonthIdx > 0
  const canNextMonth = currentMonthIdx >= 0 && currentMonthIdx < monthYearOptions.length - 1

  const stepMonth = (delta) => {
    const nextIdx = currentMonthIdx + delta
    if (nextIdx >= 0 && nextIdx < monthYearOptions.length) {
      setMonthYear(monthYearOptions[nextIdx].value)
    }
  }

  const registerAssignments = useMemo(
    () => dedupeAssignmentsForRegister(assignmentOptions),
    [assignmentOptions]
  )

  const effectiveAssignmentKey = useMemo(() => {
    if (!registerAssignments.length) return ''
    const flatOptions = registerAssignments.flatMap((g) => g.options || [g])
    if (assignmentKey && flatOptions.some((o) => o.value === assignmentKey)) return assignmentKey
    return flatOptions[0]?.value || ''
  }, [registerAssignments, assignmentKey])

  const currentAssignment = useMemo(() => {
    if (!effectiveAssignmentKey) return null
    const [classId, sectionId] = effectiveAssignmentKey.split(':')
    return (
      assignmentOptions.find(
        (a) =>
          a.is_class_teacher &&
          String(a.class_id) === String(classId) &&
          String(a.section_id) === String(sectionId)
      ) ||
      assignmentOptions.find(
        (a) =>
          String(a.class_id) === String(classId) &&
          String(a.section_id) === String(sectionId)
      ) ||
      null
    )
  }, [assignmentOptions, effectiveAssignmentKey])

  const requestKey = currentAssignment && month && year
    ? `${currentAssignment.class_id}:${currentAssignment.section_id}:${month}:${year}`
    : ''

  const error = errorState && errorState.key === requestKey ? errorState.message : null

  const fetchCurrentRegister = () => {
    if (!currentAssignment || !month || !year) return
    const activeKey = `${currentAssignment.class_id}:${currentAssignment.section_id}:${month}:${year}`
    setErrorState(null)
    loadRegister({
      class_id: currentAssignment.class_id,
      section_id: currentAssignment.section_id,
      month,
      year,
    }).catch((err) => {
      const msg = err?.message || 'Failed to load attendance register.'
      setErrorState({ key: activeKey, message: msg })
      toastError(msg)
    })
  }

  useEffect(() => {
    if (!currentAssignment || !month || !year) return
    const activeKey = `${currentAssignment.class_id}:${currentAssignment.section_id}:${month}:${year}`
    loadRegister({
      class_id: currentAssignment.class_id,
      section_id: currentAssignment.section_id,
      month,
      year,
    })
      .then(() => {
        setErrorState((prev) => (prev?.key === activeKey ? null : prev))
      })
      .catch((err) => {
        const msg = err?.message || 'Failed to load attendance register.'
        setErrorState({ key: activeKey, message: msg })
        toastError(msg)
      })
  }, [currentAssignment, month, year, loadRegister, toastError])

  const handleDownloadPdf = async () => {
    if (!registerData?.session_id || !currentAssignment) return
    setDownloading(true)
    try {
      const monthName = new Date(parseInt(year, 10), parseInt(month, 10) - 1).toLocaleString('default', { month: 'long' })
      const response = await downloadAttendanceRegisterPdf({
        session_id: registerData.session_id,
        class_id: currentAssignment.class_id,
        section_id: currentAssignment.section_id,
        month: parseInt(month, 10),
        year: parseInt(year, 10),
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
      link.setAttribute('download', `Attendance_Register_${currentAssignment.class_name}_${currentAssignment.section_name}_${monthName}_${year}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => window.URL.revokeObjectURL(url), 1000)
      toastSuccess('Register downloaded successfully.')
    } catch (err) {
      let msg = err?.message || 'Failed to download register PDF.'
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

  if (!loadingAssignments && registerAssignments.length === 0) {
    return (
      <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
        <PageHeader
          icon={Table2}
          title="Attendance Register"
          subtitle="Monthly student attendance register and PDF export"
        />
        <EmptyState
          icon={Table2}
          title="No assigned classes"
          description="You can view the monthly attendance register once assigned to a section."
        />
      </div>
    )
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        icon={Table2}
        title="Attendance Register"
        subtitle="Monthly student attendance sheet, trends, and exports"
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
              onClick={handleDownloadPdf}
              loading={downloading}
              disabled={!registerData || loadingRegister}
            >
              Export PDF
            </Button>
          </div>
        }
      />

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="xs" variant="secondary" onClick={fetchCurrentRegister}>
            Retry
          </Button>
        </div>
      )}

      {/* ── Filters ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-surface)',
        }}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end">
          <div className="lg:col-span-6">
            <Select
              label="Assigned Section"
              value={effectiveAssignmentKey}
              onChange={(e) => setAssignmentKey(e.target.value)}
              options={registerAssignments}
              placeholder="Select section"
              className="h-[42px]"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col gap-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              Month &amp; Year
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                disabled={!canPrevMonth}
                title="Previous Month"
                aria-label="Previous Month"
                className="h-[42px] w-[42px] shrink-0 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--color-surface-raised)]"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <div className="flex-1 min-w-0">
                <Select
                  value={effectiveMonthYear}
                  onChange={(e) => setMonthYear(e.target.value)}
                  options={monthYearOptions}
                  className="h-[42px]"
                />
              </div>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                disabled={!canNextMonth}
                title="Next Month"
                aria-label="Next Month"
                className="h-[42px] w-[42px] shrink-0 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--color-surface-raised)]"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {currentAssignment && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
            <Badge variant={currentAssignment.is_class_teacher ? 'green' : 'blue'} dot>
              {currentAssignment.is_class_teacher ? 'Class Teacher Section' : 'Subject Teacher Access'}
            </Badge>
            <Badge variant="grey">
              {currentAssignment.class_name} {currentAssignment.section_name}
            </Badge>
            {registerData && (
              <Badge variant="grey">
                {(registerData.holidays || []).length} Holiday{(registerData.holidays || []).length === 1 ? '' : 's'} This Month
              </Badge>
            )}
          </div>
        )}
      </section>

      {/* Grid — page scrolls naturally */}
      <AttendanceGrid
        registerData={registerData}
        loading={loadingAssignments || loadingRegister}
      />
    </div>
  )
}

const dedupeAssignmentsForRegister = (assignments) => {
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

export default AttendanceRegister
