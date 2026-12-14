import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Eye, Wallet } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import { ROUTES } from '@/constants/app'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency, formatDate, getFeeMonthLabel } from '@/utils/helpers'
import { feeStatusBadge } from '@/utils/feeStatus'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import StatCard from '@/components/ui/StatCard'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'
import UIButton from '@/components/ui/Button'

const PAGE_SIZE = 20

const AllInvoices = () => {
  usePageTitle('All Invoices')
  return (
    <InvoiceTable
      title="All Invoices"
      subtitle="Fee invoices across all students"
      fetcher={accountantApi.getInvoices}
    />
  )
}

export const InvoiceTable = ({
  title,
  subtitle = 'Fee invoices across all students',
  fetcher = accountantApi.getInvoices,
  showOverdueDays = false,
  hideStatusFilter = false,
}) => {
  const navigate = useNavigate()
  const { toastError, toastSuccess } = useToast()

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [meta, setMeta] = useState({ page: 1, perPage: PAGE_SIZE, total: 0, totalPages: 1 })
  const [summary, setSummary] = useState({ total_due: 0, total_paid: 0, total_balance: 0, overdue_count: 0 })
  const [filterOptions, setFilterOptions] = useState({ classes: [], fee_types: [], statuses: [] })

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [statusFilter, setStatus] = useState('')
  const [feeFilter, setFeeFilter] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const queryParams = useMemo(() => {
    const params = { page, perPage: PAGE_SIZE }
    if (search) params.search = search
    if (classFilter) params.class_name = classFilter
    if (feeFilter) params.fee_name = feeFilter
    if (!hideStatusFilter && statusFilter) params.status = statusFilter
    return params
  }, [page, search, classFilter, feeFilter, statusFilter, hideStatusFilter])

  const loadInvoices = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetcher(queryParams)
      const data = res.data || {}
      setRows(data.invoices || [])
      setMeta(data.meta || { page, perPage: PAGE_SIZE, total: (data.invoices || []).length, totalPages: 1 })
      setSummary(
        data.summary || {
          total_due: (data.invoices || []).reduce((s, r) => s + Number(r.amount_due || 0), 0),
          total_paid: (data.invoices || []).reduce((s, r) => s + Number(r.amount_paid || 0), 0),
          total_balance: (data.invoices || []).reduce((s, r) => s + Number(r.balance || 0), 0),
          overdue_count: (data.invoices || []).filter((r) => r.is_overdue).length,
        }
      )
      if (data.filters) {
        setFilterOptions(data.filters)
      }
    } catch (error) {
      toastError(error?.message || 'Failed to load invoices')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [fetcher, queryParams, page, toastError])

  useEffect(() => {
    loadInvoices()
  }, [loadInvoices])

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const res = await fetcher({ ...queryParams, page: 1, perPage: 1000 })
      const exportRows = res.data?.invoices || []
      if (exportRows.length === 0) {
        toastError('No invoices to export')
        return
      }
      const headers = ['Invoice No', 'Admission No', 'Student', 'Class', 'Fee Type', 'Due Date', 'Amount', 'Late Fee', 'Concession', 'Paid', 'Balance', 'Status']
      const csvLines = [
        headers.join(','),
        ...exportRows.map((row) => {
          const displayStatus = row.is_overdue ? 'overdue' : row.status
          return [
            `INV-${row.id}`,
            row.admission_no || '',
            row.student_name || '',
            `${row.class_name || ''}${row.section_name ? ` ${row.section_name}` : ''}`.trim(),
            `${row.fee_name || ''}${row.due_date ? ` (${getFeeMonthLabel(row.due_date)})` : ''}`,
            row.due_date || '',
            Number(row.amount_due || 0).toFixed(2),
            Number(row.late_fee_amount || 0).toFixed(2),
            Number(row.concession_amount || 0).toFixed(2),
            Number(row.amount_paid || 0).toFixed(2),
            Number(row.balance || 0).toFixed(2),
            displayStatus,
          ]
            .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
            .join(',')
        }),
      ]
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${title.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`
      link.click()
      URL.revokeObjectURL(url)
      toastSuccess(`Exported ${exportRows.length} invoice(s)`)
    } catch (error) {
      toastError(error?.message || 'Failed to export CSV')
    } finally {
      setExporting(false)
    }
  }

  const clearAll = () => {
    setSearchInput('')
    setSearch('')
    setClassFilter('')
    setStatus('')
    setFeeFilter('')
    setPage(1)
  }
  const hasFilter = searchInput || classFilter || statusFilter || feeFilter

  const totalCount = meta.total ?? rows.length
  const totalPages = Math.max(1, meta.totalPages || 1)
  const startRow = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endRow = Math.min(page * PAGE_SIZE, totalCount)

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
        title={title}
        subtitle={subtitle}
        action={
          <div className="flex items-center gap-2.5 flex-wrap">
            <Badge variant="blue">{totalCount} invoice{totalCount !== 1 ? 's' : ''}</Badge>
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
        <StatCard label="Total Invoiced" value={formatCurrency(summary.total_due)} />
        <StatCard label="Total Collected" value={formatCurrency(summary.total_paid)} color="var(--color-success)" />
        <StatCard
          label="Outstanding"
          value={formatCurrency(summary.total_balance)}
          color={summary.total_balance > 0 ? 'var(--color-danger)' : 'var(--color-success)'}
        />
        <StatCard
          label="Overdue"
          value={summary.overdue_count}
          sub="invoices"
          color={summary.overdue_count > 0 ? 'var(--color-danger)' : undefined}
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
                placeholder="Name, admission no, fee type or INV no…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                style={{ ...selectStyle, paddingLeft: 32 }}
              />
            </div>
          </div>
          <div className="min-w-[130px]">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>Class</label>
            <select
              value={classFilter}
              onChange={(e) => { setClassFilter(e.target.value); setPage(1) }}
              style={selectStyle}
            >
              <option value="">All Classes</option>
              {filterOptions.classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="min-w-[140px]">
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>Fee Type</label>
            <select
              value={feeFilter}
              onChange={(e) => { setFeeFilter(e.target.value); setPage(1) }}
              style={selectStyle}
            >
              <option value="">All Types</option>
              {filterOptions.fee_types.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          {!hideStatusFilter && (
            <div className="min-w-[130px]">
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>Status</label>
              <select
                value={statusFilter}
                onChange={(e) => { setStatus(e.target.value); setPage(1) }}
                style={selectStyle}
              >
                <option value="">All Statuses</option>
                {filterOptions.statuses.map((s) => (
                  <option key={s} value={s} className="capitalize">
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          )}
          {hasFilter && (
            <UIButton variant="ghost" size="sm" onClick={clearAll}>Clear</UIButton>
          )}
        </div>
      </Card>

      {/* Table */}
      <Card>
        <div className="-mx-5 -mb-5 overflow-x-auto">
          {loading ? (
            <TableSkeleton rows={8} cols={10} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No invoices found"
              description={hasFilter ? 'Try adjusting your filters' : 'No invoices available'}
              action={hasFilter && <UIButton variant="outline" size="sm" onClick={clearAll}>Clear filters</UIButton>}
            />
          ) : (
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                  {['Invoice', 'Student', 'Class', 'Fee Type', 'Due Date', 'Amount', 'Paid', 'Balance', 'Status', ''].map((head) => (
                    <th
                      key={head}
                      className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const bal = Number(row.balance || 0)
                  const lateFee = Number(row.late_fee_amount || 0)
                  const concession = Number(row.concession_amount || 0)
                  const badgeStatus = row.is_overdue ? 'overdue' : row.status
                  return (
                    <tr
                      key={row.id}
                      className="cursor-pointer transition-colors hover:bg-surface-raised/60"
                      onClick={() => row.student_id && navigate(ROUTES.ACCOUNTANT_STUDENT_FEES.replace(':id', row.student_id))}
                      style={{ borderBottom: i < rows.length - 1 ? '1px solid var(--color-border)' : 'none' }}
                    >
                      <td className="px-4 py-3.5">
                        <Badge variant="blue">INV-{row.id}</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0" style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}>
                            {(row.student_name || '?').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-medium whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
                              {row.student_name}
                            </div>
                            {row.admission_no && (
                              <div className="text-[11px] font-mono" style={{ color: 'var(--color-text-muted)' }}>
                                {row.admission_no}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-sm whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                        {row.class_name || '-'}{row.section_name ? ` · ${row.section_name}` : ''}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2 py-0.5 rounded-lg whitespace-nowrap" style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}>
                          {row.fee_name} {row.due_date ? `(${getFeeMonthLabel(row.due_date)})` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-sm" style={{ color: row.is_overdue ? 'var(--color-danger)' : 'var(--color-text-secondary)' }}>
                          {formatDate(row.due_date)}
                        </div>
                        {(showOverdueDays || row.is_overdue) && row.days_overdue > 0 && (
                          <div className="text-[10px] font-semibold" style={{ color: 'var(--color-danger)' }}>
                            {row.days_overdue}d overdue
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
                          {formatCurrency(row.amount_due)}
                        </div>
                        {(lateFee > 0 || concession > 0) && (
                          <div className="text-[10px] space-x-1.5" style={{ color: 'var(--color-text-muted)' }}>
                            {lateFee > 0 && <span className="text-amber-600">+{formatCurrency(lateFee)} late</span>}
                            {concession > 0 && <span className="text-emerald-600">-{formatCurrency(concession)} disc</span>}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-medium whitespace-nowrap" style={{ color: 'var(--color-success)' }}>
                        {formatCurrency(row.amount_paid)}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-semibold whitespace-nowrap" style={{ color: bal > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                        {formatCurrency(bal)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={feeStatusBadge(badgeStatus)} dot>
                          {badgeStatus.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1">
                          {row.student_id && (
                            <button
                              type="button"
                              onClick={() => navigate(ROUTES.ACCOUNTANT_STUDENT_FEES.replace(':id', row.student_id))}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-surface-raised cursor-pointer"
                              style={{ color: 'var(--color-text-muted)' }}
                              title="View Student Fee Account"
                            >
                              <Eye size={14} />
                            </button>
                          )}
                          {bal > 0 && row.student_id && (
                            <button
                              type="button"
                              onClick={() => navigate(`${ROUTES.ACCOUNTANT_COLLECTION}?studentId=${row.student_id}&invoiceId=${row.id}`)}
                              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                              style={{ color: 'var(--color-brand)' }}
                              title="Collect Fee for This Invoice"
                            >
                              <Wallet size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                  <td colSpan={5} className="px-4 py-3">
                    <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      Showing {startRow}–{endRow} of {totalCount}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{formatCurrency(summary.total_due)}</td>
                  <td className="px-4 py-3 text-sm font-medium" style={{ color: 'var(--color-success)' }}>{formatCurrency(summary.total_paid)}</td>
                  <td className="px-4 py-3 text-sm font-semibold" style={{ color: summary.total_balance > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>{formatCurrency(summary.total_balance)}</td>
                  <td colSpan={2} className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage((p) => p - 1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs border disabled:opacity-30 transition-colors cursor-pointer"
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
                            <span key={`e${idx}`} className="w-7 h-7 flex items-center justify-center text-xs" style={{ color: 'var(--color-text-muted)' }}>
                              …
                            </span>
                          ) : (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setPage(p)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs border transition-colors cursor-pointer"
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
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs border disabled:opacity-30 transition-colors cursor-pointer"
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
    </div>
  )
}

export default AllInvoices