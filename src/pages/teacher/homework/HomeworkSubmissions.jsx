import { useCallback, useMemo, useRef, useState } from 'react'
import { AlertCircle, BookCheck, Clock3, FileText, Paperclip, Search, Send, X } from 'lucide-react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import SubmissionTracker from '@/components/teacher/SubmissionTracker'
import { cn, formatDate } from '@/utils/helpers'

// ── Summary stat pill ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
const StatPill = ({ icon: Icon, label, value, tone, tint }) => (
  <div
    className="flex flex-col gap-2 rounded-2xl p-3.5"
    style={{ backgroundColor: tint, border: `1px solid ${tone}30` }}
  >
    <div className="flex items-center justify-between">
      <span
        className="text-[10px] font-bold uppercase tracking-[0.14em]"
        style={{ color: tone }}
      >
        {label}
      </span>
      <div
        className="w-6 h-6 rounded-lg flex items-center justify-center"
        style={{ backgroundColor: `${tone}20` }}
      >
        <Icon size={12} style={{ color: tone }} />
      </div>
    </div>
    <p className="text-2xl font-bold leading-none" style={{ color: tone }}>
      {value}
    </p>
  </div>
)

// ── Inline skeleton rows ──────────────────────────────────────────────────
const SkeletonRows = () => (
  <div className="space-y-3 animate-pulse">
    <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--color-surface-raised)', border: '1px solid var(--color-border)' }}>
      <div className="flex gap-2 mb-3">
        <div className="h-5 w-24 rounded-full" style={{ backgroundColor: 'var(--color-border)' }} />
        <div className="h-5 w-20 rounded-full" style={{ backgroundColor: 'var(--color-border)' }} />
      </div>
      <div className="h-3.5 w-64 rounded" style={{ backgroundColor: 'var(--color-border)' }} />
      <div className="grid grid-cols-4 gap-3 mt-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-16 rounded-2xl" style={{ backgroundColor: 'var(--color-border)' }} />
        ))}
      </div>
    </div>
    {[...Array(4)].map((_, i) => (
      <div key={i} className="h-20 rounded-2xl" style={{ backgroundColor: 'var(--color-surface-raised)' }} />
    ))}
  </div>
)

// ── Main component ────────────────────────────────────────────────────────
const HomeworkSubmissions = ({
  open,
  onClose,
  homework,
  submissions,
  summary,
  loading,
  gradingId,
  submittingId,
  onTeacherSubmit,
  onGrade,
  onRemind,
}) => {
  const scrollRef = useRef(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [prevHomeworkId, setPrevHomeworkId] = useState(homework?.id || null)

  if ((homework?.id || null) !== prevHomeworkId) {
    setPrevHomeworkId(homework?.id || null)
    setStatusFilter('all')
    setSearchQuery('')
  }

  const handleTeacherSubmit = useCallback(async (...args) => {
    const el = scrollRef.current
    const top = el?.scrollTop ?? 0
    await onTeacherSubmit(...args)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = top
      })
    })
  }, [onTeacherSubmit])

  const pendingCount = Number(summary?.pending || 0)
  const submittedCount = Number(summary?.submitted || 0)
  const gradedCount = Number(summary?.graded || 0)
  const lateCount = Number(summary?.late || 0)
  const totalCount = pendingCount + submittedCount + gradedCount

  const completionPct = totalCount > 0
    ? Math.round(((submittedCount + gradedCount) / totalCount) * 100)
    : 0

  const filteredSubmissions = useMemo(() => {
    const list = submissions || []
    const q = searchQuery.trim().toLowerCase()
    return list.filter((row) => {
      if (statusFilter === 'late' && !row.is_late) return false
      if (statusFilter !== 'all' && statusFilter !== 'late' && row.status !== statusFilter) return false
      if (!q) return true
      return (
        `${row.first_name || ''} ${row.last_name || ''}`.toLowerCase().includes(q) ||
        String(row.roll_number || '').toLowerCase().includes(q) ||
        String(row.admission_no || '').toLowerCase().includes(q)
      )
    })
  }, [submissions, statusFilter, searchQuery])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={homework ? homework.title : 'Homework Submissions'}
      size="xl"
      scrollRef={scrollRef}
      footer={(
        <div className="flex items-center justify-between w-full">
          <span className="text-xs font-semibold hidden sm:block" style={{ color: 'var(--color-text-muted)' }}>
            {completionPct}% submission rate
          </span>

          <div className="flex items-center gap-2 ml-auto">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="primary"
              onClick={() => onRemind(homework)}
              icon={Send}
              disabled={!homework || pendingCount === 0}
            >
              Remind Pending
              {pendingCount > 0 && (
                <span
                  className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                  style={{ backgroundColor: 'rgba(255,255,255,0.25)', color: '#fff' }}
                >
                  {pendingCount}
                </span>
              )}
            </Button>
          </div>
        </div>
      )}
    >
      {loading ? (
        <SkeletonRows />
      ) : !homework ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <FileText size={20} style={{ color: 'var(--color-text-muted)' }} />
          </div>
          <p className="text-sm font-medium" style={{ color: 'var(--color-text-muted)' }}>
            No homework selected
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* ── Info header ── */}
          <div
            className="rounded-2xl p-4"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="blue">{homework.class_name}{homework.section_name ? ` ${homework.section_name}` : ''}</Badge>
                  <Badge variant="amber">{homework.subject_name}</Badge>
                  {homework.submission_type && (
                    <Badge variant="grey" className="capitalize">{homework.submission_type}</Badge>
                  )}
                  {homework.max_marks != null && (
                    <Badge variant="purple">{Number(homework.max_marks)} marks</Badge>
                  )}
                </div>
                <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                  Due{' '}
                  <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    {formatDate(homework.due_date, 'long')}
                  </span>
                </p>
                {homework.attachment_path && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium bg-[var(--color-surface)] border-[var(--color-border)] text-text-secondary">
                    <Paperclip size={12} className="shrink-0" />
                    <span className="truncate max-w-xs">{homework.attachment_path}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-shrink-0">
                <div className="text-right">
                  <p className="text-2xl font-bold leading-none" style={{ color: 'var(--color-text-primary)' }}>
                    {completionPct}%
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                    submitted
                  </p>
                </div>
                <svg width="44" height="44" viewBox="0 0 44 44" className="rotate-[-90deg]">
                  <circle cx="22" cy="22" r="18" fill="none" stroke="var(--color-border)" strokeWidth="4" />
                  <circle
                    cx="22" cy="22" r="18" fill="none"
                    stroke={completionPct >= 75 ? '#16a34a' : completionPct >= 40 ? '#d97706' : '#ef4444'}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 18}`}
                    strokeDashoffset={`${2 * Math.PI * 18 * (1 - completionPct / 100)}`}
                    style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                  />
                </svg>
              </div>
            </div>

            {/* Stat pills grid — dark mode safe translucent tints */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <StatPill icon={Clock3} label="Pending" value={pendingCount} tone="#f59e0b" tint="rgba(245, 158, 11, 0.12)" />
              <StatPill icon={FileText} label="Submitted" value={submittedCount} tone="#10b981" tint="rgba(16, 185, 129, 0.12)" />
              <StatPill icon={BookCheck} label="Graded" value={gradedCount} tone="#00bc7d" tint="rgba(0, 188, 125, 0.12)" />
              <StatPill icon={AlertCircle} label="Late" value={lateCount} tone="#ef4444" tint="rgba(239, 68, 68, 0.12)" />
            </div>

            <div className="mt-3.5 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--color-border)' }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${completionPct}%`,
                  backgroundColor: completionPct >= 75 ? '#10b981' : completionPct >= 40 ? '#f59e0b' : '#ef4444',
                }}
              />
            </div>
          </div>

          {/* ── Submission Filter Tabs & Student Search ── */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: 'All', count: totalCount },
                { key: 'pending', label: 'Pending', count: pendingCount },
                { key: 'submitted', label: 'Submitted', count: submittedCount },
                { key: 'graded', label: 'Graded', count: gradedCount },
                { key: 'late', label: 'Late', count: lateCount },
              ].map((tab) => {
                const active = statusFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all',
                      active ? 'text-white shadow-sm' : 'hover:bg-[var(--color-surface-raised)]'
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
                        'px-1.5 py-0.5 rounded text-[10px] font-bold',
                        active ? 'bg-white/20 text-white' : 'bg-[var(--color-surface-raised)] text-text-muted'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                )
              })}
            </div>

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
                className="h-9 w-full rounded-xl pl-8 pr-8 text-xs font-medium bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none focus:border-[var(--color-brand)] transition-colors"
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
          </div>

          {/* ── Submission tracker ── */}
          {filteredSubmissions.length > 0 ? (
            <SubmissionTracker
              key={homework.id}
              submissionType={homework.submission_type}
              submissions={filteredSubmissions}
              maxMarks={homework.max_marks != null ? Number(homework.max_marks) : null}
              onTeacherSubmit={handleTeacherSubmit}
              onGrade={onGrade}
              gradingId={gradingId}
              submittingId={submittingId}
            />
          ) : (
            <div
              className="rounded-2xl border border-dashed p-10 text-center text-sm"
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
            >
              No student submissions match this filter.
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

export default HomeworkSubmissions
