import { useCallback, useEffect, useMemo, useState } from 'react'
import * as teacherApi from '@/api/teacherApi'

const useTeacherLeave = () => {
  const [applications, setApplications] = useState([])
  const [balances, setBalances] = useState([])
  const [session, setSession] = useState(null)
  const [workingDays, setWorkingDays] = useState(null)
  const [holidays, setHolidays] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [balanceRes, applicationRes] = await Promise.all([
        teacherApi.getTeacherLeaveBalance(),
        teacherApi.getTeacherLeaveApplications(),
      ])

      setBalances(balanceRes?.data?.balances || [])
      setSession(balanceRes?.data?.session || null)
      setWorkingDays(balanceRes?.data?.working_days || null)
      setHolidays(balanceRes?.data?.holidays || [])
      setApplications(applicationRes?.data?.applications || [])
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Unable to load leave records.'
      setError(msg)
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      teacherApi.getTeacherLeaveBalance(),
      teacherApi.getTeacherLeaveApplications(),
    ])
      .then(([balanceRes, applicationRes]) => {
        if (!active) return
        setBalances(balanceRes?.data?.balances || [])
        setSession(balanceRes?.data?.session || null)
        setWorkingDays(balanceRes?.data?.working_days || null)
        setHolidays(balanceRes?.data?.holidays || [])
        setApplications(applicationRes?.data?.applications || [])
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err?.response?.data?.message || err?.message || 'Unable to load leave records.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [])

  const applyLeave = useCallback(async (payload) => {
    setSaving(true)
    try {
      const res = await teacherApi.applyTeacherLeave(payload)
      await load()
      return res?.data
    } catch (err) {
      throw new Error(err?.response?.data?.message || err?.message || 'Unable to submit leave application.')
    } finally {
      setSaving(false)
    }
  }, [load])

  const cancelLeave = useCallback(async (leaveId) => {
    setSaving(true)
    try {
      const res = await teacherApi.cancelTeacherLeave(leaveId)
      await load()
      return res?.data
    } catch (err) {
      throw new Error(err?.response?.data?.message || err?.message || 'Unable to cancel leave application.')
    } finally {
      setSaving(false)
    }
  }, [load])

  const stats = useMemo(() => applications.reduce((acc, application) => {
    acc.total += 1
    if (application.status === 'pending') acc.pending += 1
    if (application.status === 'approved') acc.approved += 1
    if (application.status === 'rejected') acc.rejected += 1
    if (application.status === 'cancelled') acc.cancelled += 1
    return acc
  }, { total: 0, pending: 0, approved: 0, rejected: 0, cancelled: 0 }), [applications])

  return {
    applications,
    balances,
    session,
    workingDays,
    holidays,
    loading,
    error,
    saving,
    stats,
    reload: load,
    applyLeave,
    cancelLeave,
  }
}

export default useTeacherLeave
