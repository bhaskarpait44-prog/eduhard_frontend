// src/store/payrollStore.js
import { create } from 'zustand'
import * as api from '@/api/payrollApi'

const getErrorMessage = (err) => err?.response?.data?.message || err?.message || 'Something went wrong'

const usePayrollStore = create((set, get) => ({
  structures: [],
  payrolls: [],
  isFetching: false,
  isSubmitting: false,
  isGenerating: false,
  isFetchingPayslip: false,
  error: null,

  clearError: () => set({ error: null }),

  fetchStructures: async () => {
    set({ isFetching: true, error: null })
    try {
      const res = await api.getSalaryStructures()
      set({ structures: res.data || [], isFetching: false })
    } catch (err) {
      set({ error: getErrorMessage(err), isFetching: false })
    }
  },

  updateStructure: async (userId, data) => {
    set({ isSubmitting: true, error: null })
    try {
      await api.updateSalaryStructure(userId, data)
      set({ isSubmitting: false })
      await get().fetchStructures()
    } catch (err) {
      set({ error: getErrorMessage(err), isSubmitting: false })
      throw err
    }
  },

  fetchPayrolls: async (month, year, status) => {
    set({ isFetching: true, error: null })
    try {
      const res = await api.getPayrolls(month, year, status)
      set({ payrolls: res.data || [], isFetching: false })
    } catch (err) {
      set({ error: getErrorMessage(err), isFetching: false })
    }
  },

  generatePayroll: async (month, year, statusFilter) => {
    set({ isGenerating: true, error: null })
    try {
      const res = await api.generatePayroll(month, year)
      set({ isGenerating: false })
      await get().fetchPayrolls(month, year, statusFilter)
      return res
    } catch (err) {
      set({ error: getErrorMessage(err), isGenerating: false })
      throw err
    }
  },

  markPaid: async (id, data, month, year, statusFilter) => {
    set({ isSubmitting: true, error: null })
    try {
      await api.markPayrollPaid(id, data)
      set({ isSubmitting: false })
      await get().fetchPayrolls(month, year, statusFilter)
    } catch (err) {
      set({ error: getErrorMessage(err), isSubmitting: false })
      throw err
    }
  },

  fetchPayslip: async (id) => {
    set({ isFetchingPayslip: true, error: null })
    try {
      const res = await api.getPayslip(id)
      set({ isFetchingPayslip: false })
      return res.data
    } catch (err) {
      set({ error: getErrorMessage(err), isFetchingPayslip: false })
      throw err
    }
  },
}))

export default usePayrollStore
