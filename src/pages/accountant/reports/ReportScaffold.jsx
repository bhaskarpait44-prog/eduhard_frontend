import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Download, FileText, Printer } from 'lucide-react'
import { ROUTES } from '@/constants/app'
import { formatCurrency, formatDate } from '@/utils/helpers'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import StatCard from '@/components/ui/StatCard'
import Button from '@/components/ui/Button'
import DataTable from '@/components/ui/DataTable'

const COUNT_KEYWORDS = ['count', 'transactions', 'invoices', 'students', 'defaulters', 'concessions', 'days']
const CURRENCY_KEYWORDS = ['collection', 'collected', 'amount', 'due', 'paid', 'balance', 'expected', 'pending', 'target', 'concession']

const formatSummaryValue = (key, value) => {
  if (value === null || value === undefined || value === '') return '—'
  const lower = key.toLowerCase()
  const numeric = Number(value)
  const isCount = COUNT_KEYWORDS.some((kw) => lower.endsWith(kw) || lower === kw)

  if (lower.includes('rate') || lower.includes('percent')) {
    return Number.isFinite(numeric) ? `${numeric}%` : String(value)
  }
  if (!isCount && CURRENCY_KEYWORDS.some((kw) => lower.includes(kw)) && Number.isFinite(numeric)) {
    return formatCurrency(numeric)
  }
  if (Number.isFinite(numeric)) {
    return numeric.toLocaleString('en-IN')
  }
  return String(value)
}

const getAmountColor = (col, rawVal) => {
  if (col.tone === 'danger') return 'var(--color-danger)'
  if (col.tone === 'success') return 'var(--color-success)'
  if (col.tone === 'brand') return 'var(--color-brand)'
  if (col.tone === 'neutral') return 'var(--color-text-primary)'

  const key = col.key.toLowerCase()
  const num = Number(rawVal || 0)
  if (key.includes('balance') || key.includes('pending')) {
    return num > 0 ? 'var(--color-danger)' : 'var(--color-text-secondary)'
  }
  if (key.includes('concession')) {
    return 'var(--color-brand)'
  }
  if (key.includes('due') || key.includes('original')) {
    return 'var(--color-text-primary)'
  }
  return 'var(--color-success)'
}

const escapeCsv = (val) => {
  const str = String(val ?? '')
  return `"${str.replace(/"/g, '""')}"`
}

const ReportScaffold = ({
  title,
  subtitle = 'Generated financial and collection report',
  data,
  rowsKey = 'transactions',
  columns = [],
  isLoading = false,
  error = null,
  onRetry = null,
  actions = null,
  exportFilename = 'accountant-report',
  hideHeader = false,
}) => {
  const rows =
    data?.[rowsKey] ||
    data?.days ||
    data?.students ||
    data?.defaulters ||
    data?.concessions ||
    data?.rows ||
    []

  const summaryEntries = Object.entries(data?.summary || {}).filter(([, value]) => (
    value == null || ['string', 'number', 'boolean'].includes(typeof value)
  ))

  const handleExportCsv = () => {
    if (!rows.length || !columns.length) return
    const headerLine = columns.map((col) => escapeCsv(col.label)).join(',')
    const dataLines = rows.map((row) =>
      columns.map((col) => {
        const val = row[col.key]
        if (col.format === 'date' && val) return escapeCsv(formatDate(val))
        if (col.format === 'currency') return escapeCsv(Number(val || 0).toFixed(2))
        return escapeCsv(val)
      }).join(',')
    )
    const csv = '\uFEFF' + [headerLine, ...dataLines].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${exportFilename}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const tableColumns = columns.map((col) => {
    const isAmt =
      col.format === 'currency' ||
      col.key.includes('amount') ||
      col.key.includes('balance') ||
      col.key.includes('collection') ||
      col.key.includes('due') ||
      col.key.includes('paid')

    return {
      header: col.label,
      accessor: col.key,
      className: isAmt ? 'text-right' : 'text-left',
      render: (val) => {
        if (isAmt) {
          return (
            <span className="text-sm font-semibold" style={{ color: getAmountColor(col, val) }}>
              {formatCurrency(Number(val) || 0)}
            </span>
          )
        }
        if (col.format === 'date') {
          return <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>{val ? formatDate(val) : '—'}</span>
        }
        return <span className="text-sm" style={{ color: 'var(--color-text-primary)' }}>{val ?? '—'}</span>
      },
    }
  })

  return (
    <div className="space-y-5">
      {!hideHeader && (
        <PageHeader
          title={title}
          subtitle={subtitle}
          action={
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={ROUTES.ACCOUNTANT_REPORTS}>
                <Button variant="secondary" size="sm" icon={ArrowLeft}>
                  All Reports
                </Button>
              </Link>
              {actions}
              {rows.length > 0 && (
                <>
                  <Button variant="secondary" size="sm" icon={Download} onClick={handleExportCsv}>
                    Export CSV
                  </Button>
                  <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
                    Print
                  </Button>
                </>
              )}
            </div>
          }
        />
      )}

      {error && (
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm"
          style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }}
        >
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Report could not be loaded</p>
              <p className="text-xs mt-0.5">{error}</p>
            </div>
          </div>
          {onRetry && (
            <Button size="xs" variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Summary statistics */}
      {summaryEntries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryEntries.slice(0, 6).map(([key, value]) => (
            <StatCard
              key={key}
              label={key.replace(/_/g, ' ')}
              value={formatSummaryValue(key, value)}
              color={
                key.includes('pending') || key.includes('balance') || key.includes('overdue')
                  ? 'var(--color-danger)'
                  : key.includes('collected') || key.includes('collection')
                    ? 'var(--color-success)'
                    : 'var(--color-brand)'
              }
            />
          ))}
        </div>
      )}

      {/* Data Table */}
      <Card
        title={`${title} (${rows.length})`}
        headerAction={
          hideHeader && rows.length > 0 ? (
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="xs" icon={Download} onClick={handleExportCsv}>
                Export CSV
              </Button>
              <Button variant="secondary" size="xs" icon={Printer} onClick={() => window.print()}>
                Print
              </Button>
            </div>
          ) : null
        }
      >
        <div className="-mx-5 -mb-5">
          {rows.length === 0 && !isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2" style={{ color: 'var(--color-text-muted)' }}>
              <FileText size={32} className="opacity-30" />
              <p className="text-sm">No report data available</p>
            </div>
          ) : (
            <DataTable
              columns={tableColumns}
              data={rows}
              loading={isLoading}
              emptyMessage="No report data available"
            />
          )}
        </div>
      </Card>
    </div>
  )
}

export default ReportScaffold
