import { create } from 'zustand'
import * as accountantApi from '@/api/accountantApi'

const getErrMsg = (reason) => reason?.response?.data?.message || reason?.message || 'Unable to load section'

const useAccountantStore = create((set) => ({
  todayStats: null,
  recentTransactions: [],
  pendingTasks: [],
  weekTrend: [],
  isLoading: false,
  error: null,

  fetchDashboardBundle: async (params = {}) => {
    set({ isLoading: true, error: null })
    const results = await Promise.allSettled([
      accountantApi.getTodayStats(params),
      accountantApi.getRecentTransactions(params),
      accountantApi.getPendingTasks(params),
      accountantApi.getWeekTrend(params),
    ])

    const [todayRes, recentRes, tasksRes, trendRes] = results
    const failed = results.filter((r) => r.status === 'rejected')

    set((state) => ({
      todayStats: todayRes.status === 'fulfilled' ? todayRes.value.data : state.todayStats,
      recentTransactions:
        recentRes.status === 'fulfilled' ? (recentRes.value.data?.transactions || []) : state.recentTransactions,
      pendingTasks:
        tasksRes.status === 'fulfilled' ? (tasksRes.value.data?.tasks || []) : state.pendingTasks,
      weekTrend:
        trendRes.status === 'fulfilled' ? (trendRes.value.data?.trend || []) : state.weekTrend,
      isLoading: false,
      error: failed.length > 0 ? getErrMsg(failed[0].reason) : null,
    }))

    if (failed.length === results.length) {
      throw new Error(getErrMsg(failed[0].reason))
    }
    return failed.length === 0
  },
}))

export default useAccountantStore
