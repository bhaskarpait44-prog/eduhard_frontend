import { useState, useEffect, useCallback } from 'react'
import { Search, Plus, LogOut, Calendar, Trash2, Users, UserCheck, UserMinus } from 'lucide-react'
import { listVisitors, logVisitor, checkoutVisitor, deleteVisitor, getTodayStats } from '@/api/visitorApi'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import Input from '@/components/ui/Input'
import Badge from '@/components/ui/Badge'
import StatCard from '@/components/ui/StatCard'
import useToast from '@/hooks/useToast'
import { format } from 'date-fns'

const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/

const formatDuration = (checkInTime, checkOutTime) => {
  if (!checkInTime) return '-'
  const start = new Date(checkInTime).getTime()
  const end = checkOutTime ? new Date(checkOutTime).getTime() : Date.now()
  const diffMins = Math.max(0, Math.floor((end - start) / 60000))
  const hours = Math.floor(diffMins / 60)
  const mins = diffMins % 60
  const label = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  return checkOutTime ? label : `${label} (ongoing)`
}

const VisitorLog = () => {
  const [visitors, setVisitors] = useState([])
  const [stats, setStats] = useState({ total_today: 0, checked_out: 0, still_inside: 0, overdue_inside: 0 })
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [status, setStatus] = useState('all') // 'all', 'inside', or 'checked_out'
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkingOutId, setCheckingOutId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [formData, setFormData] = useState({
    visitor_name: '',
    visitor_phone: '',
    purpose: '',
    whom_to_meet: ''
  })

  const { toastSuccess, toastError } = useToast()

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const fetchVisitors = useCallback(async (pageNum = 1) => {
    try {
      setLoading(true)
      const params = {
        search: debouncedSearch || undefined,
        status,
        page: pageNum,
        limit: 50,
      }
      if (status !== 'inside') {
        params.start_date = date
        params.end_date = date
      }

      const [listRes, statsRes] = await Promise.all([
        listVisitors(params),
        getTodayStats({ date }),
      ])
      setVisitors(listRes.data.visitors)
      setPagination(listRes.data.pagination)
      setStats(statsRes.data)
    } catch (err) {
      toastError(err.message || 'Failed to load visitors')
    } finally {
      setLoading(false)
    }
  }, [date, debouncedSearch, status, toastError])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchVisitors(1)
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchVisitors])

  const handleLogVisitor = async (e) => {
    e?.preventDefault?.()
    if (isSubmitting) return

    const visitorName = formData.visitor_name.trim()
    const visitorPhone = formData.visitor_phone.trim()
    const purpose = formData.purpose.trim()
    const whomToMeet = formData.whom_to_meet.trim()

    if (!visitorName) return toastError('Visitor name is required')
    if (visitorPhone && !PHONE_REGEX.test(visitorPhone)) {
      return toastError('Enter a valid phone number (7-20 digits/symbols)')
    }

    try {
      setIsSubmitting(true)
      await logVisitor({
        visitor_name: visitorName,
        visitor_phone: visitorPhone || null,
        purpose: purpose || null,
        whom_to_meet: whomToMeet || null,
      })
      setIsModalOpen(false)
      setFormData({ visitor_name: '', visitor_phone: '', purpose: '', whom_to_meet: '' })
      toastSuccess(`Visitor "${visitorName}" logged successfully`)
      fetchVisitors(1)
    } catch (err) {
      toastError(err.message || 'Failed to log visitor')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCheckout = async (id) => {
    if (checkingOutId === id) return
    try {
      setCheckingOutId(id)
      await checkoutVisitor(id)
      toastSuccess('Visitor checked out')
      fetchVisitors(pagination.page)
    } catch (err) {
      toastError(err.message || 'Failed to check out visitor')
    } finally {
      setCheckingOutId(null)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || isDeleting) return
    try {
      setIsDeleting(true)
      await deleteVisitor(deleteTarget.id)
      toastSuccess('Visitor log entry deleted')
      setDeleteTarget(null)
      fetchVisitors(pagination.page)
    } catch (err) {
      toastError(err.message || 'Failed to delete visitor entry')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Visitor Log
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Track and manage school visitors.
          </p>
        </div>
        <Button variant="brand" icon={Plus} onClick={() => setIsModalOpen(true)}>
          Log New Visitor
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Visitors on Date"
          value={stats.total_today}
          icon={Users}
          color="var(--color-brand)"
        />
        <StatCard
          label="Still Inside"
          value={stats.still_inside}
          icon={UserCheck}
          color="#10b981"
          sub={stats.overdue_inside > 0 ? `${stats.overdue_inside} un-checked-out from earlier days` : undefined}
        />
        <StatCard
          label="Checked Out"
          value={stats.checked_out}
          icon={UserMinus}
          color="#64748b"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl" 
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2" size={16} style={{ color: 'var(--color-text-muted)' }} />
          <input
            type="text"
            placeholder="Search by name, phone, purpose, or whom to meet..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm outline-none transition-all"
            style={{ 
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-primary)'
            }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <select
            className="pl-4 pr-10 py-2 rounded-xl text-sm outline-none transition-all appearance-none cursor-pointer"
            style={{ 
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-primary)'
            }}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All Visitors</option>
            <option value="inside">Currently Inside (All Dates)</option>
            <option value="checked_out">Checked Out</option>
          </select>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2" size={16} style={{ color: 'var(--color-text-muted)' }} />
            <input
              type="date"
              disabled={status === 'inside'}
              title={status === 'inside' ? 'Shows all un-checked-out visitors across dates' : 'Filter by date'}
              className="pl-10 pr-4 py-2 rounded-xl text-sm outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ 
                backgroundColor: 'var(--color-surface-raised)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text-primary)'
              }}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Visitors Content */}
      <div className="space-y-4">
        {/* Mobile View: Cards */}
        <div className="grid grid-cols-1 gap-4 sm:hidden">
          {visitors.length > 0 ? (
            visitors.map((v) => (
              <div 
                key={v.id} 
                className="p-4 rounded-2xl border border-border bg-surface shadow-sm flex flex-col gap-3"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-text-primary">{v.visitor_name}</h3>
                    <p className="text-xs text-text-muted">{v.visitor_phone || 'No phone'}</p>
                  </div>
                  <Badge variant={v.check_out_time ? 'neutral' : 'success'}>
                    {v.check_out_time ? 'Checked Out' : 'Inside'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 py-2 border-y border-border/50">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-text-muted font-bold block mb-1">Purpose</span>
                    <span className="text-xs text-text-secondary font-medium">{v.purpose || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-text-muted font-bold block mb-1">To Meet</span>
                    <span className="text-xs text-text-secondary font-medium">{v.whom_to_meet || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-text-muted font-bold block mb-1">Check-in</span>
                    <span className="text-xs text-text-secondary">
                      {v.check_in_time
                        ? format(new Date(v.check_in_time), status === 'inside' ? 'dd MMM, hh:mm a' : 'hh:mm a')
                        : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-text-muted font-bold block mb-1">Check-out / Duration</span>
                    <span className="text-xs text-text-secondary">
                      {v.check_out_time ? format(new Date(v.check_out_time), 'hh:mm a') : '-'}
                      {' · '}
                      {formatDuration(v.check_in_time, v.check_out_time)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  {!v.check_out_time && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      icon={LogOut} 
                      loading={checkingOutId === v.id}
                      onClick={() => handleCheckout(v.id)}
                      className="flex-1 text-red-500 hover:text-red-600 hover:bg-red-50"
                    >
                      Check Out
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    onClick={() => setDeleteTarget(v)}
                    className="text-text-muted hover:text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center border border-dashed border-border rounded-2xl bg-surface">
              <p className="text-sm text-text-muted">
                {loading ? 'Loading visitors...' : status === 'inside' ? 'No visitors currently inside.' : 'No visitors found for the selected date.'}
              </p>
            </div>
          )}
        </div>

        {/* Desktop View: Table */}
        <div className="hidden sm:block rounded-2xl border border-border bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b bg-surface-raised border-border">
                  <th className="px-6 py-4 font-semibold text-text-primary">Visitor</th>
                  <th className="px-6 py-4 font-semibold text-text-primary">Purpose</th>
                  <th className="px-6 py-4 font-semibold text-text-primary">To Meet</th>
                  <th className="px-6 py-4 font-semibold text-text-primary">Check-in</th>
                  <th className="px-6 py-4 font-semibold text-text-primary">Check-out</th>
                  <th className="px-6 py-4 font-semibold text-text-primary">Duration</th>
                  <th className="px-6 py-4 font-semibold text-center text-text-primary">Status</th>
                  <th className="px-6 py-4 font-semibold text-right text-text-primary">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visitors.length > 0 ? (
                  visitors.map((v) => (
                    <tr key={v.id} className="hover:bg-black/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-text-primary">{v.visitor_name}</div>
                        <div className="text-xs text-text-muted">{v.visitor_phone || 'No phone'}</div>
                      </td>
                      <td className="px-6 py-4 text-text-secondary">{v.purpose || '-'}</td>
                      <td className="px-6 py-4 text-text-secondary">{v.whom_to_meet || '-'}</td>
                      <td className="px-6 py-4 text-text-secondary">
                        {v.check_in_time
                          ? format(new Date(v.check_in_time), status === 'inside' ? 'dd MMM, hh:mm a' : 'hh:mm a')
                          : '-'}
                      </td>
                      <td className="px-6 py-4 text-text-secondary">
                        {v.check_out_time ? format(new Date(v.check_out_time), 'hh:mm a') : '-'}
                      </td>
                      <td className="px-6 py-4 text-text-secondary">
                        {formatDuration(v.check_in_time, v.check_out_time)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Badge variant={v.check_out_time ? 'neutral' : 'success'}>
                          {v.check_out_time ? 'Checked Out' : 'Inside'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {!v.check_out_time && (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              icon={LogOut} 
                              loading={checkingOutId === v.id}
                              onClick={() => handleCheckout(v.id)}
                              className="text-red-500 hover:text-red-600 hover:bg-red-50"
                            >
                              Check Out
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Trash2}
                            onClick={() => setDeleteTarget(v)}
                            className="text-text-muted hover:text-red-600 hover:bg-red-50"
                            aria-label={`Delete ${v.visitor_name}`}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" className="px-6 py-12 text-center text-text-muted">
                      {loading ? 'Loading visitors...' : 'No visitors found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination (Mobile + Desktop) */}
        {pagination.pages > 1 && (
          <div className="px-6 py-4 rounded-2xl border border-border flex items-center justify-between bg-surface">
            <p className="text-xs text-text-muted">
              Showing {visitors.length} of {pagination.total} visitors (Page {pagination.page} of {pagination.pages})
            </p>
            <div className="flex gap-2">
              <Button 
                size="sm" 
                variant="ghost" 
                disabled={pagination.page <= 1 || loading}
                onClick={() => fetchVisitors(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button 
                size="sm" 
                variant="ghost" 
                disabled={pagination.page >= pagination.pages || loading}
                onClick={() => fetchVisitors(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={isDeleting}
        title="Delete Visitor Entry?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.visitor_name}" from the visitor log? This action cannot be undone.`
            : 'Remove this visitor entry?'
        }
        confirmLabel="Delete"
      />


      {/* Log Visitor Modal */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Log New Visitor"
        footer={(
          <div className="flex gap-2 justify-end w-full">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="brand" onClick={handleLogVisitor} loading={isSubmitting}>Log Visitor</Button>
          </div>
        )}
      >
        <form onSubmit={handleLogVisitor} className="space-y-4">
          <Input 
            label="Visitor Name*" 
            placeholder="Full Name"
            value={formData.visitor_name}
            onChange={(e) => setFormData({...formData, visitor_name: e.target.value})}
            required
          />
          <Input 
            label="Phone Number" 
            placeholder="Mobile number"
            value={formData.visitor_phone}
            onChange={(e) => setFormData({...formData, visitor_phone: e.target.value})}
          />
          <Input 
            label="Purpose of Visit" 
            placeholder="e.g. Admission inquiry"
            value={formData.purpose}
            onChange={(e) => setFormData({...formData, purpose: e.target.value})}
          />
          <Input 
            label="Whom to Meet" 
            placeholder="e.g. Principal / Accountant"
            value={formData.whom_to_meet}
            onChange={(e) => setFormData({...formData, whom_to_meet: e.target.value})}
          />
        </form>
      </Modal>
    </div>
  )
}

export default VisitorLog
