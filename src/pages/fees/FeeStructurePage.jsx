// src/pages/fees/FeeStructurePage.jsx
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Trash2,
  Download,
  Search,
  Pencil,
  Check,
  X,
  Copy,
  RefreshCw,
  Lock,
  SlidersHorizontal,
  ReceiptText,
} from 'lucide-react'
import useSessionStore from '@/store/sessionStore'
import useAuthStore from '@/store/authStore'
import useToast from '@/hooks/useToast'
import AddFeeComponentModal from './AddFeeComponentModal'
import { formatCurrency } from '@/utils/helpers'
import { getClasses, getClassOptions } from '@/api/classApi'
import { hasPermission, PERMISSION } from '@/utils/permissions'
import { ROUTES } from '@/constants/app'
import * as feesApi from '@/api/feesApi'
import * as accountantApi from '@/api/accountantApi'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Badge from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'

const FREQUENCY_BADGE = {
  monthly   : { label: 'Monthly',   variant: 'blue'  },
  quarterly : { label: 'Quarterly', variant: 'green' },
  annual    : { label: 'Annual',    variant: 'amber' },
  one_time  : { label: 'One Time',  variant: 'gray'  },
}

const ordinal = (n) => {
  if (!n) return '—'
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

const formatClassGroupTitle = (fee) => {
  if (!fee?.class_name) return 'Unassigned'
  if (fee.class_stream && fee.class_stream !== 'regular') {
    const streamLabel = fee.class_stream.charAt(0).toUpperCase() + fee.class_stream.slice(1)
    return `${fee.class_name} (${streamLabel} Stream)`
  }
  return fee.class_name
}

const EditableCell = ({ value, onSave, isLoading, canEdit = true, type = 'text' }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [tempValue, setTempValue] = useState(value)

  useEffect(() => {
    setTempValue(value)
  }, [value])

  if (!canEdit) {
    return <span className="font-semibold text-sm" style={{ color: 'var(--color-text-primary)' }}>{value}</span>
  }

  if (isEditing) {
    return (
      <div className="flex items-center gap-1.5 max-w-[180px]">
        <input
          type={type}
          autoFocus
          value={tempValue}
          onChange={(e) => setTempValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              onSave(tempValue)
              setIsEditing(false)
            }
            if (e.key === 'Escape') {
              setTempValue(value)
              setIsEditing(false)
            }
          }}
          disabled={isLoading}
          className="w-full px-2.5 py-1 text-xs font-semibold rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20"
          style={{
            backgroundColor: 'var(--color-bg-input)',
            borderColor: 'var(--color-brand)',
            color: 'var(--color-text-primary)',
          }}
        />
        <button
          type="button"
          onClick={() => { onSave(tempValue); setIsEditing(false) }}
          className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
          title="Save"
        >
          <Check size={14} />
        </button>
        <button
          type="button"
          onClick={() => { setTempValue(value); setIsEditing(false) }}
          className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          title="Cancel"
        >
          <X size={14} />
        </button>
      </div>
    )
  }

  return (
    <div
      className="group flex items-center gap-2 cursor-pointer min-h-[24px] text-sm font-semibold"
      style={{ color: 'var(--color-text-primary)' }}
      onDoubleClick={() => setIsEditing(true)}
      title="Double-click to edit"
    >
      <span>{value}</span>
      <Pencil size={12} className="opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: 'var(--color-text-muted)' }} />
    </div>
  )
}

const FeeStructurePage = ({ apiMode = 'default', readOnly = false }) => {
  const navigate = useNavigate()
  const { toastSuccess, toastError } = useToast()
  const user = useAuthStore((s) => s.user)
  const { sessions, currentSession, fetchSessions } = useSessionStore()

  const [sessionId, setSessionId] = useState('')
  const selectedSessionId = sessionId || (currentSession ? String(currentSession.id) : '')
  const selectedSessionObj = useMemo(
    () => (sessions || []).find((s) => String(s.id) === selectedSessionId) ||
      (currentSession && String(currentSession.id) === selectedSessionId ? currentSession : null),
    [sessions, currentSession, selectedSessionId]
  )
  const isSessionLocked = !!selectedSessionObj?.is_locked
  const hasEditPerm = hasPermission(user, PERMISSION.FEES_EDIT)
  const allowEdit = !readOnly && hasEditPerm && !isSessionLocked

  const [structures, setStructures] = useState([])
  const [isLoading, setIsLoading] = useState(!!selectedSessionId)
  const [isSaving, setIsSaving] = useState(false)

  const [classes, setClasses] = useState([])
  const [classId, setClassId] = useState('')
  const [search, setSearch] = useState('')
  const [addModal, setAddModal] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDownloading, setIsDownloading] = useState(false)

  // Copy from previous session modal
  const [copyModalOpen, setCopyModalOpen] = useState(false)
  const [copyFromSessionId, setCopyFromSessionId] = useState('')
  const [copyClassId, setCopyClassId] = useState('')
  const [isCopying, setIsCopying] = useState(false)

  // Generate invoices confirm modal
  const [generateModalOpen, setGenerateModalOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  const [prevApiMode, setPrevApiMode] = useState(apiMode)
  const [prevSelectedSessionId, setPrevSelectedSessionId] = useState(selectedSessionId)
  const [prevClassId, setPrevClassId] = useState(classId)

  if (apiMode !== prevApiMode || selectedSessionId !== prevSelectedSessionId || classId !== prevClassId) {
    setPrevApiMode(apiMode)
    setPrevSelectedSessionId(selectedSessionId)
    setPrevClassId(classId)
    if (selectedSessionId) {
      setStructures([])
      setIsLoading(true)
    } else {
      setStructures([])
      setIsLoading(false)
    }
  }

  const apiClient = apiMode === 'accountant' ? accountantApi : feesApi

  useEffect(() => {
    fetchSessions().catch(() => {})
    getClasses()
      .then(r => setClasses(getClassOptions(r)))
      .catch(() => {})
  }, [])

  const fetchStructures = () => {
    if (!selectedSessionId) {
      setIsLoading(false)
      return
    }
    const fetcher = apiMode === 'accountant' ? accountantApi.getFeeStructure : feesApi.getFeeStructures
    fetcher({ session_id: selectedSessionId, class_id: classId || undefined })
      .then((response) => setStructures(response.data?.structures || []))
      .catch(() => toastError('Failed to load fee structures'))
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    if (isLoading) {
      fetchStructures()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading])

  const handleDelete = async () => {
    if (!deleteTarget) return

    setIsSaving(true)
    try {
      const res = apiClient.deleteFeeStructure
        ? await apiClient.deleteFeeStructure(deleteTarget.id)
        : await feesApi.deleteFeeStructure(deleteTarget.id)
      setStructures((current) => current.filter((row) => row.id !== deleteTarget.id))
      setDeleteTarget(null)
      toastSuccess(res?.message || 'Fee component removed')
    } catch (error) {
      toastError(error?.message || 'Failed to delete')
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdate = async (id, data) => {
    if (!allowEdit || !apiClient.updateFeeStructure) return

    if (data.amount !== undefined) {
      const amt = parseFloat(data.amount)
      if (Number.isNaN(amt) || amt <= 0 || amt > 100000) {
        toastError('Amount must be greater than 0 and up to ₹1,00,000')
        return
      }
      data.amount = amt.toFixed(2)
    }

    try {
      const res = await apiClient.updateFeeStructure(id, data)
      const updated = res?.data
      setStructures(prev => prev.map(s => s.id === id ? { ...s, ...(updated || data) } : s))
      toastSuccess('Updated successfully')
    } catch (error) {
      toastError(error?.message || 'Failed to update')
    }
  }

  const handleDownload = async () => {
    if (!selectedSessionId) return
    setIsDownloading(true)
    try {
      const response = await apiClient.downloadFeeStructurePdf({
        session_id: selectedSessionId,
        class_id: classId || undefined,
      })

      if (!response) throw new Error('No response received from server')

      if (response.type === 'application/json') {
        const text = await response.text()
        const errorData = JSON.parse(text)
        throw new Error(errorData.message || 'Failed to generate PDF')
      }

      const sessionName = selectedSessionObj?.name || 'Session'
      const className = classId ? (classes.find(c => c.value === classId)?.label || 'Class') : 'All_Classes'
      const fileName = `Fee_Structure_${className.replace(/\s+/g, '_')}_${sessionName.replace(/\s+/g, '_')}.pdf`

      const url = window.URL.createObjectURL(response)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.parentNode.removeChild(link)
      setTimeout(() => window.URL.revokeObjectURL(url), 100)
    } catch (error) {
      console.error('[Download Error]', error)
      toastError(error.message || 'Failed to download PDF')
    } finally {
      setIsDownloading(false)
    }
  }

  const handleCopyFromSession = async () => {
    if (!copyFromSessionId || !selectedSessionId) {
      toastError('Please select a source session')
      return
    }
    setIsCopying(true)
    try {
      const res = await accountantApi.copyFeeStructure({
        from_session_id: parseInt(copyFromSessionId, 10),
        to_session_id: parseInt(selectedSessionId, 10),
        ...(copyClassId ? { class_id: parseInt(copyClassId, 10) } : {}),
      })
      toastSuccess(res?.message || 'Fee structure copied!')
      setCopyModalOpen(false)
      setCopyFromSessionId('')
      setCopyClassId('')
      setIsLoading(true)
    } catch (error) {
      toastError(error?.message || 'Failed to copy fee structure')
    } finally {
      setIsCopying(false)
    }
  }

  const handleGenerateInvoices = async () => {
    if (!selectedSessionId) return
    setIsGenerating(true)
    try {
      const genFn = apiMode === 'accountant' ? accountantApi.generateFeeInvoices : feesApi.generateInvoices
      const res = await genFn({ session_id: parseInt(selectedSessionId, 10) })
      toastSuccess(res?.message || 'Invoices synchronized successfully')
      setGenerateModalOpen(false)
    } catch (error) {
      toastError(error?.message || 'Failed to generate invoices')
    } finally {
      setIsGenerating(false)
    }
  }

  const filteredStructures = useMemo(() => {
    return structures.filter(f =>
      (!search || f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.class_name?.toLowerCase().includes(search.toLowerCase()) ||
      f.class_stream?.toLowerCase().includes(search.toLowerCase()))
    )
  }, [structures, search])

  const calculateAnnual = (fee) => {
    const amt = parseFloat(fee.amount) || 0
    if (fee.frequency === 'monthly') return amt * 12
    if (fee.frequency === 'quarterly') return amt * 4
    return amt
  }

  const groupedStructures = useMemo(() => {
    if (classId) {
      const matchedLabel = classes.find((c) => c.value === classId)?.label
        || (filteredStructures[0] ? formatClassGroupTitle(filteredStructures[0]) : 'Selected Class')
      return { [matchedLabel]: filteredStructures }
    }

    return filteredStructures.reduce((acc, curr) => {
      const key = formatClassGroupTitle(curr)
      if (!acc[key]) acc[key] = []
      acc[key].push(curr)
      return acc
    }, {})
  }, [filteredStructures, classId, classes])

  const totalsFooter = useMemo(() => {
    const nonOptional = filteredStructures.filter(s => !s.is_optional)
    const amountSum = nonOptional.reduce((acc, curr) => acc + parseFloat(curr.amount || 0), 0)
    const annualSum = nonOptional.reduce((acc, curr) => acc + calculateAnnual(curr), 0)
    return { count: filteredStructures.length, amountSum, annualSum }
  }, [filteredStructures])

  const sourceSessionOptions = (sessions || [])
    .filter((s) => String(s.id) !== selectedSessionId)
    .map((s) => ({
      value: String(s.id),
      label: `${s.name}${s.is_current ? ' (Current)' : ''}`,
    }))

  return (
    <div className="space-y-5">
      {isSessionLocked && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-center gap-2.5 text-sm text-amber-800 dark:text-amber-300 font-medium">
          <Lock size={16} className="shrink-0" />
          <span>This academic session is locked. Viewing is allowed, but editing fee components is disabled.</span>
        </div>
      )}

      {/* Filter & Actions Card */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <Select
              label="Academic Session"
              value={selectedSessionId}
              onChange={(e) => setSessionId(e.target.value)}
              options={(sessions || []).map(s => ({
                value: String(s.id),
                label: `${s.name}${s.is_current ? ' (Current)' : ''}${s.is_locked ? ' (Locked)' : ''}`
              }))}
              placeholder="Select session"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Target Class"
              placeholder="All Classes"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              options={classes}
            />
          </div>

          <div className="md:col-span-3">
            <Input
              label="Search Fee"
              placeholder="Search by name or class..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={Search}
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <Button
              variant="secondary"
              icon={Download}
              onClick={handleDownload}
              loading={isDownloading}
              disabled={!selectedSessionId || structures.length === 0}
              title={structures.length === 0 ? 'No components to export' : 'Download PDF'}
            >
              PDF
            </Button>

            {readOnly && hasEditPerm && (
              <Button
                icon={SlidersHorizontal}
                onClick={() => navigate(ROUTES.ACCOUNTANT_FEE_STRUCTURE_MANAGE)}
                className="flex-1"
              >
                Manage
              </Button>
            )}

            {allowEdit && (
              <Button
                icon={Plus}
                onClick={() => setAddModal(true)}
                disabled={!selectedSessionId}
                className="flex-1"
              >
                Add Component
              </Button>
            )}
          </div>
        </div>

        {allowEdit && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-border">
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Tip: Double-click any <strong>Amount</strong> or <strong>Remarks</strong> cell to edit inline.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {apiMode === 'accountant' && sourceSessionOptions.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Copy}
                  onClick={() => setCopyModalOpen(true)}
                  disabled={!selectedSessionId}
                >
                  Copy from Session
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => setGenerateModalOpen(true)}
                disabled={!selectedSessionId || structures.length === 0}
              >
                Sync / Generate Invoices
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Structures Tables */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : filteredStructures.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={search ? 'No matching fee components' : 'No fee components yet'}
          description={search ? 'Try clearing your search or class filter.' : 'Add fee components or copy from a previous session.'}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {allowEdit && apiMode === 'accountant' && sourceSessionOptions.length > 0 && (
                <Button variant="secondary" icon={Copy} onClick={() => setCopyModalOpen(true)} disabled={!selectedSessionId}>
                  Copy from Session
                </Button>
              )}
              {allowEdit && (
                <Button icon={Plus} onClick={() => setAddModal(true)} disabled={!selectedSessionId}>
                  Add Component
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="space-y-5">
          {Object.entries(groupedStructures).map(([className, classFees]) => {
            const classAnnualTotal = classFees
              .filter(f => !f.is_optional)
              .reduce((acc, curr) => acc + calculateAnnual(curr), 0)
            return (
              <div
                key={className}
                className="rounded-2xl overflow-hidden border shadow-sm"
                style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
              >
                <div
                  className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
                >
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-brand)' }}>
                    {className} ({classFees.length})
                  </span>
                  <span className="text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                    Mandatory Annual Total:{' '}
                    <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                      {formatCurrency(classAnnualTotal)}
                    </span>
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Fee Name</th>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Amount</th>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Annual Cost</th>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Frequency</th>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Due Day</th>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Type</th>
                        <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Remarks</th>
                        {allowEdit && (
                          <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                      {classFees.map((record) => {
                        const freqCfg = FREQUENCY_BADGE[record.frequency] || { label: record.frequency, variant: 'gray' }
                        const annual = calculateAnnual(record)
                        return (
                          <tr key={record.id} className="hover:bg-surface-raised/60 transition-colors">
                            <td className="px-5 py-3.5 text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                              {record.name}
                            </td>
                            <td className="px-5 py-3.5">
                              <EditableCell
                                value={record.amount}
                                type="number"
                                canEdit={allowEdit}
                                onSave={(newVal) => handleUpdate(record.id, { amount: newVal })}
                                isLoading={isSaving}
                              />
                            </td>
                            <td className="px-5 py-3.5 text-sm font-bold text-amber-600 dark:text-amber-400">
                              {formatCurrency(annual)}
                              {record.frequency === 'one_time' && (
                                <span className="text-[11px] font-normal ml-1" style={{ color: 'var(--color-text-muted)' }}>(once)</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <Badge variant={freqCfg.variant} dot={false}>{freqCfg.label}</Badge>
                            </td>
                            <td className="px-5 py-3.5 text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                              {record.frequency === 'one_time' ? 'One-Time' : ordinal(record.due_day)}
                            </td>
                            <td className="px-5 py-3.5">
                              {record.is_optional
                                ? <Badge variant="amber" dot={false}>Optional</Badge>
                                : <Badge variant="blue" dot={false}>Mandatory</Badge>}
                            </td>
                            <td className="px-5 py-3.5 max-w-[200px]">
                              <EditableCell
                                value={record.remarks || '—'}
                                canEdit={allowEdit}
                                onSave={(newVal) => handleUpdate(record.id, { remarks: newVal === '—' ? null : newVal })}
                                isLoading={isSaving}
                              />
                            </td>
                            {allowEdit && (
                              <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditTarget(record)}
                                    className="p-1.5 rounded-lg text-text-muted hover:text-brand hover:bg-surface-raised transition-colors"
                                    title="Edit component"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(record)}
                                    className="p-1.5 rounded-lg text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                    title="Remove or archive component"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })}

          {/* Totals Summary Panel */}
          <div
            className="rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-6 shadow-sm"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-6">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Total Components
                </span>
                <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>
                  {totalsFooter.count}
                </p>
              </div>
              <div className="w-px h-8" style={{ backgroundColor: 'var(--color-border)' }} />
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Sum of Base Amounts (Mandatory)
                </span>
                <p className="text-lg font-bold mt-0.5" style={{ color: 'var(--color-text-primary)' }}>
                  {formatCurrency(totalsFooter.amountSum)}
                </p>
              </div>
            </div>
            <div className="text-left md:text-right">
              <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-brand)' }}>
                Estimated Annual Dues (Mandatory)
              </span>
              <p className="text-2xl font-bold mt-0.5" style={{ color: 'var(--color-brand)' }}>
                {formatCurrency(totalsFooter.annualSum)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit modal */}
      {allowEdit && (
        <AddFeeComponentModal
          open={addModal || !!editTarget}
          onClose={() => { setAddModal(false); setEditTarget(null) }}
          sessionId={selectedSessionId}
          classId={classId}
          apiMode={apiMode}
          editTarget={editTarget}
          onCreated={(result) => {
            if (editTarget) {
              setStructures(prev => prev.map(s => s.id === result.id ? result : s))
            } else {
              const added = Array.isArray(result) ? result : [result]
              const matching = classId
                ? added.filter(item => String(item.class_id) === String(classId))
                : added
              if (matching.length > 0) {
                setStructures((current) => [...current, ...matching])
              }
            }
            setEditTarget(null)
            setAddModal(false)
          }}
        />
      )}

      {/* Copy from Previous Session Modal */}
      <Modal
        open={copyModalOpen}
        onClose={() => { setCopyModalOpen(false); setCopyFromSessionId(''); setCopyClassId('') }}
        title="Copy Fee Structure from Previous Session"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCopyModalOpen(false)} disabled={isCopying}>
              Cancel
            </Button>
            <Button onClick={handleCopyFromSession} loading={isCopying} disabled={!copyFromSessionId}>
              Copy Components
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Copies active fee components into <strong>{selectedSessionObj?.name || 'selected session'}</strong>. Existing fee names in the target session are skipped safely.
          </p>
          <Select
            label="Source Session"
            required
            placeholder="Select previous session"
            value={copyFromSessionId}
            onChange={(e) => setCopyFromSessionId(e.target.value)}
            options={sourceSessionOptions}
          />
          <Select
            label="Class (Optional — blank for All Classes)"
            placeholder="All Classes"
            value={copyClassId}
            onChange={(e) => setCopyClassId(e.target.value)}
            options={classes}
          />
        </div>
      </Modal>

      {/* Generate / Sync Invoices Modal */}
      <Modal
        open={generateModalOpen}
        onClose={() => setGenerateModalOpen(false)}
        title="Sync / Generate Session Invoices"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setGenerateModalOpen(false)} disabled={isGenerating}>
              Cancel
            </Button>
            <Button onClick={handleGenerateInvoices} loading={isGenerating}>
              Generate Missing Invoices
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
          Checks all active students enrolled in <strong>{selectedSessionObj?.name}</strong> and creates any missing invoices for the active fee structure. Existing invoices are skipped safely (no duplicates).
        </p>
      </Modal>

      {/* Delete / Archive confirm Modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Remove Fee Component?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={isSaving}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={isSaving}>
              Remove / Archive
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
          If students already have invoices for &ldquo;{deleteTarget?.name}&rdquo;, it will be archived so existing invoices and payment records remain intact. Otherwise it will be permanently deleted.
        </p>
      </Modal>
    </div>
  )
}

export default FeeStructurePage
