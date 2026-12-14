import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, CheckSquare, Search, Users } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency, getInitials } from '@/utils/helpers'
import useSessionStore from '@/store/sessionStore'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import StatCard from '@/components/ui/StatCard'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

const CarryForward = () => {
  usePageTitle('Carry Forward')
  const { toastSuccess, toastError, toastWarning } = useToast()

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [fromSessionId, setFromSessionId] = useState('')
  const [toSessionId, setToSessionId] = useState('')
  const [search, setSearch] = useState('')
  const [readinessFilter, setReadinessFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const { sessions, currentSession, fetchSessions, fetchCurrentSession } = useSessionStore()
  const sourceSessions = sessions || []

  const selectedFromSession = useMemo(
    () => sourceSessions.find((s) => String(s.id) === String(fromSessionId)) || null,
    [sourceSessions, fromSessionId]
  )

  const targetSessions = useMemo(() => {
    return sourceSessions.filter((session) => {
      if (String(session.id) === String(fromSessionId)) return false
      if (session.is_locked || ['locked', 'closed', 'archived'].includes(session.status)) return false
      if (selectedFromSession?.start_date && session.start_date) {
        return new Date(session.start_date) >= new Date(selectedFromSession.start_date)
      }
      return ['upcoming', 'active'].includes(session.status)
    })
  }, [sourceSessions, fromSessionId, selectedFromSession])

  const selectedToSession = useMemo(
    () => targetSessions.find((s) => String(s.id) === String(toSessionId)) || null,
    [targetSessions, toSessionId]
  )

  const isSameSession = Boolean(fromSessionId && toSessionId && String(fromSessionId) === String(toSessionId))

  useEffect(() => {
    fetchSessions({ limit: 100 }).catch(() => {})
    fetchCurrentSession().catch(() => {})
  }, [])

  useEffect(() => {
    if (fromSessionId || sourceSessions.length === 0) return
    const hasUpcoming = sourceSessions.some(
      (s) => !s.is_locked && !['locked', 'closed', 'archived'].includes(s.status) && s.id !== currentSession?.id && (!currentSession?.start_date || new Date(s.start_date) >= new Date(currentSession.start_date))
    )
    if (currentSession?.id && hasUpcoming) {
      setFromSessionId(String(currentSession.id))
      return
    }
    const previousSession = sourceSessions.find((s) => String(s.id) !== String(currentSession?.id))
    if (previousSession?.id) {
      setFromSessionId(String(previousSession.id))
    } else if (currentSession?.id) {
      setFromSessionId(String(currentSession.id))
    }
  }, [sourceSessions, currentSession, fromSessionId])

  useEffect(() => {
    if (targetSessions.length === 0) {
      setToSessionId('')
      return
    }
    const stillValid = targetSessions.some((s) => String(s.id) === String(toSessionId))
    if (!stillValid) {
      setToSessionId(String(targetSessions[0].id))
    }
  }, [targetSessions, toSessionId])

  const fetchEligible = useCallback(async () => {
    if (!fromSessionId) {
      setRows([])
      return
    }
    setLoading(true)
    setSelectedIds([])
    try {
      const response = await accountantApi.getCarryForwardEligible({
        session_id: fromSessionId,
        ...(toSessionId ? { to_session_id: toSessionId } : {}),
      })
      setRows(response.data?.students || [])
    } catch (err) {
      setRows([])
      toastError(err?.message || 'Failed to fetch eligible students')
    } finally {
      setLoading(false)
    }
  }, [fromSessionId, toSessionId, toastError])

  useEffect(() => {
    fetchEligible()
  }, [fetchEligible])

  const isRowReady = (row) => Boolean(toSessionId) && Boolean(row.has_target_enrollment)

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (readinessFilter === 'ready' && !row.has_target_enrollment) return false
      if (readinessFilter === 'unready' && row.has_target_enrollment) return false
      if (
        q &&
        !row.student_name?.toLowerCase().includes(q) &&
        !row.admission_no?.toLowerCase().includes(q) &&
        !row.class_name?.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [rows, search, readinessFilter])

  const readyRows = useMemo(() => rows.filter((r) => isRowReady(r)), [rows, toSessionId])
  const unreadyCount = rows.length - readyRows.length
  const totalPendingAmount = useMemo(
    () => rows.reduce((sum, r) => sum + Number(r.total_pending || 0), 0),
    [rows]
  )

  const filteredReadyIds = useMemo(
    () => filteredRows.filter((r) => isRowReady(r)).map((r) => r.student_id),
    [filteredRows, toSessionId]
  )

  const allFilteredReadySelected =
    filteredReadyIds.length > 0 && filteredReadyIds.every((id) => selectedIds.includes(id))

  const toggleSelectAll = () => {
    if (allFilteredReadySelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredReadyIds.includes(id)))
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...filteredReadyIds])])
    }
  }

  const toggleSelectRow = (studentId) => {
    setSelectedIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    )
  }

  const openSingleConfirm = (row) => {
    if (!fromSessionId || !toSessionId) return toastError('Please select both sessions')
    if (isSameSession) return toastError('Carry forward is not allowed within the same session')
    if (!row.has_target_enrollment) {
      return toastWarning(`Enroll ${row.student_name} into ${selectedToSession?.name || 'the target session'} first.`)
    }
    setConfirmState({
      mode: 'single',
      student: row,
      title: 'Confirm Carry Forward',
      description: `Transfer ${row.invoices_count} pending invoice(s) totaling ${formatCurrency(row.total_pending)} for ${row.student_name} to ${selectedToSession?.name || 'target session'}? Original invoices will be marked as Carried Forward.`,
      confirmLabel: 'Carry Forward',
    })
  }

  const openBulkConfirm = () => {
    if (!fromSessionId || !toSessionId) return toastError('Please select both sessions')
    if (isSameSession) return toastError('Carry forward is not allowed within the same session')
    if (selectedIds.length === 0) return toastWarning('Select at least one eligible student first')

    const selectedRows = rows.filter((r) => selectedIds.includes(r.student_id))
    const selectedAmount = selectedRows.reduce((sum, r) => sum + Number(r.total_pending || 0), 0)

    setConfirmState({
      mode: 'bulk',
      studentIds: selectedIds,
      title: `Carry Forward ${selectedIds.length} Student(s)`,
      description: `Transfer pending dues totaling ${formatCurrency(selectedAmount)} for ${selectedIds.length} selected student(s) into ${selectedToSession?.name || 'target session'}? Original invoices will be marked as Carried Forward.`,
      confirmLabel: `Transfer ${selectedIds.length} Student(s)`,
    })
  }

  const executeCarryForward = async () => {
    if (!confirmState) return
    setIsProcessing(true)
    try {
      if (confirmState.mode === 'single') {
        const studentId = confirmState.student.student_id
        const response = await accountantApi.carryForwardSingle({
          student_id: studentId,
          from_session_id: Number(fromSessionId),
          to_session_id: Number(toSessionId),
        })
        const carriedCount = response.data?.invoicesCarried ?? 0
        if (carriedCount > 0) {
          toastSuccess(`${carriedCount} invoice(s) (${formatCurrency(response.data?.totalAmountCarried || 0)}) carried forward`)
          setRows((prev) => prev.filter((r) => r.student_id !== studentId))
          setSelectedIds((prev) => prev.filter((id) => id !== studentId))
        } else {
          toastWarning(response.data?.message || 'No pending invoices were carried forward')
        }
      } else {
        const response = await accountantApi.carryForwardBulk({
          student_ids: confirmState.studentIds,
          from_session_id: Number(fromSessionId),
          to_session_id: Number(toSessionId),
        })
        const results = response.data?.results || []
        const succeededIds = results
          .filter((r) => r.status === 'success' && (r.data?.invoicesCarried || 0) > 0)
          .map((r) => r.student_id)
        const failed = results.filter((r) => r.status === 'error')

        if (succeededIds.length > 0) {
          toastSuccess(`Carried forward pending dues for ${succeededIds.length} student(s)`)
          setRows((prev) => prev.filter((r) => !succeededIds.includes(r.student_id)))
          setSelectedIds((prev) => prev.filter((id) => !succeededIds.includes(id)))
        }
        if (failed.length > 0) {
          toastError(`${failed.length} student(s) skipped: ${failed[0].message}`)
        }
      }
      setConfirmState(null)
    } catch (err) {
      toastError(err?.message || 'Carry forward failed')
    } finally {
      setIsProcessing(false)
    }
  }

  const selectStyle = {
    backgroundColor: 'var(--color-surface)',
    borderColor: 'var(--color-border)',
    color: 'var(--color-text-primary)',
    borderRadius: 10,
    height: 38,
    padding: '0 12px',
    fontSize: 13,
    border: '1px solid var(--color-border)',
    outline: 'none',
    width: '100%',
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Carry Forward"
        subtitle="Transfer pending dues from an earlier session into a newer unlocked session"
        action={
          selectedIds.length > 0 && (
            <Button size="sm" icon={CheckSquare} onClick={openBulkConfirm}>
              Carry Forward Selected ({selectedIds.length})
            </Button>
          )
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Students with Dues" value={rows.length} />
        <StatCard label="Ready to Transfer" value={readyRows.length} color="var(--color-success)" />
        <StatCard
          label="Needs Enrollment"
          value={unreadyCount}
          color={unreadyCount > 0 ? 'var(--color-warning)' : undefined}
        />
        <StatCard
          label="Total Pending Dues"
          value={formatCurrency(totalPendingAmount)}
          color={totalPendingAmount > 0 ? 'var(--color-danger)' : undefined}
        />
      </div>

      {/* Session Selector + Search */}
      <Card>
        <div className="grid gap-4 md:grid-cols-3 items-end">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
              From Session (Source)
            </label>
            <select value={fromSessionId} onChange={(e) => setFromSessionId(e.target.value)} style={selectStyle}>
              <option value="">Select source session</option>
              {sourceSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.name}{session.is_current ? ' (Current)' : ` (${session.status})`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
              To Session (Target)
            </label>
            <select value={toSessionId} onChange={(e) => setToSessionId(e.target.value)} style={selectStyle}>
              <option value="">
                {targetSessions.length === 0 ? 'No newer active/upcoming session' : 'Select target session'}
              </option>
              {targetSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.name}{session.is_current ? ' (Current)' : ` (${session.status})`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
              Search Student
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, admission no, or class..."
                style={{ ...selectStyle, paddingLeft: 32 }}
              />
            </div>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4" style={{ borderTop: '1px solid var(--color-border)' }}>
            <div className="flex items-center gap-1.5 rounded-xl p-1 border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
              {[
                { id: 'all', label: `All (${rows.length})` },
                { id: 'ready', label: `Ready (${readyRows.length})` },
                { id: 'unready', label: `Not Enrolled (${unreadyCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReadinessFilter(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    readinessFilter === tab.id ? 'shadow-xs text-white' : 'text-text-secondary hover:text-text-primary'
                  }`}
                  style={readinessFilter === tab.id ? { backgroundColor: 'var(--color-brand)' } : undefined}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredReadyIds.length > 0 && (
              <Button variant="secondary" size="xs" onClick={toggleSelectAll}>
                {allFilteredReadySelected ? 'Deselect All Ready' : `Select All Ready (${filteredReadyIds.length})`}
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Students Table */}
      <Card>
        <div className="-mx-5 -mb-5 overflow-x-auto">
          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : !fromSessionId ? (
            <EmptyState
              icon={Users}
              title="Select a source session"
              description="Choose the academic session containing unpaid dues you want to carry forward."
            />
          ) : filteredRows.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No matching students"
              description={
                rows.length === 0
                  ? 'No pending or partial invoices found in the selected source session.'
                  : 'Try clearing your search or readiness filter.'
              }
            />
          ) : (
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                  <th className="px-4 py-3 text-left w-10">
                    <input
                      type="checkbox"
                      checked={allFilteredReadySelected}
                      disabled={filteredReadyIds.length === 0}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-border cursor-pointer"
                    />
                  </th>
                  {['Student', 'Source Class', 'Invoices', 'Target Enrollment', 'Pending Dues', ''].map((head) => (
                    <th
                      key={head}
                      className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, idx) => {
                  const ready = isRowReady(row)
                  const checked = selectedIds.includes(row.student_id)
                  return (
                    <tr
                      key={row.student_id}
                      className="transition-colors hover:bg-surface-raised/60"
                      style={{ borderBottom: idx < filteredRows.length - 1 ? '1px solid var(--color-border)' : 'none' }}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!ready}
                          onChange={() => toggleSelectRow(row.student_id)}
                          className="h-4 w-4 rounded border-border cursor-pointer disabled:opacity-30"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                            style={{ backgroundColor: 'rgba(37, 99, 235, 0.12)', color: 'var(--color-brand)' }}
                          >
                            {getInitials(row.student_name)}
                          </div>
                          <div>
                            <div className="text-sm font-semibold whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
                              {row.student_name}
                            </div>
                            {row.admission_no && (
                              <div className="text-[11px] font-mono" style={{ color: 'var(--color-text-muted)' }}>
                                {row.admission_no}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-sm whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
                        {row.class_name || '-'}{row.section_name ? ` · ${row.section_name}` : ''}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge variant="blue">{row.invoices_count} invoice{row.invoices_count !== 1 ? 's' : ''}</Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {!toSessionId ? (
                          <Badge variant="grey">Select target session</Badge>
                        ) : row.has_target_enrollment ? (
                          <Badge variant="green" dot>
                            Enrolled{row.target_class_name ? ` (${row.target_class_name})` : ''}
                          </Badge>
                        ) : (
                          <Badge variant="amber" dot>Not enrolled in target</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-bold whitespace-nowrap" style={{ color: 'var(--color-danger)' }}>
                        {formatCurrency(row.total_pending)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Button
                          size="xs"
                          variant={ready ? 'primary' : 'outline'}
                          disabled={!ready || isProcessing}
                          iconRight={<ArrowRight size={13} />}
                          onClick={() => openSingleConfirm(row)}
                        >
                          Carry Forward
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => !isProcessing && setConfirmState(null)}
        onConfirm={executeCarryForward}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        variant="primary"
        loading={isProcessing}
      />
    </div>
  )
}

export default CarryForward
