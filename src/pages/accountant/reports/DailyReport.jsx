import { useEffect, useMemo, useState } from 'react'
import usePageTitle from '@/hooks/usePageTitle'
import useReports from '@/hooks/useReports'
import useSessionStore from '@/store/sessionStore'
import * as accountantApi from '@/api/accountantApi'
import ReportScaffold from './ReportScaffold'
import Input from '@/components/ui/Input'

const todayKey = () => {
  const date = new Date()
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return offsetDate.toISOString().slice(0, 10)
}

const DailyReport = () => {
  usePageTitle('Daily Collection Report')
  const [date, setDate] = useState(todayKey())
  const { currentSession, fetchCurrentSession } = useSessionStore()

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
  }, [currentSession, fetchCurrentSession])

  const params = useMemo(() => ({
    date,
    ...(currentSession?.id ? { session_id: currentSession.id } : {}),
  }), [date, currentSession?.id])

  const { data, isLoading, error, refetch } = useReports(accountantApi.getDailyReport, params)

  return (
    <ReportScaffold
      title="Daily Collection Report"
      subtitle={`Fee collections and payment modes for ${date}`}
      data={data}
      rowsKey="transactions"
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      exportFilename={`daily-report-${date}`}
      actions={(
        <div className="w-40">
          <Input
            type="date"
            max={todayKey()}
            value={date}
            onChange={(e) => setDate(e.target.value || todayKey())}
          />
        </div>
      )}
      columns={[
        { key: 'payment_date', label: 'Date', format: 'date' },
        { key: 'student_name', label: 'Student' },
        { key: 'class_name', label: 'Class' },
        { key: 'fee_name', label: 'Fee Type' },
        { key: 'amount', label: 'Amount', format: 'currency', tone: 'success' },
        { key: 'payment_mode', label: 'Mode' },
      ]}
    />
  )
}

export default DailyReport
