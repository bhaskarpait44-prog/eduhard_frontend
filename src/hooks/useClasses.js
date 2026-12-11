// src/hooks/useClasses.js
import { useCallback, useRef } from 'react'
import * as classApi from '@/api/classApi'
import useClassStore from '@/store/classStore'
import useToast from '@/hooks/useToast'

const useClasses = () => {
  const store = useClassStore()
  const { toastSuccess, toastError } = useToast()
  const lastParamsRef = useRef({})

  // ── Fetch all classes ──────────────────────────────────────────────────
  const fetchClasses = useCallback(async (params, options = {}) => {
    const { silent = false } = options
    const queryParams = params !== undefined ? params : lastParamsRef.current
    lastParamsRef.current = queryParams
    if (!silent) store.setLoading(true)
    store.setError(null)
    try {
      const res = await classApi.getClasses(queryParams)
      store.setClasses(res.data.classes, res.data.stats)
      return res.data
    } catch (err) {
      const msg = err.message || 'Failed to load classes'
      if (!silent) {
        store.setError(msg)
        toastError(msg)
      }
      throw err
    } finally {
      if (!silent) store.setLoading(false)
    }
  }, [])

  // ── Fetch single class ─────────────────────────────────────────────────
  const fetchClassById = useCallback(async (id, options = {}) => {
    const { silent = false } = options
    if (!silent) store.setLoading(true)
    try {
      const [res, sectionRes] = await Promise.all([
        classApi.getClassById(id),
        classApi.getSections(id),
      ])
      store.setSelectedClass(res.data)
      // Hydrate store with persisted sections + subjects from the detail response.
      // The dedicated sections endpoint is the source of truth after reload.
      store.setSections(sectionRes.data || res.data.sections || [])
      if (res.data.subjects) store.setSubjects(res.data.subjects)
      return res.data
    } catch (err) {
      const msg = err.message || 'Failed to load class'
      if (!silent) {
        store.setError(msg)
        toastError(msg)
      }
      throw err
    } finally {
      if (!silent) store.setLoading(false)
    }
  }, [])

  // ── Create class ───────────────────────────────────────────────────────
  const createClass = useCallback(async (data) => {
    store.setSaving(true)
    try {
      const res = await classApi.createClass(data)
      store.addClass(res.data)
      toastSuccess('Class created successfully')
      fetchClasses(undefined, { silent: true }).catch(() => {})
      return { success: true, data: res.data }
    } catch (err) {
      const msg = err.message || 'Failed to create class'
      toastError(msg)
      return { success: false, message: msg, errors: err.errors || [] }
    } finally {
      store.setSaving(false)
    }
  }, [fetchClasses])

  // ── Update class ───────────────────────────────────────────────────────
  const updateClass = useCallback(async (id, data) => {
    store.setSaving(true)
    try {
      const res = await classApi.updateClass(id, data)
      store.updateClass(id, res.data)
      if (store.selectedClass && String(store.selectedClass.id) === String(id)) {
        store.setSelectedClass({ ...store.selectedClass, ...res.data })
      }
      toastSuccess('Class updated successfully')
      fetchClasses(undefined, { silent: true }).catch(() => {})
      return { success: true, data: res.data }
    } catch (err) {
      const msg = err.message || 'Failed to update class'
      toastError(msg)
      return { success: false, message: msg, errors: err.errors || [] }
    } finally {
      store.setSaving(false)
    }
  }, [fetchClasses])

  // ── Delete class ───────────────────────────────────────────────────────
  const deleteClass = useCallback(async (id, reason, options = {}) => {
    store.setSaving(true)
    try {
      await classApi.deleteClass(id, reason, options)
      store.removeClass(id)
      toastSuccess('Class deleted successfully')
      fetchClasses(undefined, { silent: true }).catch(() => {})
      return { success: true }
    } catch (err) {
      const msg = err.message || 'Failed to delete class'
      const errors = err.errors || []
      const activeEnrollmentsErr = errors.find(e => e.code === 'ACTIVE_ENROLLMENTS')
      if (!activeEnrollmentsErr) {
        toastError(msg)
      }
      return { success: false, message: msg, errors }
    } finally {
      store.setSaving(false)
    }
  }, [fetchClasses])

  // ── Toggle active status ───────────────────────────────────────────────
  const toggleClassStatus = useCallback(async (id) => {
    try {
      const res = await classApi.toggleClassActive(id)
      store.updateClass(id, res.data)
      toastSuccess(`Class ${res.data.is_active ? 'activated' : 'deactivated'}`)
      fetchClasses(undefined, { silent: true }).catch(() => {})
      return { success: true }
    } catch (err) {
      toastError(err.message || 'Failed to toggle class status')
      return { success: false }
    }
  }, [fetchClasses])

  // ── Teachers for selection ─────────────────────────────────────────────
  const fetchTeachers = useCallback(async () => {
    try {
      const res = await classApi.getClassTeachers()
      return res.data
    } catch (err) {
      toastError(err.message || 'Failed to load teachers')
      return []
    }
  }, [])

  // ── Sections ───────────────────────────────────────────────────────────
  const fetchSections = useCallback(async (classId) => {
    try {
      const res = await classApi.getSections(classId)
      store.setSections(res.data)
      return res.data
    } catch (err) {
      toastError(err.message || 'Failed to load sections')
      throw err
    }
  }, [])

  const createSection = useCallback(async (classId, data) => {
    store.setSaving(true)
    try {
      const res = await classApi.createSection(classId, data)
      const sectionRes = await classApi.getSections(classId)
      store.setSections(sectionRes.data || [res.data])
      fetchClasses(undefined, { silent: true }).catch(() => {})
      toastSuccess('Section added successfully')
      return { success: true, data: res.data }
    } catch (err) {
      const msg = err.message || 'Failed to add section'
      toastError(msg)
      return { success: false, message: msg, errors: err.errors || [] }
    } finally {
      store.setSaving(false)
    }
  }, [fetchClasses])

  const updateSection = useCallback(async (classId, sectionId, data) => {
    store.setSaving(true)
    try {
      const res = await classApi.updateSection(classId, sectionId, data)
      const sectionRes = await classApi.getSections(classId).catch(() => null)
      if (Array.isArray(sectionRes?.data)) {
        store.setSections(sectionRes.data)
      } else {
        store.updateSection(sectionId, res.data)
      }
      fetchClasses(undefined, { silent: true }).catch(() => {})
      toastSuccess('Section updated successfully')
      return { success: true, data: res.data }
    } catch (err) {
      toastError(err.message || 'Failed to update section')
      return { success: false, message: err.message, errors: err.errors || [] }
    } finally {
      store.setSaving(false)
    }
  }, [fetchClasses])

  const deleteSection = useCallback(async (classId, sectionId) => {
    store.setSaving(true)
    try {
      await classApi.deleteSection(classId, sectionId)
      store.removeSection(sectionId)
      fetchClasses(undefined, { silent: true }).catch(() => {})
      toastSuccess('Section removed successfully')
      return { success: true }
    } catch (err) {
      const msg = err.message || 'Failed to delete section'
      toastError(msg)
      return { success: false, message: msg }
    } finally {
      store.setSaving(false)
    }
  }, [fetchClasses])

  const toggleSectionStatus = useCallback(async (classId, sectionId, currentStatus) => {
    try {
      const res = await classApi.updateSection(classId, sectionId, { is_active: !currentStatus })
      store.updateSection(sectionId, { is_active: res.data.is_active })
      fetchClasses(undefined, { silent: true }).catch(() => {})
      toastSuccess(`Section ${res.data.is_active ? 'activated' : 'deactivated'}`)
      return { success: true }
    } catch (err) {
      toastError(err.message || 'Failed to toggle section status')
      return { success: false }
    }
  }, [fetchClasses])

  return {
    // State
    classes       : store.classes,
    stats         : store.stats,
    selectedClass : store.selectedClass,
    sections      : store.sections,
    isLoading     : store.isLoading,
    isSaving      : store.isSaving,
    error         : store.error,
    // Actions
    fetchClasses,
    fetchClassById,
    createClass,
    updateClass,
    deleteClass,
    toggleClassStatus,
    fetchTeachers,
    fetchSections,
    createSection,
    updateSection,
    deleteSection,
    toggleSectionStatus,
  }
}

export default useClasses
