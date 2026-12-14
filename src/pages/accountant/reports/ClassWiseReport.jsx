import { useEffect, useMemo, useState } from 'react'
import usePageTitle from '@/hooks/usePageTitle'
import useReports from '@/hooks/useReports'
import useSessionStore from '@/store/sessionStore'
import * as accountantApi from '@/api/accountantApi'
import { getClasses, getClassOptions } from '@/api/classApi'
import ReportScaffold from './ReportScaffold'
import Select from '@/components/ui/Select'

const ClassWiseReport = () => {
  usePageTitle('Class Wise Report')
  const { currentSession, fetchCurrentSession } = useSessionStore()
  const [classId, setClassId] = useState('')
  const [classOptions, setClassOptions] = useState([])

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
  }, [currentSession, fetchCurrentSession])

  useEffect(() => {
    getClasses().then((res) => setClassOptions(getClassOptions(res))).catch(() => {})
  }, [])

  const params = useMemo(() => ({
    ...(currentSession?.id ? { session_id: currentSession.id } : {}),
    ...(classId ? { class_id: classId } : {}),
  }), [currentSession?.id, classId])

  const { data, isLoading, error, refetch } = useReports(accountantApi.getClasswiseReport, params)

  return (
    <ReportScaffold
      title="Class Wise Fee Report"
      subtitle="Student-level fee due, collection, and pending balance by class"
      data={data}
      rowsKey="students"
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      exportFilename="classwise-fee-report"
      actions={(
        <div className="w-44">
          <Select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            options={[{ value: '', label: 'All Classes' }, ...classOptions]}
          />
        </div>
      )}
      columns={[
        { key: 'admission_no', label: 'Admission No' },
        { key: 'student_name', label: 'Student' },
        { key: 'class_name', label: 'Class' },
        { key: 'total_due', label: 'Net Due', format: 'currency', tone: 'neutral' },
        { key: 'total_paid', label: 'Paid', format: 'currency', tone: 'success' },
        { key: 'balance', label: 'Balance', format: 'currency', tone: 'danger' },
      ]}
    />
  )
}

export default ClassWiseReport
