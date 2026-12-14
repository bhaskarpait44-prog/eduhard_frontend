import { useCallback, useEffect, useMemo, useState } from 'react'
import * as teacherApi from '@/api/teacherApi'

const todayString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const getErrMsg = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback

const useAttendance = () => {
  const [assignments, setAssignments] = useState([])
  const [classTeacherAssignments, setClassTeacherAssignments] = useState([])
  const [subjectAssignments, setSubjectAssignments] = useState([])
  const [attendanceStatus, setAttendanceStatus] = useState([])
  const [todaySchedule, setTodaySchedule] = useState([])
  const [loadingAssignments, setLoadingAssignments] = useState(true)
  const [markingContext, setMarkingContext] = useState({
    class_id: '',
    section_id: '',
    subject_id: '',
    assignment_role: '',
    date: todayString(),
  })
  const [studentPayload, setStudentPayload] = useState(null)
  const [loadingStudents, setLoadingStudents] = useState(false)
  const [savingAttendance, setSavingAttendance] = useState(false)
  const [studentError, setStudentError] = useState(null)
  const [registerData, setRegisterData] = useState(null)
  const [loadingRegister, setLoadingRegister] = useState(false)
  const [reportData, setReportData] = useState({
    summary: [],
    belowThreshold: [],
    chronicAbsentees: [],
  })
  const [loadingReports, setLoadingReports] = useState(false)

  useEffect(() => {
    let active = true

    const loadBase = async () => {
      setLoadingAssignments(true)
      try {
        const [classesResult, statusResult, scheduleResult] = await Promise.allSettled([
          teacherApi.getTeacherMyClasses(),
          teacherApi.getTeacherAttendanceStatus(),
          teacherApi.getTeacherTodaySchedule(),
        ])

        if (!active) return

        const classesRes = classesResult.status === 'fulfilled' ? classesResult.value : null
        const statusRes = statusResult.status === 'fulfilled' ? statusResult.value : null
        const scheduleRes = scheduleResult.status === 'fulfilled' ? scheduleResult.value : null

        const myClass = classesRes?.data?.my_class || []
        const subjectClasses = classesRes?.data?.subject_classes || []
        const merged = [...myClass, ...subjectClasses]

        setClassTeacherAssignments(myClass)
        setSubjectAssignments(subjectClasses)
        setAssignments(merged)
        setAttendanceStatus(statusRes?.data?.classes || [])
        setTodaySchedule(scheduleRes?.data?.schedule || [])

        const currentPeriod = (scheduleRes?.data?.schedule || []).find((item) => item.status === 'current')
        const nextPeriod = currentPeriod || (scheduleRes?.data?.schedule || [])[0]
        const classTeacherDefault = myClass[0]
        const fallback = classTeacherDefault || nextPeriod || merged[0]

        if (fallback) {
          setMarkingContext((prev) => ({
            ...prev,
            class_id: String(fallback.class_id || ''),
            section_id: String(fallback.section_id || ''),
            subject_id: fallback.subject_id ? String(fallback.subject_id) : '',
            assignment_role: fallback.is_class_teacher ? 'class_teacher' : 'subject_teacher',
          }))
        }
      } finally {
        if (active) setLoadingAssignments(false)
      }
    }

    loadBase().catch(() => {
      if (active) setLoadingAssignments(false)
    })

    return () => { active = false }
  }, [])

  const sectionStatusMap = useMemo(() => {
    const map = new Map()
    attendanceStatus.forEach((row) => {
      map.set(`${row.class_id}:${row.section_id}`, row)
    })
    return map
  }, [attendanceStatus])

  const assignmentOptions = useMemo(() => (
    assignments.map((assignment) => {
      const status = sectionStatusMap.get(`${assignment.class_id}:${assignment.section_id}`)
      return {
        ...assignment,
        status,
      }
    })
  ), [assignments, sectionStatusMap])

  const loadStudents = useCallback(async (payload) => {
    setLoadingStudents(true)
    setStudentPayload(null)
    setStudentError(null)
    try {
      const res = await teacherApi.getTeacherAttendanceStudents(payload)
      const data = res?.data || null
      setStudentPayload(data)
      return data
    } catch (err) {
      const msg = getErrMsg(err, 'Failed to load students.')
      setStudentError(msg)
      throw new Error(msg)
    } finally {
      setLoadingStudents(false)
    }
  }, [])

  const refreshAttendanceStatus = useCallback(async () => {
    try {
      const res = await teacherApi.getTeacherAttendanceStatus()
      setAttendanceStatus(res?.data?.classes || [])
    } catch (_) {
      // Ignore background refresh error
    }
  }, [])

  const submitAttendance = useCallback(async (payload) => {
    setSavingAttendance(true)
    try {
      const res = await teacherApi.bulkMarkTeacherAttendance(payload)
      refreshAttendanceStatus()
      return res?.data
    } catch (err) {
      throw new Error(getErrMsg(err, 'Failed to save attendance.'))
    } finally {
      setSavingAttendance(false)
    }
  }, [refreshAttendanceStatus])

  const loadRegister = useCallback(async (params) => {
    setLoadingRegister(true)
    setRegisterData(null)
    try {
      const res = await teacherApi.getTeacherAttendanceRegister(params)
      const data = res?.data || null
      setRegisterData(data)
      return data
    } catch (err) {
      setRegisterData(null)
      throw new Error(getErrMsg(err, 'Failed to load attendance register.'))
    } finally {
      setLoadingRegister(false)
    }
  }, [])

  const loadReports = useCallback(async ({ summaryParams, thresholdParams, chronicParams }) => {
    setLoadingReports(true)
    try {
      const [summaryRes, thresholdRes, chronicRes] = await Promise.all([
        teacherApi.getTeacherAttendanceSummary(summaryParams),
        teacherApi.getTeacherAttendanceBelowThreshold(thresholdParams),
        teacherApi.getTeacherAttendanceChronicAbsentees(chronicParams),
      ])

      const data = {
        summary: summaryRes?.data?.students || [],
        belowThreshold: thresholdRes?.data?.students || [],
        chronicAbsentees: chronicRes?.data?.students || [],
        meta: {
          from: summaryRes?.data?.from || summaryParams?.from,
          to: summaryRes?.data?.to || summaryParams?.to,
          threshold: thresholdRes?.data?.threshold || thresholdParams?.threshold,
        },
      }

      setReportData(data)
      return data
    } catch (err) {
      throw new Error(getErrMsg(err, 'Failed to load attendance reports.'))
    } finally {
      setLoadingReports(false)
    }
  }, [])

  return {
    assignments,
    assignmentOptions,
    classTeacherAssignments,
    subjectAssignments,
    todaySchedule,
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
    registerData,
    loadingRegister,
    loadRegister,
    refreshAttendanceStatus,
    reportData,
    loadingReports,
    loadReports,
  }
}

export default useAttendance
