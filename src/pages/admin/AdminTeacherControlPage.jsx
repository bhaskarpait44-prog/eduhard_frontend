import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@/constants/app'
import {
  BookOpenText, CalendarRange, ChevronDown, ChevronRight, Clock,
  Grid3x3, School2, ShieldCheck, UserRoundCheck, Zap,
  Pencil, Trash2, FileDown, Copy, CheckCircle2, XCircle,
  AlertTriangle, ArrowRight, FileText, Search, RotateCcw, X,
  Plus, MapPin, SlidersHorizontal, ArrowLeftRight, BarChart3, Coffee,
  Paperclip, Megaphone, Wallet
} from 'lucide-react'
import api from '@/api/axios'
import * as teacherControlApi from '@/api/adminTeacherControlApi'
import { pdf } from '@react-pdf/renderer'
import { TeacherAssignmentListPDF } from '@/pdf/TeacherAssignmentListPDF'
import { TimetablePDF } from '@/pdf/TimetablePDF'
import { getSettings } from '@/api/settingsApi'
import { getClasses, getClassList, getSections, getSubjects } from '@/api/classApi'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import { formatTime } from '@/utils/helpers'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import TimePicker12h from '@/components/shared/TimePicker12h'
import Modal from '@/components/ui/Modal'

const DAY_OPTIONS = [
  { value: 'monday',    label: 'Mon' },
  { value: 'tuesday',   label: 'Tue' },
  { value: 'wednesday', label: 'Wed' },
  { value: 'thursday',  label: 'Thu' },
  { value: 'friday',    label: 'Fri' },
  { value: 'saturday',  label: 'Sat' },
]

const DAY_FULL = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday',
  thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday',
}

const SUBJECT_COLORS = [
  '#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444',
  '#8b5cf6','#ec4899','#14b8a6','#f97316','#84cc16',
]

const STREAM_OPTIONS = [
  { value: '', label: 'All Streams' },
  { value: 'arts', label: 'Arts' },
  { value: 'commerce', label: 'Commerce' },
  { value: 'science', label: 'Science' },
]

/* ─── helpers ─── */
const subjectColor = (id) => SUBJECT_COLORS[(id || 0) % SUBJECT_COLORS.length]

const SECTION_META = {
  assignments: {
    title: 'Teacher Assignment',
    subtitle: 'Assign class teachers and subject teachers across classes and sections',
  },
  timetable: {
    title: 'Teacher Timetable',
    subtitle: 'Build, filter, drag-and-drop reschedule, and export weekly timetables',
  },
  workflows: {
    title: 'Teacher Workflow',
    subtitle: 'Review leaves, manage leave quotas, approve profile corrections, oversee homework & post notices',
  },
}

/* ════════════════════════════════════════════════════════════════════════════
   Main page
════════════════════════════════════════════════════════════════════════════ */
const AdminTeacherControlPage = ({ section = 'assignments' }) => {
  const activeSection = SECTION_META[section] ? section : 'assignments'
  const sectionMeta = SECTION_META[activeSection]
  usePageTitle(sectionMeta.title)
  const navigate = useNavigate()
  const { toastSuccess, toastError } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [session, setSession] = useState(null)
  const [overview, setOverview]     = useState({})
  const [teachers, setTeachers]     = useState([])
  const [classes,  setClasses]      = useState([])
  const [schoolSubjectsCatalog, setSchoolSubjectsCatalog] = useState([])
  const [sectionsByClass, setSectionsByClass] = useState({})
  const [subjectsByClass, setSubjectsByClass] = useState({})
  const [assignments, setAssignments] = useState([])
  const [timetable,   setTimetable]   = useState([])
  const [leaves,      setLeaves]      = useState([])
  const [leaveBalances, setLeaveBalances] = useState([])
  const [leaveBalanceSessionId, setLeaveBalanceSessionId] = useState(null)
  const [wfNotices,   setWfNotices]   = useState([])
  const [corrections, setCorrections] = useState([])
  const [studentCorrections, setStudentCorrections] = useState([])
  const [homework,    setHomework]    = useState([])
  const [selectedLeave, setSelectedLeave] = useState(null)

  /* timetable view mode */
  const [ttView, setTtView]       = useState('grid') // 'grid' | 'list'
  const [ttFilterClass, setTtFilterClass]     = useState('')
  const [ttFilterSection, setTtFilterSection] = useState('')
  const [ttFilterTeacher, setTtFilterTeacher] = useState('')
  const [ttFilterStream, setTtFilterStream]   = useState('')
  const [ttFilterDay, setTtFilterDay]         = useState('')
  const [ttSearch, setTtSearch]               = useState('')
  const [ttActiveOnly, setTtActiveOnly]       = useState(false)

  /* assignment filter */
  const [aFilterClass, setAFilterClass]     = useState('')
  const [aFilterSection, setAFilterSection] = useState('')
  const [aFilterStream, setAFilterStream]   = useState('')
  const [aFilterTeacher, setAFilterTeacher] = useState('')
  const [aCoverageFilter, setACoverageFilter] = useState('all') // 'all' | 'missing_ct' | 'has_inactive' | 'active_only'
  const [aViewMode, setAViewMode]           = useState('by_class') // 'by_class' | 'by_teacher'
  const [aExpandVersion, setAExpandVersion] = useState({ open: false, tick: 0 })
  const [aSearch, setASearch]               = useState('')

  /* workflows filter */
  const [wfTab, setWfTab]                             = useState('approvals') // 'approvals' | 'balances' | 'notices'
  const [wfStatusFilter, setWfStatusFilter]           = useState('all')
  const [wfHomeworkStatusFilter, setWfHomeworkStatusFilter] = useState('all')
  const [wfSearch, setWfSearch]                       = useState('')
  const [reviewModal, setReviewModal]                 = useState(null)
  const [quotaEdit, setQuotaEdit]                     = useState(null)
  const [showNoticeModal, setShowNoticeModal]         = useState(false)
  const [noticeForm, setNoticeForm]                   = useState({
    title: '', content: '', category: 'general', target_scope: 'teachers',
    target_teacher_id: '', class_id: '', section_id: '', expiry_date: '', attachment: null,
  })
  const [exportingAssignments, setExportingAssignments] = useState(false)
  const [exportingTimetable, setExportingTimetable]     = useState(false)

  /* forms */
  const [assignmentForm, setAssignmentForm] = useState({
    id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '', subject_ids: [], subject_name: '', targets: [], is_class_teacher: false, assign_mode: 'single',
  })
  const [showCopySection, setShowCopySection] = useState(false)
  const [copyingSection, setCopyingSection]   = useState(false)
  const [copySectionForm, setCopySectionForm] = useState({ source_class_id: '', source_section_id: '', target_class_id: '', target_section_id: '', include_class_teacher: false })
  const [slotForm, setSlotForm] = useState({
    id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '',
    day_of_week: 'monday', period_number: '1',
    start_time: '08:00', end_time: '08:45', room_number: '',
  })
  const [showAssignForm, setShowAssignForm] = useState(false)
  const [showSlotForm,   setShowSlotForm]   = useState(false)
  const [customSlotTime, setCustomSlotTime] = useState(false)
  const [showWorkload,   setShowWorkload]   = useState(false)
  const [showCopyDay,    setShowCopyDay]    = useState(false)
  const [copyingDay,     setCopyingDay]     = useState(false)
  const [copyDayForm,    setCopyDayForm]    = useState({ source_day: 'monday', target_days: ['tuesday', 'wednesday', 'thursday', 'friday'] })

  const [periodTimes, setPeriodTimes] = useState(() => {
    const saved = localStorage.getItem('timetable_period_times:v1')
    if (saved) {
      try {
        return JSON.parse(saved)
      } catch {
        // Fallback below
      }
    }
    return {
      1: { start: '08:00', end: '08:45' },
      2: { start: '08:45', end: '09:30' },
      3: { start: '09:30', end: '10:15' },
      4: { start: '10:30', end: '11:15' },
      5: { start: '11:15', end: '12:00' },
      6: { start: '12:30', end: '13:15' },
      7: { start: '13:15', end: '14:00' },
    }
  })
  const [periodBreaks, setPeriodBreaks] = useState([
    { afterPeriod: 3, label: 'Short Break', start: '10:15', end: '10:30' },
    { afterPeriod: 5, label: 'Lunch Break', start: '12:00', end: '12:30' },
  ])
  const [showSaturday, setShowSaturday] = useState(true)
  const [savingConfig, setSavingConfig] = useState(false)
  const [showPeriodConfig, setShowPeriodConfig] = useState(false)

  const visibleDayOptions = useMemo(
    () => (showSaturday ? DAY_OPTIONS : DAY_OPTIONS.filter((d) => d.value !== 'saturday')),
    [showSaturday]
  )

  const handleSavePeriodConfig = async () => {
    setSavingConfig(true)
    try {
      await teacherControlApi.updateTeacherControlTimetableConfig({
        periods: periodTimes,
        breaks: periodBreaks,
        showSaturday,
      })
      localStorage.setItem('timetable_period_times:v1', JSON.stringify(periodTimes))
      toastSuccess('Timetable configuration saved for the school.')
    } catch (err) {
      toastError(err?.message || 'Failed to save timetable configuration.')
    } finally {
      setSavingConfig(false)
    }
  }

  const handleAddBreak = () => {
    setPeriodBreaks((prev) => [...prev, { afterPeriod: 3, label: 'Break', start: '10:15', end: '10:30' }])
  }

  const handleBreakChange = (idx, field, value) => {
    setPeriodBreaks((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: field === 'afterPeriod' ? Number(value) : value } : b)))
  }

  const handleRemoveBreak = (idx) => {
    setPeriodBreaks((prev) => prev.filter((_, i) => i !== idx))
  }

  const handlePeriodTimeChange = (periodNum, field, value) => {
    const updated = {
      ...periodTimes,
      [periodNum]: {
        ...periodTimes[periodNum],
        [field]: value
      }
    }
    setPeriodTimes(updated)
    localStorage.setItem('timetable_period_times:v1', JSON.stringify(updated))
  }

  const handleAddPeriod = () => {
    const nextPeriod = Object.keys(periodTimes).length + 1
    const lastPeriod = periodTimes[nextPeriod - 1]
    const defaultStart = lastPeriod ? lastPeriod.end : '08:00'
    const [h, m] = defaultStart.split(':')
    // Bug #9 fix: guard midnight rollover by capping total minutes within a day
    const totalMinutes = (parseInt(h, 10) * 60 + parseInt(m, 10) + 45) % (24 * 60)
    const endH = Math.floor(totalMinutes / 60)
    const endM = totalMinutes % 60
    const defaultEnd = `${endH.toString().padStart(2, '0')}:${endM.toString().padStart(2, '0')}`

    const updated = {
      ...periodTimes,
      [nextPeriod]: { start: defaultStart, end: defaultEnd }
    }
    setPeriodTimes(updated)
    localStorage.setItem('timetable_period_times:v1', JSON.stringify(updated))
  }

  const handleDeleteLastPeriod = () => {
    const keys = Object.keys(periodTimes).map(Number).sort((a, b) => a - b)
    if (keys.length <= 1) return // Keep at least 1 period
    const lastKey = keys[keys.length - 1]
    const updated = { ...periodTimes }
    delete updated[lastKey]
    setPeriodTimes(updated)
    localStorage.setItem('timetable_period_times:v1', JSON.stringify(updated))
  }

  const handlePeriodNumberChange = (num) => {
    const pTimes = periodTimes[num]
    setSlotForm((prev) => ({
      ...prev,
      period_number: num,
      start_time: pTimes ? pTimes.start : prev.start_time,
      end_time: pTimes ? pTimes.end : prev.end_time,
    }))
  }

  /* ── load ── */
  const fetchSnapshot = useCallback(async () => {
    const needAssignments = activeSection === 'assignments' || activeSection === 'timetable'
    const needTimetable   = activeSection === 'timetable'
    const needWorkflows   = activeSection === 'workflows'
    const needDirectory   = needAssignments || needWorkflows
    const skip = Promise.resolve({ skipped: true })

    const [
      overviewRes, assignmentsRes, subjectsCatRes, timetableRes, ttConfigRes, homeworkRes,
      leaveRes, leaveBalancesRes, wfNoticesRes, correctionsRes, studentCorrectionsRes, teachersRes, classesRes,
    ] = await Promise.allSettled([
      teacherControlApi.getTeacherControlOverview(),
      needAssignments ? teacherControlApi.getTeacherControlAssignments() : skip,
      activeSection === 'assignments' ? teacherControlApi.getTeacherControlSubjectsCatalog() : skip,
      needTimetable   ? teacherControlApi.getTeacherControlTimetable()   : skip,
      needTimetable   ? teacherControlApi.getTeacherControlTimetableConfig() : skip,
      needWorkflows   ? teacherControlApi.getTeacherControlHomework()    : skip,
      needWorkflows   ? teacherControlApi.getTeacherControlLeave()       : skip,
      needWorkflows   ? teacherControlApi.getTeacherControlLeaveBalances() : skip,
      needWorkflows   ? teacherControlApi.getTeacherControlNotices({ limit: 50 }) : skip,
      needWorkflows   ? teacherControlApi.getTeacherControlCorrections() : skip,
      needWorkflows   ? teacherControlApi.getStudentControlCorrections() : skip,
      needDirectory   ? teacherControlApi.getTeacherControlTeachers()    : skip,
      needDirectory   ? getClasses()                                     : skip,
    ])
    return {
      overviewRes, assignmentsRes, subjectsCatRes, timetableRes, ttConfigRes, homeworkRes,
      leaveRes, leaveBalancesRes, wfNoticesRes, correctionsRes, studentCorrectionsRes, teachersRes, classesRes,
    }
  }, [activeSection])

  const applySnapshot = useCallback(({
    overviewRes, assignmentsRes, subjectsCatRes, timetableRes, ttConfigRes, homeworkRes,
    leaveRes, leaveBalancesRes, wfNoticesRes, correctionsRes, studentCorrectionsRes, teachersRes, classesRes,
  }) => {
    const val = (r, path) => {
      if (r.status !== 'fulfilled' || r.value?.skipped) return undefined
      return path.split('.').reduce((o, k) => o?.[k], r.value)
    }
    if (overviewRes.status === 'fulfilled') {
      setSession(overviewRes.value?.data?.session || null)
      setOverview(overviewRes.value?.data?.counts  || {})
    } else { toastError('Failed to load overview.') }
    if (assignmentsRes.status === 'fulfilled' && !assignmentsRes.value?.skipped) setAssignments(val(assignmentsRes, 'data.assignments') || [])
    if (subjectsCatRes?.status === 'fulfilled' && !subjectsCatRes.value?.skipped) setSchoolSubjectsCatalog(val(subjectsCatRes, 'data.subjects') || [])
    if (timetableRes.status === 'fulfilled' && !timetableRes.value?.skipped)     setTimetable(val(timetableRes, 'data.timetable') || [])
    if (ttConfigRes?.status === 'fulfilled' && !ttConfigRes.value?.skipped) {
      const cfg = val(ttConfigRes, 'data.config')
      if (cfg?.periods && Object.keys(cfg.periods).length) {
        setPeriodTimes(cfg.periods)
        localStorage.setItem('timetable_period_times:v1', JSON.stringify(cfg.periods))
      }
      if (Array.isArray(cfg?.breaks)) setPeriodBreaks(cfg.breaks)
      if (typeof cfg?.showSaturday === 'boolean') setShowSaturday(cfg.showSaturday)
    }
    if (homeworkRes.status === 'fulfilled' && !homeworkRes.value?.skipped)       setHomework(val(homeworkRes, 'data.homework') || [])
    if (leaveRes.status === 'fulfilled' && !leaveRes.value?.skipped)             setLeaves(val(leaveRes, 'data.applications') || [])
    if (leaveBalancesRes?.status === 'fulfilled' && !leaveBalancesRes.value?.skipped) {
      setLeaveBalances(val(leaveBalancesRes, 'data.balances') || [])
      setLeaveBalanceSessionId(val(leaveBalancesRes, 'data.session_id') || null)
    }
    if (wfNoticesRes?.status === 'fulfilled' && !wfNoticesRes.value?.skipped)   setWfNotices(val(wfNoticesRes, 'data.notices') || [])
    if (correctionsRes.status === 'fulfilled' && !correctionsRes.value?.skipped) setCorrections(val(correctionsRes, 'data.requests') || [])
    if (studentCorrectionsRes.status === 'fulfilled' && !studentCorrectionsRes.value?.skipped) setStudentCorrections(val(studentCorrectionsRes, 'data.requests') || [])
    if (teachersRes.status === 'fulfilled' && !teachersRes.value?.skipped)       setTeachers(val(teachersRes, 'data.teachers') || [])
    if (classesRes.status === 'fulfilled' && !classesRes.value?.skipped) {
      const classList = getClassList(classesRes.value)
      setClasses(classList)
      const preloadedSections = {}
      classList.forEach((cls) => {
        if (Array.isArray(cls.sections) && cls.sections.length) {
          preloadedSections[String(cls.id)] = cls.sections
        }
      })
      if (Object.keys(preloadedSections).length) {
        setSectionsByClass((prev) => ({ ...preloadedSections, ...prev }))
      }
    }
  }, [toastError])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const snap = await fetchSnapshot()
      applySnapshot(snap)
    } finally {
      setLoading(false)
    }
  }, [fetchSnapshot, applySnapshot])

  useEffect(() => {
    let active = true
    fetchSnapshot()
      .then((snap) => { if (active) applySnapshot(snap) })
      .catch(() => { if (active) toastError('Failed to load teacher control data.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [fetchSnapshot, applySnapshot, toastError])

  /* ── lazy load sections/subjects ── */
  const ensureClassMeta = async (classId) => {
    if (!classId) return
    if (!sectionsByClass[classId]) {
      const r = await getSections(classId)
      setSectionsByClass((p) => ({ ...p, [classId]: Array.isArray(r?.data) ? r.data : (r?.data?.sections || []) }))
    }
    if (!subjectsByClass[classId]) {
      const r = await getSubjects(classId)
      setSubjectsByClass((p) => ({ ...p, [classId]: Array.isArray(r?.data) ? r.data : (r?.data?.subjects || []) }))
    }
  }

  /* ── derived options ── */
  const classOptions   = useMemo(() => classes.map((r) => ({
    value: String(r.id),
    label: r.stream ? `${r.name} (${r.stream.charAt(0).toUpperCase() + r.stream.slice(1)})` : r.name
  })), [classes])

  const aClassOptionsFiltered = useMemo(() => {
    let list = classes
    if (aFilterStream) list = list.filter((c) => c.stream === aFilterStream)
    return list.map((r) => ({
      value: String(r.id),
      label: r.stream ? `${r.name} (${r.stream.charAt(0).toUpperCase() + r.stream.slice(1)})` : r.name
    }))
  }, [classes, aFilterStream])

  const ttClassOptionsFiltered = useMemo(() => {
    let list = classes
    if (ttFilterStream) list = list.filter((c) => c.stream === ttFilterStream)
    return list.map((r) => ({
      value: String(r.id),
      label: r.stream ? `${r.name} (${r.stream.charAt(0).toUpperCase() + r.stream.slice(1)})` : r.name
    }))
  }, [classes, ttFilterStream])

  const teacherOptions = useMemo(() => teachers.map((r) => ({ value: String(r.id), label: r.name })), [teachers])

  const slotTeacherOptions = useMemo(() => {
    const pNum = Number(slotForm.period_number)
    return teachers.map((r) => {
      const busySlot = timetable.find(
        (s) => s.is_active && Number(s.id) !== Number(slotForm.id) &&
          String(s.teacher_id) === String(r.id) &&
          s.day_of_week === slotForm.day_of_week &&
          Number(s.period_number) === pNum
      )
      return {
        value: String(r.id),
        label: busySlot ? `${r.name} (Busy: ${busySlot.class_name} ${busySlot.section_name})` : r.name,
      }
    })
  }, [teachers, timetable, slotForm.day_of_week, slotForm.period_number, slotForm.id])

  const getAvailablePeriodsFor = useCallback(({ teacher_id, class_id, section_id, day_of_week, id }) => {
    const allPeriods = Object.keys(periodTimes).map(Number).sort((a, b) => a - b)
    if (!day_of_week) return allPeriods
    return allPeriods.filter((p) => {
      const conflicts = timetable.some((s) => {
        if (!s.is_active || Number(s.id) === Number(id)) return false
        if (s.day_of_week !== day_of_week || Number(s.period_number) !== p) return false
        const sameTeacher = teacher_id && String(s.teacher_id) === String(teacher_id)
        const sameSection = class_id && section_id && String(s.class_id) === String(class_id) && String(s.section_id) === String(section_id)
        return Boolean(sameTeacher || sameSection)
      })
      return !conflicts
    })
  }, [periodTimes, timetable])

  const availablePeriodOptions = useMemo(() => {
    const free = getAvailablePeriodsFor(slotForm)
    return free.map((p) => ({
      value: String(p),
      label: `Period ${p} (${formatPeriodTimeRange(periodTimes[p])})`,
    }))
  }, [getAvailablePeriodsFor, slotForm, periodTimes])

  const updateSlotFormSmart = (patch) => {
    setSlotForm((prev) => {
      const next = { ...prev, ...patch }
      const free = getAvailablePeriodsFor(next)
      if (free.length && !free.includes(Number(next.period_number))) {
        const firstFree = free[0]
        const pCfg = periodTimes[firstFree]
        return {
          ...next,
          period_number: String(firstFree),
          start_time: pCfg ? pCfg.start : next.start_time,
          end_time: pCfg ? pCfg.end : next.end_time,
        }
      }
      return next
    })
  }

  const slotFormConflicts = useMemo(() => {
    if (!showSlotForm) return []
    const pNum = Number(slotForm.period_number)
    const warnings = []
    const activePeerSlots = timetable.filter(
      (s) => s.is_active && Number(s.id) !== Number(slotForm.id) &&
        s.day_of_week === slotForm.day_of_week &&
        Number(s.period_number) === pNum
    )
    if (slotForm.teacher_id) {
      const tHit = activePeerSlots.find((s) => String(s.teacher_id) === String(slotForm.teacher_id))
      if (tHit) warnings.push(`${tHit.teacher_name} is already booked (${tHit.class_name} ${tHit.section_name} · ${tHit.subject_name}).`)
    }
    if (slotForm.class_id && slotForm.section_id) {
      const cHit = activePeerSlots.find(
        (s) => String(s.class_id) === String(slotForm.class_id) && String(s.section_id) === String(slotForm.section_id)
      )
      if (cHit) warnings.push(`Class section already has ${cHit.subject_name} (${cHit.teacher_name}) in this period.`)
    }
    const rm = slotForm.room_number?.trim().toLowerCase()
    if (rm) {
      const rHit = activePeerSlots.find((s) => (s.room_number || '').trim().toLowerCase() === rm)
      if (rHit) warnings.push(`Room ${rHit.room_number} is already booked by ${rHit.class_name} ${rHit.section_name}.`)
    }
    return warnings
  }, [showSlotForm, timetable, slotForm.teacher_id, slotForm.class_id, slotForm.section_id, slotForm.day_of_week, slotForm.period_number, slotForm.room_number, slotForm.id])

  const teacherWorkload = useMemo(() => {
    const map = new Map()
    teachers.forEach((t) => {
      map.set(String(t.id), {
        teacher_id: t.id,
        name: t.name,
        employee_id: t.employee_id,
        periods: 0,
        classes: new Set(),
        subjects: new Set(),
      })
    })
    timetable.filter((s) => s.is_active).forEach((s) => {
      const key = String(s.teacher_id)
      if (!map.has(key)) {
        map.set(key, { teacher_id: s.teacher_id, name: s.teacher_name, periods: 0, classes: new Set(), subjects: new Set() })
      }
      const entry = map.get(key)
      entry.periods += 1
      entry.classes.add(`${s.class_name}${s.section_name ? ` ${s.section_name}` : ''}`)
      if (s.subject_name) entry.subjects.add(s.subject_name)
    })
    return Array.from(map.values())
      .map((item) => ({ ...item, classesCount: item.classes.size, subjectList: Array.from(item.subjects) }))
      .sort((a, b) => b.periods - a.periods || a.name.localeCompare(b.name))
  }, [teachers, timetable])

  const aSection = useMemo(() => (sectionsByClass[assignmentForm.class_id] || []).map((r) => ({ value: String(r.id), label: r.name })), [sectionsByClass, assignmentForm.class_id])

  const slotSectionOpts  = useMemo(() => (sectionsByClass[slotForm.class_id] || []).map((r) => ({ value: String(r.id), label: r.name })), [sectionsByClass, slotForm.class_id])
  // Bug #6 fix: deduplicate by subject_id — same subject assigned across multiple sections
  // would otherwise produce duplicate options in the slot form dropdown
  const slotSubjectOpts = useMemo(() => {
    const seen = new Set()
    return assignments
      .filter((a) =>
        !a.is_class_teacher && a.is_active &&
        (!slotForm.teacher_id || String(a.teacher_id) === String(slotForm.teacher_id)) &&
        (!slotForm.class_id   || String(a.class_id)   === String(slotForm.class_id))   &&
        (!slotForm.section_id || String(a.section_id) === String(slotForm.section_id))
      )
      .reduce((acc, a) => {
        const key = String(a.subject_id)
        if (!seen.has(key)) { seen.add(key); acc.push({ value: key, label: a.subject_name }) }
        return acc
      }, [])
  }, [assignments, slotForm])

  /* ── assignment groups ── */
  const assignmentsByClass = useMemo(() => {
    const groups = new Map()
    const classOrderMap = new Map()
    classes.forEach((cls) => {
      classOrderMap.set(String(cls.id), {
        order: Number(cls.order_number ?? 999),
        subjectCount: Number(cls.subject_count ?? 0),
      })
      if (Array.isArray(cls.sections)) {
        cls.sections.forEach((sec) => {
          if (sec.is_active === false) return
          const key = `${cls.id}:${sec.id}`
          groups.set(key, {
            key,
            class_id: cls.id,
            section_id: sec.id,
            class_name: cls.name,
            class_order: Number(cls.order_number ?? 999),
            class_subject_count: Number(cls.subject_count ?? 0),
            class_stream: cls.stream,
            section_name: sec.name,
            session_name: session?.name || '',
            classTeacher: null,
            subjectTeachers: [],
            inactiveCount: 0,
          })
        })
      }
    })
    assignments.forEach((item) => {
      const key = `${item.class_id}:${item.section_id}`
      const clsMeta = classOrderMap.get(String(item.class_id))
      if (!groups.has(key)) groups.set(key, {
        key,
        class_id: item.class_id,
        section_id: item.section_id,
        class_name: item.class_name,
        class_order: Number(item.class_order ?? clsMeta?.order ?? 999),
        class_subject_count: Number(clsMeta?.subjectCount ?? 0),
        class_stream: item.class_stream,
        section_name: item.section_name,
        session_name: item.session_name,
        classTeacher: null,
        subjectTeachers: [],
        inactiveCount: 0,
      })
      const g = groups.get(key)
      if (item.is_class_teacher) {
        if (!g.classTeacher || (!g.classTeacher.is_active && item.is_active)) {
          g.classTeacher = item
        }
      } else {
        g.subjectTeachers.push(item)
        if (!item.is_active) g.inactiveCount++
      }
    })
    return Array.from(groups.values())
      .map((g) => ({ ...g, subjectTeachers: g.subjectTeachers.sort((a, b) => (a.subject_name || '').localeCompare(b.subject_name || '')) }))
      .sort((a, b) => (a.class_order - b.class_order) || (a.class_name || '').localeCompare(b.class_name || '') || (a.section_name || '').localeCompare(b.section_name || ''))
  }, [classes, assignments, session])

  const filteredGroups = useMemo(() => {
    const q = aSearch.trim().toLowerCase()
    return assignmentsByClass
      .map((g) => {
        if (!aFilterTeacher && aCoverageFilter !== 'active_only') return g
        const matchCT = g.classTeacher &&
          (!aFilterTeacher || String(g.classTeacher.teacher_id) === aFilterTeacher) &&
          (aCoverageFilter !== 'active_only' || g.classTeacher.is_active)
        const matchingSubjects = g.subjectTeachers.filter((s) =>
          (!aFilterTeacher || String(s.teacher_id) === aFilterTeacher) &&
          (aCoverageFilter !== 'active_only' || s.is_active)
        )
        return {
          ...g,
          classTeacher: matchCT ? g.classTeacher : null,
          subjectTeachers: matchingSubjects,
          inactiveCount: matchingSubjects.filter((s) => !s.is_active).length,
        }
      })
      .filter((g) => {
        if (aFilterClass   && String(g.class_id)   !== aFilterClass)   return false
        if (aFilterSection && String(g.section_id) !== aFilterSection) return false
        if (aFilterStream  && g.class_stream       !== aFilterStream)  return false
        if (aFilterTeacher && !g.classTeacher && !g.subjectTeachers.length) return false
        if (aCoverageFilter === 'missing_ct' && g.classTeacher && g.classTeacher.is_active) return false
        if (aCoverageFilter === 'has_inactive' && g.inactiveCount === 0 && (!g.classTeacher || g.classTeacher.is_active)) return false
        if (aCoverageFilter === 'active_only' && !g.classTeacher && !g.subjectTeachers.length) return false
        if (!q) return true
        const haystack = [
          g.class_name,
          g.section_name,
          g.class_stream,
          g.classTeacher?.teacher_name,
          g.classTeacher?.employee_id,
          ...g.subjectTeachers.flatMap((s) => [s.teacher_name, s.subject_name, s.employee_id]),
        ].filter(Boolean).join(' ').toLowerCase()
        return haystack.includes(q)
      })
  }, [assignmentsByClass, aFilterClass, aFilterSection, aFilterStream, aFilterTeacher, aCoverageFilter, aSearch])

  const assignmentStats = useMemo(() => {
    const activeCT = assignmentsByClass.filter((g) => g.classTeacher?.is_active).length
    const missingCT = assignmentsByClass.length - activeCT
    const totalSub = assignmentsByClass.reduce((acc, g) => acc + g.subjectTeachers.length, 0)
    const activeSub = assignmentsByClass.reduce((acc, g) => acc + g.subjectTeachers.filter((s) => s.is_active).length, 0)
    const hasInactiveSections = assignmentsByClass.filter(
      (g) => g.inactiveCount > 0 || (g.classTeacher && !g.classTeacher.is_active)
    ).length
    return {
      totalSections: assignmentsByClass.length,
      activeCT,
      missingCT,
      totalSub,
      activeSub,
      hasInactiveSections,
    }
  }, [assignmentsByClass])

  const assignmentsByTeacher = useMemo(() => {
    const q = aSearch.trim().toLowerCase()
    const map = new Map()
    teachers.forEach((t) => {
      map.set(String(t.id), {
        teacher_id: t.id,
        teacher_name: t.name,
        employee_id: t.employee_id,
        is_online: false,
        classTeachers: [],
        subjects: [],
      })
    })
    assignments.forEach((a) => {
      if (aFilterClass   && String(a.class_id)   !== aFilterClass)   return
      if (aFilterSection && String(a.section_id) !== aFilterSection) return
      if (aFilterStream  && a.class_stream       !== aFilterStream)  return
      if (aCoverageFilter === 'active_only' && !a.is_active)         return
      if (aCoverageFilter === 'has_inactive' && a.is_active)         return
      const key = String(a.teacher_id)
      if (!map.has(key)) {
        map.set(key, {
          teacher_id: a.teacher_id,
          teacher_name: a.teacher_name,
          employee_id: a.employee_id,
          is_online: Boolean(a.is_online),
          classTeachers: [],
          subjects: [],
        })
      }
      const entry = map.get(key)
      if (a.is_online) entry.is_online = true
      if (a.is_class_teacher) entry.classTeachers.push(a)
      else entry.subjects.push(a)
    })
    return Array.from(map.values())
      .filter((t) => {
        if (aFilterTeacher && String(t.teacher_id) !== aFilterTeacher) return false
        if ((aFilterClass || aFilterSection || aFilterStream || aCoverageFilter === 'has_inactive' || aCoverageFilter === 'active_only') && !t.classTeachers.length && !t.subjects.length) {
          return false
        }
        if (!q) return true
        const hay = [
          t.teacher_name,
          t.employee_id,
          ...t.classTeachers.map((c) => `${c.class_name} ${c.section_name}`),
          ...t.subjects.map((s) => `${s.subject_name} ${s.class_name} ${s.section_name}`),
        ].filter(Boolean).join(' ').toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => (b.classTeachers.length + b.subjects.length) - (a.classTeachers.length + a.subjects.length) || a.teacher_name.localeCompare(b.teacher_name))
  }, [teachers, assignments, aFilterClass, aFilterSection, aFilterStream, aFilterTeacher, aCoverageFilter, aSearch])

  const assignmentSubjectOptions = useMemo(() => {
    const takenActiveIds = new Set(
      assignments
        .filter((a) =>
          !a.is_class_teacher && a.is_active &&
          Number(a.id) !== Number(assignmentForm.id) &&
          String(a.class_id) === String(assignmentForm.class_id) &&
          String(a.section_id) === String(assignmentForm.section_id)
        )
        .map((a) => String(a.subject_id))
    )
    return (subjectsByClass[assignmentForm.class_id] || []).map((r) => ({
      value: String(r.id),
      label: takenActiveIds.has(String(r.id)) ? `${r.name} (Assigned)` : r.name,
    }))
  }, [subjectsByClass, assignments, assignmentForm.class_id, assignmentForm.section_id, assignmentForm.id])

  const assignmentFormWarning = useMemo(() => {
    if (!showAssignForm || !assignmentForm.class_id || !assignmentForm.section_id) return ''
    if (assignmentForm.is_class_teacher) {
      const existingCT = assignments.find(
        (a) => a.is_class_teacher && a.is_active &&
          Number(a.id) !== Number(assignmentForm.id) &&
          String(a.class_id) === String(assignmentForm.class_id) &&
          String(a.section_id) === String(assignmentForm.section_id)
      )
      if (existingCT) return `${existingCT.teacher_name} is already active Class Teacher for this section.`
    } else if (assignmentForm.subject_id && assignmentForm.teacher_id) {
      const dupSub = assignments.find(
        (a) => !a.is_class_teacher && a.is_active &&
          Number(a.id) !== Number(assignmentForm.id) &&
          String(a.teacher_id) === String(assignmentForm.teacher_id) &&
          String(a.class_id) === String(assignmentForm.class_id) &&
          String(a.section_id) === String(assignmentForm.section_id) &&
          String(a.subject_id) === String(assignmentForm.subject_id)
      )
      if (dupSub) return `${dupSub.teacher_name} is already assigned to this subject in this section.`
    }
    return ''
  }, [showAssignForm, assignments, assignmentForm])

  const uniqueSubjectNameOptions = useMemo(() => {
    const seen = new Map()
    schoolSubjectsCatalog.forEach((s) => {
      const clean = String(s.name || '').trim()
      const key = clean.toLowerCase()
      if (clean && !seen.has(key)) seen.set(key, clean)
    })
    return Array.from(seen.values())
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name }))
  }, [schoolSubjectsCatalog])

  const multiClassSectionChoices = useMemo(() => {
    const subKey = String(assignmentForm.subject_name || '').trim().toLowerCase()
    if (!subKey) return []
    const eligibleClassIds = new Set(
      schoolSubjectsCatalog
        .filter((s) => String(s.name || '').trim().toLowerCase() === subKey)
        .map((s) => String(s.class_id))
    )
    const list = []
    classes
      .filter((c) => c.is_active !== false && eligibleClassIds.has(String(c.id)))
      .slice()
      .sort((a, b) => Number(a.order_number ?? 999) - Number(b.order_number ?? 999))
      .forEach((c) => {
        (c.sections || []).forEach((sec) => {
          if (sec.is_active === false) return
          const alreadyAssigned = Boolean(
            assignmentForm.teacher_id &&
            assignments.some(
              (a) => a.is_active && !a.is_class_teacher &&
                String(a.teacher_id) === String(assignmentForm.teacher_id) &&
                String(a.class_id) === String(c.id) &&
                String(a.section_id) === String(sec.id) &&
                String(a.subject_name || '').trim().toLowerCase() === subKey
            )
          )
          list.push({
            key: `${c.id}:${sec.id}`,
            class_id: String(c.id),
            section_id: String(sec.id),
            label: `${c.name}${c.stream ? ` (${c.stream.charAt(0).toUpperCase()})` : ''} — ${sec.name}`,
            alreadyAssigned,
          })
        })
      })
    return list
  }, [schoolSubjectsCatalog, classes, assignments, assignmentForm.subject_name, assignmentForm.teacher_id])

  const quickAssignFor = ({ class_id = '', section_id = '', teacher_id = '', is_class_teacher = false } = {}) => {
    if (class_id) ensureClassMeta(String(class_id)).catch(() => {})
    setAssignmentForm({
      id: null,
      teacher_id: teacher_id ? String(teacher_id) : (aFilterTeacher || ''),
      class_id: class_id ? String(class_id) : (aFilterClass || ''),
      section_id: section_id ? String(section_id) : (aFilterSection || ''),
      subject_id: '',
      subject_ids: [],
      subject_name: '',
      targets: [],
      assign_mode: 'single',
      is_class_teacher: Boolean(is_class_teacher),
    })
    setShowAssignForm(true)
  }

  const handleCopySection = async (e) => {
    e.preventDefault()
    if (!copySectionForm.source_section_id || !copySectionForm.target_section_id) {
      return toastError('Select both source and target sections.')
    }
    setCopyingSection(true)
    try {
      const res = await teacherControlApi.copyTeacherControlSectionAssignments({
        source_section_id: Number(copySectionForm.source_section_id),
        target_section_id: Number(copySectionForm.target_section_id),
        include_class_teacher: copySectionForm.include_class_teacher,
      })
      toastSuccess(res?.data?.message || 'Section assignments copied.')
      setShowCopySection(false)
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to copy section assignments.')
    } finally {
      setCopyingSection(false)
    }
  }

  /* ── timetable grid ── */
  const filteredSlots = useMemo(() => {
    const q = ttSearch.trim().toLowerCase()
    return timetable.filter((s) => {
      if (ttFilterClass   && String(s.class_id)   !== ttFilterClass)   return false
      if (ttFilterSection && String(s.section_id) !== ttFilterSection) return false
      if (ttFilterTeacher && String(s.teacher_id) !== ttFilterTeacher) return false
      if (ttFilterStream  && s.class_stream       !== ttFilterStream)  return false
      if (ttFilterDay     && s.day_of_week        !== ttFilterDay)     return false
      if (ttActiveOnly    && !s.is_active)                             return false
      if (!q) return true
      return [s.subject_name, s.teacher_name, s.class_name, s.section_name, s.room_number, s.day_of_week]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [timetable, ttFilterClass, ttFilterSection, ttFilterTeacher, ttFilterStream, ttFilterDay, ttSearch, ttActiveOnly])

  const timetableStats = useMemo(() => {
    const activeSlots = filteredSlots.filter((s) => s.is_active).length
    const teacherIds = new Set(filteredSlots.map((s) => s.teacher_id).filter(Boolean))
    const classKeys = new Set(filteredSlots.map((s) => `${s.class_id}:${s.section_id}`))
    return {
      totalSlots: filteredSlots.length,
      activeSlots,
      pausedSlots: filteredSlots.length - activeSlots,
      teacherCount: teacherIds.size,
      classCount: classKeys.size,
    }
  }, [filteredSlots])

  const quickAddSlot = (day, period) => {
    const pTimes = periodTimes[period]
    if (ttFilterClass) ensureClassMeta(ttFilterClass).catch(() => {})
    setSlotForm({
      id: null,
      teacher_id: ttFilterTeacher || '',
      class_id: ttFilterClass || '',
      section_id: ttFilterSection || '',
      subject_id: '',
      day_of_week: day || 'monday',
      period_number: String(period || 1),
      start_time: pTimes ? pTimes.start : '08:00',
      end_time: pTimes ? pTimes.end : '08:45',
      room_number: '',
    })
    setCustomSlotTime(false)
    setShowPeriodConfig(false)
    setShowSlotForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /* grid: day × period matrix */
  const ttMatrix = useMemo(() => {
    const matrix = {}
    filteredSlots.forEach((s) => {
      const day = s.day_of_week
      const p   = s.period_number
      if (!matrix[day]) matrix[day] = {}
      if (!matrix[day][p]) matrix[day][p] = []
      matrix[day][p].push(s)
    })
    return matrix
  }, [filteredSlots])

  /* ── actions ── */
  const handleExportAssignments = async () => {
    setExportingAssignments(true)
    try {
      const settingsRes = await getSettings()
      const schoolData = {
        name: settingsRes.data?.school_name,
        email: settingsRes.data?.school_email,
        phone: settingsRes.data?.school_phone,
        address: settingsRes.data?.school_address,
        logo_url: settingsRes.data?.logo_url,
      }

      const blob = await pdf(
        <TeacherAssignmentListPDF
          mode={aViewMode}
          groups={filteredGroups}
          teacherGroups={assignmentsByTeacher}
          school={schoolData}
          session={session}
        />
      ).toBlob()

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Teacher_Assignments_${new Date().toISOString().slice(0, 10)}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      toastSuccess('Assignments PDF downloaded.')
    } catch {
      toastError('Failed to export PDF.')
    } finally {
      setExportingAssignments(false)
    }
  }

  const handleExportTimetable = async () => {
    setExportingTimetable(true)
    try {
      const settingsRes = await getSettings()
      const schoolData = {
        name: settingsRes.data?.school_name,
        email: settingsRes.data?.school_email,
        phone: settingsRes.data?.school_phone,
        address: settingsRes.data?.school_address,
        logo_url: settingsRes.data?.logo_url,
      }

      const activeClass = classes.find((c) => String(c.id) === ttFilterClass)
      const activeTeacher = teachers.find((t) => String(t.id) === ttFilterTeacher)

      const filterClassName = activeClass
        ? `${activeClass.name}${activeClass.stream ? ` (${activeClass.stream.toUpperCase()})` : ''} - ${ttFilterSection ? (sectionsByClass[ttFilterClass]?.find(s => String(s.id) === ttFilterSection)?.name || 'All Sections') : 'All Sections'}`
        : ''
      const filterTeacherName = activeTeacher ? activeTeacher.name : ''

      // If both are unfiltered, export all classes/sections
      const isAllClasses = !ttFilterClass && !ttFilterTeacher

      let pdfDoc
      if (isAllClasses) {
        // Collect matching sections (filtered by stream if active, skipping empty sections when slots exist)
        const activeSlots = timetable.filter((s) => !ttActiveOnly || s.is_active)
        const allTargets = []
        classes
          .filter((c) => !ttFilterStream || c.stream === ttFilterStream)
          .forEach((c) => {
            if (Array.isArray(c.sections)) {
              c.sections.forEach((s) => {
                allTargets.push({
                  class_id: c.id,
                  section_id: s.id,
                  class_name: c.name,
                  section_name: s.name,
                  class_stream: c.stream,
                })
              })
            }
          })
        const nonEmptyTargets = allTargets.filter((sec) =>
          activeSlots.some((sl) => String(sl.class_id) === String(sec.class_id) && String(sl.section_id) === String(sec.section_id))
        )
        const classSectionTargets = nonEmptyTargets.length ? nonEmptyTargets : allTargets

        pdfDoc = (
          <TimetablePDF
            mode="all_classes"
            slots={activeSlots}
            periodTimes={periodTimes}
            breaks={periodBreaks}
            showSaturday={showSaturday}
            school={schoolData}
            session={session}
            sections={classSectionTargets}
          />
        )
      } else {
        pdfDoc = (
          <TimetablePDF
            slots={filteredSlots}
            periodTimes={periodTimes}
            breaks={periodBreaks}
            showSaturday={showSaturday}
            school={schoolData}
            session={session}
            filterClassName={filterClassName}
            filterTeacherName={filterTeacherName}
          />
        )
      }

      const blob = await pdf(pdfDoc).toBlob()

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = isAllClasses
        ? `All_Classes_Weekly_Timetable_${new Date().toISOString().slice(0, 10)}.pdf`
        : `Weekly_Timetable_${new Date().toISOString().slice(0, 10)}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      toastSuccess('Timetable PDF downloaded.')
    } catch {
      toastError('Failed to export PDF.')
    } finally {
      setExportingTimetable(false)
    }
  }


  const handleAssignmentSave = async (e) => {
    e.preventDefault();

    if (!assignmentForm.teacher_id) return toastError('Please select a teacher.')

    if (!assignmentForm.id && !assignmentForm.is_class_teacher && assignmentForm.assign_mode === 'multi_class') {
      if (!assignmentForm.subject_name) return toastError('Please select a subject.')
      if (!assignmentForm.targets?.length) return toastError('Select at least one class section.')
      setSaving(true)
      try {
        const res = await teacherControlApi.createTeacherControlCrossClassAssignments({
          teacher_id: Number(assignmentForm.teacher_id),
          subject_name: assignmentForm.subject_name,
          targets: assignmentForm.targets.map((t) => ({ class_id: Number(t.class_id), section_id: Number(t.section_id) })),
        })
        toastSuccess(res?.data?.message || 'Assignments created across selected classes.')
        setAssignmentForm({ id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '', subject_ids: [], subject_name: '', targets: [], is_class_teacher: false, assign_mode: 'single' })
        setShowAssignForm(false)
        await load()
      } catch (err) { toastError(err?.message || 'Unable to save.') }
      finally { setSaving(false) }
      return
    }

    // Client-side validation for single-section mode
    if (!assignmentForm.class_id)   return toastError('Please select a class.')
    if (!assignmentForm.section_id) return toastError('Please select a section.')
    const chosenSubjectIds = assignmentForm.subject_ids?.length
      ? assignmentForm.subject_ids.map(Number).filter(Boolean)
      : (assignmentForm.subject_id ? [Number(assignmentForm.subject_id)] : [])
    if (!assignmentForm.is_class_teacher && !chosenSubjectIds.length) {
      return toastError('At least one subject must be selected for subject teacher assignments.')
    }

    setSaving(true)
    try {
      if (assignmentForm.id) {
        const data = {
          teacher_id: Number(assignmentForm.teacher_id),
          class_id:   Number(assignmentForm.class_id),
          section_id: Number(assignmentForm.section_id),
          subject_id: assignmentForm.is_class_teacher ? null : chosenSubjectIds[0],
          is_class_teacher: assignmentForm.is_class_teacher,
        }
        await teacherControlApi.updateTeacherControlAssignment(assignmentForm.id, data)
        toastSuccess('Assignment updated.')
      } else {
        const data = {
          teacher_id: Number(assignmentForm.teacher_id),
          class_id:   Number(assignmentForm.class_id),
          section_id: Number(assignmentForm.section_id),
          subject_id: assignmentForm.is_class_teacher ? null : chosenSubjectIds[0],
          subject_ids: assignmentForm.is_class_teacher ? [] : chosenSubjectIds,
          is_class_teacher: assignmentForm.is_class_teacher,
        }
        const res = await teacherControlApi.createTeacherControlAssignment(data)
        toastSuccess(res?.data?.message || 'Assignment created.')
      }
      setAssignmentForm({ id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '', subject_ids: [], subject_name: '', targets: [], is_class_teacher: false, assign_mode: 'single' })
      setShowAssignForm(false)
      await load()
    } catch (err) { toastError(err?.message || 'Unable to save.') }
    finally { setSaving(false) }
  }

  const editAssignment = (item) => {
    ensureClassMeta(String(item.class_id)).catch(() => {})
    setAssignmentForm({
      id: item.id,
      teacher_id: String(item.teacher_id),
      class_id: String(item.class_id),
      section_id: String(item.section_id),
      subject_id: item.subject_id ? String(item.subject_id) : '',
      subject_ids: [],
      subject_name: '',
      targets: [],
      assign_mode: 'single',
      is_class_teacher: item.is_class_teacher,
    })
    setShowAssignForm(true)
  }

  const deleteAssignment = async (id) => {
    if (!window.confirm('Are you sure you want to delete this assignment?')) return
    setSaving(true)
    try {
      await teacherControlApi.deleteTeacherControlAssignment(id)
      toastSuccess('Assignment deleted.')
      await load()
    } catch (err) { toastError(err?.message || 'Failed to delete.') }
    finally { setSaving(false) }
  }

  const toggleAssignment = async (item) => {
    setSaving(true)
    try {
      await teacherControlApi.updateTeacherControlAssignment(item.id, { is_active: !item.is_active })
      toastSuccess('Updated.')
      await load()
    } catch (err) { toastError(err?.message || 'Failed.') }
    finally { setSaving(false) }
  }

  const handleSlotSave = async (e) => {
    e.preventDefault()
    if (!slotForm.teacher_id) return toastError('Please select a teacher.')
    if (!slotForm.class_id)   return toastError('Please select a class.')
    if (!slotForm.section_id) return toastError('Please select a section.')
    if (!slotForm.subject_id) return toastError('Please select an assigned subject.')

    const configuredPeriod = periodTimes[slotForm.period_number]
    const resolvedStart = customSlotTime ? slotForm.start_time : (configuredPeriod?.start || slotForm.start_time)
    const resolvedEnd   = customSlotTime ? slotForm.end_time   : (configuredPeriod?.end   || slotForm.end_time)
    if (!resolvedStart || !resolvedEnd || resolvedEnd <= resolvedStart) {
      return toastError('End time must be after start time.')
    }
    setSaving(true)
    try {
      const payload = {
        teacher_id:    Number(slotForm.teacher_id),
        class_id:      Number(slotForm.class_id),
        section_id:    Number(slotForm.section_id),
        subject_id:    Number(slotForm.subject_id),
        day_of_week:   slotForm.day_of_week,
        period_number: Number(slotForm.period_number),
        start_time:    resolvedStart,
        end_time:      resolvedEnd,
        room_number:   slotForm.room_number || null,
      }
      if (slotForm.id) {
        await teacherControlApi.updateTeacherControlTimetableSlot(slotForm.id, payload)
        toastSuccess('Slot updated.')
      } else {
        await teacherControlApi.createTeacherControlTimetableSlot(payload)
        toastSuccess('Slot created.')
      }
      const p1 = periodTimes[1]
      setSlotForm({
        id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '',
        day_of_week: 'monday', period_number: '1',
        start_time: p1?.start || '08:00', end_time: p1?.end || '08:45', room_number: '',
      })
      setCustomSlotTime(false)
      setShowSlotForm(false)
      await load()
    } catch (err) { toastError(err?.message || 'Unable to save slot.') }
    finally { setSaving(false) }
  }

  const editSlot = (item) => {
    ensureClassMeta(String(item.class_id)).catch(() => {})
    const pCfg = periodTimes[item.period_number]
    const sTime = item.start_time.slice(0, 5)
    const eTime = item.end_time.slice(0, 5)
    setCustomSlotTime(Boolean(pCfg && (pCfg.start !== sTime || pCfg.end !== eTime)))
    setSlotForm({
      id: item.id,
      teacher_id: String(item.teacher_id),
      class_id: String(item.class_id),
      section_id: String(item.section_id),
      subject_id: String(item.subject_id),
      day_of_week: item.day_of_week,
      period_number: String(item.period_number),
      start_time: sTime,
      end_time: eTime,
      room_number: item.room_number || '',
    })
    setShowSlotForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const deleteSlot = async (id) => {
    if (!window.confirm('Are you sure you want to delete this timetable slot?')) return
    setSaving(true)
    try {
      await teacherControlApi.deleteTeacherControlTimetableSlot(id)
      toastSuccess('Timetable slot deleted.')
      await load()
    } catch (err) { toastError(err?.message || 'Failed to delete.') }
    finally { setSaving(false) }
  }

  const toggleSlot = async (item) => {
    setSaving(true)
    try {
      await teacherControlApi.updateTeacherControlTimetableSlot(item.id, { is_active: !item.is_active })
      toastSuccess('Updated.')
      await load()
    } catch (err) { toastError(err?.message || 'Failed.') }
    finally { setSaving(false) }
  }

  const handleSlotDrop = async (slot, targetDay, targetPeriod, isCopy = false) => {
    if (!isCopy && slot.day_of_week === targetDay && slot.period_number === Number(targetPeriod)) {
      return
    }

    const pTimes = periodTimes[targetPeriod]
    const start = pTimes ? pTimes.start : '08:00'
    const end = pTimes ? pTimes.end : '08:45'

    const payload = {
      teacher_id:    Number(slot.teacher_id),
      class_id:      Number(slot.class_id),
      section_id:    Number(slot.section_id),
      subject_id:    Number(slot.subject_id),
      day_of_week:   targetDay,
      period_number: Number(targetPeriod),
      start_time:    start,
      end_time:      end,
      room_number:   slot.room_number || null,
    }

    const previousTimetable = [...timetable]

    if (isCopy) {
      const tempId = Date.now()
      setTimetable((prev) => [
        ...prev,
        {
          ...slot,
          id: tempId,
          day_of_week: targetDay,
          period_number: Number(targetPeriod),
          start_time: start,
          end_time: end,
        }
      ])

      setSaving(true)
      try {
        await teacherControlApi.createTeacherControlTimetableSlot(payload)
        toastSuccess('Slot duplicated successfully.')
        await load()
      } catch (err) {
        toastError(err?.message || 'Failed to duplicate slot.')
        setTimetable(previousTimetable)
      } finally {
        setSaving(false)
      }
    } else {
      // Optimistic Update
      setTimetable((prev) =>
        prev.map((s) =>
          s.id === slot.id
            ? { ...s, day_of_week: targetDay, period_number: Number(targetPeriod), start_time: start, end_time: end }
            : s
        )
      )

      setSaving(true)
      try {
        await teacherControlApi.updateTeacherControlTimetableSlot(slot.id, payload)
        toastSuccess('Slot rescheduled successfully.')
        await load()
      } catch (err) {
        toastError(err?.message || 'Failed to reschedule slot.')
        setTimetable(previousTimetable)
      } finally {
        setSaving(false)
      }
    }
  }

  const handleSlotSwap = async (draggedSlot, targetSlot) => {
    if (!draggedSlot || !targetSlot || Number(draggedSlot.id) === Number(targetSlot.id)) return
    setSaving(true)
    try {
      const res = await teacherControlApi.swapTeacherControlTimetableSlots(draggedSlot.id, targetSlot.id)
      toastSuccess(res?.data?.message || 'Timetable slots swapped.')
      await load()
    } catch (err) {
      toastError(err?.message || 'Unable to swap slots.')
    } finally {
      setSaving(false)
    }
  }

  const handleCopyDay = async (e) => {
    e.preventDefault()
    if (!copyDayForm.target_days.length) {
      return toastError('Please select at least one target day.')
    }
    setCopyingDay(true)
    try {
      const res = await teacherControlApi.copyTeacherControlTimetableDay({
        source_day: copyDayForm.source_day,
        target_days: copyDayForm.target_days,
        class_id: ttFilterClass ? Number(ttFilterClass) : null,
        section_id: ttFilterSection ? Number(ttFilterSection) : null,
        teacher_id: ttFilterTeacher ? Number(ttFilterTeacher) : null,
      })
      toastSuccess(res?.data?.message || 'Timetable day copied.')
      setShowCopyDay(false)
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to copy timetable day.')
    } finally {
      setCopyingDay(false)
    }
  }

  const duplicateSlot = (item) => {
    ensureClassMeta(String(item.class_id)).catch(() => {})
    setCustomSlotTime(false)
    const dupBase = {
      id: null,
      teacher_id: String(item.teacher_id),
      class_id: String(item.class_id),
      section_id: String(item.section_id),
      subject_id: String(item.subject_id),
      day_of_week: item.day_of_week,
      period_number: String(item.period_number),
      room_number: item.room_number || '',
    }
    const freePeriods = getAvailablePeriodsFor(dupBase)
    const nextPeriod = freePeriods[0] || item.period_number
    const pCfg = periodTimes[nextPeriod]
    setSlotForm({
      ...dupBase,
      period_number: String(nextPeriod),
      start_time: pCfg ? pCfg.start : item.start_time.slice(0, 5),
      end_time: pCfg ? pCfg.end : item.end_time.slice(0, 5),
    })
    setShowSlotForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openProtectedAttachment = async (rawPath) => {
    if (!rawPath) return
    const filename = String(rawPath).split(/[\\/]/).pop()
    if (!filename) return
    try {
      const blob = await api.get(`/files/${encodeURIComponent(filename)}`, { responseType: 'blob' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (err) {
      toastError(err?.message || 'Unable to open attachment.')
    }
  }

  const openReviewModal = (kind, item, status) => {
    setReviewModal({ kind, item, status, note: '' })
  }

  const submitReviewModal = async (e) => {
    e.preventDefault()
    if (!reviewModal) return
    const { kind, item, status, note } = reviewModal
    const cleanNote = note.trim() || null
    setSaving(true)
    try {
      if (kind === 'leave') {
        await teacherControlApi.reviewTeacherControlLeave(item.id, { status, review_note: cleanNote })
        toastSuccess(`Leave ${status}.`)
        setSelectedLeave(null)
      } else if (kind === 'teacher_correction') {
        await teacherControlApi.reviewTeacherControlCorrection(item.id, { status, review_note: cleanNote })
        toastSuccess(`Teacher correction ${status}.`)
      } else {
        await teacherControlApi.reviewStudentControlCorrection(item.id, { status, admin_response: cleanNote })
        toastSuccess(`Student correction ${status}.`)
      }
      setReviewModal(null)
      await load()
    } catch (err) {
      toastError(err?.message || 'Unable to submit review.')
    } finally {
      setSaving(false)
    }
  }

  const revokeLeave = async (item) => {
    if (!window.confirm(`Revoke approved leave for ${item.teacher_name}? Remaining leave balance will be restored.`)) return
    setSaving(true)
    try {
      await teacherControlApi.revokeTeacherControlLeave(item.id)
      toastSuccess('Leave application revoked and balance restored.')
      setSelectedLeave(null)
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to revoke leave.')
    } finally {
      setSaving(false)
    }
  }

  const updateHomeworkStatus = async (item, status) => {
    setSaving(true)
    try {
      await teacherControlApi.updateTeacherControlHomework(item.id, { status })
      toastSuccess(`Homework marked as ${status}.`)
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to update homework.')
    } finally {
      setSaving(false)
    }
  }

  const openQuotaModal = (preset = {}) => {
    const teacherId = preset.teacher_id ? String(preset.teacher_id) : ''
    const leaveType = preset.leave_type || 'casual'
    const matchedTeacher = (leaveBalances || []).find((r) => String(r.teacher_id) === teacherId)
    const matchedBal = matchedTeacher?.balances?.find((b) => b.leave_type === leaveType)
    const used = Number(preset.used ?? matchedBal?.used ?? 0)
    const rem = preset.remaining ?? matchedBal?.remaining ?? 12
    const tot = preset.total_allowed ?? matchedBal?.total_allowed ?? (used + Number(rem))
    setQuotaEdit({
      isCreate: Boolean(preset.isCreate),
      apply_to_all: Boolean(preset.apply_to_all),
      teacher_id: teacherId,
      teacher_name: preset.teacher_name || matchedTeacher?.name || '',
      leave_type: leaveType,
      mode: preset.mode || 'remaining',
      remaining: rem,
      total_allowed: tot,
      used,
    })
  }

  const saveLeaveQuota = async (e) => {
    e.preventDefault()
    if (!quotaEdit) return
    const isRemainingMode = quotaEdit.mode === 'remaining'
    const inputVal = Number(isRemainingMode ? quotaEdit.remaining : quotaEdit.total_allowed)
    if (!Number.isFinite(inputVal) || inputVal < 0) {
      return toastError(`${isRemainingMode ? 'Remaining' : 'Total allowed'} days must be 0 or greater.`)
    }
    if (!quotaEdit.apply_to_all && !quotaEdit.teacher_id) {
      return toastError('Select a teacher or choose All Active Teachers.')
    }
    const targetSessionId = leaveBalanceSessionId || session?.id
    if (!targetSessionId) {
      return toastError('No active session found.')
    }
    setSaving(true)
    try {
      const payload = {
        leave_type: quotaEdit.leave_type,
        session_id: targetSessionId,
        ...(isRemainingMode ? { remaining: inputVal } : { total_allowed: inputVal }),
      }
      if (quotaEdit.isCreate || quotaEdit.apply_to_all) {
        const res = await teacherControlApi.createTeacherControlLeaveBalance({
          ...payload,
          apply_to_all: Boolean(quotaEdit.apply_to_all),
          teacher_id: quotaEdit.apply_to_all ? null : Number(quotaEdit.teacher_id),
        })
        toastSuccess(res?.message || 'Leave quota saved.')
      } else {
        await teacherControlApi.updateTeacherControlLeaveBalance(quotaEdit.teacher_id, payload)
        toastSuccess('Leave quota updated.')
      }
      setQuotaEdit(null)
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to save leave quota.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateNotice = async (e) => {
    e.preventDefault()
    if (!noticeForm.title.trim() || !noticeForm.content.trim()) {
      return toastError('Title and message content are required.')
    }
    setSaving(true)
    try {
      if (noticeForm.attachment) {
        const fd = new FormData()
        fd.append('title', noticeForm.title.trim())
        fd.append('content', noticeForm.content.trim())
        fd.append('category', noticeForm.category)
        fd.append('target_scope', noticeForm.target_scope)
        if (noticeForm.class_id) fd.append('class_id', noticeForm.class_id)
        if (noticeForm.section_id) fd.append('section_id', noticeForm.section_id)
        if (noticeForm.target_teacher_id) fd.append('target_teacher_id', noticeForm.target_teacher_id)
        if (noticeForm.expiry_date) fd.append('expiry_date', noticeForm.expiry_date)
        fd.append('attachment', noticeForm.attachment)
        await teacherControlApi.createTeacherControlNotice(fd)
      } else {
        await teacherControlApi.createTeacherControlNotice({
          title: noticeForm.title.trim(),
          content: noticeForm.content.trim(),
          category: noticeForm.category,
          target_scope: noticeForm.target_scope,
          class_id: noticeForm.class_id ? Number(noticeForm.class_id) : null,
          section_id: noticeForm.section_id ? Number(noticeForm.section_id) : null,
          target_teacher_id: noticeForm.target_teacher_id ? Number(noticeForm.target_teacher_id) : null,
          expiry_date: noticeForm.expiry_date || null,
        })
      }
      toastSuccess('Notice posted.')
      setShowNoticeModal(false)
      setNoticeForm({
        title: '', content: '', category: 'general', target_scope: 'teachers',
        target_teacher_id: '', class_id: '', section_id: '', expiry_date: '', attachment: null,
      })
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to post notice.')
    } finally {
      setSaving(false)
    }
  }

  const toggleNoticeActive = async (notice) => {
    setSaving(true)
    try {
      await teacherControlApi.updateTeacherControlNotice(notice.id, { is_active: !notice.is_active })
      toastSuccess(notice.is_active ? 'Notice paused.' : 'Notice activated.')
      await load()
    } catch (err) {
      toastError(err?.message || 'Failed to update notice.')
    } finally {
      setSaving(false)
    }
  }

  /* ── render ── */
  return (
    <div className="space-y-5 pb-20">

      {/* ── Page header ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {sectionMeta.title}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {sectionMeta.subtitle}
          </p>
        </div>
      </div>

      {/* ── Stats row ────────────────────────────────────────────────── */}
      {activeSection === 'assignments' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={School2} label="Class Sections" value={assignmentStats.totalSections} color="bg-sky-500" onClick={() => setACoverageFilter('all')} />
          <StatCard icon={UserRoundCheck} label="Active Class Teachers" value={assignmentStats.activeCT} color="bg-teal-600" onClick={() => setACoverageFilter(assignmentStats.missingCT > 0 ? 'missing_ct' : 'all')} />
          <StatCard icon={BookOpenText} label="Active Subjects" value={`${assignmentStats.activeSub}/${assignmentStats.totalSub}`} color="bg-indigo-500" onClick={() => setACoverageFilter('active_only')} />
          <StatCard icon={ShieldCheck} label="Total Teachers" value={overview.teachers} color="bg-violet-500" onClick={() => navigate(ROUTES.TEACHERS)} />
        </div>
      ) : activeSection === 'timetable' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={CalendarRange} label="Active Slots" value={timetableStats.activeSlots} color="bg-teal-600" />
          <StatCard icon={UserRoundCheck} label="Teachers Scheduled" value={timetableStats.teacherCount} color="bg-indigo-500" onClick={() => navigate(ROUTES.TEACHERS)} />
          <StatCard icon={School2} label="Classes Covered" value={timetableStats.classCount} color="bg-sky-500" onClick={() => navigate(ROUTES.ADMIN_TEACHER_ASSIGNMENTS)} />
          <StatCard icon={Clock} label="Periods Configured" value={Object.keys(periodTimes).length} color="bg-amber-500" onClick={() => { setShowPeriodConfig((p) => !p); setShowSlotForm(false) }} />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={AlertTriangle}
            label="Pending Approvals"
            value={(Number(overview.pending_leaves || 0) + Number(overview.pending_corrections || 0) + Number(overview.pending_student_corrections || 0))}
            color="bg-amber-500"
            onClick={() => { setWfTab('approvals'); setWfStatusFilter('pending') }}
          />
          <StatCard
            icon={CalendarRange}
            label="Pending Leaves"
            value={overview.pending_leaves}
            color="bg-violet-500"
            onClick={() => { setWfTab('approvals'); setWfStatusFilter('pending') }}
          />
          <StatCard
            icon={ShieldCheck}
            label="Pending Corrections"
            value={(Number(overview.pending_corrections || 0) + Number(overview.pending_student_corrections || 0))}
            color="bg-sky-500"
            onClick={() => { setWfTab('approvals'); setWfStatusFilter('pending') }}
          />
          <StatCard
            icon={BookOpenText}
            label="Active Homework"
            value={overview.active_homework}
            color="bg-teal-600"
            onClick={() => { setWfTab('approvals'); setWfHomeworkStatusFilter('active') }}
          />
        </div>
      )}

      {/* ════════════════════════════════════════
          SECTION: TEACHER ASSIGNMENT
      ════════════════════════════════════════ */}
      {activeSection === 'assignments' && (
        <div className="space-y-4">

          {/* toolbar card */}
          <div className="rounded-[24px] border p-4 space-y-3" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
            {/* Row 1: Search, Filters & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={aSearch}
                    onChange={(e) => setASearch(e.target.value)}
                    placeholder="Search teacher, class, subject…"
                    className="min-h-9 w-56 rounded-2xl border pl-8 pr-3 text-xs font-medium"
                    style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  />
                </div>
                <SmallSelect
                  value={aFilterStream}
                  onChange={(e) => {
                    const val = e.target.value
                    setAFilterStream(val)
                    if (val && aFilterClass) {
                      const cls = classes.find((c) => String(c.id) === aFilterClass)
                      if (cls && cls.stream && cls.stream !== val) { setAFilterClass(''); setAFilterSection('') }
                    }
                  }}
                  options={STREAM_OPTIONS}
                />
                <SmallSelect
                  value={aFilterClass}
                  onChange={(e) => {
                    const cid = e.target.value
                    setAFilterClass(cid)
                    setAFilterSection('')
                    if (cid) ensureClassMeta(cid).catch(() => {})
                  }}
                  options={[{ value: '', label: 'All Classes' }, ...aClassOptionsFiltered]}
                />
                {aFilterClass && (
                  <SmallSelect
                    value={aFilterSection}
                    onChange={(e) => setAFilterSection(e.target.value)}
                    options={[{ value: '', label: 'All Sections' }, ...(sectionsByClass[aFilterClass] || []).map((s) => ({ value: String(s.id), label: s.name }))]}
                  />
                )}
                <SmallSelect
                  value={aFilterTeacher}
                  onChange={(e) => setAFilterTeacher(e.target.value)}
                  options={[{ value: '', label: 'All Teachers' }, ...teacherOptions]}
                />
                {(aSearch || aFilterStream || aFilterClass || aFilterSection || aFilterTeacher || aCoverageFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setASearch('')
                      setAFilterStream('')
                      setAFilterClass('')
                      setAFilterSection('')
                      setAFilterTeacher('')
                      setACoverageFilter('all')
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-2xl border px-3 text-xs font-semibold hover:opacity-80"
                    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
                  >
                    <X size={12} />Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const srcCid = aFilterClass || (classes[0]?.id ? String(classes[0].id) : '')
                    const tgtCid = classes[1]?.id ? String(classes[1].id) : srcCid
                    const srcSecs = srcCid ? (sectionsByClass[srcCid] || []) : []
                    const tgtSecs = tgtCid ? (sectionsByClass[tgtCid] || []) : []
                    setCopySectionForm({
                      source_class_id: srcCid,
                      source_section_id: srcSecs[0] ? String(srcSecs[0].id) : '',
                      target_class_id: tgtCid,
                      target_section_id: tgtCid === srcCid ? (tgtSecs[1] ? String(tgtSecs[1].id) : '') : (tgtSecs[0] ? String(tgtSecs[0].id) : ''),
                      include_class_teacher: false,
                    })
                    setShowCopySection(true)
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold border transition-colors"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-primary)' }}
                >
                  <Copy size={13} />Copy Section
                </button>
                {aViewMode === 'by_class' && filteredGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAExpandVersion((p) => ({ open: !p.open, tick: p.tick + 1 }))}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold border transition-colors"
                    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-primary)' }}
                  >
                    {aExpandVersion.open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    {aExpandVersion.open ? 'Collapse All' : 'Expand All'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={exportingAssignments}
                  onClick={handleExportAssignments}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold transition-all disabled:opacity-50 border"
                  style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-text-primary)', borderColor: 'var(--color-border)' }}
                >
                  <FileDown size={13} />{exportingAssignments ? 'Exporting…' : 'Export PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => quickAssignFor()}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold shadow-sm transition-all"
                  style={{ backgroundColor: '#0f766e', color: '#fff', border: 'none' }}
                >
                  <Plus size={14} />New Assignment
                </button>
              </div>
            </div>

            {/* Row 2: Coverage Pills & By Class / By Teacher Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `All (${assignmentStats.totalSections})` },
                  { id: 'missing_ct', label: `No Class Teacher (${assignmentStats.missingCT})` },
                  { id: 'has_inactive', label: `Has Inactive (${assignmentStats.hasInactiveSections})` },
                  { id: 'active_only', label: 'Active Only' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setACoverageFilter(opt.id)}
                    className="min-h-7 rounded-full px-3 text-[11px] font-semibold transition-all border"
                    style={{
                      backgroundColor: aCoverageFilter === opt.id ? '#0f766e' : 'var(--color-surface-raised)',
                      color: aCoverageFilter === opt.id ? '#fff' : 'var(--color-text-secondary)',
                      borderColor: aCoverageFilter === opt.id ? '#0f766e' : 'var(--color-border)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  {aViewMode === 'by_class'
                    ? `${filteredGroups.length} section${filteredGroups.length !== 1 ? 's' : ''}`
                    : `${assignmentsByTeacher.length} teacher${assignmentsByTeacher.length !== 1 ? 's' : ''}`}
                </span>
                <div className="flex overflow-hidden rounded-xl border" style={{ borderColor: 'var(--color-border)' }}>
                  {[{ id: 'by_class', lbl: 'By Class' }, { id: 'by_teacher', lbl: 'By Teacher' }].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setAViewMode(v.id)}
                      className="min-h-8 px-3 text-xs font-semibold transition-all"
                      style={{
                        backgroundColor: aViewMode === v.id ? '#0f766e' : 'var(--color-surface)',
                        color: aViewMode === v.id ? '#fff' : 'var(--color-text-secondary)',
                      }}
                    >
                      {v.lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* create / edit assignment modal */}
          <Modal
            open={showAssignForm}
            onClose={() => {
              setShowAssignForm(false)
              setAssignmentForm({ id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '', subject_ids: [], subject_name: '', targets: [], is_class_teacher: false, assign_mode: 'single' })
            }}
            title={assignmentForm.id ? 'Edit Assignment' : assignmentForm.is_class_teacher ? 'Assign Class Teacher' : 'New Teacher Assignment'}
            size="xl"
          >
            <div className="space-y-4">
              {!assignmentForm.id && !assignmentForm.is_class_teacher && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    Choose whether to assign multiple subjects to one section or one subject across multiple classes.
                  </p>
                  <div className="flex overflow-hidden rounded-xl border" style={{ borderColor: 'var(--color-border)' }}>
                    {[
                      { id: 'single', lbl: 'Single Class' },
                      { id: 'multi_class', lbl: 'Multiple Classes (Same Subject)' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAssignmentForm((p) => ({ ...p, assign_mode: m.id }))}
                        className="min-h-8 px-3 text-xs font-semibold transition-all"
                        style={{
                          backgroundColor: assignmentForm.assign_mode === m.id ? '#0f766e' : 'var(--color-surface-raised)',
                          color: assignmentForm.assign_mode === m.id ? '#fff' : 'var(--color-text-secondary)',
                        }}
                      >
                        {m.lbl}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {assignmentFormWarning && (
                <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle size={14} className="flex-shrink-0" />
                  <span>{assignmentFormWarning}</span>
                </div>
              )}
              {!assignmentForm.id && !assignmentForm.is_class_teacher && assignmentForm.assign_mode === 'multi_class' ? (
                <form className="space-y-4" onSubmit={handleAssignmentSave}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Select label="Teacher" value={assignmentForm.teacher_id} onChange={(e) => setAssignmentForm((p) => ({ ...p, teacher_id: e.target.value, targets: [] }))} options={teacherOptions} required />
                    <Select label="Subject (Across Classes)" value={assignmentForm.subject_name} onChange={(e) => setAssignmentForm((p) => ({ ...p, subject_name: e.target.value, targets: [] }))} options={uniqueSubjectNameOptions} placeholder="Select subject" required />
                  </div>
                  {assignmentForm.subject_name && (
                    <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>
                          Select Classes & Sections offering "{assignmentForm.subject_name}"
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const openChoices = multiClassSectionChoices.filter((c) => !c.alreadyAssigned)
                              setAssignmentForm((p) => ({
                                ...p,
                                targets: openChoices.map((c) => ({ class_id: c.class_id, section_id: c.section_id })),
                              }))
                            }}
                            className="text-[11px] font-semibold text-teal-600 hover:underline"
                          >
                            Select All Open
                          </button>
                          <button
                            type="button"
                            onClick={() => setAssignmentForm((p) => ({ ...p, targets: [] }))}
                            className="text-[11px] font-semibold hover:underline"
                            style={{ color: 'var(--color-text-secondary)' }}
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      {!multiClassSectionChoices.length ? (
                        <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>No active classes found with this subject.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {multiClassSectionChoices.map((choice) => {
                            const selected = (assignmentForm.targets || []).some(
                              (t) => t.class_id === choice.class_id && t.section_id === choice.section_id
                            )
                            return (
                              <button
                                key={choice.key}
                                type="button"
                                disabled={choice.alreadyAssigned}
                                onClick={() =>
                                  setAssignmentForm((p) => ({
                                    ...p,
                                    targets: selected
                                      ? (p.targets || []).filter((t) => !(t.class_id === choice.class_id && t.section_id === choice.section_id))
                                      : [...(p.targets || []), { class_id: choice.class_id, section_id: choice.section_id }],
                                  }))
                                }
                                className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                                style={{
                                  backgroundColor: choice.alreadyAssigned ? 'var(--color-surface)' : selected ? '#0f766e' : 'var(--color-surface)',
                                  color: selected && !choice.alreadyAssigned ? '#fff' : 'var(--color-text-primary)',
                                  borderColor: selected && !choice.alreadyAssigned ? '#0f766e' : 'var(--color-border)',
                                }}
                                title={choice.alreadyAssigned ? 'Already assigned to this teacher' : 'Click to toggle'}
                              >
                                {choice.label}{choice.alreadyAssigned ? ' (Assigned)' : ''}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setShowAssignForm(false)
                        setAssignmentForm({ id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '', subject_ids: [], subject_name: '', targets: [], is_class_teacher: false, assign_mode: 'single' })
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" loading={saving}>
                      Assign Across {assignmentForm.targets?.length || 0} Section{(assignmentForm.targets?.length || 0) !== 1 ? 's' : ''}
                    </Button>
                  </div>
                </form>
              ) : (
                <form className="space-y-4" onSubmit={handleAssignmentSave}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Select label="Teacher" value={assignmentForm.teacher_id} onChange={(e) => setAssignmentForm((p) => ({ ...p, teacher_id: e.target.value }))} options={teacherOptions} required />
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>Assignment Role</span>
                      <button
                        type="button"
                        onClick={() => setAssignmentForm((p) => ({ ...p, is_class_teacher: !p.is_class_teacher, subject_id: '', subject_ids: [] }))}
                        className="min-h-11 w-full rounded-2xl px-3 text-xs font-semibold transition-all text-left flex items-center justify-between"
                        style={{ backgroundColor: assignmentForm.is_class_teacher ? '#0f766e' : 'var(--color-surface-raised)', color: assignmentForm.is_class_teacher ? '#fff' : 'var(--color-text-primary)', border: '1px solid var(--color-border)' }}
                      >
                        <span>{assignmentForm.is_class_teacher ? 'Class Teacher' : 'Subject Teacher'}</span>
                        <span className="text-[11px] opacity-80">Click to switch</span>
                      </button>
                    </div>
                    <Select
                      label="Class"
                      value={assignmentForm.class_id}
                      onChange={(e) => {
                        const cid = e.target.value
                        setAssignmentForm((p) => ({ ...p, class_id: cid, section_id: '', subject_id: '', subject_ids: [] }))
                        if (cid) ensureClassMeta(cid).catch(() => {})
                      }}
                      options={classOptions}
                      required
                    />
                    <Select label="Section" value={assignmentForm.section_id} onChange={(e) => setAssignmentForm((p) => ({ ...p, section_id: e.target.value }))} options={aSection} required />
                    {(assignmentForm.id || assignmentForm.is_class_teacher) && (
                      <div className="sm:col-span-2">
                        <Select label="Subject" value={assignmentForm.subject_id} onChange={(e) => setAssignmentForm((p) => ({ ...p, subject_id: e.target.value }))} options={assignmentSubjectOptions} disabled={assignmentForm.is_class_teacher} placeholder={assignmentForm.is_class_teacher ? 'N/A for class teacher' : 'Select subject'} />
                      </div>
                    )}
                  </div>

                  {!assignmentForm.id && !assignmentForm.is_class_teacher && assignmentForm.class_id && (
                    <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>
                          Subjects to Assign ({assignmentForm.subject_ids?.length || 0} selected)
                        </span>
                        {assignmentSubjectOptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const allIds = assignmentSubjectOptions.map((o) => o.value)
                              const allSelected = (assignmentForm.subject_ids?.length || 0) === allIds.length
                              setAssignmentForm((p) => ({ ...p, subject_ids: allSelected ? [] : allIds }))
                            }}
                            className="text-[11px] font-semibold text-teal-600 hover:underline"
                          >
                            {(assignmentForm.subject_ids?.length || 0) === assignmentSubjectOptions.length ? 'Clear All' : 'Select All'}
                          </button>
                        )}
                      </div>
                      {assignmentSubjectOptions.length === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Loading class subjects or none configured.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {assignmentSubjectOptions.map((opt) => {
                            const selected = (assignmentForm.subject_ids || []).includes(opt.value)
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  setAssignmentForm((p) => ({
                                    ...p,
                                    subject_ids: selected
                                      ? (p.subject_ids || []).filter((id) => id !== opt.value)
                                      : [...(p.subject_ids || []), opt.value],
                                  }))
                                }
                                className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all"
                                style={{
                                  backgroundColor: selected ? '#0f766e' : 'var(--color-surface)',
                                  color: selected ? '#fff' : 'var(--color-text-primary)',
                                  borderColor: selected ? '#0f766e' : 'var(--color-border)',
                                }}
                              >
                                {opt.label}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setShowAssignForm(false)
                        setAssignmentForm({ id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '', subject_ids: [], subject_name: '', targets: [], is_class_teacher: false, assign_mode: 'single' })
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" loading={saving}>
                      {assignmentForm.id ? 'Update Assignment' : 'Save Assignment'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </Modal>

          {/* assignment list */}
          {loading ? <GridSkeleton /> : aViewMode === 'by_teacher' ? (
            !assignmentsByTeacher.length ? (
              <EmptyState icon={UserRoundCheck} title="No teachers match" description="Adjust your filters or assign subjects to teachers." />
            ) : (
              <div className="space-y-3">
                {assignmentsByTeacher.map((tGroup) => (
                  <TeacherAssignmentCard
                    key={tGroup.teacher_id}
                    group={tGroup}
                    onToggle={toggleAssignment}
                    onEdit={editAssignment}
                    onDelete={deleteAssignment}
                    onQuickAdd={() => quickAssignFor({ teacher_id: tGroup.teacher_id })}
                  />
                ))}
              </div>
            )
          ) : !filteredGroups.length ? (
            <EmptyState icon={School2} title="No assignments match" description="Create a teacher assignment or adjust your filters." />
          ) : (
            <div className="space-y-3">
              {filteredGroups.map((group) => (
                <AssignmentCard
                  key={group.key}
                  group={group}
                  expandSignal={aExpandVersion}
                  onToggle={toggleAssignment}
                  onEdit={editAssignment}
                  onDelete={deleteAssignment}
                  onQuickAdd={({ isClassTeacher = false } = {}) =>
                    quickAssignFor({ class_id: group.class_id, section_id: group.section_id, is_class_teacher: isClassTeacher })
                  }
                />
              ))}
            </div>
          )}

          {showCopySection && (
            <Modal open={showCopySection} onClose={() => setShowCopySection(false)} title="Copy Section Assignments">
              <form onSubmit={handleCopySection} className="space-y-4 p-1">
                <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  Copy active subject teacher assignments from any section to another section (same class or another class by matching subject names).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Source Class"
                    value={copySectionForm.source_class_id}
                    onChange={(e) => {
                      const cid = e.target.value
                      const secs = sectionsByClass[cid] || []
                      setCopySectionForm((p) => ({
                        ...p,
                        source_class_id: cid,
                        source_section_id: secs[0] ? String(secs[0].id) : '',
                      }))
                    }}
                    options={classOptions}
                    required
                  />
                  <Select
                    label="Source Section"
                    value={copySectionForm.source_section_id}
                    onChange={(e) => setCopySectionForm((p) => ({ ...p, source_section_id: e.target.value }))}
                    options={(sectionsByClass[copySectionForm.source_class_id] || []).map((s) => ({ value: String(s.id), label: s.name }))}
                    required
                  />
                  <Select
                    label="Target Class"
                    value={copySectionForm.target_class_id}
                    onChange={(e) => {
                      const cid = e.target.value
                      const secs = sectionsByClass[cid] || []
                      setCopySectionForm((p) => ({
                        ...p,
                        target_class_id: cid,
                        target_section_id: secs.find((s) => String(s.id) !== p.source_section_id)?.id ? String(secs.find((s) => String(s.id) !== p.source_section_id).id) : '',
                      }))
                    }}
                    options={classOptions}
                    required
                  />
                  <Select
                    label="Target Section"
                    value={copySectionForm.target_section_id}
                    onChange={(e) => setCopySectionForm((p) => ({ ...p, target_section_id: e.target.value }))}
                    options={(sectionsByClass[copySectionForm.target_class_id] || [])
                      .filter((s) => String(s.id) !== copySectionForm.source_section_id)
                      .map((s) => ({ value: String(s.id), label: s.name }))}
                    required
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="secondary" onClick={() => setShowCopySection(false)}>Cancel</Button>
                  <Button type="submit" variant="primary" loading={copyingSection}>Copy Assignments</Button>
                </div>
              </form>
            </Modal>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════
          SECTION: TIMETABLE
      ════════════════════════════════════════ */}
      {activeSection === 'timetable' && (
        <div className="space-y-4">

          {/* toolbar card */}
          <div className="rounded-[24px] border p-4 space-y-3" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
            {/* Row 1: Filters & Primary Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={ttSearch}
                    onChange={(e) => setTtSearch(e.target.value)}
                    placeholder="Search subject, teacher, room…"
                    className="min-h-9 w-52 rounded-2xl border pl-8 pr-3 text-xs font-medium"
                    style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  />
                </div>
                <SmallSelect
                  value={ttFilterStream}
                  onChange={(e) => {
                    const val = e.target.value
                    setTtFilterStream(val)
                    if (val && ttFilterClass) {
                      const cls = classes.find((c) => String(c.id) === ttFilterClass)
                      if (cls && cls.stream && cls.stream !== val) { setTtFilterClass(''); setTtFilterSection('') }
                    }
                  }}
                  options={STREAM_OPTIONS}
                />
                <SmallSelect
                  value={ttFilterClass}
                  onChange={(e) => {
                    const cid = e.target.value
                    setTtFilterClass(cid)
                    setTtFilterSection('')
                    if (cid) ensureClassMeta(cid).catch(() => {})
                  }}
                  options={[{ value: '', label: 'All Classes' }, ...ttClassOptionsFiltered]}
                />
                {ttFilterClass && (
                  <SmallSelect value={ttFilterSection} onChange={(e) => setTtFilterSection(e.target.value)} options={[{ value: '', label: 'All Sections' }, ...(sectionsByClass[ttFilterClass] || []).map((s) => ({ value: String(s.id), label: s.name }))]} />
                )}
                <SmallSelect value={ttFilterTeacher} onChange={(e) => setTtFilterTeacher(e.target.value)} options={[{ value: '', label: 'All Teachers' }, ...teacherOptions]} />
                {(ttSearch || ttFilterStream || ttFilterClass || ttFilterSection || ttFilterTeacher || ttFilterDay || ttActiveOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTtSearch('')
                      setTtFilterStream('')
                      setTtFilterClass('')
                      setTtFilterSection('')
                      setTtFilterTeacher('')
                      setTtFilterDay('')
                      setTtActiveOnly(false)
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-2xl border px-3 text-xs font-semibold hover:opacity-80"
                    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
                  >
                    <X size={12} />Reset
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowWorkload((p) => !p)
                    setShowPeriodConfig(false)
                    setShowSlotForm(false)
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold border transition-colors"
                  style={{
                    borderColor: showWorkload ? '#0f766e' : 'var(--color-border)',
                    backgroundColor: showWorkload ? 'rgba(15,118,110,0.08)' : 'var(--color-surface-raised)',
                    color: showWorkload ? '#0f766e' : 'var(--color-text-primary)',
                  }}
                >
                  <BarChart3 size={13} />Workload
                </button>
                <button
                  type="button"
                  onClick={() => setShowCopyDay(true)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold border transition-colors"
                  style={{
                    borderColor: 'var(--color-border)',
                    backgroundColor: 'var(--color-surface-raised)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <Copy size={13} />Copy Day
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPeriodConfig(prev => !prev)
                    setShowSlotForm(false)
                    setShowWorkload(false)
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold border transition-colors"
                  style={{
                    borderColor: showPeriodConfig ? '#0f766e' : 'var(--color-border)',
                    backgroundColor: showPeriodConfig ? 'rgba(15,118,110,0.08)' : 'var(--color-surface-raised)',
                    color: showPeriodConfig ? '#0f766e' : 'var(--color-text-primary)',
                  }}
                >
                  <SlidersHorizontal size={13} />{showPeriodConfig ? 'Hide Periods' : 'Periods'}
                </button>
                <button
                  type="button"
                  disabled={exportingTimetable}
                  onClick={handleExportTimetable}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold border disabled:opacity-50"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)', color: 'var(--color-text-primary)' }}
                >
                  <FileDown size={13} />{exportingTimetable ? 'Exporting…' : 'Export PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !showSlotForm
                    setShowSlotForm(next)
                    setShowPeriodConfig(false)
                    setShowWorkload(false)
                    setCustomSlotTime(false)
                    if (next) {
                      const initBase = {
                        id: null,
                        teacher_id: ttFilterTeacher || '',
                        class_id: ttFilterClass || '',
                        section_id: ttFilterSection || '',
                        subject_id: '',
                        day_of_week: ttFilterDay || 'monday',
                        period_number: '1',
                        room_number: '',
                      }
                      const freePeriods = getAvailablePeriodsFor(initBase)
                      const firstPeriod = freePeriods[0] || 1
                      const pTimes = periodTimes[firstPeriod]
                      if (ttFilterClass) ensureClassMeta(ttFilterClass).catch(() => {})
                      setSlotForm({
                        ...initBase,
                        period_number: String(firstPeriod),
                        start_time: pTimes ? pTimes.start : '08:00',
                        end_time: pTimes ? pTimes.end : '08:45',
                      })
                    } else {
                      setSlotForm({
                        id: null, teacher_id: '', class_id: '', section_id: '', subject_id: '',
                        day_of_week: 'monday', period_number: '1',
                        start_time: '08:00', end_time: '08:45', room_number: '',
                      })
                    }
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold shadow-sm transition-all"
                  style={{ backgroundColor: '#0f766e', color: '#fff', border: 'none' }}
                >
                  {showSlotForm ? <X size={13} /> : <Plus size={14} />}
                  {showSlotForm ? 'Cancel' : 'New Slot'}
                </button>
              </div>
            </div>

            {/* Row 2: Day Quick-Pills, Status Toggle, Count & View Mode */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                {[{ value: '', label: 'All Days' }, ...visibleDayOptions].map((d) => (
                  <button
                    key={d.value || 'all'}
                    type="button"
                    onClick={() => setTtFilterDay(d.value)}
                    className="min-h-7 rounded-full px-3 text-[11px] font-semibold transition-all border"
                    style={{
                      backgroundColor: ttFilterDay === d.value ? '#0f766e' : 'var(--color-surface-raised)',
                      color: ttFilterDay === d.value ? '#fff' : 'var(--color-text-secondary)',
                      borderColor: ttFilterDay === d.value ? '#0f766e' : 'var(--color-border)',
                    }}
                  >
                    {d.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTtActiveOnly((p) => !p)}
                  className="ml-1 min-h-7 rounded-full px-3 text-[11px] font-semibold transition-all border"
                  style={{
                    backgroundColor: ttActiveOnly ? 'rgba(16,185,129,0.12)' : 'transparent',
                    color: ttActiveOnly ? '#059669' : 'var(--color-text-secondary)',
                    borderColor: ttActiveOnly ? 'rgba(16,185,129,0.35)' : 'var(--color-border)',
                  }}
                >
                  Active Only
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  <strong style={{ color: 'var(--color-text-primary)' }}>{timetableStats.activeSlots}</strong> active
                  {timetableStats.pausedSlots > 0 && ` · ${timetableStats.pausedSlots} paused`}
                </span>
                <div className="flex overflow-hidden rounded-xl border" style={{ borderColor: 'var(--color-border)' }}>
                  {[{ id: 'grid', ic: Grid3x3, lbl: 'Grid' }, { id: 'list', ic: CalendarRange, lbl: 'List' }].map((v) => {
                    const ViewIcon = v.ic
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setTtView(v.id)}
                        className="flex min-h-8 items-center gap-1.5 px-3 text-xs font-semibold transition-all"
                        style={{ backgroundColor: ttView === v.id ? '#0f766e' : 'var(--color-surface)', color: ttView === v.id ? '#fff' : 'var(--color-text-secondary)' }}
                      >
                        <ViewIcon size={13} />{v.lbl}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* teacher workload drawer */}
          {showWorkload && (
            <div className="rounded-[24px] border p-5 space-y-3" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Teacher Weekly Workload</p>
                  <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Active scheduled periods per week · Click any teacher to filter their timetable.</p>
                </div>
                {ttFilterTeacher && (
                  <button
                    type="button"
                    onClick={() => setTtFilterTeacher('')}
                    className="text-xs font-semibold text-teal-600 hover:underline"
                  >
                    Show All Teachers
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {teacherWorkload.map((tw) => {
                  const maxPeriodsPerWeek = Object.keys(periodTimes).length * visibleDayOptions.length
                  const pct = maxPeriodsPerWeek > 0 ? Math.min(100, Math.round((tw.periods / maxPeriodsPerWeek) * 100)) : 0
                  const isSelected = String(tw.teacher_id) === ttFilterTeacher
                  return (
                    <button
                      key={tw.teacher_id}
                      type="button"
                      onClick={() => setTtFilterTeacher(isSelected ? '' : String(tw.teacher_id))}
                      className="rounded-2xl border p-3 text-left transition-all hover:shadow-sm"
                      style={{
                        borderColor: isSelected ? '#0f766e' : 'var(--color-border)',
                        backgroundColor: isSelected ? 'rgba(15,118,110,0.08)' : 'var(--color-surface-raised)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>{tw.name}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                          style={{
                            backgroundColor: tw.periods === 0 ? 'rgba(107,114,128,0.15)' : pct >= 75 ? 'rgba(245,158,11,0.15)' : 'rgba(15,118,110,0.12)',
                            color: tw.periods === 0 ? '#6b7280' : pct >= 75 ? '#b45309' : '#0f766e',
                          }}
                        >
                          {tw.periods} period{tw.periods !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                        {tw.classesCount} class{tw.classesCount !== 1 ? 'es' : ''}{tw.subjectList.length ? ` · ${tw.subjectList.join(', ')}` : ' · No classes'}
                      </p>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--color-border)' }}>
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: pct >= 75 ? '#f59e0b' : '#0f766e' }} />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* period configuration form */}
          {showPeriodConfig && (
            <div className="rounded-[24px] border p-5 space-y-5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>Configure Periods, Breaks & Weekdays</p>
                  <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Changes can be saved persistently to the school database for all admins.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSaturday((p) => !p)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors"
                    style={{
                      borderColor: showSaturday ? '#0f766e' : 'var(--color-border)',
                      backgroundColor: showSaturday ? 'rgba(15,118,110,0.1)' : 'var(--color-surface-raised)',
                      color: showSaturday ? '#0f766e' : 'var(--color-text-secondary)',
                    }}
                  >
                    {showSaturday ? '6-Day Week (Incl. Sat)' : '5-Day Week (Mon–Fri)'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteLastPeriod}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                  >
                    Delete Last Period
                  </button>
                  <button
                    type="button"
                    onClick={handleAddPeriod}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border hover:bg-black/5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    + Add Period
                  </button>
                  <Button type="button" variant="primary" size="sm" loading={savingConfig} onClick={handleSavePeriodConfig}>
                    Save Config
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Object.keys(periodTimes).map((p) => {
                  return (
                    <div key={p} className="p-3 rounded-xl border flex flex-col gap-2" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                      <p className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>Period {p}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-400 block mb-0.5">Start Time</label>
                          <input
                            type="time"
                            value={periodTimes[p].start}
                            onChange={(e) => handlePeriodTimeChange(p, 'start', e.target.value)}
                            className="w-full text-xs p-1.5 rounded-lg border bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                            style={{ borderColor: 'var(--color-border)' }}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-400 block mb-0.5">End Time</label>
                          <input
                            type="time"
                            value={periodTimes[p].end}
                            onChange={(e) => handlePeriodTimeChange(p, 'end', e.target.value)}
                            className="w-full text-xs p-1.5 rounded-lg border bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                            style={{ borderColor: 'var(--color-border)' }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Breaks section */}
              <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--color-border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Coffee size={14} className="text-amber-600" />
                    <span className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>Breaks / Lunch Rows</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBreak}
                    className="px-2.5 py-1 text-xs font-semibold rounded-xl border hover:bg-black/5"
                    style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  >
                    + Add Break
                  </button>
                </div>
                {periodBreaks.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>No breaks configured.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {periodBreaks.map((brk, idx) => (
                      <div key={idx} className="rounded-xl border p-3 space-y-2" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={brk.label}
                            onChange={(e) => handleBreakChange(idx, 'label', e.target.value)}
                            placeholder="Break label"
                            className="flex-1 rounded-lg border px-2 py-1 text-xs font-semibold bg-white dark:bg-gray-800"
                            style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                          />
                          <button type="button" onClick={() => handleRemoveBreak(idx)} className="p-1 text-red-600 hover:bg-red-50 rounded" title="Remove break">
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[10px] font-bold text-gray-400 block mb-0.5">After Period</label>
                            <select
                              value={brk.afterPeriod}
                              onChange={(e) => handleBreakChange(idx, 'afterPeriod', e.target.value)}
                              className="w-full rounded-lg border p-1 text-xs bg-white dark:bg-gray-800"
                              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                            >
                              {Object.keys(periodTimes).map((p) => (
                                <option key={p} value={p}>P{p}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-gray-400 block mb-0.5">Start</label>
                            <input
                              type="time"
                              value={brk.start}
                              onChange={(e) => handleBreakChange(idx, 'start', e.target.value)}
                              className="w-full rounded-lg border p-1 text-xs bg-white dark:bg-gray-800"
                              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-gray-400 block mb-0.5">End</label>
                            <input
                              type="time"
                              value={brk.end}
                              onChange={(e) => handleBreakChange(idx, 'end', e.target.value)}
                              className="w-full rounded-lg border p-1 text-xs bg-white dark:bg-gray-800"
                              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* slot form */}
          {showSlotForm && (
            <div className="rounded-[24px] border p-5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
              <p className="mb-3 text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{slotForm.id ? 'Edit' : 'Create'} Timetable Slot</p>
              {slotFormConflicts.length > 0 && (
                <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                  {slotFormConflicts.map((msg, i) => (
                    <p key={i} className="flex items-center gap-1.5 font-medium">
                      <AlertTriangle size={13} className="flex-shrink-0" />{msg}
                    </p>
                  ))}
                </div>
              )}
              {availablePeriodOptions.length === 0 && (
                <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                  All periods on <span className="font-bold capitalize">{slotForm.day_of_week}</span> are already booked for the selected teacher/section. Choose another day or edit an existing slot.
                </div>
              )}
              <form className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={handleSlotSave}>
                <Select label="Teacher" value={slotForm.teacher_id} onChange={(e) => updateSlotFormSmart({ teacher_id: e.target.value, subject_id: '' })} options={slotTeacherOptions} required />
                <Select
                  label="Class"
                  value={slotForm.class_id}
                  onChange={(e) => {
                    const cid = e.target.value
                    setSlotForm((p) => ({ ...p, class_id: cid, section_id: '', subject_id: '' }))
                    if (cid) ensureClassMeta(cid).catch(() => {})
                  }}
                  options={classOptions}
                  required
                />
                <Select label="Section" value={slotForm.section_id} onChange={(e) => updateSlotFormSmart({ section_id: e.target.value, subject_id: '' })} options={slotSectionOpts} required />
                <Select label="Subject" value={slotForm.subject_id} onChange={(e) => setSlotForm((p) => ({ ...p, subject_id: e.target.value }))} options={slotSubjectOpts} placeholder="Select assigned subject" required />
                <Select label="Day" value={slotForm.day_of_week} onChange={(e) => updateSlotFormSmart({ day_of_week: e.target.value })} options={visibleDayOptions.map((d) => ({ value: d.value, label: DAY_FULL[d.value] }))} required />
                <Select
                  label="Period"
                  value={availablePeriodOptions.some((o) => o.value === String(slotForm.period_number)) ? String(slotForm.period_number) : ''}
                  onChange={(e) => handlePeriodNumberChange(e.target.value)}
                  options={availablePeriodOptions}
                  placeholder={availablePeriodOptions.length ? 'Select open period' : 'No periods free'}
                  disabled={!availablePeriodOptions.length}
                  required
                />
                <Input label="Room (optional)" value={slotForm.room_number} onChange={(e) => setSlotForm((p) => ({ ...p, room_number: e.target.value }))} placeholder="e.g. 6-A" />
                <div className="flex flex-col justify-end gap-1.5">
                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} />
                      {formatPeriodTimeRange(customSlotTime ? { start: slotForm.start_time, end: slotForm.end_time } : periodTimes[slotForm.period_number])}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomSlotTime((p) => !p)}
                      className="font-semibold text-teal-600 hover:underline"
                    >
                      {customSlotTime ? 'Use period time' : 'Custom time'}
                    </button>
                  </div>
                  <Button type="submit" variant="primary" loading={saving} disabled={!availablePeriodOptions.length} className="w-full">{slotForm.id ? 'Save Changes' : 'Add Slot'}</Button>
                </div>
                {customSlotTime && (
                  <>
                    <TimePicker12h label="Start" value={slotForm.start_time} onChange={(val) => setSlotForm((p) => ({ ...p, start_time: val }))} required />
                    <TimePicker12h label="End"   value={slotForm.end_time}   onChange={(val) => setSlotForm((p) => ({ ...p, end_time: val }))} required />
                  </>
                )}
              </form>
            </div>
          )}

          {/* timetable view */}
          {loading ? <GridSkeleton /> : !filteredSlots.length && ttView === 'list' ? (
            <EmptyState
              icon={CalendarRange}
              title="No timetable slots match"
              description="Adjust your filters or add a new timetable slot."
            />
          ) : ttView === 'grid' ? (
            <TimetableGrid
              matrix={ttMatrix}
              visibleDays={ttFilterDay ? [ttFilterDay] : visibleDayOptions.map((d) => d.value)}
              breaks={periodBreaks}
              onToggle={toggleSlot}
              onEdit={editSlot}
              onDelete={deleteSlot}
              onSlotDrop={handleSlotDrop}
              onSlotSwap={handleSlotSwap}
              periodTimes={periodTimes}
              onDuplicate={duplicateSlot}
              onQuickAdd={quickAddSlot}
            />
          ) : (
            <TimetableList slots={filteredSlots} onToggle={toggleSlot} onEdit={editSlot} onDelete={deleteSlot} onDuplicate={duplicateSlot} />
          )}

          {/* Copy Day Modal */}
          {showCopyDay && (
            <Modal open={showCopyDay} onClose={() => setShowCopyDay(false)} title="Copy Day Timetable">
              <form onSubmit={handleCopyDay} className="space-y-4 p-1">
                <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  Duplicate all active slots from one weekday into selected target weekdays
                  {(ttFilterClass || ttFilterTeacher) ? ' (scoped to your active Class/Section/Teacher filters).' : ' (across the active timetable).'}
                  {' '}Conflicting slots will be skipped safely.
                </p>
                <Select
                  label="Copy From Day"
                  value={copyDayForm.source_day}
                  onChange={(e) => {
                    const src = e.target.value
                    setCopyDayForm((p) => ({
                      source_day: src,
                      target_days: p.target_days.filter((d) => d !== src),
                    }))
                  }}
                  options={visibleDayOptions.map((d) => ({ value: d.value, label: DAY_FULL[d.value] }))}
                  required
                />
                <div>
                  <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--color-text-primary)' }}>
                    Copy To Target Days
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {visibleDayOptions
                      .filter((d) => d.value !== copyDayForm.source_day)
                      .map((d) => {
                        const selected = copyDayForm.target_days.includes(d.value)
                        return (
                          <button
                            key={d.value}
                            type="button"
                            onClick={() =>
                              setCopyDayForm((p) => ({
                                ...p,
                                target_days: selected
                                  ? p.target_days.filter((x) => x !== d.value)
                                  : [...p.target_days, d.value],
                              }))
                            }
                            className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all"
                            style={{
                              backgroundColor: selected ? '#0f766e' : 'var(--color-surface-raised)',
                              color: selected ? '#fff' : 'var(--color-text-primary)',
                              borderColor: selected ? '#0f766e' : 'var(--color-border)',
                            }}
                          >
                            {DAY_FULL[d.value]}
                          </button>
                        )
                      })}
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="secondary" onClick={() => setShowCopyDay(false)}>Cancel</Button>
                  <Button type="submit" variant="primary" loading={copyingDay}>Copy Timetable</Button>
                </div>
              </form>
            </Modal>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════
          SECTION: WORKFLOW
      ════════════════════════════════════════ */}
      {activeSection === 'workflows' && (() => {
        const q = wfSearch.trim().toLowerCase()
        const matchQuery = (fields) => !q || fields.filter(Boolean).some((f) => String(f).toLowerCase().includes(q))
        const matchStatus = (st) => wfStatusFilter === 'all' || st === wfStatusFilter

        const filteredLeaves = (leaves ?? []).filter((l) =>
          matchStatus(l.status) && matchQuery([l.teacher_name, l.leave_type, l.reason, l.review_note, l.from_date, l.to_date])
        )
        const filteredCorrections = (corrections ?? []).filter((c) =>
          matchStatus(c.status) && matchQuery([c.teacher_name, c.field_name, c.current_value, c.requested_value, c.reason, c.review_note])
        )
        const filteredStudentCorrections = (studentCorrections ?? []).filter((c) =>
          matchStatus(c.status) && matchQuery([c.student_name, c.admission_no, c.field_name, c.current_value, c.requested_value, c.reason, c.change_reason, c.admin_response])
        )
        const filteredHomework = (homework ?? []).filter((h) =>
          (wfHomeworkStatusFilter === 'all' || h.status === wfHomeworkStatusFilter) &&
          matchQuery([h.title, h.description, h.teacher_name, h.class_name, h.section_name, h.subject_name])
        )
        const filteredBalances = (leaveBalances ?? []).filter((b) =>
          matchQuery([b.name, b.employee_id])
        )
        const filteredNotices = (wfNotices ?? []).filter((n) =>
          matchQuery([n.title, n.content, n.category, n.target_scope, n.teacher_name, n.target_teacher_name, n.class_name])
        )

        const pendingLeaves  = (leaves  ?? []).filter(l => l.status === 'pending').length
        const pendingTeacher = (corrections ?? []).filter(c => c.status === 'pending').length
        const pendingStudent = (studentCorrections ?? []).filter(c => c.status === 'pending').length
        const totalPending   = pendingLeaves + pendingTeacher + pendingStudent
        const noticeSections = noticeForm.class_id ? (sectionsByClass[noticeForm.class_id] || []).map((s) => ({ value: String(s.id), label: s.name })) : []

        return (
          <div className="space-y-5">
            {/* ── Workflow Sub-Tabs & Toolbar ── */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border p-4" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'approvals', label: 'Approvals & Oversight', icon: ShieldCheck, badge: totalPending > 0 ? totalPending : null },
                  { id: 'balances',  label: `Leave Quotas (${(leaveBalances ?? []).length})`, icon: Wallet },
                  { id: 'notices',   label: `Teacher Notices (${(wfNotices ?? []).length})`, icon: Megaphone },
                ].map((t) => {
                  const TabIcon = t.icon
                  const active = wfTab === t.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setWfTab(t.id)}
                      className="inline-flex min-h-9 items-center gap-2 rounded-2xl px-3.5 text-xs font-semibold transition-all border"
                      style={{
                        backgroundColor: active ? '#0f766e' : 'var(--color-surface-raised)',
                        color: active ? '#fff' : 'var(--color-text-primary)',
                        borderColor: active ? '#0f766e' : 'var(--color-border)',
                      }}
                    >
                      <TabIcon size={14} />
                      <span>{t.label}</span>
                      {t.badge != null && (
                        <span className="rounded-full px-1.5 py-0.5 text-[10px] font-extrabold"
                          style={{ backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'rgba(245,158,11,0.18)', color: active ? '#fff' : '#b45309' }}>
                          {t.badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={wfSearch}
                    onChange={(e) => setWfSearch(e.target.value)}
                    placeholder={wfTab === 'balances' ? 'Search teacher or ID…' : wfTab === 'notices' ? 'Search notices…' : 'Search requests & homework…'}
                    className="min-h-9 w-56 rounded-2xl border pl-8 pr-3 text-xs font-medium"
                    style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  />
                </div>
                {wfTab === 'notices' && (
                  <button
                    type="button"
                    onClick={() => setShowNoticeModal(true)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-white shadow-sm transition-all"
                    style={{ backgroundColor: '#0f766e' }}
                  >
                    <Plus size={14} />Post Notice
                  </button>
                )}
              </div>
            </div>

            {wfTab === 'approvals' && (
              <>
                {/* ── Status Filters ── */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all',       label: 'All' },
                      { id: 'pending',   label: `Pending (${totalPending})` },
                      { id: 'approved',  label: 'Approved' },
                      { id: 'rejected',  label: 'Rejected' },
                      { id: 'cancelled', label: 'Revoked' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWfStatusFilter(opt.id)}
                        className="min-h-8 rounded-full px-3 text-xs font-semibold transition-all border"
                        style={{
                          backgroundColor: wfStatusFilter === opt.id ? '#0f766e' : 'var(--color-surface)',
                          color: wfStatusFilter === opt.id ? '#fff' : 'var(--color-text-secondary)',
                          borderColor: wfStatusFilter === opt.id ? '#0f766e' : 'var(--color-border)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--color-text-secondary)' }}>Homework:</span>
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'active', label: 'Active' },
                      { id: 'completed', label: 'Completed' },
                      { id: 'cancelled', label: 'Cancelled' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWfHomeworkStatusFilter(opt.id)}
                        className="min-h-7 rounded-lg px-2.5 text-[11px] font-semibold transition-all border"
                        style={{
                          backgroundColor: wfHomeworkStatusFilter === opt.id ? '#0c4a6e' : 'var(--color-surface)',
                          color: wfHomeworkStatusFilter === opt.id ? '#fff' : 'var(--color-text-secondary)',
                          borderColor: wfHomeworkStatusFilter === opt.id ? '#0c4a6e' : 'var(--color-border)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ── Workflow Sections Grid ── */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <WorkflowSection title="Leave Approval" icon={CalendarRange}
                    items={filteredLeaves} loading={loading}
                    pendingCount={pendingLeaves}
                    renderItem={(item) => (
                      <LeaveRequestCard key={item.id} item={item}
                        onInspect={() => setSelectedLeave(item)}
                        onApprove={item.status === 'pending' ? () => openReviewModal('leave', item, 'approved') : null}
                        onReject={item.status  === 'pending' ? () => openReviewModal('leave', item, 'rejected') : null}
                        onRevoke={item.status  === 'approved' ? () => revokeLeave(item) : null}
                        onOpenDocument={item.document_path ? () => openProtectedAttachment(item.document_path) : null}
                      />
                    )}
                    emptyTitle="No leave requests" emptyDesc={wfStatusFilter === 'all' && !q ? 'Teacher leave applications will appear here.' : 'No leave requests match the active filters.'}
                  />
                  <WorkflowSection title="Teacher Profile Corrections" icon={ShieldCheck}
                    items={filteredCorrections} loading={loading}
                    pendingCount={pendingTeacher}
                    renderItem={(item) => (
                      <CorrectionRequestCard key={item.id} item={item} isStudent={false}
                        onApprove={item.status === 'pending' ? () => openReviewModal('teacher_correction', item, 'approved') : null}
                        onReject={item.status  === 'pending' ? () => openReviewModal('teacher_correction', item, 'rejected') : null}
                      />
                    )}
                    emptyTitle="No correction requests" emptyDesc={wfStatusFilter === 'all' && !q ? 'Teacher profile correction requests will appear here.' : 'No teacher corrections match the active filters.'}
                  />
                  <WorkflowSection title="Student Profile Corrections" icon={FileText}
                    items={filteredStudentCorrections} loading={loading}
                    pendingCount={pendingStudent}
                    renderItem={(item) => (
                      <CorrectionRequestCard key={item.id} item={item} isStudent={true}
                        onApprove={item.status === 'pending' ? () => openReviewModal('student_correction', item, 'approved') : null}
                        onReject={item.status  === 'pending' ? () => openReviewModal('student_correction', item, 'rejected') : null}
                        onOpenDocument={item.supporting_document_path ? () => openProtectedAttachment(item.supporting_document_path) : null}
                      />
                    )}
                    emptyTitle="No student correction requests" emptyDesc={wfStatusFilter === 'all' && !q ? 'Student correction requests will appear here.' : 'No student corrections match the active filters.'}
                  />
                  <WorkflowSection title="Homework Oversight" icon={BookOpenText}
                    items={filteredHomework} loading={loading}
                    renderItem={(item) => (
                      <HomeworkCard
                        key={item.id}
                        item={item}
                        onStatusChange={updateHomeworkStatus}
                        onOpenAttachment={item.attachment_path ? () => openProtectedAttachment(item.attachment_path) : null}
                      />
                    )}
                    emptyTitle="No homework" emptyDesc={!q && wfHomeworkStatusFilter === 'all' ? 'Homework assigned by teachers will appear here.' : 'No homework matches the active filter.'}
                  />
                </div>
              </>
            )}

            {wfTab === 'balances' && (
              <div className="rounded-[24px] border overflow-hidden" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                  <div>
                    <h2 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>Teacher Leave Quotas ({session?.name || 'Current Session'})</h2>
                    <p className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>Create or update remaining leave quotas for an individual teacher or all active teachers.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuotaModal({ isCreate: true, apply_to_all: false, mode: 'remaining' })}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-white shadow-sm transition-all"
                    style={{ backgroundColor: '#0f766e' }}
                  >
                    <Plus size={14} />Create / Set Quota
                  </button>
                </div>
                {loading ? (
                  <div className="p-5"><GridSkeleton rows={3} /></div>
                ) : !filteredBalances.length ? (
                  <div className="p-8"><EmptyState icon={Wallet} title="No teachers found" description="Active teachers and their session leave balances will appear here." /></div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                    {filteredBalances.map((row) => (
                      <div key={row.teacher_id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-xs font-extrabold text-white">
                            {getInitials(row.name)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{row.name}</p>
                              {!row.is_active && <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-red-100 text-red-700">Inactive</span>}
                            </div>
                            <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>{row.employee_id || `Teacher #${row.teacher_id}`}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {(row.balances || []).map((b) => (
                            <button
                              key={b.leave_type}
                              type="button"
                              disabled={!row.is_active}
                              onClick={() => openQuotaModal({
                                isCreate: false,
                                apply_to_all: false,
                                teacher_id: row.teacher_id,
                                teacher_name: row.name,
                                leave_type: b.leave_type,
                                mode: 'remaining',
                                remaining: b.remaining,
                                total_allowed: b.total_allowed,
                                used: b.used,
                              })}
                              className="flex flex-col items-start rounded-2xl border px-3 py-2 text-left transition-all hover:border-teal-500 disabled:opacity-50"
                              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                              title={row.is_active ? 'Click to adjust remaining or total quota' : 'Teacher is inactive'}
                            >
                              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                                {String(b.leave_type).replace(/_/g, ' ')}
                              </span>
                              <span className="text-xs font-extrabold" style={{ color: Number(b.remaining) <= 1 ? '#dc2626' : '#0f766e' }}>
                                {Number(b.remaining)} left
                                <span className="ml-1.5 font-medium text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                                  ({Number(b.used)}/{Number(b.total_allowed)} used)
                                </span>
                              </span>
                            </button>
                          ))}
                          {row.is_active && (
                            <button
                              type="button"
                              onClick={() => openQuotaModal({
                                isCreate: true,
                                apply_to_all: false,
                                teacher_id: row.teacher_id,
                                teacher_name: row.name,
                                leave_type: 'without_pay',
                                mode: 'remaining',
                                remaining: 5,
                              })}
                              className="inline-flex h-11 items-center gap-1 rounded-2xl border border-dashed px-3 text-xs font-semibold hover:border-teal-500 hover:text-teal-700"
                              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                              title="Create or set quota for this teacher"
                            >
                              <Plus size={12} />Quota
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {wfTab === 'notices' && (
              <div className="space-y-4">
                {loading ? (
                  <GridSkeleton rows={3} />
                ) : !filteredNotices.length ? (
                  <div className="rounded-[24px] border p-8" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
                    <EmptyState
                      icon={Megaphone}
                      title="No notices found"
                      description={q ? 'No notices match your search.' : 'Post school, class, or teacher-targeted notices right from here.'}
                    />
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {filteredNotices.map((n) => (
                      <article
                        key={n.id}
                        className="rounded-3xl border p-4 space-y-3 transition-all"
                        style={{
                          borderColor: n.is_active ? 'var(--color-border)' : 'rgba(239,68,68,0.25)',
                          backgroundColor: 'var(--color-surface)',
                          opacity: n.is_active ? 1 : 0.7,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>{n.title}</h3>
                            <p className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                              by {n.teacher_name || 'Admin'} · {n.publish_date ? String(n.publish_date).slice(0, 10) : ''}
                              {n.expiry_date ? ` · Expires ${String(n.expiry_date).slice(0, 10)}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleNoticeActive(n)}
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: n.is_active ? '#d1fae5' : '#fee2e2',
                              color: n.is_active ? '#065f46' : '#991b1b',
                            }}
                          >
                            {n.is_active ? 'Active' : 'Paused'}
                          </button>
                        </div>
                        <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--color-text-secondary)' }}>
                          {n.content}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase" style={{ backgroundColor: 'rgba(15,118,110,0.1)', color: '#0f766e' }}>
                              {n.category}
                            </span>
                            <span className="rounded-lg px-2 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>
                              {String(n.target_scope || '').replace(/_/g, ' ')}
                              {n.class_name ? ` · ${n.class_name}${n.section_name ? ` ${n.section_name}` : ''}` : ''}
                              {n.target_teacher_name ? ` · ${n.target_teacher_name}` : ''}
                            </span>
                            <span className="text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                              Reads: {Number(n.teacher_read_count || 0)}T / {Number(n.student_read_count || 0)}S
                            </span>
                          </div>
                          {n.attachment_path && (
                            <button
                              type="button"
                              onClick={() => openProtectedAttachment(n.attachment_path)}
                              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold hover:opacity-80"
                              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                            >
                              <Paperclip size={11} />Attachment
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Review Note Modal ── */}
            <Modal
              open={!!reviewModal}
              onClose={() => setReviewModal(null)}
              title={reviewModal ? `${reviewModal.status === 'approved' ? 'Approve' : 'Reject'} Request` : ''}
            >
              {reviewModal && (
                <form className="space-y-4" onSubmit={submitReviewModal}>
                  <div className="rounded-2xl border p-3.5 text-xs space-y-1" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                      {reviewModal.kind === 'student_correction' ? reviewModal.item.student_name : reviewModal.item.teacher_name}
                    </p>
                    {reviewModal.kind === 'leave' ? (
                      <p style={{ color: 'var(--color-text-secondary)' }}>
                        {(reviewModal.item.leave_type || '').replace('_', ' ')} leave · {reviewModal.item.from_date} to {reviewModal.item.to_date} ({Number(reviewModal.item.days_count || 0)} day(s))
                      </p>
                    ) : (
                      <p style={{ color: 'var(--color-text-secondary)' }}>
                        Field <span className="font-semibold">{reviewModal.item.field_name}</span>: &ldquo;{reviewModal.item.current_value || 'empty'}&rdquo; → <span className="font-semibold">&ldquo;{reviewModal.item.requested_value}&rdquo;</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                      {reviewModal.status === 'approved' ? 'Approval Note (optional)' : 'Rejection Reason (optional)'}
                    </label>
                    <textarea
                      rows={3}
                      value={reviewModal.note}
                      onChange={(e) => setReviewModal((p) => ({ ...p, note: e.target.value }))}
                      placeholder={reviewModal.status === 'approved' ? 'Optional note for the applicant…' : 'Explain why this request was rejected…'}
                      className="w-full rounded-2xl border p-3 text-xs"
                      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)', color: 'var(--color-text-primary)' }}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" variant="ghost" onClick={() => setReviewModal(null)}>Cancel</Button>
                    <Button type="submit" variant={reviewModal.status === 'approved' ? 'primary' : 'danger'} loading={saving}>
                      Confirm {reviewModal.status === 'approved' ? 'Approval' : 'Rejection'}
                    </Button>
                  </div>
                </form>
              )}
            </Modal>

            {/* ── Create / Edit Leave Quota Modal ── */}
            <Modal
              open={!!quotaEdit}
              onClose={() => setQuotaEdit(null)}
              title={quotaEdit?.isCreate ? 'Create / Set Leave Quota' : 'Edit Leave Quota'}
            >
              {quotaEdit && (() => {
                const selectedTeacherBal = !quotaEdit.apply_to_all
                  ? (leaveBalances || []).find((r) => String(r.teacher_id) === String(quotaEdit.teacher_id))?.balances?.find((b) => b.leave_type === quotaEdit.leave_type)
                  : null
                const usedCount = Number(selectedTeacherBal?.used ?? quotaEdit.used ?? 0)
                const isRem = quotaEdit.mode === 'remaining'
                const entered = Number(isRem ? quotaEdit.remaining : quotaEdit.total_allowed)
                const previewValid = Number.isFinite(entered) && entered >= 0 && (isRem || entered >= usedCount)
                const previewRem = isRem ? entered : entered - usedCount
                const previewTotal = isRem ? usedCount + entered : entered

                return (
                  <form className="space-y-4" onSubmit={saveLeaveQuota}>
                    {quotaEdit.isCreate && (
                      <div className="flex overflow-hidden rounded-xl border" style={{ borderColor: 'var(--color-border)' }}>
                        {[
                          { id: false, lbl: 'Single Teacher' },
                          { id: true, lbl: 'All Active Teachers' },
                        ].map((opt) => (
                          <button
                            key={String(opt.id)}
                            type="button"
                            onClick={() => setQuotaEdit((p) => ({ ...p, apply_to_all: opt.id }))}
                            className="flex-1 min-h-9 text-xs font-semibold transition-all"
                            style={{
                              backgroundColor: quotaEdit.apply_to_all === opt.id ? '#0f766e' : 'var(--color-surface-raised)',
                              color: quotaEdit.apply_to_all === opt.id ? '#fff' : 'var(--color-text-secondary)',
                            }}
                          >
                            {opt.lbl}
                          </button>
                        ))}
                      </div>
                    )}

                    {!quotaEdit.apply_to_all && (
                      quotaEdit.isCreate ? (
                        <Select
                          label="Teacher"
                          value={quotaEdit.teacher_id}
                          onChange={(e) => {
                            const tid = e.target.value
                            const tRow = (leaveBalances || []).find((r) => String(r.teacher_id) === tid)
                            const bal = tRow?.balances?.find((b) => b.leave_type === quotaEdit.leave_type)
                            setQuotaEdit((p) => ({
                              ...p,
                              teacher_id: tid,
                              teacher_name: tRow?.name || '',
                              used: Number(bal?.used ?? 0),
                              remaining: bal?.remaining ?? p.remaining,
                              total_allowed: bal?.total_allowed ?? p.total_allowed,
                            }))
                          }}
                          options={teacherOptions}
                          required
                        />
                      ) : (
                        <p className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                          Teacher: <span className="font-bold">{quotaEdit.teacher_name}</span>
                        </p>
                      )
                    )}

                    <Select
                      label="Leave Type"
                      value={quotaEdit.leave_type}
                      disabled={!quotaEdit.isCreate}
                      onChange={(e) => {
                        const lt = e.target.value
                        const tRow = (leaveBalances || []).find((r) => String(r.teacher_id) === String(quotaEdit.teacher_id))
                        const bal = tRow?.balances?.find((b) => b.leave_type === lt)
                        setQuotaEdit((p) => ({
                          ...p,
                          leave_type: lt,
                          used: Number(bal?.used ?? 0),
                          remaining: bal?.remaining ?? p.remaining,
                          total_allowed: bal?.total_allowed ?? p.total_allowed,
                        }))
                      }}
                      options={[
                        { value: 'casual', label: 'Casual Leave' },
                        { value: 'sick', label: 'Sick Leave' },
                        { value: 'emergency', label: 'Emergency Leave' },
                        { value: 'earned', label: 'Earned Leave' },
                        { value: 'without_pay', label: 'Without Pay' },
                      ]}
                    />

                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>Quota Entry Mode</span>
                      <div className="flex overflow-hidden rounded-xl border" style={{ borderColor: 'var(--color-border)' }}>
                        {[
                          { id: 'remaining', lbl: 'Set Remaining Days' },
                          { id: 'total', lbl: 'Set Total Quota' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setQuotaEdit((p) => ({ ...p, mode: m.id }))}
                            className="flex-1 min-h-8 text-xs font-semibold transition-all"
                            style={{
                              backgroundColor: quotaEdit.mode === m.id ? '#0c4a6e' : 'var(--color-surface-raised)',
                              color: quotaEdit.mode === m.id ? '#fff' : 'var(--color-text-secondary)',
                            }}
                          >
                            {m.lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {isRem ? (
                      <Input
                        label="Remaining Leave Days"
                        type="number"
                        min="0"
                        step="0.5"
                        value={quotaEdit.remaining}
                        onChange={(e) => setQuotaEdit((p) => ({ ...p, remaining: e.target.value }))}
                        required
                      />
                    ) : (
                      <Input
                        label="Total Allowed Days"
                        type="number"
                        min={quotaEdit.apply_to_all ? '0' : String(usedCount)}
                        step="0.5"
                        value={quotaEdit.total_allowed}
                        onChange={(e) => setQuotaEdit((p) => ({ ...p, total_allowed: e.target.value }))}
                        required
                      />
                    )}

                    <div className="rounded-2xl border px-3.5 py-2.5 text-xs" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                      {quotaEdit.apply_to_all ? (
                        <p style={{ color: 'var(--color-text-secondary)' }}>
                          {isRem
                            ? <>Each active teacher will be set to <span className="font-bold text-teal-700 dark:text-teal-400">{Number.isFinite(entered) ? entered : 0} remaining</span> days (preserving their existing used days).</>
                            : <>Each active teacher&apos;s total allowance will be set to <span className="font-bold text-teal-700 dark:text-teal-400">{Number.isFinite(entered) ? entered : 0}</span> days.</>}
                        </p>
                      ) : previewValid ? (
                        <p style={{ color: 'var(--color-text-secondary)' }}>
                          Used: <span className="font-bold">{usedCount}</span> · New Remaining: <span className="font-bold text-teal-700 dark:text-teal-400">{previewRem}</span> · New Total: <span className="font-bold">{previewTotal}</span>
                        </p>
                      ) : (
                        <p className="font-semibold text-red-600">
                          Total allowed cannot be less than already used days ({usedCount}).
                        </p>
                      )}
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <Button type="button" variant="ghost" onClick={() => setQuotaEdit(null)}>Cancel</Button>
                      <Button type="submit" variant="primary" loading={saving}>Save Quota</Button>
                    </div>
                  </form>
                )
              })()}
            </Modal>

            {/* ── Post Notice Modal ── */}
            <Modal
              open={showNoticeModal}
              onClose={() => setShowNoticeModal(false)}
              title="Post Workflow Notice"
              size="lg"
            >
              <form className="space-y-4" onSubmit={handleCreateNotice}>
                <Input
                  label="Notice Title"
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Staff Meeting at 3 PM"
                  required
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Category"
                    value={noticeForm.category}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, category: e.target.value }))}
                    options={[
                      { value: 'general', label: 'General' },
                      { value: 'event', label: 'Event' },
                      { value: 'exam', label: 'Exam' },
                      { value: 'holiday', label: 'Holiday' },
                      { value: 'homework', label: 'Homework' },
                      { value: 'other', label: 'Other' },
                    ]}
                  />
                  <Select
                    label="Audience"
                    value={noticeForm.target_scope}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, target_scope: e.target.value, target_teacher_id: '', class_id: '', section_id: '' }))}
                    options={[
                      { value: 'teachers', label: 'All Teachers' },
                      { value: 'specific_teacher', label: 'Specific Teacher' },
                      { value: 'whole_school', label: 'Whole School (Teachers + Students)' },
                      { value: 'all_students', label: 'All Students' },
                      { value: 'whole_class', label: 'Whole Class' },
                      { value: 'specific_section', label: 'Specific Section' },
                    ]}
                  />
                </div>
                {noticeForm.target_scope === 'specific_teacher' && (
                  <Select
                    label="Select Teacher"
                    value={noticeForm.target_teacher_id}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, target_teacher_id: e.target.value }))}
                    options={teacherOptions}
                    required
                  />
                )}
                {(noticeForm.target_scope === 'whole_class' || noticeForm.target_scope === 'specific_section') && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Select
                      label="Class"
                      value={noticeForm.class_id}
                      onChange={(e) => {
                        const cid = e.target.value
                        setNoticeForm((p) => ({ ...p, class_id: cid, section_id: '' }))
                        if (cid) ensureClassMeta(cid).catch(() => {})
                      }}
                      options={classOptions}
                      required
                    />
                    {noticeForm.target_scope === 'specific_section' && (
                      <Select
                        label="Section"
                        value={noticeForm.section_id}
                        onChange={(e) => setNoticeForm((p) => ({ ...p, section_id: e.target.value }))}
                        options={noticeSections}
                        required
                      />
                    )}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>Message</label>
                  <textarea
                    rows={4}
                    value={noticeForm.content}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, content: e.target.value }))}
                    placeholder="Write notice details…"
                    required
                    className="w-full rounded-2xl border p-3 text-xs"
                    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)', color: 'var(--color-text-primary)' }}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Expiry Date (optional)"
                    type="date"
                    value={noticeForm.expiry_date}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, expiry_date: e.target.value }))}
                  />
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>PDF Attachment (optional, max 5MB)</label>
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={(e) => setNoticeForm((p) => ({ ...p, attachment: e.target.files?.[0] || null }))}
                      className="w-full rounded-2xl border px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)', color: 'var(--color-text-primary)' }}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowNoticeModal(false)}>Cancel</Button>
                  <Button type="submit" variant="primary" loading={saving}>Publish Notice</Button>
                </div>
              </form>
            </Modal>
          </div>
        )
      })()}

      {selectedLeave && (
        <Modal
          open={!!selectedLeave}
          onClose={() => setSelectedLeave(null)}
          title="Leave Request Details"
        >
          <div className="space-y-4 p-1">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl font-bold text-sm text-white"
                style={{ background: 'linear-gradient(135deg, #0f766e, #0d9488)' }}>
                {selectedLeave.teacher_name ? selectedLeave.teacher_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'T'}
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">{selectedLeave.teacher_name}</h3>
                <p className="text-xs text-gray-500">Teacher Account</p>
              </div>
            </div>

            <hr style={{ borderColor: 'var(--color-border)' }} />

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Leave Type</span>
                <span className="font-semibold capitalize text-gray-900 dark:text-gray-100">
                  {(selectedLeave.leave_type || '').replace('_', ' ')} Leave
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Duration</span>
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {Number(selectedLeave.days_count || 0)} day(s)
                </span>
              </div>
              <div className="col-span-2">
                <span className="block text-[10px] uppercase font-bold tracking-wider text-gray-400">Dates</span>
                <span className="font-semibold text-gray-900 dark:text-gray-100">
                  {selectedLeave.from_date} to {selectedLeave.to_date}
                </span>
              </div>
            </div>

            <hr style={{ borderColor: 'var(--color-border)' }} />

            <div>
              <span className="block text-[10px] uppercase font-bold tracking-wider text-gray-400 mb-1">Reason / Message</span>
              <div className="rounded-2xl p-4 text-sm italic border" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', borderLeft: '4px solid #0f766e' }}>
                "{selectedLeave.reason || 'No reason provided.'}"
              </div>
            </div>

            {selectedLeave.review_note && (
              <div>
                <span className="block text-[10px] uppercase font-bold tracking-wider text-gray-400 mb-1">Review Note</span>
                <div className="rounded-2xl p-3 text-xs border" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-primary)' }}>
                  {selectedLeave.review_note}
                </div>
              </div>
            )}

            {selectedLeave.document_path && (
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => openProtectedAttachment(selectedLeave.document_path)}
                >
                  <Paperclip size={13} className="mr-1.5 inline" />View Supporting Document
                </Button>
              </div>
            )}

            {selectedLeave.status === 'pending' && (
              <div className="flex justify-end gap-3 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => openReviewModal('leave', selectedLeave, 'rejected')}
                  loading={saving}
                >
                  Reject Request
                </Button>
                <Button
                  variant="primary"
                  onClick={() => openReviewModal('leave', selectedLeave, 'approved')}
                  loading={saving}
                >
                  Approve Request
                </Button>
              </div>
            )}
            {selectedLeave.status === 'approved' && (
              <div className="flex justify-end gap-3 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => revokeLeave(selectedLeave)}
                  loading={saving}
                >
                  <RotateCcw size={14} className="mr-1.5 inline" />
                  Revoke Leave
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Assignment Cards (By Class & By Teacher)
════════════════════════════════════════════════════════════════════════════ */
const getInitials = (name) =>
  (name || 'T').split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase()

const AssignmentCard = ({ group, expandSignal, onToggle, onEdit, onDelete, onQuickAdd }) => {
  const signalTick = expandSignal?.tick || 0
  const [localState, setLocalState] = useState({ open: false, tick: 0 })
  const open = localState.tick === signalTick ? localState.open : Boolean(expandSignal?.open)
  const active = group.subjectTeachers.filter((s) => s.is_active).length
  const hasCT = Boolean(group.classTeacher?.is_active)

  const toggleOpen = () => setLocalState({ open: !open, tick: signalTick })

  return (
    <article
      className="overflow-hidden rounded-[24px] border transition-shadow hover:shadow-sm"
      style={{
        borderColor: !hasCT ? 'rgba(245,158,11,0.45)' : 'var(--color-border)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      {/* header row */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left"
        style={{ backgroundColor: 'var(--color-surface-raised)' }}
      >
        <button
          type="button"
          onClick={toggleOpen}
          className="flex flex-wrap items-center gap-3 min-w-0 flex-1 text-left"
        >
          {/* class pill */}
          <span className="inline-flex h-8 items-center rounded-xl px-3 text-xs font-extrabold tracking-wide" style={{ backgroundColor: '#0c4a6e', color: '#e0f2fe' }}>
            {group.class_name}{group.class_stream ? ` (${group.class_stream.toUpperCase()})` : ''} — {group.section_name}
          </span>
          {group.classTeacher ? (
            <span className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-[9px] font-extrabold text-white">
                {getInitials(group.classTeacher.teacher_name)}
              </span>
              <span style={{ color: 'var(--color-text-secondary)' }}>CT:</span>
              <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>{group.classTeacher.teacher_name}</span>
              {group.classTeacher.is_online && (
                <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse" title="Online now" />
              )}
              {!group.classTeacher.is_active && (
                <span className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-red-100 text-red-700">Off</span>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
              <AlertTriangle size={11} />No Class Teacher
            </span>
          )}
          <span className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
            {active}/{group.class_subject_count > 0 ? group.class_subject_count : group.subjectTeachers.length} subject{(group.class_subject_count > 0 ? group.class_subject_count : group.subjectTeachers.length) !== 1 ? 's' : ''} covered
          </span>
          {group.inactiveCount > 0 && (
            <span className="rounded-lg px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: '#fef3c7', color: '#92400e' }}>
              {group.inactiveCount} inactive
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {!group.classTeacher && onQuickAdd && (
            <button
              type="button"
              onClick={() => onQuickAdd({ isClassTeacher: true })}
              className="inline-flex items-center gap-1 rounded-xl border border-teal-500/40 bg-teal-500/10 px-2.5 py-1 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-500/20"
            >
              <Plus size={11} />Class Teacher
            </button>
          )}
          {group.classTeacher && (
            <div className="flex items-center gap-1 border-r pr-2 mr-1" style={{ borderColor: 'var(--color-border)' }}>
              <button type="button" onClick={() => onEdit(group.classTeacher)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10" title="Edit Class Teacher"><Pencil size={13} /></button>
              <button type="button" onClick={() => onToggle(group.classTeacher)} className="rounded-lg px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: group.classTeacher.is_active ? '#d1fae5' : '#fee2e2', color: group.classTeacher.is_active ? '#065f46' : '#991b1b' }} title={group.classTeacher.is_active ? 'Deactivate Class Teacher' : 'Activate Class Teacher'}>
                {group.classTeacher.is_active ? 'CT On' : 'CT Off'}
              </button>
              <button type="button" onClick={() => onDelete(group.classTeacher.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-600" title="Delete Assignment"><Trash2 size={13} /></button>
            </div>
          )}
          {onQuickAdd && (
            <button
              type="button"
              onClick={() => onQuickAdd({ isClassTeacher: false })}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5 dark:hover:bg-white/10"
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
              title="Assign subject teacher to this section"
            >
              <Plus size={11} />Assign
            </button>
          )}
          <button type="button" onClick={toggleOpen} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
            {open ? <ChevronDown size={16} style={{ color: 'var(--color-text-secondary)', flexShrink: 0 }} /> : <ChevronRight size={16} style={{ color: 'var(--color-text-secondary)', flexShrink: 0 }} />}
          </button>
        </div>
      </div>

      {/* expanded body */}
      {open && (
        <div className="p-5">
          {/* subject grid */}
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {group.subjectTeachers.map((item) => (
              <SubjectChip key={item.id} item={item} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
            ))}
            {!group.subjectTeachers.length && (
              <p className="col-span-full text-sm" style={{ color: 'var(--color-text-secondary)' }}>No subject teachers assigned.</p>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

const TeacherAssignmentCard = ({ group, onToggle, onEdit, onDelete, onQuickAdd }) => {
  const totalCount = group.classTeachers.length + group.subjects.length
  const activeCount = [...group.classTeachers, ...group.subjects].filter((i) => i.is_active).length

  return (
    <article className="overflow-hidden rounded-[24px] border p-5 space-y-3" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-xs font-extrabold text-white">
            {getInitials(group.teacher_name)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{group.teacher_name}</h3>
              {group.is_online && <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse" title="Online now" />}
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              {group.employee_id ? `${group.employee_id} · ` : ''}{activeCount}/{totalCount} active assignment{totalCount !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {group.classTeachers.map((ct) => (
            <span
              key={ct.id}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: ct.is_active ? 'rgba(15,118,110,0.12)' : 'rgba(239,68,68,0.1)', color: ct.is_active ? '#0f766e' : '#dc2626' }}
            >
              CT: {ct.class_name} {ct.section_name}
              <button type="button" onClick={() => onEdit(ct)} className="ml-1 hover:opacity-70" title="Edit"><Pencil size={11} /></button>
            </span>
          ))}
          <button
            type="button"
            onClick={onQuickAdd}
            className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
            style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
          >
            <Plus size={12} />Assign Class
          </button>
        </div>
      </div>

      {group.subjects.length > 0 ? (
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 pt-1">
          {group.subjects.map((item) => (
            <SubjectChip
              key={item.id}
              item={{ ...item, teacher_name: `${item.class_name}${item.class_stream ? ` (${item.class_stream.charAt(0).toUpperCase()})` : ''} — ${item.section_name}` }}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          {group.classTeachers.length ? 'No subject teacher assignments.' : 'No class or subject assignments yet.'}
        </p>
      )}
    </article>
  )
}

const SubjectChip = ({ item, onToggle, onEdit, onDelete }) => {
  const color = subjectColor(item.subject_id)
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-2xl border p-3 transition-all hover:shadow-sm"
      style={{
        borderColor: 'var(--color-border)',
        borderLeft: `3.5px solid ${color}`,
        backgroundColor: 'var(--color-surface-raised)',
        opacity: item.is_active ? 1 : 0.55,
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-xl text-[10px] font-extrabold text-white"
          style={{ backgroundColor: color }}
        >
          {getInitials(item.teacher_name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>{item.subject_name || 'Subject'}</p>
          <p className="truncate text-[11px] flex items-center gap-1.5" style={{ color: 'var(--color-text-secondary)' }}>
            {item.teacher_name}
            {item.is_online && (
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" title="Online now" />
            )}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onEdit(item)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10" title="Edit"><Pencil size={12} /></button>
        <button type="button" onClick={() => onDelete(item.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-600" title="Delete"><Trash2 size={12} /></button>
        <button
          type="button"
          onClick={() => onToggle(item)}
          className="flex-shrink-0 rounded-xl px-2 py-0.5 text-[10px] font-semibold transition-all ml-0.5"
          style={{ backgroundColor: item.is_active ? '#d1fae5' : '#fee2e2', color: item.is_active ? '#065f46' : '#991b1b' }}
        >
          {item.is_active ? 'Active' : 'Off'}
        </button>
      </div>
    </div>
  )
}

const formatPeriodTimeRange = (timeObj) => {
  if (!timeObj) return ''
  const to12h = (val) => {
    if (!val) return ''
    const [h, m] = val.split(':')
    const hrs = parseInt(h, 10)
    const ampm = hrs >= 12 ? 'PM' : 'AM'
    const displayHrs = hrs % 12 || 12
    return `${displayHrs.toString().padStart(2, '0')}:${m} ${ampm}`
  }
  return `${to12h(timeObj.start)} – ${to12h(timeObj.end)}`
}

/* ════════════════════════════════════════════════════════════════════════════
   Timetable Grid
════════════════════════════════════════════════════════════════════════════ */
const TimetableGrid = ({ matrix, visibleDays, breaks = [], onToggle, onEdit, onDelete, onSlotDrop, onSlotSwap, periodTimes, onDuplicate, onQuickAdd }) => {
  const periods = Object.keys(periodTimes).map(Number).sort((a, b) => a - b)
  const days = visibleDays?.length ? visibleDays : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const todaySlug = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()]
  const [dragOverCell, setDragOverCell] = useState(null) // 'day:period'
  const [dragSwapSlotId, setDragSwapSlotId] = useState(null)

  const handleDragOver = (e, day, period) => {
    e.preventDefault()
    setDragOverCell(`${day}:${period}`)
  }

  const handleDragLeave = () => {
    setDragOverCell(null)
  }

  const handleDrop = (e, day, period) => {
    e.preventDefault()
    setDragOverCell(null)
    setDragSwapSlotId(null)
    try {
      const dataStr = e.dataTransfer.getData('application/json')
      if (dataStr) {
        const slot = JSON.parse(dataStr)
        const isCopy = e.altKey || e.ctrlKey || e.shiftKey
        if (onSlotDrop) {
          onSlotDrop(slot, day, period, isCopy)
        }
      }
    } catch (err) {
      console.error('Failed to parse drag data', err)
    }
  }

  const handleDropOnCard = (e, targetSlot) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverCell(null)
    setDragSwapSlotId(null)
    try {
      const dataStr = e.dataTransfer.getData('application/json')
      if (dataStr) {
        const draggedSlot = JSON.parse(dataStr)
        if (draggedSlot && Number(draggedSlot.id) !== Number(targetSlot.id) && onSlotSwap) {
          onSlotSwap(draggedSlot, targetSlot)
        }
      }
    } catch (err) {
      console.error('Failed to parse swap data', err)
    }
  }

  return (
    <div className="overflow-hidden rounded-[24px] border" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <th
                className="sticky left-0 z-10 border-b border-r px-3.5 py-3 text-left text-[11px] font-bold uppercase tracking-wider"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', width: 132, minWidth: 132 }}
              >
                Period
              </th>
              {days.map((d) => {
                const isToday = d === todaySlug
                return (
                  <th
                    key={d}
                    className="border-b border-r px-3 py-3 text-center text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor: 'var(--color-border)',
                      color: isToday ? '#0f766e' : 'var(--color-text-secondary)',
                      backgroundColor: isToday ? 'rgba(15, 118, 110, 0.07)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span>{DAY_FULL[d]}</span>
                      {isToday && (
                        <span className="rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider bg-teal-600 text-white">
                          Today
                        </span>
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => {
              const matchingBreaks = breaks.filter((b) => Number(b.afterPeriod) === p)
              return (
                <Fragment key={p}>
                  <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                    {/* sticky period label */}
                    <td
                      className="sticky left-0 z-10 border-r px-3.5 py-3 align-top"
                      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                    >
                      <span className="inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-extrabold bg-teal-600/10 text-teal-700 dark:text-teal-300">
                        Period {p}
                      </span>
                      <p className="mt-1 text-[10px] font-medium leading-snug whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                        {formatPeriodTimeRange(periodTimes[p])}
                      </p>
                    </td>
                    {days.map((d) => {
                      const slots = matrix[d]?.[p] || []
                      const isOver = dragOverCell === `${d}:${p}`
                      const isToday = d === todaySlug
                      return (
                        <td
                          key={d}
                          className="border-r p-2 align-top transition-all"
                          style={{
                            borderColor: 'var(--color-border)',
                            backgroundColor: isOver
                              ? 'rgba(15, 118, 110, 0.08)'
                              : isToday
                              ? 'rgba(15, 118, 110, 0.025)'
                              : 'var(--color-surface)',
                            boxShadow: isOver ? 'inset 0 0 0 2px #0f766e' : 'none',
                            minWidth: 135,
                          }}
                          onDragOver={(e) => handleDragOver(e, d, p)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDrop(e, d, p)}
                        >
                          {slots.length ? (
                            <div className="space-y-1.5">
                              {slots.map((s) => (
                                <TimetableCell
                                  key={s.id}
                                  slot={s}
                                  isSwapTarget={dragSwapSlotId === s.id}
                                  onDragSwapOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragSwapSlotId(s.id) }}
                                  onDragSwapLeave={() => setDragSwapSlotId(null)}
                                  onDropSwap={(e) => handleDropOnCard(e, s)}
                                  onToggle={onToggle}
                                  onEdit={onEdit}
                                  onDelete={onDelete}
                                  onDuplicate={onDuplicate}
                                />
                              ))}
                              {onQuickAdd && (
                                <button
                                  type="button"
                                  onClick={() => onQuickAdd(d, p)}
                                  className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed py-1 text-[10px] font-semibold opacity-0 transition-opacity hover:opacity-100 focus:opacity-100"
                                  style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                                  title={`Add another slot to ${DAY_FULL[d]} Period ${p}`}
                                >
                                  <Plus size={10} />Add
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onQuickAdd?.(d, p)}
                              className="group flex h-16 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed transition-all hover:border-teal-500/60 hover:bg-teal-500/5"
                              style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                              title={`Schedule ${DAY_FULL[d]} Period ${p}`}
                            >
                              <Plus size={13} className="opacity-35 transition-transform group-hover:scale-110 group-hover:text-teal-600 group-hover:opacity-100" />
                              <span className="text-[10px] font-semibold opacity-0 transition-opacity group-hover:opacity-90 text-teal-700 dark:text-teal-300">
                                Schedule
                              </span>
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                  {matchingBreaks.map((brk, bIdx) => (
                    <tr key={`brk-${p}-${bIdx}`} style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'rgba(245, 158, 11, 0.08)' }}>
                      <td
                        className="sticky left-0 z-10 border-r px-3.5 py-2 text-[10px] font-bold text-amber-800 dark:text-amber-300"
                        style={{ borderColor: 'var(--color-border)', backgroundColor: 'rgba(254, 243, 199, 0.9)' }}
                      >
                        <span className="inline-flex items-center gap-1"><Coffee size={11} />{brk.label || 'Break'}</span>
                      </td>
                      <td colSpan={days.length} className="px-4 py-2 text-center text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        {brk.label || 'Break'} · {formatPeriodTimeRange({ start: brk.start, end: brk.end })}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[11px]"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
      >
        <span>Click empty cell to schedule · Drag to empty cell to move · Drag onto another slot card to swap · Hold Alt/Ctrl + drag to copy</span>
        <span>Hover card for Edit, Duplicate, Toggle, or Delete</span>
      </div>
    </div>
  )
}

const TimetableCell = ({ slot, isSwapTarget, onDragSwapOver, onDragSwapLeave, onDropSwap, onToggle, onEdit, onDelete, onDuplicate }) => {
  const color = subjectColor(slot.subject_id)

  const handleDragStart = (e, targetSlot) => {
    e.dataTransfer.setData('application/json', JSON.stringify(targetSlot))
    e.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div
      draggable={true}
      onDragStart={(e) => handleDragStart(e, slot)}
      onDragOver={onDragSwapOver}
      onDragLeave={onDragSwapLeave}
      onDrop={onDropSwap}
      className="group relative cursor-grab active:cursor-grabbing overflow-hidden rounded-xl border p-2.5 transition-all hover:shadow-md"
      style={{
        backgroundColor: isSwapTarget ? 'rgba(15, 118, 110, 0.14)' : `${color}12`,
        borderColor: isSwapTarget ? '#0f766e' : `${color}38`,
        borderLeft: `3.5px solid ${color}`,
        boxShadow: isSwapTarget ? '0 0 0 2px #0f766e' : undefined,
        opacity: slot.is_active ? 1 : 0.55,
      }}
      title={`${slot.subject_name} • ${slot.teacher_name} • ${slot.class_name} ${slot.section_name}${slot.room_number ? ` • Room ${slot.room_number}` : ''}${slot.assignment_active === false ? ' • Assignment Paused' : ''}`}
    >
      {isSwapTarget && (
        <div className="mb-1 flex items-center gap-1 rounded bg-teal-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
          <ArrowLeftRight size={9} />Drop to swap
        </div>
      )}
      {/* compact top-right floating hover actions (preserves card readability) */}
      <div
        className="absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded-lg border px-1 py-0.5 opacity-0 shadow-sm backdrop-blur-sm transition-opacity group-hover:opacity-100"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      >
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onEdit(slot) }}
          className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--color-text-primary)' }}
          title="Edit Slot"
        >
          <Pencil size={11} />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDuplicate(slot) }}
          className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
          style={{ color: 'var(--color-text-primary)' }}
          title="Duplicate Slot"
        >
          <Copy size={11} />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggle(slot) }}
          className="rounded px-1.5 py-0.5 text-[9px] font-bold hover:opacity-80"
          style={{ backgroundColor: slot.is_active ? '#fef3c7' : '#d1fae5', color: slot.is_active ? '#92400e' : '#065f46' }}
          title={slot.is_active ? 'Pause Slot' : 'Activate Slot'}
        >
          {slot.is_active ? 'Off' : 'On'}
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onDelete(slot.id) }}
          className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
          title="Delete Slot"
        >
          <Trash2 size={11} />
        </button>
      </div>

      <div className="flex items-start justify-between gap-1">
        <p className="truncate text-xs font-bold leading-snug pr-2" style={{ color: 'var(--color-text-primary)' }}>
          {slot.subject_name}
        </p>
        <div className="flex items-center gap-1 flex-shrink-0">
          {slot.assignment_active === false && (
            <span className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-amber-100 text-amber-800" title="Linked teacher assignment is inactive">
              Assign Off
            </span>
          )}
          {!slot.is_active && (
            <span className="rounded px-1.5 py-0.5 text-[9px] font-bold bg-red-100 text-red-700">
              Off
            </span>
          )}
        </div>
      </div>

      <p className="mt-0.5 truncate text-[11px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
        {slot.teacher_name}
      </p>

      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {slot.section_name && (
          <span
            className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' }}
          >
            {slot.class_name}{slot.class_stream ? ` (${slot.class_stream.charAt(0).toUpperCase()})` : ''} {slot.section_name}
          </span>
        )}
        {slot.room_number && (
          <span
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: `${color}18`, color }}
          >
            <MapPin size={9} />{slot.room_number}
          </span>
        )}
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Timetable List
 ════════════════════════════════════════════════════════════════════════════ */
const TimetableList = ({ slots, onToggle, onEdit, onDelete, onDuplicate }) => {
  const grouped = useMemo(() => {
    const g = {}
    slots.forEach((s) => {
      const d = s.day_of_week
      if (!g[d]) g[d] = []
      g[d].push(s)
    })
    return g
  }, [slots])

  return (
    <div className="space-y-4">
      {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].filter((d) => grouped[d]).map((d) => {
        const daySlots = (grouped[d] || []).slice().sort((a, b) => a.period_number - b.period_number)
        return (
          <section key={d} className="rounded-[24px] border p-4" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-4 w-1.5 rounded-full bg-teal-600" />
                <h3 className="text-xs font-extrabold uppercase tracking-widest" style={{ color: 'var(--color-text-primary)' }}>
                  {DAY_FULL[d]}
                </h3>
              </div>
              <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>
                {daySlots.length} slot{daySlots.length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {daySlots.map((slot) => (
                <TimetableListRow key={slot.id} slot={slot} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} onDuplicate={onDuplicate} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

const TimetableListRow = ({ slot, onToggle, onEdit, onDelete, onDuplicate }) => {
  const color = subjectColor(slot.subject_id)
  return (
    <div
      className="flex items-center gap-3 rounded-2xl border p-3.5 transition-all hover:shadow-sm"
      style={{
        borderColor: 'var(--color-border)',
        backgroundColor: 'var(--color-surface-raised)',
        borderLeft: `4px solid ${color}`,
        opacity: slot.is_active ? 1 : 0.55,
      }}
    >
      <div className="flex h-10 w-10 flex-shrink-0 flex-col items-center justify-center rounded-xl text-xs font-extrabold" style={{ backgroundColor: `${color}18`, color }}>
        P{slot.period_number}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{slot.subject_name}</p>
        <p className="truncate text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          {slot.teacher_name} · {slot.class_name}{slot.class_stream ? ` (${slot.class_stream.charAt(0).toUpperCase() + slot.class_stream.slice(1)})` : ''} {slot.section_name}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
          <span className="inline-flex items-center gap-1"><Clock size={10} />{formatTime(slot.start_time)} – {formatTime(slot.end_time)}</span>
          {slot.room_number && (
            <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: `${color}15`, color }}>
              <MapPin size={9} />{slot.room_number}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onEdit(slot)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10" title="Edit"><Pencil size={13} /></button>
        <button type="button" onClick={() => onDuplicate(slot)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10" title="Duplicate"><Copy size={13} /></button>
        <button type="button" onClick={() => onDelete(slot.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-600" title="Delete"><Trash2 size={13} /></button>
        <button
          type="button"
          onClick={() => onToggle(slot)}
          className="flex-shrink-0 rounded-xl px-2 py-0.5 text-[10px] font-semibold transition-all ml-1"
          style={{ backgroundColor: slot.is_active ? '#d1fae5' : '#fee2e2', color: slot.is_active ? '#065f46' : '#991b1b' }}
        >
          {slot.is_active ? 'Active' : 'Off'}
        </button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Workflow helpers
════════════════════════════════════════════════════════════════════════════ */
const STATUS_META = {
  approved:  { bg: 'rgba(16,185,129,0.1)', text: '#059669', border: 'rgba(16,185,129,0.25)', strip: '#10b981', icon: CheckCircle2, label: 'Approved' },
  rejected:  { bg: 'rgba(239,68,68,0.1)',  text: '#dc2626', border: 'rgba(239,68,68,0.25)',  strip: '#ef4444', icon: XCircle,      label: 'Rejected' },
  cancelled: { bg: 'rgba(107,114,128,0.1)', text: '#4b5563', border: 'rgba(107,114,128,0.25)', strip: '#6b7280', icon: RotateCcw,   label: 'Revoked'  },
  pending:   { bg: 'rgba(245,158,11,0.1)', text: '#b45309', border: 'rgba(245,158,11,0.25)', strip: '#f59e0b', icon: AlertTriangle, label: 'Pending'  },
}

const WorkflowSection = ({ title, icon, items, loading, renderItem, emptyTitle, emptyDesc, pendingCount, children }) => {
  const SectionIcon = icon
  const list  = items ?? []
  const total   = list.length
  const pending = pendingCount ?? list.filter(i => i.status === 'pending').length
  return (
    <section className="flex flex-col overflow-hidden rounded-3xl border transition-all duration-300"
      style={{ borderColor: pending > 0 ? 'rgba(245,158,11,0.4)' : 'var(--color-border)', backgroundColor: 'var(--color-surface)',
               boxShadow: pending > 0 ? '0 0 0 1px rgba(245,158,11,0.15), 0 4px 24px rgba(245,158,11,0.08)' : undefined }}>
      {/* Section header */}
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl"
            style={{ background: 'linear-gradient(135deg,#0f766e,#0d9488)', color: '#fff' }}>
            <SectionIcon size={15} />
          </div>
          <div>
            <h2 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{title}</h2>
            <p className="text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>{total} total record{total !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pending > 0 && (
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold"
              style={{ backgroundColor: 'rgba(245,158,11,0.15)', color: '#b45309', border: '1px solid rgba(245,158,11,0.3)' }}>
              <AlertTriangle size={10} />{pending} pending
            </span>
          )}
          {total > 0 && pending === 0 && (
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold"
              style={{ backgroundColor: 'rgba(16,185,129,0.1)', color: '#059669', border: '1px solid rgba(16,185,129,0.2)' }}>
              <CheckCircle2 size={10} />All clear
            </span>
          )}
        </div>
      </div>
      {/* Section body */}
      <div className="flex-1 overflow-y-auto p-4" style={{ maxHeight: 480 }}>
        {loading ? <GridSkeleton rows={2} /> : !list.length ? (
          <EmptyState icon={SectionIcon} title={emptyTitle} description={emptyDesc} />
        ) : (
          children || <div className="space-y-3">{list.map(renderItem)}</div>
        )}
      </div>
    </section>
  )
}


const LeaveRequestCard = ({ item, onInspect, onApprove, onReject, onRevoke, onOpenDocument }) => {
  const sm = STATUS_META[item.status] || STATUS_META.pending
  const StatusIcon = sm.icon
  const initials = item.teacher_name
    ? item.teacher_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'T'
  const leaveTypeLabel = (item.leave_type || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())

  const LEAVE_COLORS = { casual: '#6366f1', sick: '#0ea5e9', emergency: '#ef4444', earned: '#10b981', without_pay: '#6b7280' }
  const leaveColor = LEAVE_COLORS[item.leave_type] || '#0f766e'

  return (
    <article
      onClick={onInspect}
      className="relative overflow-hidden rounded-2xl border transition-all duration-200 hover:shadow-md cursor-pointer"
      style={{ borderColor: sm.border, backgroundColor: 'var(--color-surface)' }}>
      {/* Status strip */}
      <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl" style={{ backgroundColor: sm.strip }} />

      <div className="pl-4 pr-4 py-4 flex gap-3">
        {/* Avatar */}
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
          style={{ background: `linear-gradient(135deg, ${leaveColor}, ${leaveColor}cc)` }}>
          {initials}
        </div>

        {/* Body */}
        <div className="min-w-0 flex-1">
          {/* Row 1: Name + status */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{item.teacher_name}</span>
              <span className="ml-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{ backgroundColor: `${leaveColor}18`, color: leaveColor }}>
                {leaveTypeLabel} Leave
              </span>
            </div>
            <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border"
              style={{ backgroundColor: sm.bg, color: sm.text, borderColor: sm.border }}>
              <StatusIcon size={10} />{sm.label}
            </span>
          </div>

          {/* Row 2: Date timeline */}
          <div className="mt-2 flex items-center gap-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
            <span className="flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <CalendarRange size={11} />{item.from_date}
            </span>
            <ArrowRight size={12} className="flex-shrink-0 opacity-40" />
            <span className="flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <CalendarRange size={11} />{item.to_date}
            </span>
            <span className="ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black"
              style={{ backgroundColor: `${leaveColor}15`, color: leaveColor }}>
              {Number(item.days_count || 0)}d
            </span>
          </div>

          {/* Row 3: Reason */}
          {item.reason && (
            <div className="mt-2.5 rounded-xl px-3 py-2 text-[11px] italic leading-relaxed"
              style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', borderLeft: `3px solid ${sm.strip}` }}>
              “{item.reason}”
            </div>
          )}
          {item.review_note && (
            <p className="mt-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
              <span className="font-semibold">Note:</span> {item.review_note}
            </p>
          )}
          {onOpenDocument && (
            <div className="mt-2">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onOpenDocument() }}
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold hover:opacity-80"
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
              >
                <Paperclip size={11} />Supporting Document
              </button>
            </div>
          )}

          {/* Row 4: Actions */}
          {item.status === 'pending' && (
            <div className="mt-3 flex items-center justify-end gap-2">
              <button type="button" onClick={(e) => { e.stopPropagation(); onReject?.() }}
                className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all hover:bg-red-50 hover:text-red-600 hover:border-red-300 active:scale-95"
                style={{ color: 'var(--color-text-primary)', borderColor: 'var(--color-border)' }}>
                <XCircle size={13} />Reject
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); onApprove?.() }}
                className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: 'linear-gradient(135deg,#0f766e,#0d9488)', boxShadow: '0 2px 8px rgba(15,118,110,0.4)' }}>
                <CheckCircle2 size={13} />Approve
              </button>
            </div>
          )}
          {item.status === 'approved' && (
            <div className="mt-3 flex items-center justify-between gap-2">
              {item.reviewed_by_name ? (
                <p className="text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Reviewed by <span className="font-semibold">{item.reviewed_by_name}</span>
                </p>
              ) : <span />}
              {onRevoke && (
                <button type="button" onClick={(e) => { e.stopPropagation(); onRevoke() }}
                  className="flex items-center gap-1.5 rounded-xl border px-3 py-1 text-[11px] font-semibold text-amber-700 border-amber-300 hover:bg-amber-50 transition-all active:scale-95">
                  <RotateCcw size={12} />Revoke
                </button>
              )}
            </div>
          )}
          {item.status !== 'pending' && item.status !== 'approved' && item.reviewed_by_name && (
            <p className="mt-2 text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
              Reviewed by <span className="font-semibold">{item.reviewed_by_name}</span>
            </p>
          )}
        </div>
      </div>
    </article>
  )
}

const CorrectionRequestCard = ({ item, isStudent = false, onApprove, onReject, onOpenDocument }) => {
  const sm = STATUS_META[item.status] || STATUS_META.pending
  const StatusIcon = sm.icon
  const name    = isStudent ? item.student_name  : item.teacher_name
  const role    = isStudent ? 'Student' : 'Teacher'
  const admInfo = isStudent ? (item.admission_no ? `#${item.admission_no}` : '') : ''
  const fieldLabel = (item.field_name || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  const reasonText = item.reason || item.change_reason
  const reviewNoteText = item.review_note || item.admin_response
  const initials = name ? name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : role[0]
  const avatarColor = isStudent ? 'linear-gradient(135deg,#6366f1,#4f46e5)' : 'linear-gradient(135deg,#0ea5e9,#0284c7)'

  return (
    <article className="relative overflow-hidden rounded-2xl border transition-all duration-200 hover:shadow-md"
      style={{ borderColor: sm.border, backgroundColor: 'var(--color-surface)' }}>
      {/* Status strip */}
      <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl" style={{ backgroundColor: sm.strip }} />

      <div className="pl-4 pr-4 py-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
              style={{ background: avatarColor }}>{initials}</div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{name}</p>
              <p className="text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                {role}{admInfo ? ` · ${admInfo}` : ''}
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border"
            style={{ backgroundColor: sm.bg, color: sm.text, borderColor: sm.border }}>
            <StatusIcon size={10} />{sm.label}
          </span>
        </div>

        {/* Field label */}
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[10px] uppercase font-black tracking-widest" style={{ color: 'var(--color-text-secondary)' }}>Field</span>
          <span className="rounded-lg px-2.5 py-0.5 text-xs font-bold"
            style={{ backgroundColor: 'rgba(3,105,161,0.08)', color: '#0369a1', border: '1px solid rgba(3,105,161,0.15)' }}>
            {fieldLabel}
          </span>
        </div>

        {/* Diff comparison */}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="rounded-xl p-3 border" style={{ borderColor: 'rgba(239,68,68,0.2)', backgroundColor: 'rgba(239,68,68,0.04)' }}>
            <p className="text-[9px] uppercase font-black tracking-wider mb-1" style={{ color: '#dc2626' }}>Current</p>
            <p className="text-xs font-medium line-through decoration-red-400/60" style={{ color: 'var(--color-text-primary)' }}>
              {item.current_value || <span style={{ opacity: 0.4 }}>— empty —</span>}
            </p>
          </div>
          <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full"
            style={{ background: 'linear-gradient(135deg,#0f766e,#0d9488)', color: '#fff' }}>
            <ArrowRight size={13} />
          </div>
          <div className="rounded-xl p-3 border" style={{ borderColor: 'rgba(16,185,129,0.25)', backgroundColor: 'rgba(16,185,129,0.06)' }}>
            <p className="text-[9px] uppercase font-black tracking-wider mb-1 text-emerald-600">Requested</p>
            <p className="text-xs font-bold text-emerald-600">{item.requested_value}</p>
          </div>
        </div>

        {/* Reason */}
        {reasonText && (
          <div className="mt-3 rounded-xl px-3 py-2 text-[11px] italic leading-relaxed"
            style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', borderLeft: `3px solid ${sm.strip}` }}>
            “{reasonText}”
          </div>
        )}
        {reviewNoteText && (
          <p className="mt-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
            <span className="font-semibold">Admin Note:</span> {reviewNoteText}
          </p>
        )}
        {onOpenDocument && (
          <div className="mt-2">
            <button
              type="button"
              onClick={onOpenDocument}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold hover:opacity-80"
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
            >
              <Paperclip size={11} />Supporting Document
            </button>
          </div>
        )}

        {/* Actions */}
        {item.status === 'pending' && (
          <div className="mt-3 flex items-center justify-end gap-2">
            <button onClick={onReject}
              className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all hover:bg-red-50 hover:text-red-600 hover:border-red-300 active:scale-95"
              style={{ color: 'var(--color-text-primary)', borderColor: 'var(--color-border)' }}>
              <XCircle size={13} />Reject
            </button>
            <button onClick={onApprove}
              className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition-all hover:opacity-90 active:scale-95"
              style={{ background: 'linear-gradient(135deg,#0f766e,#0d9488)', boxShadow: '0 2px 8px rgba(15,118,110,0.4)' }}>
              <CheckCircle2 size={13} />Approve
            </button>
          </div>
        )}
        {item.status !== 'pending' && item.reviewed_by_name && (
          <p className="mt-2 text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
            Reviewed by <span className="font-semibold">{item.reviewed_by_name}</span>
          </p>
        )}
      </div>
    </article>
  )
}

const HomeworkCard = ({ item, onStatusChange, onOpenAttachment }) => {
  const total     = Number(item.student_count   || 0)
  const submitted = Number(item.submitted_count || 0)
  const pct       = total > 0 ? Math.round((submitted / total) * 100) : 0
  const subjectColor = SUBJECT_COLORS[(item.subject_id || 0) % SUBJECT_COLORS.length]

  const today    = new Date().toISOString().slice(0, 10)
  const due      = item.due_date || ''
  const parsedDue = due ? new Date(due) : null
  const daysLeft = parsedDue && !Number.isNaN(parsedDue.getTime()) ? Math.ceil((parsedDue - new Date(today)) / 86400000) : null
  const urgency  = daysLeft === null ? null : daysLeft < 0 ? 'overdue' : daysLeft <= 2 ? 'soon' : 'ok'
  const urgencyStyle = {
    overdue: { bg: 'rgba(239,68,68,0.1)',   text: '#dc2626', label: `Overdue by ${Math.abs(daysLeft)}d` },
    soon:    { bg: 'rgba(245,158,11,0.1)',  text: '#b45309', label: daysLeft === 0 ? 'Due today' : `${daysLeft}d left` },
    ok:      { bg: 'rgba(16,185,129,0.1)',  text: '#059669', label: `${daysLeft}d left` },
  }[urgency] || { bg: 'transparent', text: 'inherit', label: due }

  const statusMeta = item.status === 'active'
    ? { bg: 'rgba(16,185,129,0.1)', text: '#059669', border: 'rgba(16,185,129,0.25)', label: 'Active' }
    : item.status === 'completed'
    ? { bg: 'rgba(99,102,241,0.1)', text: '#4f46e5', border: 'rgba(99,102,241,0.25)', label: 'Completed' }
    : { bg: '#f3f4f6', text: '#6b7280', border: '#e5e7eb', label: item.status }

  return (
    <article className="relative overflow-hidden rounded-2xl border transition-all duration-200 hover:shadow-md"
      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
      {/* Subject color strip */}
      <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl" style={{ backgroundColor: subjectColor }} />

      <div className="pl-4 pr-4 py-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>{item.title}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              by <span className="font-semibold">{item.teacher_name}</span>
            </p>
          </div>
          <span className="flex-shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold border"
            style={{ backgroundColor: statusMeta.bg, color: statusMeta.text, borderColor: statusMeta.border }}>
            {statusMeta.label}
          </span>
        </div>

        {/* Chips row */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg px-2 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>
            {item.class_name}{item.class_stream ? ` (${item.class_stream[0].toUpperCase()})` : ''} – {item.section_name}
          </span>
          <span className="rounded-lg px-2 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: `${subjectColor}15`, color: subjectColor, border: `1px solid ${subjectColor}30` }}>
            {item.subject_name}
          </span>
          {due && (
            <span className="ml-auto flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: urgencyStyle.bg, color: urgencyStyle.text }}>
              <Clock size={9} />{urgencyStyle.label}
            </span>
          )}
        </div>

        {/* Submission progress */}
        {total > 0 && (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span style={{ color: 'var(--color-text-secondary)' }}>Submissions</span>
              <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                {submitted} / {total} students ({pct}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: pct >= 80 ? '#10b981' : pct >= 40 ? '#f59e0b' : subjectColor }} />
            </div>
          </div>
        )}

        {/* Admin Actions */}
        {(onOpenAttachment || onStatusChange) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--color-border)' }}>
            <div>
              {onOpenAttachment && (
                <button
                  type="button"
                  onClick={onOpenAttachment}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold hover:opacity-80"
                  style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                >
                  <Paperclip size={11} />Attachment
                </button>
              )}
            </div>
            {onStatusChange && (
              <div className="flex items-center gap-1.5">
                {item.status === 'active' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStatusChange(item, 'completed')}
                      className="rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                    >
                      Mark Completed
                    </button>
                    <button
                      type="button"
                      onClick={() => onStatusChange(item, 'cancelled')}
                      className="rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold text-red-600 border-red-200 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  </>
                )}
                {item.status !== 'active' && (
                  <button
                    type="button"
                    onClick={() => onStatusChange(item, 'active')}
                    className="rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 border-teal-200 hover:bg-teal-50"
                  >
                    Reopen
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

const StatCard = ({ icon, label, value, color, onClick }) => {
  const StatIcon = icon
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-3 p-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 ${onClick ? 'cursor-pointer hover:border-teal-400 transition-colors' : ''}`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
        <StatIcon size={18} className="text-white" />
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900 dark:text-gray-100">{value ?? '—'}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  )
}

const SmallSelect = ({ value, onChange, options }) => (
  <select
    value={value}
    onChange={onChange}
    className="min-h-9 rounded-2xl px-3 text-xs font-semibold"
    style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text-primary)' }}
  >
    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
)

const GridSkeleton = ({ rows = 3 }) => (
  <div className="space-y-2">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-16 animate-pulse rounded-[22px]" style={{ backgroundColor: 'var(--color-surface-raised)' }} />
    ))}
  </div>
)

export default AdminTeacherControlPage
