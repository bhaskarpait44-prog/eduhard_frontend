// src/pages/audit/AuditLogListPage.jsx
import { useEffect, useState, useCallback, useMemo } from 'react'
import { FileSpreadsheet, ChevronLeft, ChevronRight, Eye, Search, X, ScrollText } from 'lucide-react'
import useAuditStore from '@/store/auditStore'
import { AUDIT_TABLE_LABELS } from '@/api/auditApi'
import useToast from '@/hooks/useToast'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'
import DateRangePicker from '@/components/ui/DateRangePicker'
import { OldValue, NewValue } from '@/components/ui/ValueDiff'
import AuditDetailModal from './AuditDetailModal'
import { truncate } from '@/utils/helpers'

const AuditLogListPage = () => {
  const { toastError, toastSuccess } = useToast()
  const {
    logs,
    pagination,
    admins,
    tables,
    isLoading,
    fetchLogs,
    fetchAdmins,
    fetchTables,
    exportLogs,
  } = useAuditStore()

  const [search,     setSearch]     = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [fromDate,   setFromDate]   = useState('')
  const [toDate,     setToDate]     = useState('')
  const [adminId,    setAdminId]    = useState('')
  const [tableName,  setTableName]  = useState('')
  const [recordId,   setRecordId]   = useState('')
  const [page,       setPage]       = useState(1)
  const [detail,     setDetail]     = useState(null)
  const [isExporting, setIsExporting] = useState(false)

  const dateError = fromDate && toDate && new Date(fromDate) > new Date(toDate)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 350)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    fetchAdmins().catch(() => {})
    fetchTables().catch(() => {})
  }, [fetchAdmins, fetchTables])

  const tableOptions = useMemo(() => {
    const seen = new Set()
    const list = []
    ;(tables || []).forEach((t) => {
      seen.add(t.table_name)
      const label = AUDIT_TABLE_LABELS[t.table_name] || t.table_name
      list.push({ value: t.table_name, label: `${label} (${t.count})` })
    })
    Object.entries(AUDIT_TABLE_LABELS).forEach(([key, label]) => {
      if (!seen.has(key)) {
        list.push({ value: key, label })
      }
    })
    return list
  }, [tables])

  const buildParams = useCallback((isExport = false) => ({
    page      : isExport ? 1 : page,
    limit     : isExport ? undefined : 30,
    from      : fromDate   || undefined,
    to        : toDate     || undefined,
    admin_id  : adminId    || undefined,
    table_name: tableName  || undefined,
    record_id : recordId   || undefined,
    search    : debouncedSearch || undefined,
  }), [page, fromDate, toDate, adminId, tableName, recordId, debouncedSearch])

  useEffect(() => {
    if (dateError) return
    fetchLogs(buildParams())
      .catch((err) => toastError(err.message || 'Failed to load audit logs'))
  }, [fetchLogs, buildParams, dateError, toastError])

  const clearFilters = () => {
    setSearch(''); setDebouncedSearch('')
    setFromDate(''); setToDate(''); setAdminId('')
    setTableName(''); setRecordId(''); setPage(1)
  }

  const hasFilters = Boolean(search || fromDate || toDate || adminId || tableName || recordId)

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const allLogs = await exportLogs(buildParams(true))

      if (allLogs.length === 0) {
        toastError('No logs found matching your filters')
        return
      }

      const headers = ['Timestamp', 'User', 'Role', 'Table', 'Record ID', 'Field', 'Old Value', 'New Value', 'Reason', 'IP']
      const safeCsvCell = (val) => {
        const s = String(val ?? '')
        const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
        return `"${neutralized.replace(/"/g, '""')}"`
      }
      const rows = allLogs.map(log => {
        const parsedTs = log.created_at ? new Date(log.created_at) : null
        const tsText = parsedTs && !Number.isNaN(parsedTs.getTime()) ? parsedTs.toISOString() : ''
        return [
          tsText,
          log.changed_by_name || log.admin_name || (log.changed_by ? `User #${log.changed_by}` : 'System'),
          log.changed_by_role || '',
          log.table_name,
          log.record_id,
          log.field_name,
          log.old_value ?? '',
          log.new_value ?? '',
          log.reason    ?? '',
          log.ip_address ?? '',
        ]
      })

      const csvContent = [headers, ...rows]
        .map(row => row.map(safeCsvCell).join(','))
        .join('\n')

      const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' })
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href     = url
      a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)

      toastSuccess(`Exported ${allLogs.length} records successfully`)
    } catch (err) {
      toastError(err.message || 'Failed to export audit logs')
      console.error(err)
    } finally {
      setIsExporting(false)
    }
  }

  const formatTimestamp = (ts) => {
    if (!ts) return '—'
    const d = new Date(ts)
    return d.toLocaleString('en-IN', {
      day    : '2-digit', month  : 'short', year  : 'numeric',
      hour   : '2-digit', minute : '2-digit', second: '2-digit',
      timeZoneName: 'short',
    })
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div
        className="p-4 rounded-2xl space-y-3"
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        {/* Row 1 — date range + export */}
        <div className="flex flex-wrap items-end gap-3">
          <DateRangePicker
            fromDate={fromDate} toDate={toDate}
            onFromChange={v => { setFromDate(v); setPage(1) }}
            onToChange={v   => { setToDate(v);   setPage(1) }}
          />
          <div className="ml-auto flex items-end gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm transition-colors"
                style={{ color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <X size={13} /> Clear
              </button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={FileSpreadsheet}
              onClick={handleExport}
              loading={isExporting}
            >
              Export CSV
            </Button>
          </div>
        </div>

        {/* Row 2 — search + dropdowns + record id */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              Search
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1) }}
                placeholder="Field, value, reason, user…"
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm outline-none"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  border         : '1.5px solid var(--color-border)',
                  color          : 'var(--color-text-primary)',
                }}
                onFocus={e  => e.target.style.borderColor = 'var(--color-brand)'}
                onBlur={e   => e.target.style.borderColor = 'var(--color-border)'}
              />
            </div>
          </div>

          <Select
            label="User / Staff"
            value={adminId}
            onChange={e => { setAdminId(e.target.value); setPage(1) }}
            options={(admins || []).map(a => ({ value: String(a.id), label: `${a.name} (${a.role})` }))}
            placeholder="All users"
          />

          <Select
            label="Table"
            value={tableName}
            onChange={e => { setTableName(e.target.value); setPage(1) }}
            options={tableOptions}
            placeholder="All tables"
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              Record ID
            </label>
            <input
              type="number"
              min="1"
              value={recordId}
              onChange={e => { setRecordId(e.target.value); setPage(1) }}
              placeholder="Search by ID…"
              className="px-3 py-2 rounded-xl text-sm outline-none"
              style={{
                backgroundColor: 'var(--color-surface)',
                border         : '1.5px solid var(--color-border)',
                color          : 'var(--color-text-primary)',
              }}
              onFocus={e  => e.target.style.borderColor = 'var(--color-brand)'}
              onBlur={e   => e.target.style.borderColor = 'var(--color-border)'}
            />
          </div>
        </div>

        {dateError && (
          <p className="text-xs font-medium text-red-500 bg-red-50 p-2 rounded-lg border border-red-100">
            Invalid date range: "From" date cannot be later than "To" date.
          </p>
        )}

        {/* Active filter chips */}
        {hasFilters && (
          <div className="flex flex-wrap gap-2 pt-1">
            {search && (
              <FilterChip label={`Search: "${search}"`} onRemove={() => { setSearch(''); setDebouncedSearch(''); setPage(1) }} />
            )}
            {tableName && (
              <FilterChip label={`Table: ${AUDIT_TABLE_LABELS[tableName] || tableName}`} onRemove={() => { setTableName(''); setPage(1) }} />
            )}
            {adminId && (
              <FilterChip
                label={`User: ${admins.find(a => String(a.id) === adminId)?.name || adminId}`}
                onRemove={() => { setAdminId(''); setPage(1) }}
              />
            )}
            {(fromDate || toDate) && (
              <FilterChip
                label={`${fromDate || '…'} to ${toDate || '…'}`}
                onRemove={() => { setFromDate(''); setToDate(''); setPage(1) }}
              />
            )}
            {recordId && (
              <FilterChip label={`Record: #${recordId}`} onRemove={() => { setRecordId(''); setPage(1) }} />
            )}
          </div>
        )}
      </div>

      {/* Results count */}
      {!isLoading && (
        <div className="flex items-center justify-between">
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {pagination.total} record{pagination.total !== 1 ? 's' : ''} found
            {hasFilters && ' (filtered)'}
          </p>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Page {pagination.page} of {pagination.totalPages}
          </p>
        </div>
      )}

      {/* Table */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        {isLoading ? (
          <TableSkeleton cols={9} rows={6} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No audit logs found"
            description={hasFilters ? 'Try adjusting your filters.' : 'No changes have been recorded yet.'}
            className="border-0 rounded-none py-12"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                  {['Timestamp', 'User', 'Table', 'Rec ID', 'Field', 'Old Value', 'New Value', 'Reason', ''].map(h => (
                    <th
                      key={h}
                      className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log, i) => (
                  <tr
                    key={log.id}
                    className="cursor-pointer transition-colors"
                    onClick={() => setDetail(log)}
                    style={{ borderBottom: i < logs.length - 1 ? '1px solid var(--color-border)' : 'none' }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="text-xs font-mono" style={{ color: 'var(--color-text-secondary)' }}>
                        {formatTimestamp(log.created_at)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                          style={{ backgroundColor: 'var(--color-brand)' }}
                        >
                          {(log.changed_by_name || log.admin_name || 'S')[0]?.toUpperCase()}
                        </div>
                        <span className="text-xs font-medium whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
                          {log.changed_by_name || log.admin_name || (log.changed_by ? `User #${log.changed_by}` : 'System')}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className="text-xs font-mono px-2 py-0.5 rounded whitespace-nowrap"
                        style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-brand)' }}
                      >
                        {AUDIT_TABLE_LABELS[log.table_name] || log.table_name}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-xs font-mono" style={{ color: 'var(--color-text-muted)' }}>
                      #{log.record_id}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className="text-xs font-mono px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: '#eff6ff', color: '#1d4ed8' }}
                      >
                        {log.field_name}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 max-w-28">
                      <OldValue value={truncate(log.old_value, 20)} />
                    </td>

                    <td className="px-4 py-3.5 max-w-28">
                      <NewValue value={truncate(log.new_value, 20)} />
                    </td>

                    <td className="px-4 py-3.5 max-w-40">
                      <p className="text-xs italic truncate" style={{ color: 'var(--color-text-secondary)' }}>
                        {log.reason ? `"${truncate(log.reason, 35)}"` : '—'}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <Eye size={15} style={{ color: 'var(--color-text-muted)' }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="secondary" size="sm" icon={ChevronLeft}
            disabled={pagination.page <= 1}
            onClick={() => setPage(p => p - 1)}
          />
          {(() => {
            const start = Math.min(
              Math.max(1, pagination.page - 3),
              Math.max(1, pagination.totalPages - 6)
            )
            return Array.from({ length: Math.min(7, pagination.totalPages) }, (_, i) => {
              const p = start + i
              if (p > pagination.totalPages) return null
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className="w-8 h-8 rounded-lg text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: p === pagination.page ? 'var(--color-brand)' : 'var(--color-surface)',
                    color          : p === pagination.page ? '#fff' : 'var(--color-text-secondary)',
                    border         : '1px solid var(--color-border)',
                  }}
                >
                  {p}
                </button>
              )
            })
          })()}
          <Button
            variant="secondary" size="sm" icon={ChevronRight}
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => setPage(p => p + 1)}
          />
        </div>
      )}

      <AuditDetailModal
        open={Boolean(detail)}
        log={detail}
        onClose={() => setDetail(null)}
      />
    </div>
  )
}

const FilterChip = ({ label, onRemove }) => (
  <span
    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
    style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}
  >
    {label}
    <button type="button" onClick={onRemove} className="hover:opacity-70 transition-opacity">
      <X size={11} />
    </button>
  </span>
)

export default AuditLogListPage
