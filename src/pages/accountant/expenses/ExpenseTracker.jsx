import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Landmark,
  Wrench,
  Zap,
  Package,
  Calendar,
  MoreHorizontal,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  Trash2,
  CreditCard,
  Download,
  Pencil,
} from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useExpenseStore from '@/store/expenseStore'
import { formatDate, formatCurrency } from '@/utils/helpers'
import { feeStatusBadge, expenseCategoryBadge } from '@/utils/feeStatus'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import StatCard from '@/components/ui/StatCard'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Modal from '@/components/ui/Modal'
import DataTable from '@/components/ui/DataTable'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

const getToday = () => new Date().toLocaleDateString('en-CA')

const CATEGORY_MAP = {
  salary:      { label: 'Salary',        icon: Landmark },
  maintenance: { label: 'Maintenance',   icon: Wrench },
  utilities:   { label: 'Utilities',     icon: Zap },
  supplies:    { label: 'Supplies',      icon: Package },
  events:      { label: 'Events',        icon: Calendar },
  misc:        { label: 'Miscellaneous', icon: MoreHorizontal },
}

const createInitialForm = () => ({
  category: 'supplies',
  amount: '',
  date: getToday(),
  description: '',
  payment_mode: 'Cash',
})

export default function ExpenseTracker() {
  usePageTitle('Expense Tracker')
  const { toastSuccess, toastError } = useToast()
  const {
    expenses,
    summary,
    fetchPeriodData,
    createExpense,
    updateExpense,
    updateStatus,
    deleteExpense,
    isLoading,
    isSaving,
  } = useExpenseStore()

  const now = new Date()
  const currentYear = now.getFullYear()
  const yearOptions = useMemo(() => {
    const years = []
    for (let y = currentYear - 3; y <= currentYear + 1; y += 1) {
      years.push({ value: String(y), label: String(y) })
    }
    return years
  }, [currentYear])

  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1))
  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [form, setForm] = useState(createInitialForm)

  const periodParams = useMemo(
    () => ({ month: selectedMonth, year: selectedYear }),
    [selectedMonth, selectedYear]
  )

  const reloadPeriod = useCallback(() => {
    fetchPeriodData(periodParams).catch((err) => {
      toastError(err?.message || 'Failed to load expenses')
    })
  }, [fetchPeriodData, periodParams, toastError])

  useEffect(() => {
    reloadPeriod()
  }, [reloadPeriod])

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return expenses.filter((e) => {
      if (categoryFilter && e.category !== categoryFilter) return false
      if (statusFilter && e.status !== statusFilter) return false
      if (
        query &&
        !e.description?.toLowerCase().includes(query) &&
        !e.category?.toLowerCase().includes(query) &&
        !e.payment_mode?.toLowerCase().includes(query) &&
        !e.submitted_by_name?.toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
  }, [expenses, categoryFilter, statusFilter, searchQuery])

  const totals = useMemo(() => {
    let approvedPaid = 0
    let paidOnly = 0
    let pendingAmount = 0
    let pendingCount = 0
    for (const s of summary) {
      approvedPaid += Number(s.total || 0)
      paidOnly += Number(s.paid_total || 0)
      pendingAmount += Number(s.pending_total || 0)
      pendingCount += Number(s.pending_count || 0)
    }
    const topCat = summary.reduce((best, curr) =>
      Number(curr.total || 0) > Number(best?.total || 0) ? curr : best,
      null
    )
    return { approvedPaid, paidOnly, pendingAmount, pendingCount, topCat }
  }, [summary])

  const openCreateModal = () => {
    setEditingExpense(null)
    setForm(createInitialForm())
    setModalOpen(true)
  }

  const openEditModal = (record) => {
    setEditingExpense(record)
    setForm({
      category: record.category || 'supplies',
      amount: String(record.amount || ''),
      date: record.date || getToday(),
      description: record.description || '',
      payment_mode: record.payment_mode || 'Cash',
    })
    setModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.amount || Number(form.amount) <= 0) return toastError('Please enter a valid amount')
    if (!form.description.trim()) return toastError('Please enter a description')
    try {
      if (editingExpense) {
        await updateExpense(editingExpense.id, form)
        toastSuccess('Expense updated successfully')
      } else {
        await createExpense(form)
        toastSuccess('Expense recorded successfully')
      }
      setModalOpen(false)
      setEditingExpense(null)
      setForm(createInitialForm())
      reloadPeriod()
    } catch (err) {
      toastError(err.message || 'Failed to save expense')
    }
  }

  const handleStatusUpdate = async (id, status) => {
    try {
      await updateStatus(id, status)
      toastSuccess(`Expense marked as ${status}`)
      reloadPeriod()
    } catch (err) {
      toastError(err?.message || 'Failed to update status')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteExpense(deleteTarget.id)
      toastSuccess('Expense deleted')
      setDeleteTarget(null)
      reloadPeriod()
    } catch (err) {
      toastError(err?.message || 'Failed to delete expense')
    }
  }

  const handleExportCsv = () => {
    if (filteredExpenses.length === 0) return toastError('No expense records to export')
    const headers = ['Date', 'Category', 'Description', 'Payment Mode', 'Amount', 'Status', 'Submitted By', 'Approved By']
    const csvLines = [
      headers.join(','),
      ...filteredExpenses.map((row) => [
        row.date || '',
        CATEGORY_MAP[row.category]?.label || row.category,
        row.description || '',
        row.payment_mode || '',
        Number(row.amount || 0).toFixed(2),
        row.status || '',
        row.submitted_by_name || '',
        row.approved_by_name || '',
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ]
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `expenses-${selectedYear}-${selectedMonth}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toastSuccess(`Exported ${filteredExpenses.length} expense(s)`)
  }

  const columns = [
    {
      header: 'Date & Description',
      render: (_, record) => (
        <div>
          <p className="text-sm font-medium mb-0.5" style={{ color: 'var(--color-text-primary)' }}>
            {record.description || 'No description'}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
            <span className="inline-flex items-center gap-1">
              <Calendar size={12} /> {formatDate(record.date, 'short')}
            </span>
            {record.payment_mode && (
              <span className="inline-flex items-center gap-1">
                · <CreditCard size={12} /> {record.payment_mode}
              </span>
            )}
            {record.submitted_by_name && (
              <span>· By {record.submitted_by_name}</span>
            )}
            {record.approved_by_name && (
              <span>· Reviewed by {record.approved_by_name}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      header: 'Category',
      accessor: 'category',
      render: (cat) => {
        const conf = CATEGORY_MAP[cat] || CATEGORY_MAP.misc
        return <Badge variant={expenseCategoryBadge(cat)}>{conf.label}</Badge>
      },
    },
    {
      header: 'Amount',
      accessor: 'amount',
      className: 'text-right',
      render: (val) => (
        <span className="text-sm font-semibold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>
          {formatCurrency(val)}
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (status) => <Badge variant={feeStatusBadge(status)} dot>{status}</Badge>,
    },
    {
      header: 'Actions',
      className: 'text-right',
      render: (_, record) => (
        <div className="flex items-center justify-end gap-1.5">
          {record.status === 'submitted' && (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => openEditModal(record)}
                className="p-1.5 rounded-lg text-slate-600 hover:bg-surface-raised transition-colors cursor-pointer"
                title="Edit Expense"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleStatusUpdate(record.id, 'approved')}
                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                title="Approve"
              >
                <CheckCircle2 size={16} />
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleStatusUpdate(record.id, 'rejected')}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                title="Reject"
              >
                <XCircle size={16} />
              </button>
            </>
          )}
          {record.status === 'approved' && (
            <Button size="xs" variant="outline" disabled={isSaving} onClick={() => handleStatusUpdate(record.id, 'paid')}>
              Mark Paid
            </Button>
          )}
          {record.status !== 'paid' && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setDeleteTarget(record)}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
              title="Delete"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ),
    },
  ]

  const periodLabel = selectedMonth === 'all'
    ? `Full Year ${selectedYear}`
    : `${new Date(0, Number(selectedMonth) - 1).toLocaleString('default', { month: 'long' })} ${selectedYear}`

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expense Tracker"
        subtitle="Track school expenditures, category breakdowns, and approval workflow"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-36">
              <Select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                options={[
                  { value: 'all', label: 'All Months' },
                  ...Array.from({ length: 12 }, (_, i) => ({
                    value: String(i + 1),
                    label: new Date(0, i).toLocaleString('default', { month: 'long' }),
                  })),
                ]}
              />
            </div>
            <div className="w-24">
              <Select
                value={String(selectedYear)}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                options={yearOptions}
              />
            </div>
            <Button variant="outline" size="sm" icon={Download} disabled={filteredExpenses.length === 0} onClick={handleExportCsv}>
              Export CSV
            </Button>
            <Button size="sm" icon={Plus} onClick={openCreateModal}>
              Record Expense
            </Button>
          </div>
        }
      />

      {/* Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Approved & Paid"
          value={formatCurrency(totals.approvedPaid)}
          sub={periodLabel}
          color="var(--color-brand)"
        />
        <StatCard
          label="Paid Out"
          value={formatCurrency(totals.paidOnly)}
          sub="Disbursed"
          color="var(--color-success)"
        />
        <StatCard
          label="Pending Approval"
          value={formatCurrency(totals.pendingAmount)}
          sub={`${totals.pendingCount} awaiting review`}
          color={totals.pendingCount > 0 ? 'var(--color-warning)' : undefined}
        />
        <StatCard
          label="Top Category"
          value={totals.topCat && Number(totals.topCat.total) > 0 ? (CATEGORY_MAP[totals.topCat.category]?.label || totals.topCat.category) : '—'}
          sub={totals.topCat && Number(totals.topCat.total) > 0 ? formatCurrency(totals.topCat.total) : 'No approved expenses'}
        />
      </div>

      {/* Category Breakdown Pills */}
      <Card title="Category Breakdown (Approved & Paid — click to filter)">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {Object.entries(CATEGORY_MAP).map(([key, conf]) => {
            const Icon = conf.icon
            const row = summary.find((s) => s.category === key)
            const amt = Number(row?.total || 0)
            const active = categoryFilter === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(active ? '' : key)}
                className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                  active ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20' : 'border-border hover:border-blue-300'
                }`}
                style={{ backgroundColor: active ? undefined : 'var(--color-surface-raised)' }}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  <span>{conf.label}</span>
                  <Icon size={13} />
                </div>
                <div className="mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--color-text-primary)' }}>
                  {formatCurrency(amt)}
                </div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Records Table */}
      <Card
        title={`Expense Records (${filteredExpenses.length})`}
        headerAction={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <Input
                placeholder="Search description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                icon={Search}
              />
            </div>
            <div className="w-36">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                placeholder="All categories"
                options={Object.entries(CATEGORY_MAP).map(([k, v]) => ({ value: k, label: v.label }))}
              />
            </div>
            <div className="w-32">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                placeholder="All statuses"
                options={[
                  { value: 'submitted', label: 'Submitted' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'rejected', label: 'Rejected' },
                ]}
              />
            </div>
          </div>
        }
      >
        <div className="-mx-5 -mb-5">
          <DataTable
            columns={columns}
            data={filteredExpenses}
            loading={isLoading}
            emptyMessage="No expense records found for this period."
          />
        </div>
      </Card>

      {/* Record / Edit Expense Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !isSaving && setModalOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Record Expense'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={Object.entries(CATEGORY_MAP).map(([k, v]) => ({ value: k, label: v.label }))}
            />
            <Input
              label="Amount"
              type="number"
              step="0.01"
              min="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0.00"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Date"
              type="date"
              max={getToday()}
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
            <Select
              label="Payment Mode"
              value={form.payment_mode}
              onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Cheque', label: 'Cheque' },
                { value: 'Card', label: 'Card' },
              ]}
            />
          </div>
          <Input
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Brief description of the expense..."
            required
          />
          <div className="pt-3 flex justify-end gap-2 border-t border-border">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" loading={isSaving}>
              {editingExpense ? 'Update Expense' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !isSaving && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Expense"
        description={`Are you sure you want to delete this ${CATEGORY_MAP[deleteTarget?.category]?.label || 'expense'} record (${formatCurrency(deleteTarget?.amount || 0)})?`}
        confirmLabel="Delete Expense"
        variant="danger"
        loading={isSaving}
      />
    </div>
  )
}
