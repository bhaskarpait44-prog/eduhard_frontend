import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Receipt,
  Search,
  XCircle,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useCheques from '@/hooks/useCheques'
import { ROUTES } from '@/constants/app'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency, formatDate, getFeeMonthLabel, getInitials } from '@/utils/helpers'
import { feeStatusBadge } from '@/utils/feeStatus'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import StatCard from '@/components/ui/StatCard'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Modal from '@/components/ui/Modal'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'

const getToday = () => new Date().toLocaleDateString('en-CA')

const BOUNCE_REASONS = [
  'Insufficient Funds',
  'Signature Mismatch',
  'Cheque Post-Dated / Stale',
  'Account Closed / Frozen',
]

const ChequeManagement = () => {
  usePageTitle('Cheque Management')
  const navigate = useNavigate()
  const { toastSuccess, toastError } = useToast()
  const { cheques = [], isLoading, error, refetch } = useCheques()

  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [clearTarget, setClearTarget] = useState(null)
  const [clearanceDate, setClearanceDate] = useState(getToday())
  const [bounceTarget, setBounceTarget] = useState(null)
  const [bounceDate, setBounceDate] = useState(getToday())
  const [bounceReason, setBounceReason] = useState(BOUNCE_REASONS[0])
  const [bounceCharge, setBounceCharge] = useState('0')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (error) toastError(error)
  }, [error, toastError])

  const stats = useMemo(() => {
    const summary = {
      total: cheques.length,
      pendingCount: 0,
      pendingAmount: 0,
      clearedCount: 0,
      clearedAmount: 0,
      bouncedCount: 0,
      bouncedAmount: 0,
    }
    for (const c of cheques) {
      const amt = Number(c.amount || 0)
      if (c.status === 'pending') {
        summary.pendingCount += 1
        summary.pendingAmount += amt
      } else if (c.status === 'cleared') {
        summary.clearedCount += 1
        summary.clearedAmount += amt
      } else if (c.status === 'bounced') {
        summary.bouncedCount += 1
        summary.bouncedAmount += amt
      }
    }
    return summary
  }, [cheques])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return cheques.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (
        q &&
        !row.cheque_number?.toLowerCase().includes(q) &&
        !row.bank_name?.toLowerCase().includes(q) &&
        !row.student_name?.toLowerCase().includes(q) &&
        !row.admission_no?.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [cheques, statusFilter, search])

  const openClearModal = (row) => {
    setClearTarget(row)
    setClearanceDate(getToday())
  }

  const openBounceModal = (row) => {
    setBounceTarget(row)
    setBounceDate(getToday())
    setBounceReason(BOUNCE_REASONS[0])
    setBounceCharge('0')
  }

  const handleConfirmClear = async () => {
    if (!clearTarget) return
    setSubmitting(true)
    try {
      const res = await accountantApi.clearCheque(clearTarget.id, { clearance_date: clearanceDate })
      toastSuccess(res?.message || `Cheque #${clearTarget.cheque_number} cleared.`)
      setClearTarget(null)
      await refetch()
    } catch (err) {
      toastError(err?.message || 'Failed to clear cheque.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmBounce = async () => {
    if (!bounceTarget) return
    if (!bounceReason.trim()) return toastError('Bounce reason is required.')
    setSubmitting(true)
    try {
      const res = await accountantApi.bounceCheque(bounceTarget.id, {
        bounce_reason: bounceReason.trim(),
        bounce_date: bounceDate,
        bounce_charge: Number(bounceCharge || 0),
      })
      toastSuccess(res?.message || `Cheque #${bounceTarget.cheque_number} marked as bounced.`)
      setBounceTarget(null)
      await refetch()
    } catch (err) {
      toastError(err?.message || 'Failed to mark cheque as bounced.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleExportCsv = () => {
    if (rows.length === 0) return toastError('No cheques to export.')
    const headers = ['Cheque No', 'Bank', 'Student', 'Admission No', 'Class', 'Fee Head', 'Amount', 'Cheque Date', 'Received Date', 'Status', 'Clearance / Bounce Date', 'Notes']
    const csvLines = [
      headers.join(','),
      ...rows.map((r) => [
        r.cheque_number || '',
        r.bank_name || '',
        r.student_name || '',
        r.admission_no || '',
        `${r.class_name || ''}${r.section_name ? ` ${r.section_name}` : ''}`.trim(),
        r.fee_name || '',
        Number(r.amount || 0).toFixed(2),
        r.cheque_date || '',
        r.received_date || '',
        r.status || '',
        r.status === 'cleared' ? (r.clearance_date || '') : r.status === 'bounced' ? (r.bounce_date || '') : '',
        r.status === 'bounced' ? `${r.bounce_reason || ''}${Number(r.bounce_charge) > 0 ? ` (Charge: ${r.bounce_charge})` : ''}` : '',
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ]
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cheques-${getToday()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toastSuccess(`Exported ${rows.length} cheque(s).`)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cheque Management"
        subtitle="Track submitted cheques, record bank clearance, or reverse bounced payments"
        action={
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            disabled={rows.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Cheques" value={stats.total} />
        <StatCard
          label="Pending Clearance"
          value={formatCurrency(stats.pendingAmount)}
          sub={`${stats.pendingCount} cheque(s)`}
          color={stats.pendingCount > 0 ? 'var(--color-warning)' : undefined}
        />
        <StatCard
          label="Cleared"
          value={formatCurrency(stats.clearedAmount)}
          sub={`${stats.clearedCount} cheque(s)`}
          color="var(--color-success)"
        />
        <StatCard
          label="Bounced"
          value={stats.bouncedCount}
          sub={stats.bouncedCount > 0 ? formatCurrency(stats.bouncedAmount) : 'None'}
          color={stats.bouncedCount > 0 ? 'var(--color-danger)' : undefined}
        />
      </div>

      {/* Filters */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cheque no, bank, student or admission no..."
              className="w-full rounded-xl border pl-9 pr-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-primary)',
              }}
            />
          </div>
          <div className="flex items-center gap-1 rounded-xl p-1 border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
            {[
              { id: 'all', label: `All (${stats.total})` },
              { id: 'pending', label: `Pending (${stats.pendingCount})` },
              { id: 'cleared', label: `Cleared (${stats.clearedCount})` },
              { id: 'bounced', label: `Bounced (${stats.bouncedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === tab.id ? 'text-white shadow-xs' : 'text-text-secondary hover:text-text-primary'
                }`}
                style={statusFilter === tab.id ? { backgroundColor: 'var(--color-brand)' } : undefined}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Cheque Register */}
      <Card title={`Cheque Register (${rows.length})`}>
        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="No cheques found"
            description={search || statusFilter !== 'all' ? 'Try adjusting your search or status filter.' : 'Cheques collected at the fee counter will appear here.'}
          />
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <div
                key={row.id}
                className="rounded-2xl border p-4 transition-all hover:shadow-xs"
                style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ backgroundColor: 'rgba(37, 99, 235, 0.12)', color: 'var(--color-brand)' }}
                    >
                      {getInitials(row.student_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold font-mono" style={{ color: 'var(--color-text-primary)' }}>
                          #{row.cheque_number}
                        </span>
                        <span className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                          · {row.student_name}
                        </span>
                        {row.admission_no && (
                          <span className="text-[11px] font-mono" style={{ color: 'var(--color-text-muted)' }}>
                            ({row.admission_no})
                          </span>
                        )}
                      </div>
                      <div className="text-xs mt-1 flex flex-wrap gap-x-3 gap-y-0.5" style={{ color: 'var(--color-text-muted)' }}>
                        <span>Bank: <strong style={{ color: 'var(--color-text-secondary)' }}>{row.bank_name}</strong></span>
                        {row.class_name && (
                          <span>Class: {row.class_name}{row.section_name ? ` ${row.section_name}` : ''}</span>
                        )}
                        {row.fee_name && (
                          <span>Fee: {row.fee_name}{row.due_date ? ` (${getFeeMonthLabel(row.due_date)})` : ''}</span>
                        )}
                      </div>
                      <div className="text-[11px] mt-1 flex flex-wrap gap-x-3 gap-y-0.5" style={{ color: 'var(--color-text-muted)' }}>
                        <span>Cheque Date: {formatDate(row.cheque_date)}</span>
                        <span>Received: {formatDate(row.received_date)}</span>
                        {row.status === 'cleared' && row.clearance_date && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Cleared: {formatDate(row.clearance_date)}{row.cleared_by_name ? ` by ${row.cleared_by_name}` : ''}
                          </span>
                        )}
                        {row.status === 'bounced' && (
                          <span className="text-rose-600 dark:text-rose-400 font-medium">
                            Bounced {row.bounce_date ? formatDate(row.bounce_date) : ''}: {row.bounce_reason || 'Cheque bounced'}
                            {Number(row.bounce_charge || 0) > 0 ? ` · Charge ${formatCurrency(row.bounce_charge)}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <span className="text-base font-bold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>
                      {formatCurrency(row.amount)}
                    </span>
                    <Badge variant={feeStatusBadge(row.status)} dot>{row.status}</Badge>

                    {row.payment_id && (
                      <button
                        type="button"
                        onClick={() => navigate(ROUTES.ACCOUNTANT_RECEIPT_DETAIL.replace(':id', row.payment_id))}
                        className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-surface cursor-pointer"
                        style={{ color: 'var(--color-text-muted)' }}
                        title="View Payment Receipt"
                      >
                        <Receipt size={14} />
                      </button>
                    )}
                    {row.student_id && (
                      <button
                        type="button"
                        onClick={() => navigate(ROUTES.ACCOUNTANT_STUDENT_FEES.replace(':id', row.student_id))}
                        className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-surface cursor-pointer"
                        style={{ color: 'var(--color-text-muted)' }}
                        title="View Student Fee Account"
                      >
                        <Eye size={14} />
                      </button>
                    )}

                    {row.status === 'pending' && (
                      <>
                        <Button size="xs" variant="primary" icon={CheckCircle2} onClick={() => openClearModal(row)}>
                          Clear
                        </Button>
                        <Button size="xs" variant="danger" icon={XCircle} onClick={() => openBounceModal(row)}>
                          Bounce
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Clear Cheque Modal */}
      <Modal
        open={Boolean(clearTarget)}
        onClose={() => !submitting && setClearTarget(null)}
        title="Confirm Cheque Clearance"
        size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setClearTarget(null)} disabled={submitting}>Cancel</Button>
            <Button onClick={handleConfirmClear} loading={submitting}>Mark as Cleared</Button>
          </>
        )}
      >
        {clearTarget && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              Confirm bank clearance for cheque <strong className="font-mono">#{clearTarget.cheque_number}</strong> ({formatCurrency(clearTarget.amount)}) from <strong>{clearTarget.student_name}</strong>.
            </p>
            <Input
              label="Clearance Date"
              type="date"
              max={getToday()}
              value={clearanceDate}
              onChange={(e) => setClearanceDate(e.target.value)}
            />
          </div>
        )}
      </Modal>

      {/* Bounce Cheque Modal */}
      <Modal
        open={Boolean(bounceTarget)}
        onClose={() => !submitting && setBounceTarget(null)}
        title="Mark Cheque as Bounced"
        size="md"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setBounceTarget(null)} disabled={submitting}>Cancel</Button>
            <Button variant="danger" onClick={handleConfirmBounce} loading={submitting}>Confirm Bounce & Reverse Fee</Button>
          </>
        )}
      >
        {bounceTarget && (
          <div className="space-y-4">
            <div className="flex gap-3 rounded-xl border p-3.5 bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900">
              <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-rose-800 dark:text-rose-200">
                Bouncing cheque <strong className="font-mono">#{bounceTarget.cheque_number}</strong> ({formatCurrency(bounceTarget.amount)}) will automatically restore the unpaid balance on <strong>{bounceTarget.student_name}</strong>'s invoice.
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Bounce Reason*</label>
                <div className="flex flex-wrap gap-1">
                  {BOUNCE_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setBounceReason(reason)}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-lg border hover:bg-surface-raised cursor-pointer"
                      style={{ borderColor: 'var(--color-border)', color: 'var(--color-brand)' }}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>
              <Input
                value={bounceReason}
                onChange={(e) => setBounceReason(e.target.value)}
                placeholder="Reason returned by bank"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Bounce Date"
                type="date"
                max={getToday()}
                value={bounceDate}
                onChange={(e) => setBounceDate(e.target.value)}
              />
              <Input
                label="Bounce Charge (Optional ₹)"
                type="number"
                min="0"
                step="0.01"
                value={bounceCharge}
                onChange={(e) => setBounceCharge(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default ChequeManagement
