// src/store/expenseStore.js
import { create } from 'zustand'
import * as api from '@/api/expenseApi'

const useExpenseStore = create((set, get) => ({
  expenses: [],
  summary: [],
  isLoading: false,
  isSaving: false,
  error: null,

  fetchPeriodData: async (params) => {
    set({ isLoading: true, error: null })
    try {
      const [listRes, summaryRes] = await Promise.all([
        api.getExpenses(params),
        api.getExpenseSummary(params),
      ])
      set({
        expenses: listRes.data || [],
        summary: summaryRes.data || [],
        isLoading: false,
      })
    } catch (err) {
      set({ error: err.message || 'Failed to load expenses', isLoading: false })
      throw err
    }
  },

  fetchExpenses: async (params) => {
    set({ isLoading: true, error: null })
    try {
      const res = await api.getExpenses(params)
      set({ expenses: res.data || [], isLoading: false })
    } catch (err) {
      set({ error: err.message, isLoading: false })
      throw err
    }
  },

  fetchSummary: async (params) => {
    try {
      const res = await api.getExpenseSummary(params)
      set({ summary: res.data || [] })
    } catch (err) {
      set({ error: err.message })
    }
  },

  createExpense: async (data) => {
    set({ isSaving: true })
    try {
      const res = await api.createExpense(data)
      set({ isSaving: false })
      return res
    } catch (err) {
      set({ error: err.message, isSaving: false })
      throw err
    }
  },

  updateExpense: async (id, data) => {
    set({ isSaving: true })
    try {
      const res = await api.updateExpense(id, data)
      set({
        expenses: get().expenses.map((e) => (e.id === id ? res.data : e)),
        isSaving: false,
      })
      return res
    } catch (err) {
      set({ error: err.message, isSaving: false })
      throw err
    }
  },

  updateStatus: async (id, status) => {
    set({ isSaving: true })
    try {
      const res = await api.updateExpenseStatus(id, status)
      set({
        expenses: get().expenses.map((e) => (e.id === id ? res.data : e)),
        isSaving: false,
      })
      return res
    } catch (err) {
      set({ error: err.message, isSaving: false })
      throw err
    }
  },

  deleteExpense: async (id) => {
    set({ isSaving: true })
    try {
      await api.deleteExpense(id)
      set({
        expenses: get().expenses.filter((e) => e.id !== id),
        isSaving: false,
      })
    } catch (err) {
      set({ error: err.message, isSaving: false })
      throw err
    }
  },
}))

export default useExpenseStore
