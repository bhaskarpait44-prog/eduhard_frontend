import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Clock3,
  Eye,
  EyeOff,
  Lock,
  MessageSquareQuote,
  PencilLine,
  Quote,
  RefreshCw,
  RotateCcw,
  Search,
  UserRound,
  X,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useAuthStore from '@/store/authStore'
import useTeacherStudents from '@/hooks/useTeacherStudents'
import * as teacherApi from '@/api/teacherApi'
import RemarkForm from '@/components/teacher/RemarkForm'
import PageHeader from '@/components/ui/PageHeader'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import Textarea from '@/components/ui/Textarea'
import EmptyState from '@/components/ui/EmptyState'
import { ROUTES } from '@/constants/app'

const getTodayLocalDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const StudentRemarks = () => {
  usePageTitle('Student Remarks')

  const { toastSuccess, toastError } = useToast()
  const user = useAuthStore((state) => state.user)
  const { students, sections, loadingList } = useTeacherStudents()
  const [searchParams] = useSearchParams()
  const preselectedStudent = searchParams.get('student') || ''

  const [remarks, setRemarks] = useState([])
  const [loadingRemarks, setLoadingRemarks] = useState(true)
  const [remarksError, setRemarksError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [form, setForm] = useState(() => ({
    student_id: preselectedStudent,
    remark_type: 'general',
    remark_text: '',
    visibility: 'private',
    date: getTodayLocalDate(),
  }))
  const [filters, setFilters] = useState({
    sectionKey: '',
    studentId: preselectedStudent,
    type: '',
    visibility: '',
    search: '',
  })
  const [editingRemark, setEditingRemark] = useState(null)
  const [editText, setEditText] = useState('')
  const [editVisibility, setEditVisibility] = useState('private')

  const loadRemarks = useCallback(async (studentId = null, silent = false) => {
    if (silent) setRefreshing(true)
    else setLoadingRemarks(true)
    setRemarksError(null)
    try {
      const res = studentId
        ? await teacherApi.getTeacherStudentRemarks(studentId)
        : await teacherApi.getTeacherRemarks()
      setRemarks(res?.data?.remarks || [])
      setNowMs(Date.now())
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to load remarks.'
      setRemarksError(msg)
      toastError(msg)
    } finally {
      setLoadingRemarks(false)
      setRefreshing(false)
    }
  }, [toastError])

  useEffect(() => {
    let active = true
    const req = filters.studentId
      ? teacherApi.getTeacherStudentRemarks(filters.studentId)
      : teacherApi.getTeacherRemarks()

    req
      .then((res) => {
        if (!active) return
        setRemarks(res?.data?.remarks || [])
        setRemarksError(null)
        setNowMs(Date.now())
      })
      .catch((err) => {
        if (!active) return
        setRemarksError(err?.response?.data?.message || err?.message || 'Failed to load remarks.')
      })
      .finally(() => {
        if (active) setLoadingRemarks(false)
      })

    return () => { active = false }
  }, [filters.studentId])

  const scopedFilterStudents = useMemo(() => {
    const base = filters.sectionKey
      ? students.filter((s) => `${s.class_id}:${s.section_id}` === filters.sectionKey)
      : students
    return base.map((student) => ({
      value: String(student.id),
      label: `${student.first_name} ${student.last_name} · ${student.class_name} ${student.section_name}`,
    }))
  }, [students, filters.sectionKey])

  const effectiveFilterStudentId = useMemo(() => {
    if (!filters.studentId) return ''
    if (!filters.sectionKey) return filters.studentId
    return scopedFilterStudents.some((s) => s.value === filters.studentId) ? filters.studentId : ''
  }, [filters.studentId, filters.sectionKey, scopedFilterStudents])

  const filteredRemarks = useMemo(() => remarks.filter((remark) => {
    const q = filters.search.trim().toLowerCase()
    const searchText = `${remark.first_name} ${remark.last_name} ${remark.remark_text} ${remark.teacher_name} ${remark.roll_number || ''}`.toLowerCase()
    const matchesSection = !filters.sectionKey || `${remark.class_id}:${remark.section_id}` === filters.sectionKey
    const matchesStudent = !effectiveFilterStudentId || String(remark.student_id) === String(effectiveFilterStudentId)
    const matchesType = !filters.type || remark.remark_type === filters.type
    const matchesVisibility = !filters.visibility || remark.visibility === filters.visibility
    const matchesSearch = !q || searchText.includes(q)
    return matchesSection && matchesStudent && matchesType && matchesVisibility && matchesSearch
  }), [remarks, filters.sectionKey, filters.type, filters.visibility, filters.search, effectiveFilterStudentId])

  const kpis = useMemo(() => {
    let shared = 0
    let priv = 0
    let editableCount = 0
    filteredRemarks.forEach((r) => {
      if (r.visibility === 'share_student' || r.visibility === 'share_parent') shared += 1
      else priv += 1
      if (canEditRemark(r, user?.id, nowMs)) editableCount += 1
    })
    return { total: filteredRemarks.length, shared, priv, editableCount }
  }, [filteredRemarks, user?.id, nowMs])

  const hasActiveFilters = Boolean(
    filters.sectionKey || effectiveFilterStudentId || filters.type || filters.visibility || filters.search.trim()
  )

  const resetFilters = () => {
    setFilters({
      sectionKey: '',
      studentId: '',
      type: '',
      visibility: '',
      search: '',
    })
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        icon={MessageSquareQuote}
        title="Student Remarks"
        subtitle="Record and review academic, behavioral, and parent communication notes"
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={() => loadRemarks(effectiveFilterStudentId || null, true)}
          >
            Refresh
          </Button>
        }
      />

      {/* ── KPI Strip ── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Remarks" value={loadingRemarks ? '—' : kpis.total} icon={Quote} color="#0284c7" />
        <StatCard label="Shared with Student" value={loadingRemarks ? '—' : kpis.shared} icon={Eye} color="#10b981" />
        <StatCard label="Private (Staff Only)" value={loadingRemarks ? '—' : kpis.priv} icon={Lock} color="#64748b" />
        <StatCard label="Editable (<24h)" value={loadingRemarks ? '—' : kpis.editableCount} icon={PencilLine} color="#00bc7d" />
      </div>

      {/* ── Create Remark Form ── */}
      <RemarkForm
        students={students}
        sections={sections}
        value={form}
        onChange={(field, value) => setForm((prev) => ({ ...prev, [field]: value }))}
        loading={saving}
        onSubmit={async () => {
          setSaving(true)
          try {
            await teacherApi.createTeacherRemark({
              student_id: Number(form.student_id),
              remark_type: form.remark_type,
              remark_text: form.remark_text.trim(),
              visibility: form.visibility,
              date: form.date,
            })
            toastSuccess('Remark added.')
            setForm((prev) => ({ ...prev, remark_text: '' }))
            await loadRemarks(effectiveFilterStudentId || null)
          } catch (error) {
            toastError(error?.response?.data?.message || error?.message || 'Failed to create remark.')
          } finally {
            setSaving(false)
          }
        }}
      />

      {remarksError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{remarksError}</span>
          </div>
          <Button size="xs" variant="secondary" onClick={() => loadRemarks(effectiveFilterStudentId || null)}>
            Retry
          </Button>
        </div>
      )}

      {/* ── Remarks Filter & Feed Card ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-5"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <div>
            <h2 className="text-base font-bold text-text-primary">Remarks History</h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Filter notes by student, section, category, or visibility. Authors can edit remarks within 24 hours.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasActiveFilters && (
              <Button variant="ghost" size="xs" icon={RotateCcw} onClick={resetFilters} className="text-rose-600 dark:text-rose-400">
                Clear Filters
              </Button>
            )}
            <Badge variant="blue" size="md">
              {filteredRemarks.length} remark{filteredRemarks.length === 1 ? '' : 's'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <Select
            label="Section"
            value={filters.sectionKey}
            onChange={(event) => setFilters((prev) => ({ ...prev, sectionKey: event.target.value, studentId: '' }))}
            options={sections}
            placeholder="All sections"
            className="h-[42px]"
          />
          <Select
            label="Student"
            value={effectiveFilterStudentId}
            onChange={(event) => setFilters((prev) => ({ ...prev, studentId: event.target.value }))}
            options={scopedFilterStudents}
            placeholder="All students"
            className="h-[42px]"
          />
          <Select
            label="Category"
            value={filters.type}
            onChange={(event) => setFilters((prev) => ({ ...prev, type: event.target.value }))}
            options={[
              { value: 'academic', label: 'Academic' },
              { value: 'behavioral', label: 'Behavioral' },
              { value: 'achievement', label: 'Achievement' },
              { value: 'health', label: 'Health' },
              { value: 'parent_communication', label: 'Parent Communication' },
              { value: 'general', label: 'General' },
            ]}
            placeholder="All categories"
            className="h-[42px]"
          />
          <Select
            label="Visibility"
            value={filters.visibility}
            onChange={(event) => setFilters((prev) => ({ ...prev, visibility: event.target.value }))}
            options={[
              { value: 'private', label: 'Private (Staff Only)' },
              { value: 'share_student', label: 'Shared with Student' },
            ]}
            placeholder="All visibility"
            className="h-[42px]"
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              Search
            </label>
            <div className="relative group">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-[var(--color-brand)] transition-colors"
              />
              <input
                type="text"
                value={filters.search}
                onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
                placeholder="Name, roll, or note..."
                className="h-[42px] w-full rounded-xl pl-9 pr-8 text-sm bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand)] transition-colors"
                style={{ borderWidth: '1.5px' }}
              />
              {filters.search && (
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, search: '' }))}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-muted hover:text-text-primary"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div>
          {loadingRemarks || loadingList ? (
            <RemarkSkeleton />
          ) : !filteredRemarks.length ? (
            <EmptyState
              icon={Quote}
              title="No remarks found"
              description="Add a new remark above or adjust your filters to inspect other entries."
              action={hasActiveFilters ? (
                <Button variant="secondary" size="sm" icon={RotateCcw} onClick={resetFilters}>
                  Reset Filters
                </Button>
              ) : null}
            />
          ) : (
            <div className="space-y-3">
              {filteredRemarks.map((remark) => {
                const editable = canEditRemark(remark, user?.id, nowMs)
                const isShared = remark.visibility === 'share_student' || remark.visibility === 'share_parent'
                return (
                  <article
                    key={remark.id}
                    className="rounded-2xl border p-4 sm:p-5 transition-colors hover:border-[var(--color-brand)]/35"
                    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={remarkTypeVariant(remark.remark_type)} size="xs" dot className="capitalize">
                            {remark.remark_type.replace(/_/g, ' ')}
                          </Badge>
                          <Badge variant={isShared ? 'green' : 'grey'} size="xs">
                            {isShared ? <Eye size={11} /> : <EyeOff size={11} />}
                            {isShared ? 'Shared with Student' : 'Private'}
                          </Badge>
                          {remark.is_edited && <Badge variant="amber" size="xs">Edited</Badge>}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={ROUTES.TEACHER_STUDENT_DETAIL.replace(':id', String(remark.student_id))}
                            className="text-sm sm:text-base font-bold text-text-primary hover:text-[var(--color-brand)] transition-colors"
                          >
                            {remark.first_name} {remark.last_name}
                          </Link>
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md border"
                            style={{
                              backgroundColor: 'var(--color-surface)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text-secondary)',
                            }}
                          >
                            {remark.class_name} {remark.section_name} · Roll #{remark.roll_number || '--'}
                          </span>
                        </div>

                        <p className="text-sm leading-relaxed whitespace-pre-line break-words text-text-primary">
                          {remark.remark_text}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1" style={{ color: 'var(--color-text-muted)' }}>
                          <span className="inline-flex items-center gap-1.5">
                            <UserRound size={12} /> {remark.teacher_name}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3 size={12} /> {new Date(remark.created_at).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      {editable && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={PencilLine}
                          onClick={() => {
                            setEditingRemark(remark)
                            setEditText(remark.remark_text)
                            setEditVisibility(remark.visibility === 'share_parent' ? 'share_student' : remark.visibility)
                            setEditError(null)
                          }}
                          className="shrink-0"
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── Edit Remark Modal ── */}
      <Modal
        open={!!editingRemark}
        onClose={() => !savingEdit && setEditingRemark(null)}
        title={editingRemark ? `Edit Remark — ${editingRemark.first_name} ${editingRemark.last_name}` : 'Edit Remark'}
        footer={(
          <>
            <Button
              variant="secondary"
              disabled={savingEdit}
              onClick={() => setEditingRemark(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={savingEdit}
              onClick={async () => {
                if (!editingRemark) return
                if (!editText.trim()) {
                  setEditError('Remark text cannot be empty.')
                  return
                }
                setEditError(null)
                setSavingEdit(true)
                try {
                  await teacherApi.updateTeacherRemark(editingRemark.id, {
                    remark_text: editText.trim(),
                    visibility: editVisibility,
                  })
                  toastSuccess('Remark updated.')
                  setEditingRemark(null)
                  await loadRemarks(effectiveFilterStudentId || null)
                } catch (error) {
                  toastError(error?.response?.data?.message || error?.message || 'Failed to update remark.')
                } finally {
                  setSavingEdit(false)
                }
              }}
            >
              Save Changes
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Select
            label="Visibility"
            value={editVisibility}
            onChange={(event) => setEditVisibility(event.target.value)}
            options={[
              { value: 'private', label: 'Private (Teachers Only)' },
              { value: 'share_student', label: 'Share with Student' },
            ]}
          />
          <Textarea
            label="Remark Text"
            rows={5}
            value={editText}
            onChange={(event) => {
              setEditText(event.target.value)
              if (editError) setEditError(null)
            }}
            error={editError}
            required
          />
        </div>
      </Modal>
    </div>
  )
}

// eslint-disable-next-line no-unused-vars
const StatCard = ({ label, value, icon: Icon, color }) => (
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
    </div>
  </div>
)

const canEditRemark = (remark, userId, nowMs) => {
  const createdAt = new Date(remark.created_at).getTime()
  return Number(remark.teacher_id) === Number(userId) && (nowMs - createdAt <= 24 * 60 * 60 * 1000)
}

const remarkTypeVariant = (type) => {
  if (type === 'academic') return 'blue'
  if (type === 'behavioral') return 'amber'
  if (type === 'achievement') return 'green'
  if (type === 'health') return 'red'
  if (type === 'parent_communication') return 'purple'
  return 'grey'
}

const RemarkSkeleton = () => (
  <div className="space-y-3 animate-pulse">
    {[...Array(4)].map((_, index) => (
      <div key={index} className="h-28 rounded-2xl bg-[var(--color-surface-raised)]" />
    ))}
  </div>
)

export default StudentRemarks
