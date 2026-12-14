import { useEffect, useMemo, useState } from 'react'
import usePageTitle from '@/hooks/usePageTitle'
import useReports from '@/hooks/useReports'
import useSessionStore from '@/store/sessionStore'
import * as accountantApi from '@/api/accountantApi'
import { getClasses, getClassOptions } from '@/api/classApi'
import ReportScaffold from './ReportScaffold'
import Select from '@/components/ui/Select'

const ConcessionReport = () => {
  usePageTitle('Concession Report')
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

  const { data, isLoading, error, refetch } = useReports(accountantApi.getConcessionsReport, params)

  return (
    <ReportScaffold
      title="Concession Report"
      subtitle="Fee waivers, scholarships, and discounts granted"
      data={data}
      rowsKey="concessions"
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      exportFilename="concession-report"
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
        { key: 'fee_name', label: 'Fee Type' },
        { key: 'concession_reason', label: 'Reason' },
        { key: 'original_amount', label: 'Original', format: 'currency', tone: 'neutral' },
        { key: 'concession_amount', label: 'Concession', format: 'currency', tone: 'brand' },
      ]}
    />
  )
}

export default ConcessionReport
