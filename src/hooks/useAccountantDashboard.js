import { useCallback, useEffect } from 'react'
import useAccountantStore from '@/store/accountantStore'
import useSessionStore from '@/store/sessionStore'

const useAccountantDashboard = (params = {}) => {
  const {
    todayStats,
    recentTransactions,
    pendingTasks,
    weekTrend,
    isLoading,
    error,
    fetchDashboardBundle,
  } = useAccountantStore()
  const { currentSession, fetchCurrentSession } = useSessionStore()

  useEffect(() => {
    if (!currentSession) fetchCurrentSession().catch(() => {})
  }, [currentSession, fetchCurrentSession])

  const effectiveParamsJson = JSON.stringify({
    ...(currentSession?.id ? { session_id: currentSession.id } : {}),
    ...params,
  })

  const load = useCallback(
    () => fetchDashboardBundle(JSON.parse(effectiveParamsJson)),
    [fetchDashboardBundle, effectiveParamsJson],
  )

  useEffect(() => {
    load().catch(() => {})
    const timer = window.setInterval(() => load().catch(() => {}), 60_000)
    return () => window.clearInterval(timer)
  }, [load])

  return {
    todayStats,
    recentTransactions,
    pendingTasks,
    weekTrend,
    isLoading,
    error,
    refresh: load,
  }
}

export default useAccountantDashboard
