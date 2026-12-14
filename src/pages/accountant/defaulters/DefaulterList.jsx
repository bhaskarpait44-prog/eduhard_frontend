import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Download,
  Bell,
  CheckSquare,
  Square,
  Search,
  X,
  AlertTriangle,
  Users,
  Eye,
  Wallet,
  FileSpreadsheet,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useDefaulters from '@/hooks/useDefaulters'
import useSessionStore from '@/store/sessionStore'
import { ROUTES } from '@/constants/app'
import ReminderModal from '@/components/accountant/ReminderModal'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency, formatDate, getInitials } from '@/utils/helpers'
import { downloadBlob } from '@/utils/downloadBlob'
import PageHeader from '@/components/ui/PageHeader'
import StatCard from '@/components/ui/StatCard'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'

const SEVERITY = (balance) => {
  if (balance >= 10000) return { label: 'Critical', variant: 'red' }
  if (balance >= 5000) return { label: 'High', variant: 'amber' }
  return { label: 'Moderate', variant: 'blue' }
}

const DefaulterList = ({ embedded = false, onReminderSent }) => {
  usePageTitle(embedded ? 'Reminder Manager' : 'Defaulters')
  const navigate = useNavigate()
  const { toastSuccess, toastError } = useToast()
  const [scope, setScope] = useState('overdue')
  const { defaulters = [], isLoading = false, error } = useDefaulters({ scope })
  const { currentSession } = useSessionStore()

  const [selected, setSelected] = useState([])
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [selectedClass, setSelectedClass] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [page, setPage] = useState(1)
  const perPage = 10

  useEffect(() => {
    if (error) toastError(error)
  }, [error, toastError])

  useEffect(() => {
    setSelected([])
    setPage(1)
  }, [selectedClass, searchQuery, severityFilter, scope])

  const classes = useMemo(() => {
    const set = new Set(defaulters.map((r) => r.class_name).filter(Boolean))
    return Array.from(set).sort()
  }, [defaulters])

  const filtered = useMemo(() => {
    let list = [...defaulters]
    if (selectedClass) list = list.filter((r) => r.class_name === selectedClass)
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      list = list.filter((r) => r.student_name?.toLowerCase().includes(q) || r.admission_no?.toLowerCase().includes(q))
    }
    if (severityFilter) {
      list = list.filter((r) => SEVERITY(Number(r.balance)).label === severityFilter)
    }
    return list
  }, [defaulters, selectedClass, searchQuery, severityFilter])

  const totalPages = Math.max(Math.ceil(filtered.length / perPage), 1)
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * perPage
    return filtered.slice(start, start + perPage)
  }, [filtered, page])

  const totalDue = useMemo(
    () => filtered.reduce((s, r) => s + Number(r.balance || 0), 0),
    [filtered]
  )
  const criticalCount = useMemo(
    () => filtered.filter((r) => Number(r.balance) >= 10000).length,
    [filtered]
  )

  const toggleAll = () =>
    setSelected(selected.length === filtered.length && filtered.length > 0 ? [] : filtered.map((r) => r.student_id))

  const toggleOne = (studentId) => {
    setSelected((prev) => prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId])
  }

  const send = async ({ type, message }) => {
    if (selected.length === 0) return
    setSending(true)
    try {
      const res = await accountantApi.sendReminderBulk({ student_ids: selected, type, message })
      const sentCount = res?.data?.sent ?? selected.length
      toastSuccess(res?.message || `Reminder sent to ${sentCount} student(s)`)
      setOpen(false)
      setSelected([])
      if (onReminderSent) onReminderSent()
    } catch (err) {
      toastError(err?.message || 'Failed to send fee reminders')
    } finally {
      setSending(false)
    }
  }

  const handleDownloadPdf = async () => {
    setDownloading(true)
    try {
      const response = await accountantApi.downloadDefaultersPdf({
        session_id: currentSession?.id,
        scope,
        search: searchQuery.trim() || undefined,
        severity: severityFilter || undefined,
        class_id: selectedClass
          ? defaulters.find((d) => d.class_name === selectedClass)?.class_id
          : undefined,
      })
      downloadBlob(response, `Defaulters_List_${new Date().toISOString().split('T')[0]}.pdf`)
      toastSuccess('Defaulters PDF downloaded')
    } catch (err) {
      toastError(err?.message || 'Failed to download defaulters PDF')
    } finally {
      setDownloading(false)
    }
  }

  const handleExportCsv = () => {
    if (filtered.length === 0) return toastError('No defaulters to export')
    const headers = ['Admission No', 'Student Name', 'Class', 'Section', 'Severity', 'Total Due', 'First Due Date', 'Days Overdue', 'Overdue Invoices', 'Open Invoices']
    const csvLines = [
      headers.join(','),
      ...filtered.map((row) => [
        row.admission_no || '',
        row.student_name || '',
        row.class_name || '',
        row.section_name || '',
        SEVERITY(Number(row.balance)).label,
        Number(row.balance || 0).toFixed(2),
        row.first_due_date || '',
        row.max_days_overdue ?? 0,
        row.overdue_invoices ?? 0,
        row.open_invoices ?? 0,
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ]
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `defaulters-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toastSuccess(`Exported ${filtered.length} defaulter(s)`)
  }

  const clearFilters = () => {
    setSelectedClass('')
    setSearchQuery('')
    setSeverityFilter('')
    setPage(1)
  }

  const hasFilters = selectedClass || searchQuery || severityFilter
  const allSelected = filtered.length > 0 && selected.length === filtered.length

  const toolbarActions = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        icon={FileSpreadsheet}
        disabled={filtered.length === 0}
        onClick={handleExportCsv}
      >
        Export CSV
      </Button>
      <Button
        variant="secondary"
        size="sm"
        icon={Download}
        disabled={downloading || filtered.length === 0}
        loading={downloading}
        onClick={handleDownloadPdf}
      >
        {downloading ? 'Preparing...' : 'Export PDF'}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        icon={allSelected ? CheckSquare : Square}
        onClick={toggleAll}
        disabled={filtered.length === 0}
      >
        {allSelected ? 'Deselect All' : 'Select All'}
      </Button>
      <Button
        size="sm"
        icon={Bell}
        disabled={selected.length === 0}
        onClick={() => setOpen(true)}
      >
        Send Reminders {selected.length > 0 ? `(${selected.length})` : ''}
      </Button>
    </div>
  )

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title="Defaulter Management"
          subtitle="Track overdue fee dues, review student accounts, and dispatch reminders to guardians"
          action={toolbarActions}
        />
      ) : (
        <div className="flex justify-end">{toolbarActions}</div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Defaulters" value={filtered.length} sub={`${classes.length} classes`} />
        <StatCard label="Total Outstanding" value={formatCurrency(totalDue)} color="var(--color-brand)" />
        <StatCard label="Critical Defaulters" value={criticalCount} sub="Balance >= ₹10K" color="var(--color-danger)" />
        <StatCard label="Selected Students" value={selected.length} sub="for bulk reminder" color="var(--color-brand)" />
      </div>

      {/* Filters Card */}
      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[200px]">
            <Input
              label="Search Student"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or admission no..."
              icon={Search}
            />
          </div>

          <div className="flex-1 min-w-[150px]">
            <Select
              label="Class"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              placeholder="All classes"
              options={classes.map((c) => ({ value: c, label: c }))}
            />
          </div>

          <div className="flex-1 min-w-[160px]">
            <Select
              label="Severity Level"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              placeholder="All severities"
              options={[
                { value: 'Critical', label: 'Critical (>= ₹10K)' },
                { value: 'High', label: 'High (>= ₹5K)' },
                { value: 'Moderate', label: 'Moderate (< ₹5K)' },
              ]}
            />
          </div>

          <div className="min-w-[200px]">
            <Select
              label="Due Date Scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              options={[
                { value: 'overdue', label: 'Overdue Only (Past Due)' },
                { value: 'current_month', label: 'Include Due This Month' },
              ]}
            />
          </div>

          {hasFilters && (
            <Button variant="secondary" icon={X} onClick={clearFilters}>
              Reset
            </Button>
          )}
        </div>
      </Card>

      {/* Results Card */}
      <Card
        title="Defaulter Students"
        headerAction={
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
              {filtered.length} student(s)
            </span>
            <Badge variant="red" dot={false}>
              <span className="inline-flex items-center gap-1">
                <AlertTriangle size={11} /> {scope === 'overdue' ? 'Overdue Dues' : 'Due & Overdue'}
              </span>
            </Badge>
          </div>
        }
      >
        {isLoading ? (
          <TableSkeleton rows={6} cols={8} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No defaulters match your filters"
            description={
              scope === 'overdue'
                ? 'No students have past-due unpaid invoices right now.'
                : 'All students matching these filters are up to date.'
            }
            className="border-0 py-10"
          />
        ) : (
          <div className="-mx-5 -mb-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                    <th className="px-4 py-3 w-10">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        className="h-4 w-4 rounded border-border text-brand cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Student Details</th>
                    <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Class</th>
                    <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Severity</th>
                    <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Total Due</th>
                    <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Overdue Since</th>
                    <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Invoices</th>
                    <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                  {paginatedRows.map((record) => {
                    const sev = SEVERITY(Number(record.balance))
                    const checked = selected.includes(record.student_id)
                    return (
                      <tr key={record.student_id} className="hover:bg-surface-raised/60 transition-colors">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOne(record.student_id)}
                            className="h-4 w-4 rounded border-border text-brand cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                              style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-brand)' }}
                            >
                              {getInitials(record.student_name)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm truncate" style={{ color: 'var(--color-text-primary)' }}>
                                {record.student_name}
                              </p>
                              <p className="text-xs mt-0.5 font-mono" style={{ color: 'var(--color-text-muted)' }}>
                                {record.admission_no || '-'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                          {record.class_name || '—'}{record.section_name ? ` · ${record.section_name}` : ''}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={sev.variant} dot={false}>{sev.label}</Badge>
                        </td>
                        <td className="px-4 py-3 font-semibold text-sm tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          {formatCurrency(record.balance)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-sm tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                            {record.first_due_date ? formatDate(record.first_due_date) : '-'}
                          </div>
                          {record.max_days_overdue > 0 && (
                            <div className="text-[10px] font-semibold" style={{ color: 'var(--color-danger)' }}>
                              {record.max_days_overdue}d overdue
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-lg text-xs font-semibold tabular-nums"
                            style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
                          >
                            {record.overdue_invoices ?? record.open_invoices} / {record.open_invoices}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(ROUTES.ACCOUNTANT_STUDENT_FEES.replace(':id', record.student_id))}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-surface-raised cursor-pointer"
                              style={{ color: 'var(--color-text-muted)' }}
                              title="View Student Fee Account"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`${ROUTES.ACCOUNTANT_COLLECTION}?studentId=${record.student_id}`)}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                              style={{ color: 'var(--color-brand)' }}
                              title="Collect Fee"
                            >
                              <Wallet size={14} />
                            </button>
                            <Button
                              size="xs"
                              icon={Bell}
                              onClick={() => {
                                setSelected([record.student_id])
                                setOpen(true)
                              }}
                            >
                              Remind
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-3 flex items-center justify-between border-t border-border">
                <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Page {page} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="xs" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button variant="secondary" size="xs" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}

            <div className="px-6 py-4 text-right text-sm font-medium border-t border-border" style={{ color: 'var(--color-text-secondary)' }}>
              Total outstanding:{' '}
              <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {formatCurrency(totalDue)}
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* Bulk Action Footer Banner */}
      {selected.length > 0 && (
        <div
          className="sticky bottom-4 z-20 mx-auto flex max-w-3xl items-center gap-4 rounded-2xl px-5 py-3 shadow-xl border"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{selected.length} selected</p>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Ready to send reminder</p>
          </div>
          <div className="flex-1" />
          <Button size="sm" icon={Bell} onClick={() => setOpen(true)}>
            Send Bulk Reminder
          </Button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-raised cursor-pointer"
            aria-label="Clear selection"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <ReminderModal
        open={open}
        onClose={() => !sending && setOpen(false)}
        onSend={send}
        selectedCount={selected.length}
        loading={sending}
      />
    </div>
  )
}

export default DefaulterList
