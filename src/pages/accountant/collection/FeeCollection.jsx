import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Wallet,
  Hash,
  Landmark,
  FileText,
  CheckCircle2,
  Info,
  Smartphone,
  CreditCard,
  RotateCcw,
  Check,
  Users,
  Clock,
  Loader2,
  ChevronRight,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import StudentSearchBox from '@/components/accountant/StudentSearchBox'
import ReceiptPrint from '@/components/accountant/ReceiptPrint'
import useFeeCollection from '@/hooks/useFeeCollection'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency, formatDate, getInitials, getFeeMonthLabel } from '@/utils/helpers'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Badge from '@/components/ui/Badge'

const getToday = () => new Date().toLocaleDateString('en-CA')

const createInitialPaymentData = () => {
  const today = getToday()
  return {
    amount: '',
    payment_mode: 'cash',
    payment_date: today,
    reference: '',
    remarks: '',
    bank_name: '',
    cheque_number: '',
    cheque_date: today,
    upi_id: '',
  }
}

const STEPS = ['Student', 'Invoices', 'Payment', 'Review', 'Receipt']

const MODES = [
  { value: 'cash', label: 'Cash', icon: Wallet },
  { value: 'online', label: 'Online', icon: Landmark },
  { value: 'cheque', label: 'Cheque', icon: FileText },
  { value: 'dd', label: 'DD', icon: CreditCard },
  { value: 'upi', label: 'UPI', icon: Smartphone },
]

const FeeCollection = () => {
  usePageTitle('Fee Collection')
  const [searchParams, setSearchParams] = useSearchParams()
  const { toastSuccess, toastError, toastWarning } = useToast()
  const { collect, isSaving } = useFeeCollection()
  const prefillHandledRef = useRef(false)

  const [step, setStep] = useState(0)
  const [student, setStudent] = useState(null)
  const [invoicePayload, setInvoicePayload] = useState(null)
  const [selectedInvoices, setSelectedInvoices] = useState([])
  const [paymentData, setPaymentData] = useState(createInitialPaymentData)
  const [receipt, setReceipt] = useState(null)
  const [errors, setErrors] = useState({})
  const [quickFilter, setQuickFilter] = useState('pending')
  const [quickStudents, setQuickStudents] = useState([])
  const [loadingQuick, setLoadingQuick] = useState(false)
  const [loadingStudentId, setLoadingStudentId] = useState(null)
  const [todayStats, setTodayStats] = useState(null)

  useEffect(() => {
    if (step !== 0) return
    let active = true
    setLoadingQuick(true)
    accountantApi
      .getStudentFeesList({ status: quickFilter, sort: 'due', page: 1, limit: 6 })
      .then((res) => {
        if (!active) return
        const rows = (res.data?.students || []).map((row) => ({
          ...row,
          first_name: row.first_name || row.student_name?.split(' ')?.[0] || '',
          last_name: row.last_name || row.student_name?.split(' ')?.slice(1).join(' ') || '',
        }))
        setQuickStudents(rows)
      })
      .catch(() => {
        if (active) setQuickStudents([])
      })
      .finally(() => {
        if (active) setLoadingQuick(false)
      })

    accountantApi
      .getTodayStats()
      .then((res) => {
        if (active) setTodayStats(res.data || null)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [step, quickFilter])

  useEffect(() => {
    const handler = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        if (step !== 0) {
          setStep(0)
          setStudent(null)
          setInvoicePayload(null)
          setSelectedInvoices([])
          setPaymentData(createInitialPaymentData())
          setReceipt(null)
          setErrors({})
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [step])

  const allInvoices = useMemo(() => {
    const pending = invoicePayload?.pending_invoices || []
    const carried = invoicePayload?.carried_forward_invoices || []
    return [...pending, ...carried]
  }, [invoicePayload])

  const selectedRows = useMemo(
    () => allInvoices.filter((row) => selectedInvoices.includes(row.id)),
    [allInvoices, selectedInvoices]
  )
  const selectedTotal = selectedRows.reduce((sum, row) => sum + Number(row.balance || 0), 0)

  const selectStudent = async (selectedStudent, preselectInvoiceId = null) => {
    setLoadingStudentId(selectedStudent.id)
    setStudent(selectedStudent)
    try {
      const response = await accountantApi.getStudentPendingInvoices(selectedStudent.id)
      const data = response.data || {}
      setInvoicePayload(data)
      if (!selectedStudent.first_name && data.student) {
        setStudent(data.student)
      }
      const combined = [...(data.pending_invoices || []), ...(data.carried_forward_invoices || [])]
      const targetId = preselectInvoiceId ? Number(preselectInvoiceId) : null
      const preselected = targetId && combined.some((inv) => inv.id === targetId) ? [targetId] : []
      setSelectedInvoices(preselected)
      setPaymentData((current) => ({ ...current, amount: '' }))
      setStep(1)
    } catch (error) {
      toastError(error.message || 'Failed to load pending invoices')
    } finally {
      setLoadingStudentId(null)
    }
  }

  useEffect(() => {
    if (prefillHandledRef.current) return
    const studentId = searchParams.get('studentId')
    if (!studentId) return
    prefillHandledRef.current = true
    const invoiceId = searchParams.get('invoiceId')
    selectStudent({ id: Number(studentId) }, invoiceId)
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  const toggleInvoice = (invoiceId) => {
    setSelectedInvoices((current) =>
      current.includes(invoiceId) ? current.filter((id) => id !== invoiceId) : [...current, invoiceId]
    )
  }

  const moveToPayment = () => {
    if (selectedInvoices.length === 0) {
      toastWarning('Please select at least one invoice to proceed')
      return
    }
    setPaymentData((current) => ({ ...current, amount: selectedTotal.toFixed(2) }))
    setStep(2)
  }

  const validateStep2 = () => {
    const newErrors = {}
    const amountNum = parseFloat(paymentData.amount)

    if (!paymentData.amount || isNaN(amountNum)) {
      newErrors.amount = 'Valid amount is required'
    } else if (amountNum <= 0) {
      newErrors.amount = 'Amount must be greater than zero'
    } else if (amountNum > selectedTotal) {
      newErrors.amount = `Amount cannot exceed total due (${formatCurrency(selectedTotal)})`
    }

    if (!paymentData.payment_date) {
      newErrors.payment_date = 'Payment date is required'
    }

    if (paymentData.payment_mode === 'cheque') {
      if (!paymentData.cheque_number?.trim()) newErrors.cheque_number = 'Cheque number is required'
      if (!paymentData.bank_name?.trim()) newErrors.bank_name = 'Bank name is required'
      if (!paymentData.cheque_date) newErrors.cheque_date = 'Cheque date is required'
    }

    if (paymentData.payment_mode === 'dd') {
      if (!paymentData.reference?.trim()) newErrors.reference = 'DD number is required'
      if (!paymentData.bank_name?.trim()) newErrors.bank_name = 'Issuing bank name is required'
    }

    if (paymentData.payment_mode === 'upi') {
      if (!paymentData.upi_id?.trim()) newErrors.upi_id = 'UPI ID is required'
      if (!paymentData.bank_name?.trim()) newErrors.bank_name = 'Bank / App name is required'
    }

    if (paymentData.payment_mode === 'online') {
      if (!paymentData.reference?.trim()) newErrors.reference = 'Transaction / UTR reference is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const confirmCollection = async () => {
    try {
      const payload = {
        student_id: student.id,
        invoice_ids: selectedInvoices,
        amount: paymentData.amount,
        payment_mode: paymentData.payment_mode,
        payment_date: paymentData.payment_date,
        remarks: paymentData.remarks?.trim() || undefined,
      }
      if (paymentData.payment_mode !== 'cash') {
        if (paymentData.reference?.trim()) payload.reference = paymentData.reference.trim()
        if (paymentData.bank_name?.trim()) payload.bank_name = paymentData.bank_name.trim()
      }
      if (paymentData.payment_mode === 'cheque') {
        payload.cheque_number = paymentData.cheque_number?.trim()
        payload.cheque_date = paymentData.cheque_date
      }
      if (paymentData.payment_mode === 'upi') {
        payload.upi_id = paymentData.upi_id?.trim()
      }

      const response = await collect(payload)
      const appliedPayments = response.payments || []
      toastSuccess('Receipt generated successfully')
      setReceipt({
        ...response,
        student_name: `${student.first_name} ${student.last_name}`.trim(),
        admission_no: student.admission_no,
        class_name: invoicePayload?.student?.class_name || student.class_name,
        section_name: invoicePayload?.student?.section_name || student.section_name,
        session_name: response.session_name || invoicePayload?.session_name || invoicePayload?.student?.session_name || '',
        amount: response.total_applied,
        payment_mode: paymentData.payment_mode,
        payment_date: paymentData.payment_date,
        transaction_ref:
          response.meta?.reference ||
          paymentData.reference?.trim() ||
          (paymentData.payment_mode === 'cheque' ? paymentData.cheque_number?.trim() : '') ||
          '',
        bank_name: response.meta?.bank_name || (paymentData.payment_mode !== 'cash' ? paymentData.bank_name?.trim() : '') || '',
        upi_id: response.meta?.upi_id || (paymentData.payment_mode === 'upi' ? paymentData.upi_id?.trim() : '') || '',
        items: appliedPayments.map((payment) => ({
          invoice_id: payment.invoice_id,
          head_name: payment.fee_name,
          due_date: payment.due_date,
          amount: payment.amount_applied,
          receipt_no: payment.receipt_no,
        })),
        fee_name: appliedPayments
          .map((payment) => `${payment.fee_name}${payment.due_date ? ` (${getFeeMonthLabel(payment.due_date)})` : ''}`)
          .join(', '),
      })
      setStep(4)
    } catch (error) {
      toastError(error.message || 'Failed to collect fee')
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Counter Fee Collection"
        subtitle="Fast, keyboard-friendly counter workflow for repeated daily collections"
        action={
          <div className="flex items-center gap-1.5 flex-wrap">
            {STEPS.map((label, idx) => {
              const isDone = step > idx
              const isActive = step === idx
              return (
                <div key={label} className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      isActive
                        ? 'text-white border-transparent'
                        : isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'border-border text-text-muted'
                    }`}
                    style={isActive ? { backgroundColor: 'var(--color-brand)' } : undefined}
                  >
                    {isDone ? <Check size={12} /> : <span>{idx + 1}</span>}
                    <span className="hidden sm:inline">{label}</span>
                  </span>
                </div>
              )
            })}
          </div>
        }
      />

      <Card className="overflow-visible">
        {step === 0 && (
          <div className="space-y-6 py-1">
            {/* Search Hero Block */}
            <div
              className="rounded-2xl border p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface-raised)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                    style={{ backgroundColor: 'var(--color-brand)' }}
                  >
                    <Users size={18} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold" style={{ color: 'var(--color-text-primary)' }}>
                      Find Student
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                      Search by full name or admission number, or pick a pending account below.
                    </p>
                  </div>
                </div>

                {todayStats && (
                  <div
                    className="flex items-center gap-4 rounded-xl border px-3.5 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                    }}
                  >
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                        Collected Today
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(todayStats.today_total ?? todayStats.total_amount ?? 0)}
                      </span>
                    </div>
                    <div className="h-6 w-px" style={{ backgroundColor: 'var(--color-border)' }} />
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                        Receipts
                      </span>
                      <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                        {todayStats.today_count ?? todayStats.transaction_count ?? 0}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <StudentSearchBox onSelect={selectStudent} autoFocus />

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    <kbd className="rounded px-1.5 py-0.5 font-mono text-[10px] border border-border bg-surface">Ctrl+F</kbd> Focus search
                  </span>
                  <span className="hidden sm:inline">
                    <kbd className="rounded px-1.5 py-0.5 font-mono text-[10px] border border-border bg-surface">↑↓</kbd> Navigate
                  </span>
                  <span className="hidden sm:inline">
                    <kbd className="rounded px-1.5 py-0.5 font-mono text-[10px] border border-border bg-surface">Enter</kbd> Open invoices
                  </span>
                </div>
                {loadingStudentId && (
                  <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-brand)' }}>
                    <Loader2 size={12} className="animate-spin" />
                    Loading invoices...
                  </span>
                )}
              </div>
            </div>

            {/* Quick-Pick Students with Pending Dues */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock size={14} style={{ color: 'var(--color-text-muted)' }} />
                  <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                    Priority Fee Queue
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl p-1 border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                  {[
                    { id: 'pending', label: 'All Pending' },
                    { id: 'overdue', label: 'Overdue' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setQuickFilter(tab.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        quickFilter === tab.id ? 'shadow-xs text-white' : 'text-text-secondary hover:text-text-primary'
                      }`}
                      style={quickFilter === tab.id ? { backgroundColor: 'var(--color-brand)' } : undefined}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingQuick ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-24 rounded-2xl border border-border animate-pulse"
                      style={{ backgroundColor: 'var(--color-surface-raised)' }}
                    />
                  ))}
                </div>
              ) : quickStudents.length === 0 ? (
                <div
                  className="rounded-2xl border border-dashed py-8 px-4 text-center"
                  style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
                >
                  <p className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
                    {quickFilter === 'overdue' ? 'No overdue accounts right now' : 'No pending student dues found'}
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    Use the search bar above to look up any student by name or admission number.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {quickStudents.map((item) => {
                    const isLoadingThis = loadingStudentId === item.id
                    const isOverdue = item.fee_status === 'overdue'
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={Boolean(loadingStudentId)}
                        onClick={() => selectStudent(item)}
                        className="group text-left rounded-2xl border border-border p-4 transition-all hover:border-blue-400 hover:shadow-sm cursor-pointer disabled:opacity-60"
                        style={{ backgroundColor: 'var(--color-surface)' }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                              style={{ backgroundColor: 'rgba(37, 99, 235, 0.12)', color: 'var(--color-brand)' }}
                            >
                              {getInitials(`${item.first_name} ${item.last_name}`)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                                {item.student_name || `${item.first_name} ${item.last_name}`}
                              </div>
                              <div className="text-xs truncate mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                                {item.admission_no} · {item.class_name || '-'}{item.section_name ? ` ${item.section_name}` : ''}
                              </div>
                            </div>
                          </div>
                          {isLoadingThis ? (
                            <Loader2 size={16} className="animate-spin shrink-0 mt-1" style={{ color: 'var(--color-brand)' }} />
                          ) : (
                            <ChevronRight
                              size={16}
                              className="shrink-0 mt-1 text-text-muted transition-transform group-hover:translate-x-0.5"
                            />
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-3.5 pt-3 border-t border-border">
                          <Badge variant={isOverdue ? 'red' : item.fee_status === 'partial' ? 'amber' : 'blue'} dot={false}>
                            {isOverdue ? 'Overdue' : item.fee_status === 'partial' ? 'Partial' : 'Pending'}
                          </Badge>
                          <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                            {formatCurrency(item.balance || 0)}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 1 && student && (
          <div className="space-y-6">
            {/* Student Profile Hero Card */}
            <div
              className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl border"
              style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
                  style={{ backgroundColor: 'var(--color-brand)' }}
                >
                  {getInitials(`${student.first_name} ${student.last_name}`)}
                </div>
                <div>
                  <h2 className="text-base font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    {student.first_name} {student.last_name}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                    {student.admission_no} · {invoicePayload?.student?.class_name || student.class_name}{' '}
                    {invoicePayload?.student?.section_name ? `Section ${invoicePayload.student.section_name}` : ''}
                  </p>
                </div>
              </div>
              <div className="text-left md:text-right">
                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Total Pending Dues
                </span>
                <div className="text-xl font-bold mt-0.5 text-rose-600 dark:text-rose-400">
                  {formatCurrency(invoicePayload?.summary?.balance || 0)}
                </div>
              </div>
            </div>

            {/* Invoices List */}
            {allInvoices.length === 0 ? (
              <div
                className="text-center py-10 px-4 rounded-2xl border border-dashed space-y-3"
                style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
                  No pending dues found for this student.
                </p>
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  All invoices for the current session are already settled.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedInvoices(allInvoices.map((row) => row.id))}
                  >
                    Select All Pending
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedInvoices([])}
                  >
                    Clear Selection
                  </Button>
                </div>

                <div className="space-y-3">
                  {allInvoices.map((invoice) => {
                    const overdue = new Date(invoice.due_date) < new Date(getToday())
                    const selected = selectedInvoices.includes(invoice.id)
                    const isCarriedForward = !!invoice.carry_from_invoice_id
                    return (
                      <div
                        key={invoice.id}
                        onClick={() => toggleInvoice(invoice.id)}
                        className={`flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition-all hover:shadow-sm ${
                          selected
                            ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                            : 'border-border bg-surface hover:border-blue-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleInvoice(invoice.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-1 h-4 w-4 rounded border-border text-brand cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                              {invoice.fee_name} {invoice.due_date ? `(${getFeeMonthLabel(invoice.due_date)})` : ''}
                            </span>
                            {overdue && <Badge variant="red" dot={false}>OVERDUE</Badge>}
                            {isCarriedForward && <Badge variant="amber" dot={false}>CARRIED FORWARD</Badge>}
                          </div>
                          <div className="mt-1 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                            Due Date: {formatDate(invoice.due_date)} • Balance:{' '}
                            <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                              {formatCurrency(invoice.balance)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Selected Total Summary Card */}
                <div className="flex items-center justify-between p-5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">Selected Total</span>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                      {selectedInvoices.length} item(s) to collect
                    </p>
                  </div>
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {formatCurrency(selectedTotal)}
                  </div>
                </div>
              </>
            )}

            {/* Navigation Controls */}
            <div className="flex justify-between items-center pt-4 border-t border-border">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(0)}>
                {allInvoices.length === 0 ? 'Search Another Student' : 'Back'}
              </Button>
              {allInvoices.length > 0 && (
                <Button onClick={moveToPayment}>
                  Next <ArrowRight size={16} />
                </Button>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                Total Selected Dues
              </span>
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {formatCurrency(selectedTotal)}
              </div>
            </div>

            {/* Payment Mode Selector */}
            <div className="rounded-2xl border border-border p-5" style={{ backgroundColor: 'var(--color-surface)' }}>
              <div className="mb-3 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                Payment Mode
              </div>
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
                {MODES.map((mode) => {
                  const Icon = mode.icon
                  const active = paymentData.payment_mode === mode.value
                  return (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => {
                        setPaymentData({ ...paymentData, payment_mode: mode.value })
                        setErrors({})
                      }}
                      className={`rounded-2xl border p-4 text-center transition-all flex flex-col items-center justify-center gap-2 font-semibold text-xs cursor-pointer ${
                        active
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'border-border bg-surface text-text-secondary hover:border-blue-300'
                      }`}
                    >
                      <Icon size={18} />
                      <span>{mode.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Inputs Grid */}
            <div className="grid gap-5 md:grid-cols-2">
              <Input
                label="Collection Amount"
                required
                type="number"
                step="0.01"
                icon={Wallet}
                value={paymentData.amount}
                onChange={(e) => {
                  setPaymentData({ ...paymentData, amount: e.target.value })
                  setErrors({ ...errors, amount: '' })
                }}
                placeholder="0.00"
                error={errors.amount}
              />

              <Input
                label="Payment Date"
                required
                type="date"
                max={getToday()}
                value={paymentData.payment_date}
                onChange={(e) => {
                  setPaymentData({ ...paymentData, payment_date: e.target.value })
                  setErrors({ ...errors, payment_date: '' })
                }}
                error={errors.payment_date}
              />

              {paymentData.payment_mode !== 'cash' && (
                <Input
                  label={
                    paymentData.payment_mode === 'dd'
                      ? 'DD Number'
                      : ['online', 'upi'].includes(paymentData.payment_mode)
                        ? 'Transaction / UTR ID'
                        : 'Reference / Slip ID'
                  }
                  required={['dd', 'online'].includes(paymentData.payment_mode)}
                  icon={Hash}
                  value={paymentData.reference}
                  onChange={(e) => {
                    setPaymentData({ ...paymentData, reference: e.target.value })
                    setErrors({ ...errors, reference: '' })
                  }}
                  placeholder={
                    paymentData.payment_mode === 'dd'
                      ? 'Enter Demand Draft number'
                      : 'Transaction / UTR reference'
                  }
                  error={errors.reference}
                />
              )}

              {paymentData.payment_mode !== 'cash' && (
                <Input
                  label={
                    paymentData.payment_mode === 'upi'
                      ? 'Bank / App Name'
                      : paymentData.payment_mode === 'dd'
                        ? 'Issuing Bank Name'
                        : 'Bank Name'
                  }
                  required={['cheque', 'upi', 'dd'].includes(paymentData.payment_mode)}
                  icon={Landmark}
                  value={paymentData.bank_name}
                  onChange={(e) => {
                    setPaymentData({ ...paymentData, bank_name: e.target.value })
                    setErrors({ ...errors, bank_name: '' })
                  }}
                  placeholder={paymentData.payment_mode === 'upi' ? 'e.g. GPay, PhonePe, HDFC' : 'e.g. HDFC Bank'}
                  error={errors.bank_name}
                />
              )}

              {paymentData.payment_mode === 'upi' && (
                <Input
                  label="UPI ID (VPA)"
                  required
                  icon={Hash}
                  value={paymentData.upi_id}
                  onChange={(e) => {
                    setPaymentData({ ...paymentData, upi_id: e.target.value })
                    setErrors({ ...errors, upi_id: '' })
                  }}
                  placeholder="e.g. school@upi"
                  error={errors.upi_id}
                />
              )}

              {paymentData.payment_mode === 'cheque' && (
                <>
                  <Input
                    label="Cheque Number"
                    required
                    icon={Hash}
                    value={paymentData.cheque_number}
                    onChange={(e) => {
                      setPaymentData({ ...paymentData, cheque_number: e.target.value })
                      setErrors({ ...errors, cheque_number: '' })
                    }}
                    placeholder="6-digit number"
                    error={errors.cheque_number}
                  />
                  <Input
                    label="Cheque Date"
                    required
                    type="date"
                    value={paymentData.cheque_date}
                    onChange={(e) => {
                      setPaymentData({ ...paymentData, cheque_date: e.target.value })
                      setErrors({ ...errors, cheque_date: '' })
                    }}
                    error={errors.cheque_date}
                  />
                </>
              )}
            </div>

            <Textarea
              label="Remarks"
              rows={3}
              value={paymentData.remarks}
              onChange={(e) => setPaymentData({ ...paymentData, remarks: e.target.value })}
              placeholder="Write internal notes or remarks..."
            />

            <div className="flex justify-between items-center pt-4 border-t border-border">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={() => validateStep2() && setStep(3)}>
                Review <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-border p-6" style={{ backgroundColor: 'var(--color-surface)' }}>
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide mb-4" style={{ color: 'var(--color-brand)' }}>
                <Info size={16} />
                Review Details
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div
                  className="space-y-3 rounded-2xl border border-border p-5 text-sm"
                  style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
                >
                  <div className="flex justify-between border-b border-border pb-2">
                    <span>Student:</span>
                    <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                      {student.first_name} {student.last_name}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-border py-2">
                    <span>Invoices selected:</span>
                    <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                      {selectedRows.length} item(s)
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-border py-2">
                    <span>Payment Mode:</span>
                    <span className="font-bold uppercase" style={{ color: 'var(--color-text-primary)' }}>
                      {paymentData.payment_mode}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-border py-2">
                    <span>Payment Date:</span>
                    <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                      {formatDate(paymentData.payment_date)}
                    </span>
                  </div>
                  {paymentData.payment_mode !== 'cash' && (paymentData.reference || paymentData.cheque_number) && (
                    <div className="flex justify-between border-b border-border py-2">
                      <span>{paymentData.payment_mode === 'cheque' ? 'Cheque No:' : 'Reference:'}</span>
                      <span className="font-bold font-mono" style={{ color: 'var(--color-text-primary)' }}>
                        {paymentData.cheque_number || paymentData.reference}
                      </span>
                    </div>
                  )}
                  {paymentData.payment_mode !== 'cash' && paymentData.bank_name && (
                    <div className="flex justify-between border-b border-border py-2">
                      <span>Bank / App:</span>
                      <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                        {paymentData.bank_name}
                      </span>
                    </div>
                  )}
                  {paymentData.payment_mode === 'upi' && paymentData.upi_id && (
                    <div className="flex justify-between border-b border-border py-2">
                      <span>UPI ID:</span>
                      <span className="font-bold font-mono" style={{ color: 'var(--color-text-primary)' }}>
                        {paymentData.upi_id}
                      </span>
                    </div>
                  )}
                  {paymentData.remarks && (
                    <div className="flex justify-between pt-1 gap-4">
                      <span>Remarks:</span>
                      <span className="font-medium text-right" style={{ color: 'var(--color-text-primary)' }}>
                        {paymentData.remarks}
                      </span>
                    </div>
                  )}
                </div>

                <div
                  className="flex flex-col items-center justify-center rounded-2xl text-white p-6 shadow-md"
                  style={{ background: 'linear-gradient(135deg, var(--color-brand), var(--color-brand-dark))' }}
                >
                  <span className="text-xs font-bold uppercase tracking-widest opacity-85">Total Collection</span>
                  <span className="mt-2 text-3xl font-bold">{formatCurrency(paymentData.amount || 0)}</span>
                  {Number(paymentData.amount || 0) < selectedTotal && (
                    <span className="mt-2 text-[11px] font-medium opacity-90 text-center">
                      Partial payment (applied oldest due date first out of {formatCurrency(selectedTotal)})
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-border pt-4">
                <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>
                  Invoice Item Breakdown
                </div>
                {selectedRows.map((invoice) => (
                  <div key={invoice.id} className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    <span>{invoice.fee_name} {invoice.due_date ? `(${getFeeMonthLabel(invoice.due_date)})` : ''}</span>
                    <span style={{ color: 'var(--color-text-secondary)' }}>{formatCurrency(invoice.balance)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-border">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(2)}>
                Back
              </Button>
              <Button loading={isSaving} onClick={confirmCollection}>
                {isSaving ? 'Processing...' : 'Confirm & Collect'}
              </Button>
            </div>
          </div>
        )}

        {step === 4 && receipt && (
          <div className="space-y-6">
            <div className="flex flex-col items-center text-center py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-3">
                <CheckCircle2 size={30} />
              </div>
              <h2 className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Collection Successful
              </h2>
              <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
                Receipt {receipt.receipt_no} has been recorded and finalized.
              </p>
            </div>

            <div className="border border-border rounded-2xl p-6" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <ReceiptPrint receipt={receipt} />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                icon={RotateCcw}
                onClick={() => {
                  setStep(0)
                  setStudent(null)
                  setReceipt(null)
                  setInvoicePayload(null)
                  setSelectedInvoices([])
                  setPaymentData(createInitialPaymentData())
                  setErrors({})
                }}
              >
                Collect Another
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

export default FeeCollection
