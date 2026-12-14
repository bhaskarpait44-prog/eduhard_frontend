import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Users, CalendarCheck, FileSpreadsheet, IndianRupee, CheckCircle2, Clock } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useSessionStore from '@/store/sessionStore'
import { getSessions, getSessionStats } from '@/api/sessionsApi'
import * as accountantApi from '@/api/accountantApi'
import { ROUTES } from '@/constants/app'
import { formatCurrency } from '@/utils/helpers'
import PageHeader from '@/components/ui/PageHeader'
import StatCard from '@/components/ui/StatCard'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'

const SessionSummary = () => {
  usePageTitle('Session Summary')
  const { currentSession, fetchCurrentSession } = useSessionStore()
  const [sessions, setSessions] = useState([])
  const [sessionId, setSessionId] = useState('')
  const [stats, setStats] = useState(null)
  const [feeSummary, setFeeSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
    getSessions()
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.sessions || [])
        setSessions(data)
        if (!sessionId && data.length > 0 && !currentSession) {
          const active = data.find((s) => s.is_current) || data[0]
          if (active) setSessionId(String(active.id))
        }
      })
      .catch((err) => setError(err?.response?.data?.message || err?.message || 'Unable to load sessions.'))
  }, [currentSession, fetchCurrentSession, sessionId])

  useEffect(() => {
    if (currentSession && !sessionId) setSessionId(String(currentSession.id))
  }, [currentSession, sessionId])

  const loadSummary = (targetSessionId) => {
    if (!targetSessionId) return
    setLoading(true)
    setError(null)
    Promise.allSettled([
      getSessionStats(targetSessionId),
      accountantApi.getSessionReport({ session_id: targetSessionId }),
    ])
      .then(([statsRes, reportRes]) => {
        if (statsRes.status === 'fulfilled') {
          setStats(statsRes.value?.data || null)
        } else {
          setStats(null)
        }
        if (reportRes.status === 'fulfilled') {
          setFeeSummary(reportRes.value?.data?.summary || null)
        } else {
          setFeeSummary(null)
        }
        if (statsRes.status === 'rejected' && reportRes.status === 'rejected') {
          const reason = reportRes.reason || statsRes.reason
          setError(reason?.response?.data?.message || reason?.message || 'Unable to load session summary.')
        }
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (sessionId) loadSummary(sessionId)
  }, [sessionId])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Session Summary Report"
        subtitle="Comprehensive academic and fee collection overview by session"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <Link to={ROUTES.ACCOUNTANT_REPORTS}>
              <Button variant="secondary" size="sm" icon={ArrowLeft}>
                All Reports
              </Button>
            </Link>
            <div className="w-56">
              <Select
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                options={sessions.map((s) => ({ value: String(s.id), label: `${s.name}${s.is_current ? ' (Current)' : ''}` }))}
              />
            </div>
          </div>
        }
      />

      {error && (
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm"
          style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }}
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="xs" variant="secondary" onClick={() => loadSummary(sessionId)}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl border animate-pulse"
              style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            />
          ))}
        </div>
      ) : (stats || feeSummary) ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Fee Target"
              value={formatCurrency(stats?.fee_stats?.target ?? feeSummary?.total_expected ?? 0)}
              icon={IndianRupee}
              color="var(--color-brand)"
            />
            <StatCard
              label="Fees Collected"
              value={formatCurrency(stats?.fee_stats?.collected ?? feeSummary?.total_collected ?? 0)}
              sub={`${stats?.fee_stats?.percentage ?? feeSummary?.collection_rate ?? 0}% collection rate`}
              icon={CheckCircle2}
              color="var(--color-success)"
            />
            <StatCard
              label="Pending Balance"
              value={formatCurrency(feeSummary?.total_balance ?? 0)}
              sub={`${feeSummary?.overdue_invoices ?? 0} overdue invoices`}
              icon={Clock}
              color="var(--color-danger)"
            />
            <StatCard
              label="Enrolled Students"
              value={String(stats?.students ?? 0)}
              sub={stats ? `${stats.attendance_rate}% avg attendance` : undefined}
              icon={Users}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feeSummary && (
              <Card title="Invoice Breakdown">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Total Invoices</p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{feeSummary.total_invoices}</p>
                  </div>
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Paid Invoices</p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-success)' }}>{feeSummary.paid_invoices}</p>
                  </div>
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Partial Invoices</p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-brand)' }}>{feeSummary.partial_invoices}</p>
                  </div>
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Pending Invoices</p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-danger)' }}>{feeSummary.pending_invoices}</p>
                  </div>
                </div>
              </Card>
            )}

            {stats && (
              <Card title="Academic Snapshot">
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs flex items-center gap-1" style={{ color: 'var(--color-text-muted)' }}>
                      <CalendarCheck size={13} /> Attendance
                    </p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{stats.attendance_rate}%</p>
                  </div>
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Holidays</p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{stats.holidays}</p>
                  </div>
                  <div className="p-3 rounded-xl border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                    <p className="text-xs flex items-center gap-1" style={{ color: 'var(--color-text-muted)' }}>
                      <FileSpreadsheet size={13} /> Exams
                    </p>
                    <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>{stats.exams}</p>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      ) : (
        <div
          className="p-10 rounded-2xl border text-center text-sm"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)', color: 'var(--color-text-muted)' }}
        >
          No stats available for this session.
        </div>
      )}
    </div>
  )
}

export default SessionSummary
