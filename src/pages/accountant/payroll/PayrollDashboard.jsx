import { useEffect, useState, useMemo } from 'react'
import {
  Search,
  CheckCircle2,
  FileText,
  PlayCircle,
  ArrowRight,
  Printer,
  Pencil,
  IndianRupee,
  AlertTriangle,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import usePayrollStore from '@/store/payrollStore'
import useSessionStore from '@/store/sessionStore'
import PayslipPrint from '@/components/accountant/PayslipPrint'
import { formatCurrency, formatDate } from '@/utils/helpers'
import { feeStatusBadge } from '@/utils/feeStatus'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import StatCard from '@/components/ui/StatCard'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import DataTable from '@/components/ui/DataTable'

const getTodayLocalDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const createDefaultPayForm = () => ({
  payment_mode: 'Bank Transfer',
  payment_date: getTodayLocalDate(),
  remarks: '',
})

export default function PayrollDashboard() {
  usePageTitle('Salary & Payroll')
  const { toastSuccess, toastError } = useToast()
  const {
    structures, payrolls,
    isFetching, isSubmitting, isGenerating, isFetchingPayslip, error,
    clearError, fetchStructures, updateStructure,
    fetchPayrolls, generatePayroll, markPaid,
    fetchPayslip,
  } = usePayrollStore()

  const [activeTab, setActiveTab] = useState('payroll')
  const { currentSession, fetchCurrentSession } = useSessionStore()
  const [sessionReady, setSessionReady] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [structModalOpen, setStructModalOpen] = useState(false)
  const [editingStruct, setEditingStruct] = useState(null)

  const [generateConfirmOpen, setGenerateConfirmOpen] = useState(false)

  const [payModalOpen, setPayModalOpen] = useState(false)
  const [payingRecord, setPayingRecord] = useState(null)
  const [payForm, setPayForm] = useState(createDefaultPayForm)

  const [viewPayslip, setViewPayslip] = useState(null)

  useEffect(() => {
    fetchCurrentSession()
      .catch(() => null)
      .finally(() => setSessionReady(true))
  }, [fetchCurrentSession])

  const sessionBounds = useMemo(() => {
    if (!currentSession?.start_date || !currentSession?.end_date) return null
    const [sy, sm] = String(currentSession.start_date).slice(0, 7).split('-').map(Number)
    const [ey, em] = String(currentSession.end_date).slice(0, 7).split('-').map(Number)
    if (!sy || !sm || !ey || !em) return null
    return { startYear: sy, startMonth: sm, endYear: ey, endMonth: em }
  }, [currentSession?.start_date, currentSession?.end_date])

  const years = useMemo(() => {
    if (!sessionBounds) return [new Date().getFullYear()]
    const list = []
    for (let y = sessionBounds.startYear; y <= sessionBounds.endYear; y += 1) {
      list.push(y)
    }
    return list
  }, [sessionBounds])

  const availableMonths = useMemo(() => {
    if (!sessionBounds) {
      return Array.from({ length: 12 }, (_, i) => i + 1)
    }
    const minMonth = selectedYear === sessionBounds.startYear ? sessionBounds.startMonth : 1
    const maxMonth = selectedYear === sessionBounds.endYear ? sessionBounds.endMonth : 12
    const list = []
    for (let m = minMonth; m <= maxMonth; m += 1) {
      list.push(m)
    }
    return list
  }, [sessionBounds, selectedYear])

  // Snap selectedYear / selectedMonth inside active session range
  useEffect(() => {
    if (!sessionBounds) return
    const currentYM = selectedYear * 12 + selectedMonth
    const minYM = sessionBounds.startYear * 12 + sessionBounds.startMonth
    const maxYM = sessionBounds.endYear * 12 + sessionBounds.endMonth
    if (currentYM >= minYM && currentYM <= maxYM) return

    const today = new Date()
    const todayYear = today.getFullYear()
    const todayMonth = today.getMonth() + 1
    const todayYM = todayYear * 12 + todayMonth
    if (todayYM >= minYM && todayYM <= maxYM) {
      setSelectedYear(todayYear)
      setSelectedMonth(todayMonth)
    } else if (currentYM < minYM) {
      setSelectedYear(sessionBounds.startYear)
      setSelectedMonth(sessionBounds.startMonth)
    } else {
      setSelectedYear(sessionBounds.endYear)
      setSelectedMonth(sessionBounds.endMonth)
    }
  }, [sessionBounds, selectedYear, selectedMonth])

  const isSelectionInSession = useMemo(() => {
    if (!sessionBounds) return false
    const ym = selectedYear * 12 + selectedMonth
    return (
      ym >= sessionBounds.startYear * 12 + sessionBounds.startMonth &&
      ym <= sessionBounds.endYear * 12 + sessionBounds.endMonth
    )
  }, [sessionBounds, selectedYear, selectedMonth])

  useEffect(() => {
    clearError()
    if (activeTab === 'structures') fetchStructures()
    if (activeTab === 'payroll' && sessionReady && isSelectionInSession) {
      fetchPayrolls(selectedMonth, selectedYear, statusFilter)
    }
  }, [activeTab, selectedMonth, selectedYear, statusFilter, sessionReady, isSelectionInSession, clearError, fetchStructures, fetchPayrolls])

  const filteredStructures = useMemo(() => {
    if (!searchQuery) return structures
    const q = searchQuery.toLowerCase()
    return structures.filter(s =>
      s.name?.toLowerCase().includes(q) ||
      s.employee_id?.toLowerCase().includes(q) ||
      s.designation?.toLowerCase().includes(q) ||
      s.role?.toLowerCase().includes(q),
    )
  }, [structures, searchQuery])

  const filteredPayrolls = useMemo(() => {
    if (!searchQuery) return payrolls
    const q = searchQuery.toLowerCase()
    return payrolls.filter(p =>
      p.name?.toLowerCase().includes(q) ||
      p.employee_id?.toLowerCase().includes(q) ||
      p.designation?.toLowerCase().includes(q) ||
      p.payment_mode?.toLowerCase().includes(q) ||
      p.remarks?.toLowerCase().includes(q),
    )
  }, [payrolls, searchQuery])

  const summary = useMemo(() => {
    const total = payrolls.reduce((sum, p) => sum + Number(p.net_salary || 0), 0)
    const paid = payrolls.filter(p => p.status === 'paid').reduce((sum, p) => sum + Number(p.net_salary || 0), 0)
    const pending = total - paid
    return { total, paid, pending, count: payrolls.length, paidCount: payrolls.filter(p => p.status === 'paid').length }
  }, [payrolls])

  const selectedMonthName = useMemo(
    () => new Date(0, selectedMonth - 1).toLocaleString('default', { month: 'long' }),
    [selectedMonth],
  )

  const editingPreview = useMemo(() => {
    if (!editingStruct) return { gross: 0, deductions: 0, net: 0 }
    const gross =
      Number(editingStruct.basic || 0) +
      Number(editingStruct.hra || 0) +
      Number(editingStruct.da || 0) +
      Number(editingStruct.allowances || 0)
    const deductions = Number(editingStruct.deductions || 0)
    return { gross, deductions, net: gross - deductions }
  }, [editingStruct])

  const openPayModal = (record) => {
    setPayingRecord(record)
    setPayForm(createDefaultPayForm())
    setPayModalOpen(true)
  }

  const handleStructSubmit = async (e) => {
    e.preventDefault()
    if (!editingStruct) return

    const fields = {
      basic: Number(editingStruct.basic),
      hra: Number(editingStruct.hra),
      da: Number(editingStruct.da),
      allowances: Number(editingStruct.allowances),
      deductions: Number(editingStruct.deductions),
    }

    if (Object.values(fields).some((v) => !Number.isFinite(v) || v < 0)) {
      toastError('All salary components must be 0 or greater.')
      return
    }

    const gross = fields.basic + fields.hra + fields.da + fields.allowances
    if (fields.deductions > gross) {
      toastError('Deductions cannot exceed gross salary.')
      return
    }

    try {
      await updateStructure(editingStruct.staff_id, {
        ...fields,
        type: editingStruct.type,
      })
      toastSuccess('Salary structure updated')
      setStructModalOpen(false)
    } catch (err) {
      toastError(err?.response?.data?.message || err.message || 'Failed to update structure')
    }
  }

  const handleGenerateConfirm = async () => {
    try {
      const res = await generatePayroll(selectedMonth, selectedYear, statusFilter)
      setGenerateConfirmOpen(false)
      toastSuccess(res?.message || 'Payroll generated successfully')
    } catch (err) {
      setGenerateConfirmOpen(false)
      toastError(err?.response?.data?.message || err.message || 'Failed to generate payroll')
    }
  }

  const handlePaySubmit = async (e) => {
    e.preventDefault()
    try {
      await markPaid(payingRecord.id, payForm, selectedMonth, selectedYear, statusFilter)
      toastSuccess('Salary marked as paid')
      setPayModalOpen(false)
      setPayingRecord(null)
    } catch (err) {
      toastError(err?.response?.data?.message || err.message || 'Failed to mark as paid')
    }
  }

  const handleViewPayslip = async (id) => {
    try {
      const data = await fetchPayslip(id)
      setViewPayslip(data)
    } catch (err) {
      toastError(err?.response?.data?.message || err.message || 'Failed to load payslip')
    }
  }

  const staffCell = (record) => (
    <div className="flex items-center gap-2.5">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0"
        style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
      >
        {record.name?.charAt(0).toUpperCase()}
      </div>
      <div>
        <p className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{record.name}</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
          {record.employee_id} · {record.designation || record.role}
        </p>
      </div>
    </div>
  )

  const amountCell = (val, color = 'var(--color-text-primary)') => (
    <span className="text-sm font-medium" style={{ color }}>{formatCurrency(val)}</span>
  )

  const payrollColumns = [
    { header: 'Staff Member', render: (_, r) => staffCell(r) },
    { header: 'Basic', accessor: 'basic', className: 'text-right', render: (v) => amountCell(v) },
    {
      header: 'Allowances',
      className: 'text-right',
      render: (_, r) => amountCell(Number(r.hra) + Number(r.da) + Number(r.allowances), 'var(--color-success)')
    },
    { header: 'Deductions', accessor: 'deductions', className: 'text-right', render: (v) => amountCell(v, 'var(--color-danger)') },
    {
      header: 'Net Salary',
      accessor: 'net_salary',
      className: 'text-right',
      render: (val) => <span className="text-sm font-semibold" style={{ color: 'var(--color-brand)' }}>{formatCurrency(val)}</span>,
    },
    {
      header: 'Status',
      accessor: 'status',
      className: 'text-center',
      render: (status, record) => (
        <div>
          <Badge variant={feeStatusBadge(status)} dot>{status}</Badge>
          {record.payment_date && (
            <p className="text-[10px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{formatDate(record.payment_date, 'short')}</p>
          )}
        </div>
      ),
    },
    {
      header: 'Actions',
      className: 'text-right',
      render: (_, record) => (
        <div className="flex items-center justify-end gap-1.5">
          {record.status === 'generated' && (
            <Button size="xs" icon={ArrowRight} onClick={() => openPayModal(record)}>
              Mark Paid
            </Button>
          )}
          <button
            type="button"
            onClick={() => handleViewPayslip(record.id)}
            disabled={isFetchingPayslip}
            className="p-1.5 rounded-lg hover:bg-surface-raised transition-colors disabled:opacity-50"
            style={{ color: 'var(--color-brand)' }}
            title={record.status === 'paid' ? 'View Payslip' : 'Preview Payslip'}
          >
            <FileText size={16} />
          </button>
        </div>
      ),
    },
  ]

  const templateColumns = [
    { header: 'Staff Member', render: (_, r) => staffCell(r) },
    { header: 'Basic', accessor: 'basic', className: 'text-right', render: (v) => amountCell(v) },
    { header: 'HRA', accessor: 'hra', className: 'text-right', render: (v) => amountCell(v) },
    { header: 'DA', accessor: 'da', className: 'text-right', render: (v) => amountCell(v) },
    { header: 'Others', accessor: 'allowances', className: 'text-right', render: (v) => amountCell(v) },
    { header: 'Deductions', accessor: 'deductions', className: 'text-right', render: (v) => amountCell(v, 'var(--color-danger)') },
    {
      header: 'Actions',
      className: 'text-right',
      render: (_, record) => (
        <Button
          size="xs"
          variant="secondary"
          icon={Pencil}
          onClick={() => {
            setEditingStruct({
              staff_id: record.staff_id, type: record.type, name: record.name,
              basic: record.basic || 0, hra: record.hra || 0, da: record.da || 0,
              allowances: record.allowances || 0, deductions: record.deductions || 0,
            })
            setStructModalOpen(true)
          }}
        >
          Edit
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Salary & Payroll"
        subtitle="Manage staff salary structures and monthly disbursals"
        action={
          <div className="flex items-center gap-3 flex-wrap">
            {currentSession && (
              <Badge variant="blue">Active Session: {currentSession.name}</Badge>
            )}
            <div className="w-56">
              <Input
                placeholder="Search staff or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                icon={Search}
              />
            </div>
          </div>
        }
      />

      {/* Tab bar */}
      <div
        className="flex items-center gap-2 rounded-2xl border p-1.5 w-fit"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      >
        {[
          { key: 'payroll', label: 'Monthly Payroll' },
          { key: 'structures', label: 'Salary Templates' },
        ].map((tab) => {
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => { setActiveTab(tab.key); setSearchQuery('') }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active ? 'text-white shadow-sm' : 'text-text-secondary hover:text-text-primary'
              }`}
              style={active ? { backgroundColor: 'var(--color-brand)' } : undefined}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {sessionReady && !currentSession && (
        <div
          className="flex items-center gap-2 rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: '#fffbeb', borderColor: '#fde68a', color: '#92400e' }}
        >
          <AlertTriangle size={16} className="shrink-0" />
          <span>No active academic session found. Please activate a session before filtering or generating payroll.</span>
        </div>
      )}

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            size="xs"
            variant="secondary"
            onClick={() =>
              activeTab === 'structures'
                ? fetchStructures()
                : fetchPayrolls(selectedMonth, selectedYear, statusFilter)
            }
          >
            Retry
          </Button>
        </div>
      )}

      {activeTab === 'payroll' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Monthly Budget" value={formatCurrency(summary.total)} sub={`${summary.count} records`} color="var(--color-brand)" />
            <StatCard label="Disbursed" value={formatCurrency(summary.paid)} sub={`${summary.paidCount} paid`} color="var(--color-success)" />
            <StatCard label="Pending" value={formatCurrency(summary.pending)} sub={`${summary.count - summary.paidCount} to process`} color="var(--color-danger)" />
            <StatCard label="Avg Salary" value={formatCurrency(summary.total / (summary.count || 1))} sub="Per staff member" />
          </div>

          <Card
            title="Monthly Disbursal"
            headerAction={
              <div className="flex items-center gap-2 flex-wrap">
                <div className="w-36">
                  <Select
                    value={String(selectedMonth)}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    disabled={!currentSession}
                    options={availableMonths.map((m) => ({
                      value: String(m),
                      label: new Date(0, m - 1).toLocaleString('default', { month: 'long' }),
                    }))}
                  />
                </div>
                <div className="w-24">
                  <Select
                    value={String(selectedYear)}
                    onChange={(e) => {
                      const nextYear = Number(e.target.value)
                      setSelectedYear(nextYear)
                      if (sessionBounds) {
                        const minM = nextYear === sessionBounds.startYear ? sessionBounds.startMonth : 1
                        const maxM = nextYear === sessionBounds.endYear ? sessionBounds.endMonth : 12
                        if (selectedMonth < minM) setSelectedMonth(minM)
                        else if (selectedMonth > maxM) setSelectedMonth(maxM)
                      }
                    }}
                    disabled={!currentSession}
                    options={years.map(y => ({ value: String(y), label: String(y) }))}
                  />
                </div>
                <div className="w-36">
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    options={[
                      { value: 'all', label: 'All Statuses' },
                      { value: 'generated', label: 'Generated' },
                      { value: 'paid', label: 'Paid' },
                    ]}
                  />
                </div>
                <Button icon={PlayCircle} loading={isGenerating} disabled={!currentSession} onClick={() => setGenerateConfirmOpen(true)}>
                  Generate
                </Button>
              </div>
            }
          >
            <div className="-mx-5 -mb-5">
              <DataTable
                columns={payrollColumns}
                data={filteredPayrolls}
                loading={isFetching}
                emptyMessage="No payroll records generated for this month."
              />
              {filteredPayrolls.length > 0 && (
                <div className="px-6 py-3 flex justify-between items-center border-t border-border text-sm">
                  <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Total Monthly Budget</span>
                  <span className="font-bold" style={{ color: 'var(--color-brand)' }}>{formatCurrency(summary.total)}</span>
                </div>
              )}
            </div>
          </Card>
        </>
      )}

      {activeTab === 'structures' && (
        <Card title="Salary Templates">
          <div className="-mx-5 -mb-5">
            <DataTable
              columns={templateColumns}
              data={filteredStructures}
              loading={isFetching}
              emptyMessage="No staff salary templates found."
            />
          </div>
        </Card>
      )}

      {/* Generate Payroll Confirm Dialog */}
      <ConfirmDialog
        open={generateConfirmOpen}
        onClose={() => !isGenerating && setGenerateConfirmOpen(false)}
        onConfirm={handleGenerateConfirm}
        title={`Generate Payroll for ${selectedMonthName} ${selectedYear}?`}
        description="This will create or refresh pending salary entries from active staff salary templates. Already paid records will remain unchanged."
        confirmLabel="Generate Payroll"
        variant="warning"
        loading={isGenerating}
      />

      {/* Edit Structure Modal */}
      <Modal
        open={structModalOpen}
        onClose={() => !isSubmitting && setStructModalOpen(false)}
        title="Edit Salary Structure"
        size="sm"
      >
        {editingStruct && (
          <form onSubmit={handleStructSubmit} className="space-y-4">
            <div className="rounded-xl border border-border p-3 text-center" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Staff Member</p>
              <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{editingStruct.name}</p>
            </div>
            <Input
              label="Basic Salary"
              icon={IndianRupee}
              type="number"
              step="0.01"
              min="0"
              value={editingStruct.basic}
              onChange={(e) => setEditingStruct({ ...editingStruct, basic: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input label="HRA" type="number" step="0.01" min="0" value={editingStruct.hra} onChange={(e) => setEditingStruct({ ...editingStruct, hra: e.target.value })} required />
              <Input label="DA" type="number" step="0.01" min="0" value={editingStruct.da} onChange={(e) => setEditingStruct({ ...editingStruct, da: e.target.value })} required />
              <Input label="Other Allowances" type="number" step="0.01" min="0" value={editingStruct.allowances} onChange={(e) => setEditingStruct({ ...editingStruct, allowances: e.target.value })} required />
              <Input label="Deductions" type="number" step="0.01" min="0" value={editingStruct.deductions} onChange={(e) => setEditingStruct({ ...editingStruct, deductions: e.target.value })} required />
            </div>
            <div className="rounded-xl border border-border px-3.5 py-2.5 flex items-center justify-between text-xs" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Estimated Net Salary</span>
              <span
                className="text-sm font-bold"
                style={{ color: editingPreview.net < 0 ? 'var(--color-danger)' : 'var(--color-brand)' }}
              >
                {formatCurrency(editingPreview.net)}
              </span>
            </div>
            <div className="pt-3 flex justify-end gap-2 border-t border-border">
              <Button variant="secondary" type="button" onClick={() => setStructModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" loading={isSubmitting}>Save Changes</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Mark Paid Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => !isSubmitting && setPayModalOpen(false)}
        title="Process Salary Payment"
        size="sm"
      >
        {payingRecord && (
          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="rounded-xl border border-border p-4 text-center" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Net Amount to Pay</p>
              <p className="text-2xl font-bold mt-1" style={{ color: 'var(--color-brand)' }}>{formatCurrency(payingRecord.net_salary)}</p>
              <p className="text-sm font-medium mt-2" style={{ color: 'var(--color-text-primary)' }}>{payingRecord.name}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Payment Mode"
                value={payForm.payment_mode}
                onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}
                options={[
                  { value: 'Bank Transfer', label: 'Bank Transfer' },
                  { value: 'Cheque', label: 'Cheque' },
                  { value: 'Cash', label: 'Cash' },
                  { value: 'UPI', label: 'UPI' },
                ]}
              />
              <Input
                label="Payment Date"
                type="date"
                value={payForm.payment_date}
                onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })}
                required
              />
            </div>
            <Input
              label="Remarks / Ref No"
              icon={FileText}
              value={payForm.remarks}
              onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
              placeholder="Transaction ID, Cheque No, etc."
            />
            <div className="pt-3 flex justify-end gap-2 border-t border-border">
              <Button variant="secondary" type="button" onClick={() => setPayModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" icon={CheckCircle2} loading={isSubmitting}>Confirm Payment</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Payslip Modal */}
      <Modal
        open={!!viewPayslip}
        onClose={() => setViewPayslip(null)}
        title="Payslip Preview"
        size="lg"
      >
        <div className="space-y-5">
          <PayslipPrint payslip={viewPayslip} />
          <div className="flex justify-center gap-2 pt-3 border-t border-border">
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print Payslip</Button>
            <Button onClick={() => setViewPayslip(null)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
