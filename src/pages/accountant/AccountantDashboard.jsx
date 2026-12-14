import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Wallet,
  TrendingUp,
  Clock,
  Calendar,
  FileText,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import { ROUTES } from '@/constants/app'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import usePermissions from '@/hooks/usePermissions'
import useAccountantDashboard from '@/hooks/useAccountantDashboard'
import CollectionChart from '@/components/accountant/CollectionChart'
import { formatCurrency, formatDate, getInitials } from '@/utils/helpers'
import { paymentModeBadge } from '@/utils/feeStatus'
import useAuthStore from '@/store/authStore'
import Badge from '@/components/ui/Badge'
import UIButton from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import EmptyState from '@/components/ui/EmptyState'

const formatShortWeekday = (dateStr) => {
  if (!dateStr) return '—'
  const clean = String(dateStr).slice(0, 10)
  const d = new Date(`${clean}T00:00:00`)
  return Number.isNaN(d.getTime()) ? clean : d.toLocaleDateString(undefined, { weekday: 'short' })
}

const AccountantDashboard = () => {
  usePageTitle('Accountant Dashboard')
  const navigate = useNavigate()
  const { toastError } = useToast()
  const { can } = usePermissions()
  const user = useAuthStore((state) => state.user)
  const { todayStats, recentTransactions, pendingTasks, weekTrend, isLoading, error, refresh } = useAccountantDashboard()

  const collectionDelta = Number(todayStats?.today?.difference_from_yesterday || 0)
  const collectionDirection = collectionDelta >= 0
  const modeBreakdown = todayStats?.today?.mode_breakdown || []
  const circularPct = Number(todayStats?.session_overview?.collection_percentage || 0)
  const weekMax = Math.max(...weekTrend.map((item) => Number(item.amount || 0)), 1)
  const monthPercent = todayStats?.month?.target_amount
    ? Math.min(100, Math.round((Number(todayStats.month.total_amount || 0) / Number(todayStats.month.target_amount || 1)) * 100))
    : 0
  const actionableTasks = useMemo(
    () => (pendingTasks || []).filter((task) => Number(task.count || 0) > 0),
    [pendingTasks],
  )

  const handleManualRefresh = async () => {
    try {
      await refresh()
    } catch (err) {
      toastError(err?.message || 'Failed to refresh dashboard')
    }
  }

  const greeting = useMemo(() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }, [])

  const ringRadius = 22
  const ringCircumference = 2 * Math.PI * ringRadius
  const clampedPct = Math.max(0, Math.min(100, Math.round(circularPct)))
  const ringOffset = ringCircumference * (1 - clampedPct / 100)

  return (
    <div className="space-y-5">
      {/* Welcome Header */}
      <div
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border p-5 shadow-sm"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      >
        <div className="min-w-0">
          <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--color-brand)' }}>
            {greeting}
          </p>
          <h1 className="text-2xl font-bold tracking-tight truncate" style={{ color: 'var(--color-text-primary)' }}>
            {user?.name || 'Accountant'}
          </h1>
          <p className="mt-1 text-xs font-medium flex flex-wrap items-center gap-1.5" style={{ color: 'var(--color-text-muted)' }}>
            Today: <span style={{ color: 'var(--color-text-secondary)' }}>{formatDate(new Date(), 'long')}</span>
            <span className="opacity-30">•</span>
            Session:{' '}
            <Badge variant="blue">{todayStats?.session?.name || 'Current'}</Badge>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {can('fees.collect') && (
            <UIButton
              variant="primary"
              icon={Plus}
              onClick={() => navigate(ROUTES.ACCOUNTANT_COLLECTION)}
            >
              Collect Fee
            </UIButton>
          )}
          <UIButton
            variant="secondary"
            icon={RefreshCw}
            loading={isLoading}
            onClick={handleManualRefresh}
          >
            Refresh
          </UIButton>
        </div>
      </div>

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm"
          style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c' }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <UIButton size="xs" variant="secondary" onClick={handleManualRefresh}>
            Retry
          </UIButton>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Today's Collection */}
        <div
          onClick={() => can('fees.report') && navigate(ROUTES.ACCOUNTANT_REPORT_DAILY)}
          className={`rounded-2xl border shadow-sm p-5 h-full transition-colors ${can('fees.report') ? 'cursor-pointer hover:border-brand/40' : ''}`}
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', borderLeft: '3px solid var(--color-brand)' }}
        >
          {isLoading && !todayStats ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-3 w-28 rounded bg-surface-raised" />
              <div className="h-7 w-32 rounded bg-surface-raised" />
              <div className="h-3 w-24 rounded bg-surface-raised" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between mb-2">
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
                  Today&apos;s Collection
                </p>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-brand)' }}
                >
                  <Wallet size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
                {formatCurrency(todayStats?.today?.total_amount || 0)}
              </div>
              <p className="text-xs mt-1.5" style={{ color: 'var(--color-text-muted)' }}>
                {todayStats?.today?.transaction_count || 0} transaction(s) today
              </p>
              <div className="mt-3 flex items-center gap-1.5">
                <Badge variant={collectionDirection ? 'green' : 'red'} dot={false}>
                  <span className="inline-flex items-center gap-1">
                    {collectionDirection ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                    {formatCurrency(Math.abs(collectionDelta))}
                  </span>
                </Badge>
                <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>vs yesterday</span>
              </div>
            </>
          )}
        </div>

        {/* Pending Today */}
        <div
          onClick={() => navigate(ROUTES.ACCOUNTANT_INVOICES_DUE_TODAY)}
          className="rounded-2xl border shadow-sm p-5 h-full cursor-pointer transition-colors hover:border-danger/40"
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', borderLeft: '3px solid var(--color-danger)' }}
        >
          {isLoading && !todayStats ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-3 w-28 rounded bg-surface-raised" />
              <div className="h-7 w-32 rounded bg-surface-raised" />
              <div className="h-3 w-24 rounded bg-surface-raised" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between mb-2">
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
                  Pending Today
                </p>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-danger)' }}
                >
                  <Clock size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
                {formatCurrency(todayStats?.pending_today?.amount || 0)}
              </div>
              <p className="text-xs mt-1.5" style={{ color: 'var(--color-text-muted)' }}>
                {todayStats?.pending_today?.student_count || 0} student(s) with dues
              </p>
              <div className="mt-3">
                <Badge variant="red">Action Required</Badge>
              </div>
            </>
          )}
        </div>

        {/* This Month */}
        <div
          onClick={() => can('fees.report') && navigate(ROUTES.ACCOUNTANT_REPORT_MONTHLY)}
          className={`rounded-2xl border shadow-sm p-5 h-full transition-colors ${can('fees.report') ? 'cursor-pointer hover:border-brand/40' : ''}`}
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', borderLeft: '3px solid var(--color-info)' }}
        >
          {isLoading && !todayStats ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-3 w-28 rounded bg-surface-raised" />
              <div className="h-7 w-32 rounded bg-surface-raised" />
              <div className="h-3 w-24 rounded bg-surface-raised" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between mb-2">
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
                  This Month
                </p>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-info)' }}
                >
                  <Calendar size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
                {formatCurrency(todayStats?.month?.total_amount || 0)}
              </div>
              <div className="mt-1.5 text-xs flex justify-between" style={{ color: 'var(--color-text-muted)' }}>
                <span>Target: {formatCurrency(todayStats?.month?.target_amount || 0)}</span>
                <span className="font-semibold" style={{ color: 'var(--color-brand)' }}>{monthPercent}%</span>
              </div>
              <div className="mt-3 h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${monthPercent}%`, backgroundColor: 'var(--color-brand)' }}
                />
              </div>
            </>
          )}
        </div>

        {/* Session Summary */}
        <div
          onClick={() => can('fees.report') && navigate(ROUTES.ACCOUNTANT_REPORT_SESSION)}
          className={`rounded-2xl border shadow-sm p-5 h-full transition-colors ${can('fees.report') ? 'cursor-pointer hover:border-success/40' : ''}`}
          style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', borderLeft: '3px solid var(--color-success)' }}
        >
          {isLoading && !todayStats ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-3 w-28 rounded bg-surface-raised" />
              <div className="h-14 w-full rounded bg-surface-raised" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between mb-2">
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
                  Session Summary
                </p>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-success)' }}
                >
                  <ShieldCheck size={16} />
                </div>
              </div>
              <div className="flex items-center gap-4 mt-1">
                <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                    <circle
                      cx="28"
                      cy="28"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--color-surface-raised)"
                      strokeWidth="5"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--color-brand)"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <span className="absolute text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>
                    {clampedPct}%
                  </span>
                </div>
                <div className="text-xs flex-1 space-y-1" style={{ color: 'var(--color-text-secondary)' }}>
                  <div className="flex justify-between border-b pb-1" style={{ borderColor: 'var(--color-border)' }}>
                    <span>Collected:</span>
                    <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                      {formatCurrency(todayStats?.session_overview?.total_collected || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between border-b py-1" style={{ borderColor: 'var(--color-border)' }}>
                    <span>Expected:</span>
                    <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                      {formatCurrency(todayStats?.session_overview?.total_expected || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span>Pending:</span>
                    <span className="font-semibold" style={{ color: 'var(--color-danger)' }}>
                      {formatCurrency(todayStats?.session_overview?.total_pending || 0)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Lower Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Recent Transactions */}
        <div className="xl:col-span-7">
          <Card
            title="Recent Transactions"
            headerAction={
              isLoading ? (
                <span className="text-[10px] font-medium animate-pulse" style={{ color: 'var(--color-brand)' }}>
                  Updating…
                </span>
              ) : null
            }
            className="h-full"
          >
            {isLoading && !recentTransactions ? (
              <div className="space-y-3 animate-pulse">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-9 rounded-lg bg-surface-raised" />
                ))}
              </div>
            ) : !recentTransactions || recentTransactions.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No transactions recorded yet"
                description="Recent fee receipts in this session will appear here."
                className="border-0 py-10"
              />
            ) : (
              <div className="-mx-5 -mb-5 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                      <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Date</th>
                      <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Student</th>
                      <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Class</th>
                      <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Amount</th>
                      <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Mode</th>
                      <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                    {recentTransactions.map((record) => (
                      <tr
                        key={record.id}
                        onClick={() => navigate(ROUTES.ACCOUNTANT_RECEIPT_DETAIL.replace(':id', record.id))}
                        className="cursor-pointer transition-colors hover:bg-surface-raised"
                      >
                        <td className="px-4 py-3 text-xs font-medium whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                          {formatDate(record.payment_date, 'short')}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-semibold shrink-0"
                              style={{ backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text-secondary)' }}
                            >
                              {getInitials(record.student_name)}
                            </div>
                            <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
                              {record.student_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium whitespace-nowrap" style={{ color: 'var(--color-text-muted)' }}>
                          {record.class_name}
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold whitespace-nowrap" style={{ color: 'var(--color-success)' }}>
                          {formatCurrency(record.amount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge variant={paymentModeBadge(record.payment_mode)}>{record.payment_mode}</Badge>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--color-brand)' }}>
                            <FileText size={12} />
                            {record.receipt_no}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar Analytics */}
        <div className="xl:col-span-5 flex flex-col gap-4">
          {/* Collection by Mode */}
          <Card title="Collection by Mode">
            {isLoading && !modeBreakdown ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-4 rounded bg-surface-raised" />
                <div className="h-4 rounded bg-surface-raised" />
              </div>
            ) : (
              <CollectionChart items={modeBreakdown} />
            )}
          </Card>

          {/* Weekly Trend */}
          <Card title="Weekly Collection Trend">
            {isLoading && !weekTrend ? (
              <div className="h-36 rounded-xl bg-surface-raised animate-pulse" />
            ) : weekTrend.length === 0 ? (
              <div className="flex h-36 flex-col items-center justify-center gap-2" style={{ color: 'var(--color-text-muted)' }}>
                <TrendingUp size={24} className="opacity-30" />
                <span className="text-sm">No trend data yet</span>
              </div>
            ) : (
              <div className="relative h-40 w-full pt-4">
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-8 pt-4">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="w-full border-b" style={{ borderColor: 'var(--color-border)' }} />
                  ))}
                </div>
                <div className="relative flex items-end gap-2 h-full z-10">
                  {weekTrend.map((item) => {
                    const barHeight = Math.max((Number(item.amount || 0) / weekMax) * 100, 4)
                    return (
                      <div key={item.collection_date} className="group relative flex-1 text-center h-full flex flex-col justify-end">
                        <div
                          className="absolute bottom-full left-1/2 mb-2 w-28 -translate-x-1/2 rounded-xl px-2 py-1.5 text-[10px] text-white opacity-0 shadow-sm transition-all group-hover:opacity-100 pointer-events-none z-30 border"
                          style={{ backgroundColor: 'var(--color-text-primary)', borderColor: 'var(--color-border)' }}
                        >
                          <div className="font-semibold" style={{ color: 'var(--color-brand-light)' }}>{formatCurrency(item.amount)}</div>
                          <div className="opacity-70 text-[9px] mt-0.5">{formatDate(item.collection_date)}</div>
                        </div>
                        <div className="w-full flex items-end h-28 cursor-pointer" onClick={() => navigate(ROUTES.ACCOUNTANT_REPORTS)}>
                          <div
                            className="w-full rounded-t-lg transition-all duration-200 hover:opacity-80"
                            style={{ height: `${barHeight}%`, backgroundColor: 'var(--color-brand)' }}
                          />
                        </div>
                        <div className="mt-1.5 text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
                          {formatShortWeekday(item.collection_date)}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </Card>

          {/* Action Required */}
          <Card title="Action Required">
            {isLoading && pendingTasks.length === 0 ? (
              <div className="space-y-2 animate-pulse">
                <div className="h-10 rounded-xl bg-surface-raised" />
                <div className="h-10 rounded-xl bg-surface-raised" />
              </div>
            ) : actionableTasks.length === 0 ? (
              <div className="py-6 flex flex-col items-center justify-center gap-2">
                <CheckCircle2 size={20} style={{ color: 'var(--color-success)' }} />
                <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>All caught up! No pending tasks.</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {actionableTasks.map((task) => (
                  <div
                    key={task.key}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3 transition-all duration-150 hover:translate-x-0.5"
                    style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--color-brand)' }} />
                      <div>
                        <div className="text-xs font-medium" style={{ color: 'var(--color-text-primary)' }}>
                          {task.count} {task.label}
                        </div>
                        {Number(task.amount || 0) > 0 && (
                          <div className="text-[10px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                            {formatCurrency(task.amount)}
                          </div>
                        )}
                      </div>
                    </div>
                    <UIButton variant="outline" size="xs" onClick={() => navigate(task.route)}>
                      Resolve
                    </UIButton>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

export default AccountantDashboard
