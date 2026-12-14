import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Filter, Play, Search } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import useSessionStore from '@/store/sessionStore'
import * as accountantApi from '@/api/accountantApi'
import { getSessions } from '@/api/sessionsApi'
import { getClasses, getClassOptions } from '@/api/classApi'
import { ROUTES } from '@/constants/app'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import ReportScaffold from './ReportScaffold'

const CustomReport = () => {
  usePageTitle('Custom Report')
  const { toastError } = useToast()
  const { currentSession, fetchCurrentSession } = useSessionStore()

  const [sessions, setSessions] = useState([])
  const [classOptions, setClassOptions] = useState([])
  const [filters, setFilters] = useState({
    session_id: '',
    class_id: '',
    status: '',
    search: '',
    date_from: '',
    date_to: '',
    due_only: false,
  })
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
    getSessions()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : (res.data?.sessions || [])
        setSessions(list)
      })
      .catch(() => {})
    getClasses()
      .then((res) => setClassOptions(getClassOptions(res)))
      .catch(() => {})
  }, [currentSession, fetchCurrentSession])

  useEffect(() => {
    if (currentSession && !filters.session_id) {
      setFilters((prev) => ({ ...prev, session_id: String(currentSession.id) }))
    }
  }, [currentSession, filters.session_id])

  const handleBuild = async (e) => {
    e?.preventDefault()
    if (filters.date_from && filters.date_to && filters.date_from > filters.date_to) {
      toastError('Start date cannot be after end date.')
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const response = await accountantApi.buildCustomReport({
        filters: {
          ...(filters.session_id ? { session_id: Number(filters.session_id) } : {}),
          ...(filters.class_id ? { class_id: Number(filters.class_id) } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
          ...(filters.date_from ? { date_from: filters.date_from } : {}),
          ...(filters.date_to ? { date_to: filters.date_to } : {}),
          due_only: filters.due_only,
        },
        include: { student: true, balance: true },
      })
      setData(response.data)
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Unable to build custom report.'
      setError(msg)
      toastError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Custom Report Builder"
        subtitle="Filter fee records by session, class, invoice status, and due date range"
        action={
          <Link to={ROUTES.ACCOUNTANT_REPORTS}>
            <Button variant="secondary" size="sm" icon={ArrowLeft}>
              All Reports
            </Button>
          </Link>
        }
      />

      <Card title="Report Filters" icon={Filter}>
        <form onSubmit={handleBuild} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Select
              label="Academic Session"
              value={filters.session_id}
              onChange={(e) => setFilters((prev) => ({ ...prev, session_id: e.target.value }))}
              options={[
                { value: '', label: 'Current Active Session' },
                ...sessions.map((s) => ({ value: String(s.id), label: `${s.name}${s.is_current ? ' (Current)' : ''}` })),
              ]}
            />
            <Select
              label="Class"
              value={filters.class_id}
              onChange={(e) => setFilters((prev) => ({ ...prev, class_id: e.target.value }))}
              options={[{ value: '', label: 'All Classes' }, ...classOptions]}
            />
            <Select
              label="Invoice Status"
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'partial', label: 'Partial' },
                { value: 'paid', label: 'Paid' },
              ]}
            />
            <Input
              label="Student Name / Admission No"
              icon={Search}
              placeholder="Search student..."
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            />
            <Input
              label="Due Date From"
              type="date"
              value={filters.date_from}
              onChange={(e) => setFilters((prev) => ({ ...prev, date_from: e.target.value }))}
            />
            <Input
              label="Due Date To"
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters((prev) => ({ ...prev, date_to: e.target.value }))}
            />
          </div>

          <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-border">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none" style={{ color: 'var(--color-text-secondary)' }}>
              <input
                type="checkbox"
                checked={filters.due_only}
                onChange={(e) => setFilters((prev) => ({ ...prev, due_only: e.target.checked }))}
                className="rounded border-border"
              />
              <span>Show only students with pending balance</span>
            </label>
            <Button type="submit" icon={Play} loading={isLoading}>
              Build Report
            </Button>
          </div>
        </form>
      </Card>

      {(data || error || isLoading) && (
        <ReportScaffold
          title="Custom Report Preview"
          hideHeader
          data={data}
          rowsKey="rows"
          isLoading={isLoading}
          error={error}
          onRetry={handleBuild}
          exportFilename="custom-fee-report"
          columns={[
            { key: 'admission_no', label: 'Admission No' },
            { key: 'student_name', label: 'Student' },
            { key: 'class_name', label: 'Class' },
            { key: 'section_name', label: 'Section' },
            { key: 'total_due', label: 'Net Due', format: 'currency', tone: 'neutral' },
            { key: 'total_paid', label: 'Paid', format: 'currency', tone: 'success' },
            { key: 'balance', label: 'Balance', format: 'currency', tone: 'danger' },
          ]}
        />
      )}
    </div>
  )
}

export default CustomReport
