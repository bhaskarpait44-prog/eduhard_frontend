import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import * as accountantApi from '@/api/accountantApi'
import ReceiptPrint from '@/components/accountant/ReceiptPrint'
import { formatCurrency, formatDate, getFeeMonthLabel, getInitials } from '@/utils/helpers'
import { paymentModeBadge } from '@/utils/feeStatus'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'

const InfoRow = ({ label, value, mono = false, accent }) => (
  <div className="flex items-start justify-between gap-4 py-2.5" style={{ borderBottom: '1px solid var(--color-border)' }}>
    <span className="text-xs font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--color-text-muted)' }}>
      {label}
    </span>
    <span
      className={`text-sm font-semibold text-right ${mono ? 'font-mono' : ''}`}
      style={{ color: accent || 'var(--color-text-primary)' }}
    >
      {value || <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
    </span>
  </div>
)

const ReceiptDetail = () => {
  usePageTitle('Receipt Detail')
  const { id } = useParams()
  const navigate = useNavigate()
  const { toastError } = useToast()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    accountantApi
      .getReceiptById(id)
      .then((response) => {
        if (active) setData(response.data)
      })
      .catch((err) => {
        if (active) {
          setData(null)
          toastError(err?.message || 'Failed to load receipt details')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id, toastError])

  const receipt = data?.receipt
  const modeVariant = paymentModeBadge(receipt?.payment_mode)

  if (loading) {
    return (
      <div className="space-y-5">
        <div
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          <div className="h-8 w-48 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--color-border)' }} />
        </div>
        <div
          className="rounded-2xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-5 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--color-border)', width: `${60 + i * 8}%` }} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Receipt Detail"
        subtitle={receipt ? `Receipt #${receipt.receipt_no} · ${formatDate(receipt.payment_date)}` : 'Payment receipt'}
        action={
          <div className="flex items-center gap-2">
            {receipt && <Badge variant="blue">{receipt.receipt_no}</Badge>}
            <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => navigate(-1)}>
              Back
            </Button>
          </div>
        }
      />

      {receipt ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Summary sidebar */}
          <div className="lg:col-span-2 space-y-4">
            <Card title="Payment Summary">
              <div className="flex items-center gap-3 mb-4 pb-4" style={{ borderBottom: '1px solid var(--color-border)' }}>
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 text-white"
                  style={{ backgroundColor: 'var(--color-brand)' }}
                >
                  {getInitials(receipt.student_name)}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-base leading-tight truncate" style={{ color: 'var(--color-text-primary)' }}>
                    {receipt.student_name}
                  </p>
                  <p className="text-xs mt-0.5 font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    {receipt.admission_no ? `${receipt.admission_no} · ` : ''}
                    {receipt.class_name || '-'}{receipt.section_name ? ` Sec ${receipt.section_name}` : ''}
                  </p>
                </div>
              </div>
              <div>
                <InfoRow
                  label="Fee Head"
                  value={`${receipt.fee_name || 'Fee'}${receipt.due_date ? ` (${getFeeMonthLabel(receipt.due_date)})` : ''}`}
                />
                <InfoRow label="Payment Date" value={formatDate(receipt.payment_date)} />
                <InfoRow label="Collected By" value={receipt.received_by_name} />
                {receipt.transaction_ref && (
                  <InfoRow label="Reference" value={receipt.transaction_ref} mono />
                )}
                {receipt.bank_name && <InfoRow label="Bank" value={receipt.bank_name} />}
                {receipt.upi_id && <InfoRow label="UPI ID" value={receipt.upi_id} mono />}
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                    Mode
                  </span>
                  <Badge variant={modeVariant} dot>{receipt.payment_mode}</Badge>
                </div>
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--color-text-muted)' }}>
                    Total Paid
                  </p>
                  <p className="text-2xl font-bold" style={{ color: 'var(--color-success)' }}>
                    {formatCurrency(receipt.amount)}
                  </p>
                </div>
                {receipt.balance_after !== undefined && (
                  <div className="text-right">
                    <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--color-text-muted)' }}>
                      Invoice Balance
                    </p>
                    <p
                      className="text-lg font-bold"
                      style={{ color: Number(receipt.balance_after) > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}
                    >
                      {formatCurrency(receipt.balance_after)}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Receipt print view */}
          <div className="lg:col-span-3">
            <Card
              title="Receipt Preview"
              headerAction={<Badge variant="blue">{receipt.receipt_no}</Badge>}
            >
              <ReceiptPrint receipt={receipt} schoolProfile={data?.school} />
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={FileText}
            title="Receipt not found"
            description="The requested receipt could not be found or you do not have permission to view it."
            action={<Button variant="primary" size="sm" onClick={() => navigate(-1)}>Go Back</Button>}
          />
        </Card>
      )}
    </div>
  )
}

export default ReceiptDetail