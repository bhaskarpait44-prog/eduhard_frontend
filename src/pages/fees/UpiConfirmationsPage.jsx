import { useState, useEffect } from 'react'
import {
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Check,
  X,
  AlertTriangle,
  QrCode,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import { formatCurrency, formatDate } from '@/utils/helpers'
import * as accountantApi from '@/api/accountantApi'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Badge from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import DataTable from '@/components/ui/DataTable'

const STATUS_CONFIG = {
  pending   : { label: 'Pending',   variant: 'amber', icon: Clock },
  confirmed : { label: 'Confirmed', variant: 'green', icon: CheckCircle2 },
  rejected  : { label: 'Rejected',  variant: 'red',   icon: XCircle },
}

const UpiConfirmationsPage = () => {
  usePageTitle('UPI Payment Confirmations')
  const { toastSuccess, toastError } = useToast()
  const [requests, setRequests] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('pending')
  const [search, setSearch] = useState('')

  const [confirmTarget, setConfirmTarget] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [reason, setReason] = useState('')
  const [transactionRef, setTransactionRef] = useState('')

  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, pages: 1 })

  useEffect(() => {
    fetchRequests()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, pagination.page])

  const fetchRequests = async () => {
    setIsLoading(true)
    try {
      const res = await accountantApi.getUpiRequests({
        status,
        page: pagination.page,
        limit: pagination.limit,
      })
      setRequests(res.data?.requests || [])
      if (res.data?.pagination) {
        setPagination(prev => ({ ...prev, ...res.data.pagination }))
      }
    } catch {
      toastError('Failed to load UPI requests')
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfirm = async () => {
    if (!confirmTarget) return
    setIsProcessing(true)
    try {
      await accountantApi.confirmUpiRequest(confirmTarget.id, { transaction_ref: transactionRef })
      toastSuccess('Payment confirmed and recorded')
      setConfirmTarget(null)
      setTransactionRef('')
      fetchRequests()
    } catch (err) {
      toastError(err.message || 'Failed to confirm payment')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleReject = async () => {
    if (!rejectTarget || !reason.trim()) return
    setIsProcessing(true)
    try {
      await accountantApi.rejectUpiRequest(rejectTarget.id, { reason })
      toastSuccess('Request rejected')
      setRejectTarget(null)
      setReason('')
      fetchRequests()
    } catch (err) {
      toastError(err.message || 'Failed to reject request')
    } finally {
      setIsProcessing(false)
    }
  }

  const filteredRequests = requests.filter(r =>
    (r.student_name?.toLowerCase() || '').includes(search.toLowerCase()) ||
    (r.upi_transaction_id?.toLowerCase() || '').includes(search.toLowerCase())
  )

  const pendingCount = requests.filter(r => r.status === 'pending').length

  const columns = [
    {
      header: 'Student / Class',
      render: (_, record) => (
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{record.student_name}</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
            {record.class_name} {record.section_name ? `· ${record.section_name}` : ''}
          </p>
        </div>
      ),
    },
    {
      header: 'Fee Details',
      render: (_, record) => (
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{record.fee_name}</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Due: {formatDate(record.due_date)}</p>
        </div>
      ),
    },
    {
      header: 'Amount',
      accessor: 'amount',
      render: (val) => (
        <span className="font-bold text-sm" style={{ color: 'var(--color-brand)' }}>
          {formatCurrency(val)}
        </span>
      ),
    },
    {
      header: 'Transaction ID',
      accessor: 'upi_transaction_id',
      render: (val) => (
        <span
          className="text-xs font-mono px-2 py-1 rounded-lg"
          style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-primary)' }}
        >
          {val === 'PAYMENT_PENDING' ? 'Processing...' : (val || 'N/A')}
        </span>
      ),
    },
    {
      header: 'Submitted',
      accessor: 'created_at',
      render: (val) => <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{formatDate(val)}</span>,
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (val) => {
        const config = STATUS_CONFIG[val] || STATUS_CONFIG.pending
        return <Badge variant={config.variant} dot>{config.label}</Badge>
      },
    },
    {
      header: 'Actions',
      className: 'text-right',
      render: (_, record) => {
        if (record.status === 'pending') {
          return (
            <div className="flex items-center justify-end gap-2">
              <Button
                size="xs"
                icon={Check}
                onClick={() => {
                  setConfirmTarget(record)
                  setTransactionRef(record.upi_transaction_id === 'PAYMENT_PENDING' ? '' : record.upi_transaction_id)
                }}
              >
                Confirm
              </Button>
              <Button
                variant="danger"
                size="xs"
                icon={X}
                onClick={() => setRejectTarget(record)}
              >
                Reject
              </Button>
            </div>
          )
        }
        return (
          <span className="text-xs italic" style={{ color: 'var(--color-text-muted)' }}>
            {record.status === 'confirmed' ? `By ${record.confirmed_by_name}` : 'Rejected'}
          </span>
        )
      },
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="UPI Payment Confirmations"
        subtitle="Verify and confirm fee payments made via UPI QR codes from the mobile app"
        action={
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-surface">
            <QrCode size={16} style={{ color: 'var(--color-brand)' }} />
            <span className="text-xs font-semibold" style={{ color: 'var(--color-text-muted)' }}>Pending:</span>
            <span className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>{pendingCount}</span>
          </div>
        }
      />

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="inline-flex rounded-xl border p-1 gap-1 w-fit"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          {[
            { label: 'All Requests', value: 'all' },
            { label: 'Pending', value: 'pending' },
            { label: 'Confirmed', value: 'confirmed' },
            { label: 'Rejected', value: 'rejected' },
          ].map((opt) => {
            const active = status === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setStatus(opt.value)
                  setPagination(p => ({ ...p, page: 1 }))
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active ? 'text-white shadow-sm' : 'text-text-secondary hover:text-text-primary'
                }`}
                style={active ? { backgroundColor: 'var(--color-brand)' } : undefined}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <div className="w-full md:w-72">
          <Input
            placeholder="Search by student or transaction ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={Search}
          />
        </div>
      </div>

      {/* Results Table */}
      <Card>
        <div className="-mx-5 -mb-5">
          <DataTable
            columns={columns}
            data={filteredRequests}
            loading={isLoading}
            pagination={{
              currentPage: pagination.page,
              totalPages: pagination.pages,
              onPageChange: (page) => setPagination(prev => ({ ...prev, page })),
            }}
            emptyMessage="No UPI payment requests found."
          />
        </div>
      </Card>

      {/* Confirm Modal */}
      <Modal
        open={!!confirmTarget}
        onClose={() => !isProcessing && setConfirmTarget(null)}
        title="Confirm UPI Payment"
        size="sm"
        footer={
          <>
            <Button variant="secondary" disabled={isProcessing} onClick={() => setConfirmTarget(null)}>
              Cancel
            </Button>
            <Button loading={isProcessing} onClick={handleConfirm}>
              Confirm & Record
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex gap-3">
            <CheckCircle2 className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" size={18} />
            <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">Verifying Transaction</p>
              <p className="mt-1 leading-relaxed">
                Confirm that <strong>{formatCurrency(confirmTarget?.amount)}</strong> was received for transaction ID{' '}
                <strong>{confirmTarget?.upi_transaction_id}</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
            <div>
              <p className="font-semibold uppercase tracking-wider text-[10px]" style={{ color: 'var(--color-text-muted)' }}>Student</p>
              <p className="font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{confirmTarget?.student_name}</p>
            </div>
            <div>
              <p className="font-semibold uppercase tracking-wider text-[10px]" style={{ color: 'var(--color-text-muted)' }}>Fee Type</p>
              <p className="font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{confirmTarget?.fee_name}</p>
            </div>
          </div>

          <Input
            label="Bank Reference / Transaction Ref"
            placeholder="Enter bank reference number (optional)"
            value={transactionRef}
            onChange={(e) => setTransactionRef(e.target.value)}
            hint="Defaults to the student-submitted UPI ID if left blank."
          />
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={!!rejectTarget}
        onClose={() => !isProcessing && setRejectTarget(null)}
        title="Reject UPI Payment Request"
        size="sm"
        footer={
          <>
            <Button variant="secondary" disabled={isProcessing} onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={isProcessing} disabled={!reason.trim()} onClick={handleReject}>
              Reject Request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex gap-3">
            <AlertTriangle className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" size={18} />
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              Rejecting this request will notify the student so they can re-submit if it was a mistake.
            </p>
          </div>

          <Textarea
            label="Reason for Rejection"
            required
            placeholder="e.g. Transaction ID not found in bank records, incorrect amount..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
          />
        </div>
      </Modal>
    </div>
  )
}

export default UpiConfirmationsPage
