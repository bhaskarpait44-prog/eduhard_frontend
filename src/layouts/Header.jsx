// src/components/layout/Header.jsx
import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Menu, Sun, Moon, Bell, LogOut,
  ChevronDown, User, Settings, X, RefreshCcw
} from 'lucide-react'
import useUiStore from '@/store/uiStore'
import useAuthStore from '@/store/authStore'
import useSessionStore from '@/store/sessionStore'
import useToast from '@/hooks/useToast'
import { ROUTES, ROLES } from '@/constants/app'
import { hasPermission } from '@/utils/permissions'
import { cn, getInitials } from '@/utils/helpers'
import * as adminTeacherControlApi from '@/api/adminTeacherControlApi'
import * as teacherApi from '@/api/teacherApi'
import * as studentApi from '@/api/studentApi'
import * as accountantApi from '@/api/accountantApi'
import * as noticesApi from '@/api/noticesApi'
import Breadcrumb from './Breadcrumb'

const Header = ({ onMenuClick }) => {
  const { theme, toggleTheme }   = useUiStore()
  const { user, logout }         = useAuthStore()
  const { currentSession }       = useSessionStore()
  const { toastSuccess, toastError }   = useToast()
  const navigate                 = useNavigate()

  const [userMenuOpen,  setUserMenuOpen]  = useState(false)
  const [notifOpen,     setNotifOpen]     = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notifLoading,  setNotifLoading]  = useState(false)
  const [dismissedUpiCount, setDismissedUpiCount] = useState(() => {
    const val = sessionStorage.getItem('dismissed_upi_count')
    return val !== null ? Number(val) : null
  })
  const [dismissedUpiRequestIds, setDismissedUpiRequestIds] = useState(() => {
    try {
      const val = localStorage.getItem('dismissed_upi_request_ids:v1')
      return val ? JSON.parse(val) : []
    } catch {
      return []
    }
  })


  const dismissUpiRequest = (id) => {
    setDismissedUpiRequestIds(prev => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      localStorage.setItem('dismissed_upi_request_ids:v1', JSON.stringify(next))
      return next
    })
  }

  const userMenuRef = useRef(null)
  const notifRef    = useRef(null)

  const isDark         = theme === 'dark'
  const initials       = getInitials(user?.name)
  const isAdminUser      = user?.role === ROLES.ADMIN
  const isTeacherUser    = user?.role === ROLES.TEACHER
  const isAccountantUser = user?.role === ROLES.ACCOUNTANT
  const isReceptionistUser = user?.role === ROLES.RECEPTIONIST
  const canViewReceptionistNotices = hasPermission(user, 'notices.view')
  const isStudentUser    = user?.role === ROLES.STUDENT
  const isLibrarianUser  = user?.role === ROLES.LIBRARIAN
  const unreadCount      = notifications.reduce((sum, item) => sum + Number(item.count || 0), 0)

  const profileRoute    = user?.role === 'teacher'
    ? ROUTES.TEACHER_PROFILE
    : user?.role === ROLES.ACCOUNTANT
      ? ROUTES.ACCOUNTANT_PROFILE
      : user?.role === ROLES.RECEPTIONIST
        ? ROUTES.RECEPTIONIST_PROFILE
        : user?.role === ROLES.LIBRARIAN
          ? '/library/profile'
          : user?.role === ROLES.STAFF
            ? ROUTES.STAFF_PROFILE
            : ROUTES.SETTINGS
  const secondaryRoute  = ROUTES.SETTINGS
  const secondaryLabel  = 'Settings'

  /* ── Close dropdowns on outside click ── */
  useEffect(() => {
    const handler = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false)
      if (notifRef.current    && !notifRef.current.contains(e.target))    setNotifOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  /* ── Notification polling ── */
  useEffect(() => {
    if (!isAdminUser && !isStudentUser && !isTeacherUser && !isAccountantUser && !isReceptionistUser && !isLibrarianUser) {
      setNotifications([])
      setNotifLoading(false)
      return undefined
    }

    let active = true
    const loadNotifications = async () => {
      setNotifLoading(true)
      try {
        if (!active) return

        if (isAdminUser) {
          const res    = await adminTeacherControlApi.getTeacherControlOverview()
          if (!active) return
          const counts = res?.data?.counts || {}

          let totalUpiPending = 0
          try {
            const upiRes = await accountantApi.getUpiRequests({ status: 'pending', limit: 1 })
            totalUpiPending = upiRes?.data?.pagination?.total || 0
          } catch (e) {
            console.error('Failed to load pending UPI requests for admin header', e)
          }



          const nextItems = [
            {
              id          : 'pending_leaves',
              title       : 'Teacher leave applications',
              description : 'New leave requests are waiting in Workflow Controls.',
              count       : Number(counts.pending_leaves || 0),
              route       : ROUTES.ADMIN_TEACHER_CONTROL,
            },
            {
              id          : 'pending_corrections',
              title       : 'Profile correction requests',
              description : 'Teacher profile updates are waiting for admin review.',
              count       : Number(counts.pending_corrections || 0),
              route       : ROUTES.ADMIN_TEACHER_CONTROL,
            },
            totalUpiPending > 0 && dismissedUpiCount !== totalUpiPending && {
              id          : 'pending_upi_requests',
              title       : 'Pending UPI Payments',
              description : `${totalUpiPending} UPI payment requests are waiting for verification.`,
              count       : Number(totalUpiPending),
              route       : ROUTES.FEE_UPI_CONFIRMATIONS,
            },
          ].filter(Boolean).filter(item => item.count > 0)
          setNotifications(nextItems)
          return
        }

        if (isTeacherUser) {
          let homework = [];
          let notices = [];
          
          try {
            const res = await teacherApi.getTeacherHomework();
            homework = Array.isArray(res?.data?.homework) ? res.data.homework : [];
          } catch (e) { console.error('Failed to load teacher homework for header', e); }

          try {
            const res = await teacherApi.getTeacherNotices();
            notices = Array.isArray(res?.data?.notices) ? res.data.notices : [];

            const unreadLeaveNotices = notices.filter(
              (item) => !item.is_read && (item.title === 'Leave Approved' || item.title === 'Leave Rejected')
            );
            for (const leaveNotice of unreadLeaveNotices) {
              if (leaveNotice.title === 'Leave Approved') {
                toastSuccess(leaveNotice.body);
              } else {
                toastError(leaveNotice.body);
              }
              try {
                await teacherApi.markTeacherNoticeRead(leaveNotice.id, leaveNotice.source || 'unified');
                leaveNotice.is_read = true;
              } catch (err) {
                console.error('Failed to auto-mark leave notice as read', err);
              }
            }
          } catch (e) { console.error('Failed to load teacher notices for header', e); }

          if (!active) return
          
          const noticeItems = notices
            .filter(item => !item?.is_read)
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
            .slice(0, 5)
            .map(item => ({
              id          : `teacher-notice-${item.id}`,
              title       : item.title || 'New notice',
              description : [item.priority, item.posted_by_name].filter(Boolean).join(' | ') || 'A notice is waiting in your notice board.',
              count       : 1,
              route       : (item.title?.startsWith('New Event:') || item.title?.includes('New Event:')) ? ROUTES.TEACHER_ACADEMIC_CALENDAR : ROUTES.TEACHER_NOTICES,
              source      : item.source || 'unified',
            }))
          const homeworkItems = homework
            .filter(item => Number(item?.pending_count || 0) > 0 || item?.workflow_status === 'overdue')
            .sort((a, b) => new Date(b.created_at || b.due_date || 0) - new Date(a.created_at || a.due_date || 0))
            .slice(0, 5)
            .map(item => ({
              id          : `teacher-homework-${item.id}`,
              title       : item.title || 'Homework update',
              description : buildTeacherHomeworkDescription(item),
              count       : Math.max(Number(item.pending_count || 0), item?.workflow_status === 'overdue' ? 1 : 0),
              route       : ROUTES.TEACHER_HOMEWORK,
            }))
          setNotifications([...noticeItems, ...homeworkItems].slice(0, 8))
          return
        }

        if (isAccountantUser) {
          let notices = [];
          try {
            const res = await accountantApi.getAccountantPortalNotices();
            notices = Array.isArray(res?.data?.notices) ? res.data.notices : [];
          } catch (e) { console.error('Failed to load accountant notices for header', e); }

          if (!active) return

          const noticeItems = notices
            .filter(item => !item?.is_read)
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
            .slice(0, 5)
            .map(item => ({
              id          : `accountant-notice-${item.id}`,
              title       : item.title || 'New notice',
              description : [item.priority, item.posted_by_name].filter(Boolean).join(' | ') || 'A notice is waiting in your notice board.',
              count       : 1,
              route       : (item.title?.startsWith('New Event:') || item.title?.includes('New Event:')) ? ROUTES.ACADEMIC_CALENDAR : ROUTES.ACCOUNTANT_NOTICES,
              source      : item.source || 'unified',
            }))

          let totalUpiPending = 0
          try {
            const upiRes = await accountantApi.getUpiRequests({ status: 'pending', limit: 1 })
            totalUpiPending = upiRes?.data?.pagination?.total || 0
          } catch (e) {
            console.error('Failed to load pending UPI requests for accountant header', e)
          }

          const upiItem = totalUpiPending > 0 && dismissedUpiCount !== totalUpiPending ? [
            {
              id          : 'pending_upi_requests',
              title       : 'Pending UPI Payments',
              description : `${totalUpiPending} UPI payment requests are waiting for verification.`,
              count       : Number(totalUpiPending),
              route       : ROUTES.ACCOUNTANT_UPI_CONFIRMATIONS,
            }
          ] : []

          setNotifications([...noticeItems, ...upiItem].slice(0, 8))
          return
        }

        if (isReceptionistUser) {
          let notices = [];
          if (canViewReceptionistNotices) {
            try {
              const res = await noticesApi.getReceptionistNotices();
              notices = Array.isArray(res?.data?.notices) ? res.data.notices : [];
            } catch (e) { console.error('Failed to load receptionist notices for header', e); }
          }

          if (!active) return

          const noticeItems = notices
            .filter(item => !item?.is_read)
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
            .slice(0, 5)
            .map(item => ({
              id          : `receptionist-notice-${item.source || 'unified'}-${item.id}`,
              title       : item.title || 'New notice',
              description : [item.priority, item.posted_by_name].filter(Boolean).join(' | ') || 'A notice is waiting in your notice board.',
              count       : 1,
              route       : (item.title?.startsWith('New Event:') || item.title?.includes('New Event:')) ? ROUTES.RECEPTIONIST_ACADEMIC_CALENDAR : ROUTES.RECEPTIONIST_NOTICES,
              source      : item.source || 'unified',
            }))

          setNotifications([...noticeItems].slice(0, 8))
          return
        }

        if (isLibrarianUser) {
          let notices = []
          try {
            const res = await noticesApi.getLibrarianNotices()
            notices = Array.isArray(res?.data?.notices) ? res.data.notices : []
          } catch (e) { console.error('Failed to load librarian notices for header', e) }

          if (!active) return

          const noticeItems = notices
            .filter(item => !item?.is_read)
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
            .slice(0, 5)
            .map(item => ({
              id          : `librarian-notice-${item.id}`,
              title       : item.title || 'New notice',
              description : [item.priority, item.posted_by_name].filter(Boolean).join(' | ') || 'A notice is waiting in your notice board.',
              count       : 1,
              route       : (item.title?.startsWith('New Event:') || item.title?.includes('New Event:')) ? ROUTES.ACADEMIC_CALENDAR : ROUTES.LIBRARY_NOTICES,
              source      : item.source || 'unified',
            }))
          setNotifications(noticeItems.slice(0, 8))
          return
        }

        // Student User
        let homework = [];
        let notices = [];
        let upiRequests = [];

        try {
          const res = await studentApi.getStudentHomework();
          homework = Array.isArray(res?.data?.homework) ? res.data.homework : [];
        } catch (e) { console.error('Failed to load student homework for header', e); }

        try {
          const res = await studentApi.getStudentNotices();
          notices = Array.isArray(res?.data?.notices) ? res.data.notices : [];
        } catch (e) { console.error('Failed to load student notices for header', e); }

        try {
          const res = await studentApi.getStudentUpiPaymentRequests();
          upiRequests = Array.isArray(res?.data?.requests) ? res.data.requests : [];
        } catch (e) { console.error('Failed to load student UPI requests for header', e); }

        if (!active) return
        
        const noticeItems = notices
          .filter(item => !item?.is_read)
          .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
          .slice(0, 5)
          .map(item => ({
            id          : `student-notice-${item.id}`,
            title       : item.title || 'New notice',
            description : [item.priority, item.posted_by_name].filter(Boolean).join(' | ') || 'A notice is waiting in your notice board.',
            count       : 1,
            route       : (item.title?.startsWith('New Event:') || item.title?.includes('New Event:')) ? ROUTES.STUDENT_CALENDAR : ROUTES.STUDENT_NOTICES,
            source      : item.source || 'unified',
          }))

        const upiItems = upiRequests
          .filter(req => (req.status === 'confirmed' || req.status === 'rejected') && !dismissedUpiRequestIds.includes(req.id))
          .map(req => ({
            id          : `student-upi-request-${req.id}-${req.status}`,
            title       : req.status === 'confirmed' ? 'Payment Confirmed' : 'Payment Rejected',
            description : req.status === 'confirmed'
              ? `Your payment of Rs.${req.amount} for ${req.fee_name} has been confirmed.`
              : `Your payment of Rs.${req.amount} for ${req.fee_name} was rejected. Reason: ${req.rejected_reason || 'Unknown'}`,
            count       : 1,
            route       : ROUTES.STUDENT_FEES,
          }))

        const homeworkItems = homework
          .filter(item => item?.submission_status !== 'submitted')
          .sort((a, b) => new Date(b.created_at || b.due_date || 0) - new Date(a.created_at || a.due_date || 0))
          .slice(0, 5)
          .map(item => ({
            id          : `student-homework-${item.id}`,
            title       : item.title || 'New homework',
            description : buildStudentHomeworkDescription(item),
            count       : 1,
            route       : ROUTES.STUDENT_HOMEWORK,
          }))
        setNotifications([...noticeItems, ...upiItems, ...homeworkItems].slice(0, 8))
      } catch (err) {
        console.error('Error in header notification loading', err)
        if (active) setNotifications([])
      } finally {
        if (active) setNotifLoading(false)
      }
    }

    loadNotifications()
    const timer = window.setInterval(loadNotifications, 30_000)
    return () => { active = false; window.clearInterval(timer) }
  }, [isAdminUser, isStudentUser, isTeacherUser, isAccountantUser, isReceptionistUser, isLibrarianUser, canViewReceptionistNotices, dismissedUpiCount, dismissedUpiRequestIds])

  const handleNotificationClick = async (item) => {
    setNotifOpen(false)
    


    if (item.id.includes('pending_upi_requests')) {
      const pendingCount = Number(item.id.split('-').pop())
      sessionStorage.setItem('dismissed_upi_count', String(pendingCount))
      setDismissedUpiCount(pendingCount)
    }

    if (item.id.includes('student-upi-request')) {
      const requestId = Number(item.id.split('-')[3])
      dismissUpiRequest(requestId)
    }

    if (item.id.includes('notice')) {
      const id = item.id.split('-').pop()
      try {
        if (isTeacherUser)           await teacherApi.markTeacherNoticeRead(id, item.source)
        else if (isStudentUser)      await studentApi.markStudentNoticeRead(id, item.source)
        else if (isAccountantUser)   await noticesApi.markAccountantNoticeRead(id, item.source)
        else if (isReceptionistUser) await noticesApi.markReceptionistNoticeRead(id, item.source)
        else if (isLibrarianUser)    await noticesApi.markLibrarianNoticeRead(id, item.source)
      } catch (err) {
        console.error('Failed to mark notice as read on click', err)
      }
    }
    
    setNotifications(prev => prev.filter(n => n.id !== item.id))
    navigate(item.route)
  }

  const handleLogout = () => { logout(); toastSuccess('Signed out successfully'); navigate(ROUTES.LOGIN) }

  const handleClearNotifications = async () => {
    if (!notifications.length) return
    const noticeItems = notifications.filter(n => n.id.includes('notice'))
    const upiItem = notifications.find(n => n.id.includes('pending_upi_requests'))
    const studentUpiItems = notifications.filter(n => n.id.includes('student-upi-request'))

    if (upiItem) {
      const pendingCount = Number(upiItem.id.split('-').pop())
      sessionStorage.setItem('dismissed_upi_count', String(pendingCount))
      setDismissedUpiCount(pendingCount)
    }

    if (studentUpiItems.length > 0) {
      studentUpiItems.forEach(item => {
        const requestId = Number(item.id.split('-')[3])
        dismissUpiRequest(requestId)
      })
    }

    try {
      setNotifLoading(true)
      if (noticeItems.length > 0) {
        await Promise.all(noticeItems.map(item => {
          const id = item.id.split('-').pop()
          if (isTeacherUser)       return teacherApi.markTeacherNoticeRead(id, item.source)
          if (isStudentUser)       return studentApi.markStudentNoticeRead(id, item.source)
          if (isAccountantUser)    return noticesApi.markAccountantNoticeRead(id, item.source)
          if (isReceptionistUser)  return noticesApi.markReceptionistNoticeRead(id, item.source)
          if (isLibrarianUser)     return noticesApi.markLibrarianNoticeRead(id, item.source)
          return Promise.resolve()
        }))
      }
      setNotifications([])
    } catch (err) { console.error('Failed to clear notifications', err) }
    finally { setNotifLoading(false) }
  }

  return (
    <header
      className="flex h-full w-full items-center"
      style={{
        backgroundColor : 'var(--color-surface)',
        borderBottom    : '1px solid var(--color-border)',
      }}
    >
      <div className="flex h-full w-full items-center gap-3 px-3 sm:px-5">

        {/* ── Hamburger (mobile) ── */}
        <button
          onClick={onMenuClick}
          className="lg:hidden flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl shrink-0 transition-all duration-150"
          style={{ color: 'var(--color-text-secondary)' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'; e.currentTarget.style.color = 'var(--color-text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)' }}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        {/* ── Breadcrumb ── */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <Breadcrumb />
        </div>

        {/* ── Right actions ── */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">

          {/* Session badge */}
          {currentSession && (
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium"
              style={{
                backgroundColor : 'var(--color-surface-raised)',
                color           : 'var(--color-text-secondary)',
                border          : '1px solid var(--color-border)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#22c55e' }} />
              {currentSession.name}
            </div>
          )}

          {/* Theme toggle */}
          <IconBtn onClick={toggleTheme} title={isDark ? 'Light mode' : 'Dark mode'} aria-label="Toggle theme">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </IconBtn>

          {/* Notification bell */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl transition-all duration-150"
              style={{ color: 'var(--color-text-secondary)' }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'; e.currentTarget.style.color = 'var(--color-text-primary)' }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)' }}
              aria-label="Notifications"
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span
                  className="absolute right-1.5 top-1.5 min-w-[16px] h-[16px] rounded-full text-[9px] font-bold flex items-center justify-center shadow-sm"
                  style={{
                    backgroundColor : '#ef4444',
                    color           : '#fff',
                    border          : '1.5px solid var(--color-surface)',
                    transform       : 'translate(25%, -25%)'
                  }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>


            {/* Notification dropdown */}
            {notifOpen && (
              <Dropdown className="fixed top-[calc(var(--header-height)+8px)] left-4 right-4 sm:absolute sm:top-full sm:mt-2 sm:left-auto sm:right-0 sm:w-80">
                <div
                  className="flex items-center justify-between px-4 py-3"
                  style={{ borderBottom: '1px solid var(--color-border)' }}
                >
                  <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    Notifications
                  </p>
                  <div className="flex items-center gap-3">
                    {notifications.length > 0 && (
                      <button 
                        onClick={handleClearNotifications}
                        className="text-[10px] font-black uppercase tracking-wider text-brand hover:opacity-80 transition-opacity"
                      >
                        Clear All
                      </button>
                    )}
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="p-1 rounded-lg transition-colors"
                      style={{ color: 'var(--color-text-muted)' }}
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)' }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent' }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                {notifLoading ? (
                  <div className="p-8 text-center">
                    <div
                      className="w-6 h-6 rounded-full border-2 border-t-transparent mx-auto animate-spin"
                      style={{ borderColor: 'var(--color-border)', borderTopColor: 'transparent' }}
                    />
                    <p className="text-xs mt-3" style={{ color: 'var(--color-text-muted)' }}>
                      Loading…
                    </p>
                  </div>
                ) : notifications.length > 0 ? (
                  <div className="max-h-[60vh] sm:max-h-80 overflow-y-auto p-2">
                    {notifications.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNotificationClick(item)}
                        className="w-full rounded-xl px-3 py-3 text-left transition-all duration-150 group"
                        style={{ color: 'var(--color-text-primary)' }}
                        onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'}
                        onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate leading-tight">{item.title}</p>
                            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                              {item.description}
                            </p>
                          </div>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 mt-0.5"
                            style={{ backgroundColor: '#fef3c7', color: '#b45309' }}
                          >
                            {item.count}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center">
                    <Bell
                      size={22}
                      className="mx-auto mb-2"
                      style={{ color: 'var(--color-text-muted)', opacity: 0.3 }}
                    />
                    <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                      No new notifications
                    </p>
                  </div>
                )}
              </Dropdown>
            )}
          </div>

          {/* Divider */}
          <div className="w-px h-5 mx-0.5" style={{ backgroundColor: 'var(--color-border)' }} />

          {/* User menu */}
          <div ref={userMenuRef} className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl transition-all duration-150"
              onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
              aria-label="User menu"
            >
              {/* Avatar */}
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                style={{ backgroundColor: 'var(--color-brand)' }}
              >
                {initials}
              </div>
              <span
                className="hidden sm:block text-sm font-medium max-w-[7rem] truncate"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {user?.name?.split(' ')[0]}
              </span>
              <ChevronDown
                size={13}
                className={cn('transition-transform duration-200', userMenuOpen && 'rotate-180')}
                style={{ color: 'var(--color-text-muted)' }}
              />
            </button>

            {/* User dropdown */}
            {userMenuOpen && (
              <Dropdown className="absolute top-full mt-2 right-0 w-56">
                {/* User info */}
                <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--color-border)' }}>

                  <p className="text-sm font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                    {user?.name}
                  </p>
                  <p className="text-xs truncate mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                    {user?.email}
                  </p>
                  <span
                    className="inline-block mt-2 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide"
                    style={{
                      backgroundColor : 'var(--color-surface-raised)',
                      color           : 'var(--color-brand)',
                    }}
                  >
                    {user?.role}
                  </span>
                </div>

                <div className="p-1.5">
                  <DropdownItem
                    icon={User}
                    label="My Profile"
                    onClick={() => { navigate(profileRoute); setUserMenuOpen(false) }}
                  />
                  <DropdownItem
                    icon={Settings}
                    label={secondaryLabel}
                    onClick={() => { navigate(secondaryRoute); setUserMenuOpen(false) }}
                  />
                  <DropdownItem
                    icon={RefreshCcw}
                    label="Hard Refresh"
                    onClick={() => { 
                      if (window.triggerLightning) {
                        window.triggerLightning()
                      } else {
                        window.location.reload()
                      }
                      setUserMenuOpen(false) 
                    }}
                  />
                </div>

                <div className="p-1.5" style={{ borderTop: '1px solid var(--color-border)' }}>
                  <DropdownItem icon={LogOut} label="Sign out" onClick={handleLogout} danger />
                </div>
              </Dropdown>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

/* ─────────────────────────── helpers ────────────────────────────── */

function buildStudentHomeworkDescription(item) {
  const details = [item?.subject_name, item?.posted_by_name || item?.teacher_name].filter(Boolean)
  const dueDate = formatNotificationDate(item?.due_date)
  const status  = formatHomeworkStatus(item?.submission_status)
  if (dueDate) details.push(`Due ${dueDate}`)
  if (status)  details.push(status)
  return details.join(' · ') || 'A teacher assigned new homework.'
}

function buildTeacherHomeworkDescription(item) {
  const details      = [item?.subject_name, item?.class_name, item?.section_name].filter(Boolean)
  const pendingCount = Number(item?.pending_count || 0)
  if (pendingCount > 0)                   details.push(`${pendingCount} pending`)
  if (item?.workflow_status === 'overdue') details.push('Overdue')
  const dueDate = formatNotificationDate(item?.due_date)
  if (dueDate) details.push(`Due ${dueDate}`)
  return details.join(' · ') || 'A homework item needs attention.'
}

function formatHomeworkStatus(status) {
  if (status === 'due_today') return 'Due today'
  if (status === 'overdue')   return 'Overdue'
  if (status === 'pending')   return 'Pending'
  return ''
}

function formatNotificationDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

/* ─────────────────────────── shared UI ──────────────────────────── */

const IconBtn = ({ children, onClick, title, ...props }) => (
  <button
    onClick={onClick}
    title={title}
    className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl transition-all duration-150"
    style={{ color: 'var(--color-text-secondary)' }}
    onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--color-surface-raised)'; e.currentTarget.style.color = 'var(--color-text-primary)' }}
    onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)' }}
    {...props}
  >
    {children}
  </button>
)

const Dropdown = ({ children, className }) => (
  <div
    className={cn('z-50 rounded-2xl shadow-xl overflow-hidden', className)}
    style={{
      backgroundColor : 'var(--color-surface)',
      border          : '1px solid var(--color-border)',
      boxShadow       : '0 16px 40px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.08)',
      animation       : 'dropdownIn 0.15s cubic-bezier(0.4,0,0.2,1)',
    }}
  >
    <style>{`
      @keyframes dropdownIn {
        from { opacity: 0; transform: translateY(-6px) scale(0.97); }
        to   { opacity: 1; transform: translateY(0)  scale(1); }
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to   { opacity: 1; }
      }
    `}</style>
    {children}
  </div>
)

const DropdownItem = ({ icon: Icon, label, onClick, danger }) => (
  <button
    onClick={onClick}
    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-150 text-left"
    style={{ color: danger ? '#ef4444' : 'var(--color-text-secondary)' }}
    onMouseEnter={e => {
      e.currentTarget.style.backgroundColor = danger ? '#fef2f2' : 'var(--color-surface-raised)'
      e.currentTarget.style.color           = danger ? '#dc2626' : 'var(--color-text-primary)'
    }}
    onMouseLeave={e => {
      e.currentTarget.style.backgroundColor = 'transparent'
      e.currentTarget.style.color           = danger ? '#ef4444' : 'var(--color-text-secondary)'
    }}
  >
    <Icon size={14} />
    {label}
  </button>
)

export default Header
