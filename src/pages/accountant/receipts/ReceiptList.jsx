import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, ExternalLink, Eye } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useReceipts from '@/hooks/useReceipts'
import { ROUTES } from '@/constants/app'
import ReceiptPrint from '@/components/accountant/ReceiptPrint'
import Modal from '@/components/ui/Modal'
import Input from '@/components/ui/Input'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import StatCard from '@/components/ui/StatCard'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'
import UIButton from '@/components/ui/Button'
import { formatCurrency, formatDate, getFeeMonthLabel } from '@/utils/helpers'
import { paymentModeBadge } from '@/utils/feeStatus'
import * as accountantApi from '@/api/accountantApi'
import * as classApi from '@/api/classApi'

const PAGE_SIZE = 20

const ReceiptList = () => {
  usePageTitle('Receipts')
  const navigate = useNavigate()
  const { toastError, toastSuccess } = useToast()

  const [selected, setSelected] = useState(null)
  const [page, setPage] = useState(1)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [classId, setClassId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [paymentMode, setPaymentMode] = useState('')
  const [classes, setClasses] = useState([])
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const queryParams = useMemo(() => ({
    page,
    perPage: PAGE_SIZE,
    from: dateFrom || undefined,
    to: dateTo || undefined,
    class_id: classId || undefined,
    payment_mode: paymentMode || undefined,
    search: searchQuery || undefined,
  }), [page, dateFrom, dateTo, classId, paymentMode, searchQuery])

  const { receipts = [], meta, isLoading, error } = useReceipts(queryParams)

  useEffect(() => {
    if (error) toastError(error)
  }, [error, toastError])

  useEffect(() => {
    classApi.getClasses().then((res) => {
      setClasses(classApi.getClassOptions(res))
    }).catch(() => {})
  }, [])

  const resetPage = () => setPage(1)

  const clearFilters = () => {
    setDateFrom('')
    setDateTo('')
    setClassId('')
    setPaymentMode('')
    setSearchInput('')
    setSearchQuery('')
    setPage(1)
  }

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const res = await accountantApi.getReceipts({ ...queryParams, page: 1, perPage: 1000 })
      const exportRows = res.data?.receipts || []
      if (exportRows.length === 0) {
        toastError('No receipts to export')
        return
      }
      const headers = ['Receipt No', 'Date', 'Admission No', 'Student', 'Class', 'Fee Head', 'Amount', 'Mode', 'Reference', 'Collected By']
      const csvLines = [
        headers.join(','),
        ...exportRows.map((row) => [
          row.receipt_no || '',
          row.payment_date || '',
          row.admission_no || '',
          row.student_name || '',
          `${row.class_name || ''}${row.section_name ? ` ${row.section_name}` : ''}`.trim(),
          `${row.fee_name || ''}${row.due_date ? ` (${getFeeMonthLabel(row.due_date)})` : ''}`,
          Number(row.amount || 0).toFixed(2),
          row.payment_mode || '',
          row.transaction_ref || row.upi_id || row.cheque_number || '',
          row.received_by_name || '',
        ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
      ]
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `receipts-${new Date().toISOString().slice(0, 10)}.csv`
      link.click()
      URL.revokeObjectURL(url)
      toastSuccess(`Exported ${exportRows.length} receipt(s)`)
    } catch (err) {
      toastError(err?.message || 'Failed to export receipts')
    } finally {
      setExporting(false)
    }
  }

  const hasFilters = dateFrom || dateTo || classId || paymentMode || searchInput

  const totalCount = meta?.total || 0
  const totalPages = Math.max(1, meta?.totalPages || 1)
  const startRow = totalCount === 0 ? 0 : ((meta?.page || page) - 1) * (meta?.perPage || PAGE_SIZE) + 1
  const endRow = Math.min((meta?.page || page) * (meta?.perPage || PAGE_SIZE), totalCount)

  const selectStyle = {
    backgroundColor: 'var(--color-surface)',
    borderColor: 'var(--color-border)',
    color: 'var(--color-text-primary)',
    borderRadius: 10,
    height: 36,
    padding: '0 10px',
    fontSize: 13,
    border: '1px solid var(--color-border)',
    outline: 'none',
    width: '100%',
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Receipts"
        subtitle="Fee payment records and receipt history"
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            <Badge variant="blue">{totalCount} record{totalCount !== 1 ? 's' : ''}</Badge>
            <UIButton
              variant="outline"
              size="sm"
              icon={Download}
              loading={exporting}
              onClick={handleExportCsv}
            >
              Export CSV
            </UIButton>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Receipts" value={totalCount} />
        <StatCard label="Total Collected" value={formatCurrency(meta?.totalAmount || 0)} color="var(--color-success)" />
        <StatCard label="Average Receipt" value={formatCurrency(meta?.avgAmount || 0)} color="var(--color-brand)" />
        <StatCard
          label="Active Filter"
          value={paymentMode ? paymentMode.toUpperCase() : 'All Modes'}
          sub={`Page ${page} of ${totalPages}`}
        />
      </div>

      {/* Filters */}
      <Card>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>Search</label>
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: 'var(--color-text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Receipt no, student, adm no, fee or ref…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                style={{ ...selectStyle, paddingLeft: 32 }}
              />
            </div>
          </div>
          <div className="min-w-[140px]">
            <Input type="date" label="From Date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); resetPage() }} max={dateTo || undefined} />
          </div>
          <div className="min-w-[140px]">
            <Input type="date" label="To Date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); resetPage() }} min={dateFrom || undefined} />
          </div>
          <div className="min-w-[130px]">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>Class</label>
            <select value={classId} onChange={(e) => { setClassId(e.target.value); resetPage() }} style={selectStyle}>
              <option value="">All Classes</option>
              {classes.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>Mode</label>
            <select value={paymentMode} onChange={(e) => { setPaymentMode(e.target.value); resetPage() }} style={selectStyle}>
              <option value="">All Modes</option>
              <option value="cash">Cash</option>
              <option value="online">Online</option>
              <option value="cheque">Cheque</option>
              <option value="dd">DD</option>
              <option value="upi">UPI</option>
            </select>
          </div>
          {hasFilters && <UIButton variant="ghost" size="sm" onClick={clearFilters}>Clear</UIButton>}
        </div>
      </Card>

      {/* Table */}
      <Card>
        <div className="-mx-5 -mb-5 overflow-x-auto">
          {isLoading ? (
            <TableSkeleton rows={8} cols={9} />
          ) : receipts.length === 0 ? (
            <EmptyState
              title="No receipts found"
              description={hasFilters ? 'Try adjusting your filters' : 'No receipts available'}
              action={hasFilters && <UIButton variant="outline" size="sm" onClick={clearFilters}>Clear filters</UIButton>}
            />
          ) : (
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                  {['Receipt No', 'Date', 'Student', 'Class', 'Fee Head', 'Amount', 'Mode / Ref', 'Collected By', ''].map((head) => (
                    <th key={head} className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap" style={{ color: 'var(--color-text-muted)' }}>
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {receipts.map((receipt, i) => (
                  <tr
                    key={receipt.id}
                    onClick={() => navigate(ROUTES.ACCOUNTANT_RECEIPT_DETAIL.replace(':id', receipt.id))}
                    className="cursor-pointer transition-colors hover:bg-surface-raised/60"
                    style={{ borderBottom: i < receipts.length - 1 ? '1px solid var(--color-border)' : 'none' }}
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Badge variant="blue">{receipt.receipt_no}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-sm whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                      {formatDate(receipt.payment_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-medium whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
                        {receipt.student_name}
                      </div>
                      {receipt.admission_no && (
                        <div className="text-[11px] font-mono" style={{ color: 'var(--color-text-muted)' }}>
                          {receipt.admission_no}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-sm whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                      {receipt.class_name || '-'}{receipt.section_name ? ` · ${receipt.section_name}` : ''}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs px-2 py-0.5 rounded-lg whitespace-nowrap" style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}>
                        {receipt.fee_name || 'Fee'}{receipt.due_date ? ` (${getFeeMonthLabel(receipt.due_date)})` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="text-sm font-semibold" style={{ color: 'var(--color-success)' }}>
                        {formatCurrency(receipt.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={paymentModeBadge(receipt.payment_mode)} dot>
                        {receipt.payment_mode}
                      </Badge>
                      {(receipt.transaction_ref || receipt.upi_id || receipt.cheque_number) && (
                        <div className="text-[10px] font-mono mt-1 truncate max-w-[140px]" style={{ color: 'var(--color-text-muted)' }}>
                          {receipt.transaction_ref || receipt.upi_id || receipt.cheque_number}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-sm whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                      {receipt.received_by_name || <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
                    </td>
                    <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelected(receipt)}
                          className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-surface-raised cursor-pointer"
                          style={{ color: 'var(--color-brand)' }}
                          title="Quick Preview & Print"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(ROUTES.ACCOUNTANT_RECEIPT_DETAIL.replace(':id', receipt.id))}
                          className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-surface-raised cursor-pointer"
                          style={{ color: 'var(--color-text-muted)' }}
                          title="Open Full Receipt Detail"
                        >
                          <ExternalLink size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                  <td colSpan={5} className="px-4 py-3">
                    <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      Showing {startRow}–{endRow} of {totalCount} receipts
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold" style={{ color: 'var(--color-success)' }}>
                    {formatCurrency(meta?.totalAmount || 0)}
                  </td>
                  <td colSpan={3} className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage((p) => p - 1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs border disabled:opacity-30 cursor-pointer"
                        style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                      >
                        ‹
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                        .reduce((acc, p, idx, arr) => {
                          if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…')
                          acc.push(p)
                          return acc
                        }, [])
                        .map((p, idx) =>
                          p === '…' ? (
                            <span key={`ell-${idx}`} className="px-1 text-xs" style={{ color: 'var(--color-text-muted)' }}>…</span>
                          ) : (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setPage(p)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs border transition-all cursor-pointer"
                              style={{
                                borderColor: p === page ? 'var(--color-brand)' : 'var(--color-border)',
                                backgroundColor: p === page ? 'var(--color-brand)' : 'transparent',
                                color: p === page ? '#fff' : 'var(--color-text-primary)',
                              }}
                            >
                              {p}
                            </button>
                          )
                        )}
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => p + 1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs border disabled:opacity-30 cursor-pointer"
                        style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                      >
                        ›
                      </button>
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </Card>

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Receipt Preview" size="xl">
        <ReceiptPrint receipt={selected} />
      </Modal>
    </div>
  )
}

export default ReceiptList