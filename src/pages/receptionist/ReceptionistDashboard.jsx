import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Users, UserCheck, UserMinus, Plus, Bell, ArrowRight, LogOut } from 'lucide-react'
import { getTodayStats, listVisitors, logVisitor, checkoutVisitor } from '@/api/visitorApi'
import { getReceptionistNotices } from '@/api/noticesApi'
import StatCard from '@/components/ui/StatCard'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import Input from '@/components/ui/Input'
import Badge from '@/components/ui/Badge'
import { cn } from '@/utils/helpers'
import useToast from '@/hooks/useToast'
import usePermissions from '@/hooks/usePermissions'
import { ROUTES } from '@/constants/app'
import { format } from 'date-fns'

const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/

const DAILY_CHECKLIST_ITEMS = [
  { key: 'checkout_eod', label: 'Verify all guests have checked out before EOD' },
  { key: 'check_notices', label: 'Check new school-wide notices' },
  { key: 'front_desk', label: 'Keep front desk area clean & organized' },
]

const getChecklistStorageKey = () => `receptionist_checklist_${format(new Date(), 'yyyy-MM-dd')}`

const loadInitialChecklist = () => {
  try {
    const saved = localStorage.getItem(getChecklistStorageKey())
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

const ReceptionistDashboard = () => {
  const [stats, setStats] = useState({ total_today: 0, checked_out: 0, still_inside: 0, overdue_inside: 0 })
  const [recentVisitors, setRecentVisitors] = useState([])
  const [unreadNotices, setUnreadNotices] = useState(0)
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [checkingOutId, setCheckingOutId] = useState(null)
  const [checklist, setChecklist] = useState(loadInitialChecklist)
  const [formData, setFormData] = useState({
    visitor_name: '',
    visitor_phone: '',
    purpose: '',
    whom_to_meet: ''
  })

  const { toastSuccess, toastError } = useToast()
  const { can } = usePermissions()
  const canViewStudents = can('students.view')
  const canViewNotices = can('notices.view')

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const today = format(new Date(), 'yyyy-MM-dd')
      const [statsRes, visitorsRes, noticesRes] = await Promise.all([
        getTodayStats({ date: today }),
        listVisitors({ start_date: today, end_date: today, limit: 5 }),
        canViewNotices ? getReceptionistNotices() : Promise.resolve({ data: { unread_count: 0 } }),
      ])
      setStats(statsRes.data)
      setRecentVisitors(visitorsRes.data.visitors.slice(0, 5))
      setUnreadNotices(noticesRes?.data?.unread_count || 0)
    } catch (err) {
      console.error('Error fetching dashboard data:', err)
      toastError(err.message || 'Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }, [canViewNotices, toastError])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchData])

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
      fetchData()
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
      fetchData()
    } catch (err) {
      toastError(err.message || 'Failed to check out visitor')
    } finally {
      setCheckingOutId(null)
    }
  }

  const handleToggleChecklist = (key) => {
    setChecklist((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      try {
        localStorage.setItem(getChecklistStorageKey(), JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      return next
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Receptionist Dashboard
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Welcome back! Here's what's happening today.
          </p>
        </div>
        <Button 
          variant="brand" 
          icon={Plus} 
          onClick={() => setIsModalOpen(true)}
        >
          Log New Visitor
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Visitors"
          value={stats.total_today}
          icon={Users}
          color="var(--color-brand)"
        />
        <StatCard
          label="Still Inside"
          value={stats.still_inside}
          icon={UserCheck}
          color="#10b981" // Green
          sub={stats.overdue_inside > 0 ? `+${stats.overdue_inside} un-checked-out earlier` : undefined}
        />
        <StatCard
          label="Checked Out"
          value={stats.checked_out}
          icon={UserMinus}
          color="#64748b" // Slate
        />
        {canViewNotices && (
          <Link to={ROUTES.RECEPTIONIST_NOTICES} className="block group">
            <StatCard
              label="Unread Notices"
              value={unreadNotices}
              icon={Bell}
              color={unreadNotices > 0 ? '#3b82f6' : '#64748b'}
              className={cn(
                "group-hover:translate-y-[-2px] transition-all cursor-pointer",
                unreadNotices > 0 && "ring-2 ring-blue-500/20 shadow-lg shadow-blue-500/10"
              )}
              sub={unreadNotices > 0 ? "New updates available" : "No new updates"}
            />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Visitors Table */}
        <div className="lg:col-span-2 rounded-2xl p-5" 
          style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold" style={{ color: 'var(--color-text-primary)' }}>Recent Visitors</h3>
            <Link to={ROUTES.RECEPTIONIST_VISITORS} className="text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--color-brand)' }}>
              View All <ArrowRight size={14} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b" style={{ borderColor: 'var(--color-border)' }}>
                  <th className="pb-3 font-semibold" style={{ color: 'var(--color-text-muted)' }}>Visitor</th>
                  <th className="pb-3 font-semibold" style={{ color: 'var(--color-text-muted)' }}>Purpose</th>
                  <th className="pb-3 font-semibold" style={{ color: 'var(--color-text-muted)' }}>To Meet</th>
                  <th className="pb-3 font-semibold text-center" style={{ color: 'var(--color-text-muted)' }}>Status</th>
                  <th className="pb-3 font-semibold text-right" style={{ color: 'var(--color-text-muted)' }}>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {recentVisitors.length > 0 ? (
                  recentVisitors.map((v) => (
                    <tr key={v.id} className="group">
                      <td className="py-4">
                        <div className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{v.visitor_name}</div>
                        <div className="text-[10px]" style={{ color: 'var(--color-text-muted)' }}>{v.visitor_phone || 'No phone'}</div>
                      </td>
                      <td className="py-4" style={{ color: 'var(--color-text-secondary)' }}>{v.purpose || '-'}</td>
                      <td className="py-4" style={{ color: 'var(--color-text-secondary)' }}>{v.whom_to_meet || '-'}</td>
                      <td className="py-4 text-center">
                        <Badge variant={v.check_out_time ? 'neutral' : 'success'}>
                          {v.check_out_time ? 'Left' : 'Inside'}
                        </Badge>
                      </td>
                      <td className="py-4 text-right">
                        {!v.check_out_time ? (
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
                        ) : (
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="py-8 text-center" style={{ color: 'var(--color-text-muted)' }}>
                      {loading ? 'Loading recent visitors...' : 'No visitors logged today yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Links / Tips */}
        <div className="space-y-4">
           {canViewStudents && (
             <div className="rounded-2xl p-5" style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
               <h3 className="font-bold mb-3" style={{ color: 'var(--color-text-primary)' }}>Quick Student Lookup</h3>
               <p className="text-xs mb-4" style={{ color: 'var(--color-text-muted)' }}>
                 Need to find a student or their parent's contact?
               </p>
               <Link to={ROUTES.RECEPTIONIST_STUDENTS}>
                 <Button variant="ghost" className="w-full justify-start gap-2" icon={ArrowRight}>
                   Search Students
                 </Button>
               </Link>
             </div>
           )}

           <div className="rounded-2xl p-5" style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
             <h3 className="font-bold mb-3" style={{ color: 'var(--color-text-primary)' }}>Daily Checklist</h3>
             <ul className="text-xs space-y-2" style={{ color: 'var(--color-text-secondary)' }}>
               {DAILY_CHECKLIST_ITEMS.map((item) => {
                 const checked = Boolean(checklist[item.key])
                 return (
                   <li key={item.key}>
                     <label className="flex items-start gap-2 cursor-pointer select-none">
                       <input
                         type="checkbox"
                         checked={checked}
                         onChange={() => handleToggleChecklist(item.key)}
                         className="mt-0.5 accent-sky-600 cursor-pointer"
                       />
                       <span className={checked ? 'line-through opacity-60' : ''}>{item.label}</span>
                     </label>
                   </li>
                 )
               })}
             </ul>
           </div>
        </div>
      </div>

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

export default ReceptionistDashboard
