import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpenText,
  CheckCheck,
  Clock3,
  NotebookPen,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useHomework from '@/hooks/useHomework'
import PageHeader from '@/components/ui/PageHeader'
import Badge from '@/components/ui/Badge'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import HomeworkCard from '@/components/shared/HomeworkCard'
import HomeworkForm from './HomeworkForm'
import HomeworkSubmissions from './HomeworkSubmissions'

const HomeworkList = () => {
  usePageTitle('Homework')

  const { toastSuccess, toastError, toastInfo } = useToast()
  const {
    sections,
    homework,
    loadingBase,
    loadingHomework,
    error,
    savingHomework,
    submissionDrawer,
    getSectionSubjects,
    reloadAll,
    saveHomework,
    cancelHomework,
    loadSubmissions,
    clearSubmissions,
    submitSubmission,
    gradeSubmission,
    sendReminder,
  } = useHomework()

  const [filters, setFilters] = useState({
    search: '',
    sectionKey: '',
    subjectId: '',
    status: '',
  })
  const [formOpen, setFormOpen] = useState(false)
  const [editingHomework, setEditingHomework] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [gradingId, setGradingId] = useState(null)
  const [submittingId, setSubmittingId] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const subjectFilterOptions = useMemo(() => {
    const map = new Map()
    homework.forEach((item) => {
      if (filters.sectionKey && `${item.class_id}:${item.section_id}` !== filters.sectionKey) return
      if (item.subject_id && item.subject_name) {
        map.set(String(item.subject_id), {
          value: String(item.subject_id),
          label: item.subject_name,
        })
      }
    })
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label))
  }, [homework, filters.sectionKey])

  const effectiveSubjectId = useMemo(() => {
    if (!filters.subjectId) return ''
    return subjectFilterOptions.some((s) => s.value === filters.subjectId) ? filters.subjectId : ''
  }, [filters.subjectId, subjectFilterOptions])

  const filteredHomework = useMemo(() => homework.filter((item) => {
    const haystack = `${item.title} ${item.description} ${item.subject_name} ${item.class_name} ${item.section_name}`.toLowerCase()
    const matchesSearch = !filters.search.trim() || haystack.includes(filters.search.trim().toLowerCase())
    const matchesSection = !filters.sectionKey || `${item.class_id}:${item.section_id}` === filters.sectionKey
    const matchesSubject = !effectiveSubjectId || String(item.subject_id) === String(effectiveSubjectId)
    const matchesStatus = filters.status
      ? item.workflow_status === filters.status
      : item.workflow_status !== 'cancelled'
    return matchesSearch && matchesSection && matchesSubject && matchesStatus
  }), [filters.search, filters.sectionKey, filters.status, effectiveSubjectId, homework])

  const stats = useMemo(() => (
    filteredHomework.reduce((acc, item) => {
      acc.total += 1
      acc.pendingStudents += Number(item.pending_count || 0)
      acc.submittedStudents += Number(item.submitted_count || 0)
      if (item.workflow_status === 'overdue') acc.overdue += 1
      return acc
    }, { total: 0, pendingStudents: 0, submittedStudents: 0, overdue: 0 })
  ), [filteredHomework])

  const hasActiveFilters = Boolean(
    filters.search.trim() || filters.sectionKey || effectiveSubjectId || filters.status
  )

  const resetFilters = () => {
    setFilters({
      search: '',
      sectionKey: '',
      subjectId: '',
      status: '',
    })
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await reloadAll()
    } catch (err) {
      toastError(err?.message || 'Unable to refresh homework.')
    } finally {
      setRefreshing(false)
    }
  }

  const handleSaveHomework = async (payload) => {
    try {
      await saveHomework(payload, editingHomework?.id || null)
      toastSuccess(editingHomework ? 'Homework updated.' : 'Homework assigned.')
      setFormOpen(false)
      setEditingHomework(null)
    } catch (err) {
      toastError(err?.message || 'Unable to save homework.')
    }
  }

  const handleOpenSubmissions = async (item) => {
    try {
      await loadSubmissions(item.id)
    } catch (err) {
      toastError(err?.message || 'Unable to load submissions.')
    }
  }

  const handleGrade = async (row, draft) => {
    if (!submissionDrawer.homework) return
    try {
      setGradingId(row.id)
      await gradeSubmission(submissionDrawer.homework.id, {
        submission_id: row.id,
        marks_obtained: draft.marks_obtained === '' ? null : Number(draft.marks_obtained),
        teacher_comment: draft.teacher_comment?.trim() || null,
      })
      toastSuccess(`Saved grade for ${row.first_name} ${row.last_name}.`)
    } catch (err) {
      toastError(err?.message || 'Unable to save grade.')
    } finally {
      setGradingId(null)
    }
  }

  const handleTeacherSubmit = async (row) => {
    if (!submissionDrawer.homework) return
    try {
      setSubmittingId(row.id)
      await submitSubmission(submissionDrawer.homework.id, {
        submission_id: row.id,
      })
      toastSuccess(`Marked ${row.first_name} ${row.last_name} as submitted.`)
    } catch (err) {
      toastError(err?.message || 'Unable to mark homework as submitted.')
    } finally {
      setSubmittingId(null)
    }
  }

  const handleReminder = async (item) => {
    try {
      const data = await sendReminder(item.id)
      toastInfo(`Reminder logged for ${data?.pending_students || 0} pending student(s).`)
      if (submissionDrawer.homework?.id === item.id) {
        await loadSubmissions(item.id)
      }
    } catch (err) {
      toastError(err?.message || 'Unable to log reminder.')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await cancelHomework(deleteTarget.id)
      toastSuccess('Homework deleted.')
      setDeleteTarget(null)
    } catch (err) {
      toastError(err?.message || 'Unable to delete homework.')
    }
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        icon={NotebookPen}
        title="Homework & Assignments"
        subtitle="Create, monitor submissions, and grade student homework"
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={refreshing || loadingBase}
              onClick={handleRefresh}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={NotebookPen}
              onClick={() => {
                setEditingHomework(null)
                setFormOpen(true)
              }}
            >
              Assign Homework
            </Button>
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-200">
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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Assignments" value={loadingHomework ? '—' : stats.total} icon={NotebookPen} color="#00bc7d" />
        <StatCard title="Submitted" value={loadingHomework ? '—' : stats.submittedStudents} icon={CheckCheck} color="#10b981" />
        <StatCard title="Pending" value={loadingHomework ? '—' : stats.pendingStudents} icon={Clock3} color="#f59e0b" />
        <StatCard title="Overdue" value={loadingHomework ? '—' : stats.overdue} icon={AlertTriangle} color="#ef4444" />
      </div>

      {/* ── Filters Card ── */}
      <section
        className="rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4"
        style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={16} style={{ color: 'var(--color-brand)' }} />
            <h2 className="text-sm font-bold text-text-primary">Filter Homework</h2>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <Button variant="ghost" size="xs" icon={RotateCcw} onClick={resetFilters} className="text-rose-600 dark:text-rose-400">
                Clear Filters
              </Button>
            )}
            <Badge variant="blue" size="sm">
              {filteredHomework.length} item{filteredHomework.length === 1 ? '' : 's'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 items-end">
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
                placeholder="Title, subject, or section..."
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

          <Select
            label="Class and Section"
            value={filters.sectionKey}
            onChange={(event) => setFilters((prev) => ({ ...prev, sectionKey: event.target.value, subjectId: '' }))}
            options={sections.map((section) => ({ value: `${section.class_id}:${section.section_id}`, label: section.label }))}
            placeholder="All assigned sections"
            className="h-[42px]"
          />

          <Select
            label="Subject"
            value={effectiveSubjectId}
            onChange={(event) => setFilters((prev) => ({ ...prev, subjectId: event.target.value }))}
            options={subjectFilterOptions}
            placeholder="All subjects"
            className="h-[42px]"
          />

          <Select
            label="Status"
            value={filters.status}
            onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            placeholder="All active & completed"
            className="h-[42px]"
          />
        </div>
      </section>

      {/* ── Homework Cards List ── */}
      <section className="space-y-4">
        {loadingBase || loadingHomework ? (
          [...Array(3)].map((_, index) => (
            <div key={index} className="h-56 animate-pulse rounded-2xl bg-[var(--color-surface-raised)]" />
          ))
        ) : filteredHomework.length === 0 ? (
          <EmptyState
            icon={BookOpenText}
            title="No homework found"
            description="Create a new assignment or adjust your filters to view homework from your assigned sections."
            action={
              hasActiveFilters ? (
                <Button variant="secondary" icon={RotateCcw} onClick={resetFilters}>
                  Reset Filters
                </Button>
              ) : (
                <Button variant="primary" icon={NotebookPen} onClick={() => { setEditingHomework(null); setFormOpen(true) }}>
                  Create Homework
                </Button>
              )
            }
          />
        ) : (
          filteredHomework.map((item) => (
            <HomeworkCard
              key={item.id}
              item={item}
              onEdit={(homeworkItem) => {
                setEditingHomework(homeworkItem)
                setFormOpen(true)
              }}
              onViewSubmissions={handleOpenSubmissions}
              onRemind={handleReminder}
              onDelete={setDeleteTarget}
              isTeacher={true}
            />
          ))
        )}
      </section>

      <HomeworkForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditingHomework(null)
        }}
        onSubmit={handleSaveHomework}
        loading={savingHomework}
        sections={sections}
        getSectionSubjects={getSectionSubjects}
        initialData={editingHomework}
      />

      <HomeworkSubmissions
        open={Boolean(submissionDrawer.homework) || submissionDrawer.loading}
        onClose={() => {
          setGradingId(null)
          setSubmittingId(null)
          clearSubmissions()
        }}
        homework={submissionDrawer.homework}
        submissions={submissionDrawer.submissions}
        summary={submissionDrawer.summary}
        loading={submissionDrawer.loading}
        gradingId={gradingId}
        submittingId={submittingId}
        onTeacherSubmit={handleTeacherSubmit}
        onGrade={handleGrade}
        onRemind={handleReminder}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={savingHomework}
        title="Delete homework?"
        description={`This will permanently delete "${deleteTarget?.title || 'this homework'}" and its submission records.`}
        confirmLabel="Delete Homework"
      />
    </div>
  )
}

// eslint-disable-next-line no-unused-vars
const StatCard = ({ title, value, icon: Icon, color }) => (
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
        {title}
      </p>
      <p className="text-2xl font-bold leading-tight mt-0.5 text-text-primary">{value}</p>
    </div>
  </div>
)

export default HomeworkList
