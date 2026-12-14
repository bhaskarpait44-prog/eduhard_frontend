// frontend/src/store/academicCalendarStore.js
import { create } from 'zustand'
import * as api from '@/api/academicCalendarApi'

const getErrMsg = (err) => err?.response?.data?.message || err?.message || 'Request failed'

const isMatchingEvent = (ev, id) => !ev.is_readonly && Number(ev.id) === Number(id)

const sortByStartDate = (a, b) =>
  String(a?.start_date || '').localeCompare(String(b?.start_date || ''))

const useAcademicCalendarStore = create((set, get) => ({
  events      : [],
  isLoading   : false,
  isSaving    : false,
  error       : null,
  _fetchSeq   : 0,
  activeMonth : new Date().getMonth() + 1,
  activeYear  : new Date().getFullYear(),
  filterType  : null, // 'exam' | 'holiday' | ... | null (show all)

  fetchEvents: async (sessionId, month, year) => {
    const seq = get()._fetchSeq + 1
    set({ isLoading: true, error: null, _fetchSeq: seq })
    try {
      const params = { session_id: sessionId }
      if (month && year) {
        params.month = month
        params.year = year
      }
      const res = await api.listEvents(params)
      if (get()._fetchSeq !== seq) return { success: false, stale: true }
      set({ events: res.data || [], isLoading: false })
      return { success: true, data: res.data }
    } catch (err) {
      if (get()._fetchSeq !== seq) return { success: false, stale: true }
      const msg = getErrMsg(err)
      set({ events: [], isLoading: false, error: msg })
      return { success: false, message: msg }
    }
  },

  fetchStudentEvents: async (sessionId, month, year) => {
    const seq = get()._fetchSeq + 1
    set({ isLoading: true, error: null, _fetchSeq: seq })
    try {
      const params = { session_id: sessionId }
      if (month && year) {
        params.month = month
        params.year = year
      }
      const res = await api.listStudentEvents(params)
      if (get()._fetchSeq !== seq) return { success: false, stale: true }
      set({ events: res.data || [], isLoading: false })
      return { success: true, data: res.data }
    } catch (err) {
      if (get()._fetchSeq !== seq) return { success: false, stale: true }
      const msg = getErrMsg(err)
      set({ events: [], isLoading: false, error: msg })
      return { success: false, message: msg }
    }
  },

  createEvent: async (data) => {
    set({ isSaving: true, error: null })
    try {
      const res = await api.createEvent(data)
      set(state => ({
        events: [res.data, ...state.events].sort(sortByStartDate),
        isSaving: false,
      }))
      return { success: true, data: res.data }
    } catch (err) {
      const msg = getErrMsg(err)
      set({ isSaving: false, error: msg })
      return { success: false, message: msg }
    }
  },

  updateEvent: async (id, data) => {
    set({ isSaving: true, error: null })
    try {
      const res = await api.updateEvent(id, data)
      set(state => ({
        events: state.events.map(ev => (isMatchingEvent(ev, id) ? res.data : ev)).sort(sortByStartDate),
        isSaving: false,
      }))
      return { success: true, data: res.data }
    } catch (err) {
      const msg = getErrMsg(err)
      set({ isSaving: false, error: msg })
      return { success: false, message: msg }
    }
  },

  deleteEvent: async (id) => {
    set({ isSaving: true, error: null })
    try {
      await api.deleteEvent(id)
      set(state => ({
        events: state.events.filter(ev => !isMatchingEvent(ev, id)),
        isSaving: false,
      }))
      return { success: true }
    } catch (err) {
      const msg = getErrMsg(err)
      set({ isSaving: false, error: msg })
      return { success: false, message: msg }
    }
  },

  publishEvent: async (id) => {
    set({ isSaving: true, error: null })
    try {
      const res = await api.togglePublish(id)
      set(state => ({
        events: state.events.map(ev => (isMatchingEvent(ev, id) ? res.data : ev)),
        isSaving: false,
      }))
      return { success: true, data: res.data }
    } catch (err) {
      const msg = getErrMsg(err)
      set({ isSaving: false, error: msg })
      return { success: false, message: msg }
    }
  },

  downloadPdf: async (sessionId, filterType, filterAudience, month, year, viewType) => {
    try {
      const params = { session_id: sessionId }
      if (filterType) params.event_type = filterType
      if (filterAudience) params.audience = filterAudience
      if (month) params.month = month
      if (year) params.year = year
      if (viewType) params.view_type = viewType
      const blob = await api.downloadCalendarPdf(params)
      return blob
    } catch (err) {
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const parsed = JSON.parse(text)
          if (parsed?.message) throw new Error(parsed.message)
        } catch (parseErr) {
          if (parseErr instanceof SyntaxError) throw err
          throw parseErr
        }
      }
      throw err
    }
  },

  setMonth: (month, year) => set({ activeMonth: month, activeYear: year }),
  setFilterType: (type) => set({ filterType: type }),
}))

export default useAcademicCalendarStore
