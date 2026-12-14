// src/store/auditStore.js
import { create } from 'zustand'
import * as api from '@/api/auditApi'

const useAuditStore = create((set) => ({
  logs          : [],
  selectedLog   : null,
  adminActivity : null,
  admins        : [],
  tables        : [],
  pagination    : { page: 1, perPage: 30, total: 0, totalPages: 1 },
  isLoading     : false,
  error         : null,

  fetchLogs: async (params = {}) => {
    set({ isLoading: true, error: null })
    try {
      const res  = await api.getAuditLogs(params)
      const data = res.data
      const logs = Array.isArray(data) ? data : (data?.logs || data?.data || [])
      const meta = data?.meta || data?.pagination || {}
      const total = Number(meta.total ?? data?.total ?? logs.length) || 0
      const perPage = Number(meta.perPage) || Number(params.limit) || 30

      set({
        logs,
        pagination: {
          page      : Number(meta.page) || Number(params.page) || 1,
          perPage,
          total,
          totalPages: Number(meta.totalPages) || Math.max(Math.ceil(total / perPage), 1),
        },
        isLoading: false,
      })
      return logs
    } catch (err) {
      set({ error: err.message, isLoading: false })
      throw err
    }
  },

  fetchDetail: async (id) => {
    set({ isLoading: true })
    try {
      const res = await api.getAuditDetail(id)
      set({ selectedLog: res.data, isLoading: false })
      return res.data
    } catch (err) {
      set({ isLoading: false })
      throw err
    }
  },

  fetchAdminActivity: async (adminId, params = {}) => {
    set({ isLoading: true, adminActivity: null })
    try {
      const res = await api.getAdminActivity(adminId, params)
      set({ adminActivity: res.data, isLoading: false })
      return res.data
    } catch (err) {
      set({ isLoading: false })
      throw err
    }
  },

  fetchAdmins: async () => {
    try {
      const res   = await api.getAdmins()
      const users = Array.isArray(res.data) ? res.data : (res.data?.users || res.data?.data || [])
      set({ admins: users })
      return users
    } catch { return [] }
  },

  fetchTables: async () => {
    try {
      const res = await api.getAuditTables()
      const tables = Array.isArray(res.data?.tables) ? res.data.tables : []
      set({ tables })
      return tables
    } catch { return [] }
  },

  clearSelected: () => set({ selectedLog: null }),

  exportLogs: async (params = {}) => {
    const res = await api.getAuditLogs({ ...params, export: 'true' })
    const data = res.data
    return Array.isArray(data) ? data : (data?.logs || data?.data || [])
  },
}))

export default useAuditStore
