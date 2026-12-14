import { useEffect, useMemo, useState } from 'react'
import usePageTitle from '@/hooks/usePageTitle'
import useReports from '@/hooks/useReports'
import useSessionStore from '@/store/sessionStore'
import * as accountantApi from '@/api/accountantApi'
import { getClasses, getClassOptions } from '@/api/classApi'
import ReportScaffold from './ReportScaffold'
import Select from '@/components/ui/Select'

const DefaulterReport = () => {
  usePageTitle('Defaulter Report')
  const { currentSession, fetchCurrentSession } = useSessionStore()
  const [classId, setClassId] = useState('')
  const [scope, setScope] = useState('overdue')
  const [classOptions, setClassOptions] = useState([])

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
  }, [currentSession, fetchCurrentSession])

  useEffect(() => {
    getClasses().then((res) => setClassOptions(getClassOptions(res))).catch(() => {})
  }, [])

  const params = useMemo(() => ({
    scope,
    ...(currentSession?.id ? { session_id: currentSession.id } : {}),
    ...(classId ? { class_id: classId } : {}),
  }), [scope, currentSession?.id, classId])

  const { data, isLoading, error, refetch } = useReports(accountantApi.getDefaulterReport, params)

  return (
    <ReportScaffold
      title="Defaulter Report"
      subtitle="Students with pending or overdue fee balances"
      data={data}
      rowsKey="defaulters"
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      exportFilename={`defaulter-report-${scope}`}
      actions={(
        <div className="flex items-center gap-2">
          <div className="w-40">
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              options={[
                { value: 'overdue', label: 'Past Due Date' },
                { value: 'current_month', label: 'Due This Month' },
              ]}
            />
          </div>
          <div className="w-44">
            <Select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              options={[{ value: '', label: 'All Classes' }, ...classOptions]}
            />
          </div>
        </div>
      )}
      columns={[
        { key: 'admission_no', label: 'Admission No' },
        { key: 'student_name', label: 'Student' },
        { key: 'class_name', label: 'Class' },
        { key: 'balance', label: 'Total Due', format: 'currency', tone: 'danger' },
        { key: 'first_due_date', label: 'Overdue Since', format: 'date' },
        { key: 'open_invoices', label: 'Open Invoices' },
      ]}
    />
  )
}

export default DefaulterReport
