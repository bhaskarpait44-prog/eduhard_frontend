import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, ClipboardCheck } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useAttendance from '@/hooks/useAttendance'
import AttendanceMarker from '@/components/teacher/AttendanceMarker'
import PageHeader from '@/components/ui/PageHeader'
import EmptyState from '@/components/ui/EmptyState'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'

const MarkAttendance = () => {
  usePageTitle('Mark Attendance')

  const location = useLocation()
  const { toastSuccess, toastError } = useToast()
  const {
    assignments,
    attendanceStatus,
    loadingAssignments,
    markingContext,
    setMarkingContext,
    studentPayload,
    loadingStudents,
    savingAttendance,
    studentError,
    loadStudents,
    submitAttendance,
  } = useAttendance()
  const [showNextPrompt, setShowNextPrompt] = useState(false)
  const autoLoadKeyRef = useRef('')

  const markableAssignments = useMemo(() => {
    const base = assignments.filter((a) => a.is_class_teacher)
    const seen = new Set(base.map((a) => `${a.class_id}:${a.section_id}`))
    ;(attendanceStatus || []).forEach((st) => {
      const key = `${st.class_id}:${st.section_id}`
      if ((st.is_class_teacher || st.is_invigilator_today) && !seen.has(key)) {
        seen.add(key)
        base.push({
          class_id: st.class_id,
          section_id: st.section_id,
          class_name: st.class_name,
          section_name: st.section_name,
          subject_id: null,
          subject_name: null,
          is_class_teacher: Boolean(st.is_class_teacher),
          is_invigilator_today: Boolean(st.is_invigilator_today),
          today_attendance_marked: Number(st.total_students || 0) > 0 && Number(st.marked_students || 0) >= Number(st.total_students || 0),
        })
      }
    })
    return base
  }, [assignments, attendanceStatus])

  useEffect(() => {
    const incoming = location.state
    if (!incoming?.class_id || !incoming?.section_id || loadingAssignments) return

    const match = markableAssignments.find(
      (a) =>
        String(a.class_id) === String(incoming.class_id) &&
        String(a.section_id) === String(incoming.section_id)
    )
    if (!match) return

    setMarkingContext((prev) => ({
      ...prev,
      class_id: String(match.class_id),
      section_id: String(match.section_id),
      subject_id: match.subject_id ? String(match.subject_id) : '',
      assignment_role: match.is_class_teacher ? 'class_teacher' : 'subject_teacher',
    }))
  }, [location.state, loadingAssignments, markableAssignments, setMarkingContext])

  useEffect(() => {
    if (loadingAssignments || markableAssignments.length === 0) return
    const hasMatch = markableAssignments.some(
      (a) =>
        String(a.class_id) === String(markingContext.class_id) &&
        String(a.section_id) === String(markingContext.section_id) &&
        (markingContext.assignment_role === 'class_teacher' ? a.is_class_teacher : !a.is_class_teacher)
    )
    if (!hasMatch && !location.state?.class_id) {
      const first = markableAssignments[0]
      setMarkingContext((prev) => ({
        ...prev,
        class_id: String(first.class_id),
        section_id: String(first.section_id),
        subject_id: first.subject_id ? String(first.subject_id) : '',
        assignment_role: first.is_class_teacher ? 'class_teacher' : 'subject_teacher',
      }))
    }
  }, [loadingAssignments, markableAssignments, markingContext.class_id, markingContext.section_id, markingContext.assignment_role, location.state, setMarkingContext])

  useEffect(() => {
    if (loadingAssignments) return
    if (!markingContext.class_id || !markingContext.section_id || !markingContext.date) return

    const match = markableAssignments.find(
      (a) =>
        String(a.class_id) === String(markingContext.class_id) &&
        String(a.section_id) === String(markingContext.section_id) &&
        (markingContext.assignment_role === 'class_teacher' ? a.is_class_teacher : String(a.subject_id || '') === String(markingContext.subject_id || ''))
    )
    if (!match) return

    const nextKey = `${markingContext.class_id}:${markingContext.section_id}:${markingContext.subject_id || ''}:${markingContext.date}`
    if (autoLoadKeyRef.current === nextKey) return

    autoLoadKeyRef.current = nextKey
    loadStudents({
      class_id: String(markingContext.class_id),
      section_id: String(markingContext.section_id),
      subject_id: markingContext.subject_id ? String(markingContext.subject_id) : undefined,
      date: markingContext.date,
    }).catch((error) => {
      autoLoadKeyRef.current = ''
      toastError(error?.message || 'Failed to load students.')
    })
  }, [
    loadingAssignments,
    markableAssignments,
    markingContext.assignment_role,
    markingContext.class_id,
    markingContext.section_id,
    markingContext.subject_id,
    markingContext.date,
    loadStudents,
    toastError,
  ])

  const nextPending = useMemo(() => {
    const statusMap = new Map(
      (attendanceStatus || []).map((row) => [`${row.class_id}:${row.section_id}`, row])
    )
    return (
      markableAssignments.find((a) => {
        if (
          String(a.class_id) === String(markingContext.class_id) &&
          String(a.section_id) === String(markingContext.section_id)
        ) {
          return false
        }
        const st = statusMap.get(`${a.class_id}:${a.section_id}`)
        if (st) {
          return Number(st.total_students || 0) > Number(st.marked_students || 0)
        }
        return !a.today_attendance_marked
      }) || null
    )
  }, [attendanceStatus, markableAssignments, markingContext.class_id, markingContext.section_id])

  const todayProgress = useMemo(() => {
    const statusMap = new Map(
      (attendanceStatus || []).map((row) => [`${row.class_id}:${row.section_id}`, row])
    )
    let completed = 0
    markableAssignments.forEach((a) => {
      const st = statusMap.get(`${a.class_id}:${a.section_id}`)
      const isDone = st
        ? Number(st.total_students || 0) > 0 && Number(st.marked_students || 0) >= Number(st.total_students || 0)
        : Boolean(a.today_attendance_marked)
      if (isDone) completed += 1
    })
    return { completed, total: markableAssignments.length }
  }, [attendanceStatus, markableAssignments])

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      <PageHeader
        icon={ClipboardCheck}
        title="Mark Attendance"
        subtitle="Record and update daily attendance for your assigned class sections"
        action={
          todayProgress.total > 0 && (
            <Badge
              variant={todayProgress.completed === todayProgress.total ? 'green' : 'amber'}
              size="md"
              dot
            >
              Today: {todayProgress.completed}/{todayProgress.total} Sections Marked
            </Badge>
          )
        }
      />

      {/* Empty state */}
      {!loadingAssignments && markableAssignments.length === 0 && (
        <EmptyState
          icon={ClipboardCheck}
          title="No assigned classes"
          description="You can view attendance reports once assigned."
        />
      )}

      {/* Attendance Marker */}
      {(loadingAssignments || markableAssignments.length > 0) && (
        <AttendanceMarker
          assignments={markableAssignments}
          attendanceStatus={attendanceStatus}
          context={markingContext}
          setContext={setMarkingContext}
          payload={studentPayload}
          loadingStudents={loadingStudents || loadingAssignments}
          savingAttendance={savingAttendance}
          error={studentError}
          onLoad={async (params) => {
            try {
              await loadStudents(params)
            } catch (error) {
              toastError(error?.message || 'Failed to load.')
            }
          }}
          onSubmit={async (payload) => {
            try {
              await submitAttendance(payload)
              await loadStudents({
                class_id: String(markingContext.class_id),
                section_id: String(markingContext.section_id),
                subject_id: markingContext.subject_id ? String(markingContext.subject_id) : undefined,
                date: markingContext.date,
              })
              toastSuccess('Attendance submitted successfully.')
              setShowNextPrompt(true)
            } catch (error) {
              toastError(error?.message || 'Failed to submit.')
              throw error
            }
          }}
        />
      )}

      {/* Next pending — slim inline banner */}
      {showNextPrompt && nextPending && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-100 truncate">
                Attendance saved.{' '}
                <span className="font-bold underline underline-offset-2">{nextPending.class_name} {nextPending.section_name}</span>{' '}
                still needs attendance today.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowNextPrompt(false)}
              className="text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded-xl"
            >
              Dismiss
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setMarkingContext((prev) => ({
                  ...prev,
                  class_id: String(nextPending.class_id),
                  section_id: String(nextPending.section_id),
                  subject_id: nextPending.subject_id ? String(nextPending.subject_id) : '',
                  assignment_role: nextPending.is_class_teacher ? 'class_teacher' : 'subject_teacher',
                }))
                setShowNextPrompt(false)
              }}
              iconRight={<ArrowRight size={14} />}
            >
              Mark Next Section
            </Button>
          </div>
        </div>
      )}

    </div>
  )
}

export default MarkAttendance
