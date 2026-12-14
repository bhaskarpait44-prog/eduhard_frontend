import { useEffect, useMemo, useState } from 'react'
import usePageTitle from '@/hooks/usePageTitle'
import useReports from '@/hooks/useReports'
import useSessionStore from '@/store/sessionStore'
import * as accountantApi from '@/api/accountantApi'
import ReportScaffold from './ReportScaffold'
import Select from '@/components/ui/Select'

const MonthlyReport = () => {
  usePageTitle('Monthly Collection Report')
  const { currentSession, fetchCurrentSession } = useSessionStore()
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
  }, [currentSession, fetchCurrentSession])

  const years = useMemo(() => {
    const current = new Date().getFullYear()
    return Array.from({ length: 5 }, (_, i) => current - 3 + i)
  }, [])

  const monthName = useMemo(
    () => new Date(0, month - 1).toLocaleString('default', { month: 'long' }),
    [month],
  )

  const params = useMemo(() => ({
    month,
    year,
    ...(currentSession?.id ? { session_id: currentSession.id } : {}),
  }), [month, year, currentSession?.id])

  const { data, isLoading, error, refetch } = useReports(accountantApi.getMonthlyReport, params)

  return (
    <ReportScaffold
      title="Monthly Collection Report"
      subtitle={`Daily collection summary for ${monthName} ${year}`}
      data={data}
      rowsKey="days"
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      exportFilename={`monthly-report-${year}-${String(month).padStart(2, '0')}`}
      actions={(
        <div className="flex items-center gap-2">
          <div className="w-36">
            <Select
              value={String(month)}
              onChange={(e) => setMonth(Number(e.target.value))}
              options={Array.from({ length: 12 }, (_, i) => ({
                value: String(i + 1),
                label: new Date(0, i).toLocaleString('default', { month: 'long' }),
              }))}
            />
          </div>
          <div className="w-24">
            <Select
              value={String(year)}
              onChange={(e) => setYear(Number(e.target.value))}
              options={years.map((y) => ({ value: String(y), label: String(y) }))}
            />
          </div>
        </div>
      )}
      columns={[
        { key: 'date', label: 'Date', format: 'date' },
        { key: 'collection', label: 'Collection', format: 'currency', tone: 'success' },
        { key: 'transactions', label: 'Transactions' },
      ]}
    />
  )
}

export default MonthlyReport
