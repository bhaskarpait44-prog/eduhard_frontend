import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Bell,
  Calendar,
  User,
  ArrowRight,
  CheckCircle2,
  Search,
  CheckCheck,
  RefreshCw,
} from 'lucide-react'
import { getLibrarianNotices, markLibrarianNoticeRead } from '@/api/noticesApi'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import Badge from '@/components/ui/Badge'
import { format } from 'date-fns'
import { cn, getFileUrl } from '@/utils/helpers'

const getNoticeKey = (n) => `${n?.source || 'unified'}-${n?.id}`

const formatNoticeDate = (dateValue, pattern) => {
  if (!dateValue) return null
  const parsed = new Date(dateValue)
  if (Number.isNaN(parsed.getTime())) return null
  return format(parsed, pattern)
}

const getAttachmentName = (path) => {
  if (!path || typeof path !== 'string') return 'Notice Attachment'
  const parts = path.split(/[\\/]/).filter(Boolean)
  return parts.length > 0 ? parts[parts.length - 1] : 'Notice Attachment'
}

const LibrarianNotices = () => {
  usePageTitle('Library Notices')
  const { toastSuccess, toastError } = useToast()

  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)
  const [markingAll, setMarkingAll] = useState(false)
  const [filter, setFilter] = useState('all') // 'all' | 'unread' | 'urgent'
  const [search, setSearch] = useState('')
  const [selectedNotice, setSelectedNotice] = useState(null)

  const fetchNotices = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getLibrarianNotices()
      setNotices(Array.isArray(res.data?.notices) ? res.data.notices : [])
    } catch (err) {
      console.error('Error fetching librarian notices:', err)
      toastError(err.message || 'Failed to load notices.')
    } finally {
      setLoading(false)
    }
  }, [toastError])

  useEffect(() => {
    fetchNotices()
  }, [fetchNotices])

  const handleOpenNotice = async (notice) => {
    setSelectedNotice(notice)
    if (!notice.is_read) {
      const targetKey = getNoticeKey(notice)
      try {
        await markLibrarianNoticeRead(notice.id, notice.source || 'unified')
        setNotices(prev => prev.map(n => (getNoticeKey(n) === targetKey ? { ...n, is_read: true } : n)))
        setSelectedNotice(prev => (prev && getNoticeKey(prev) === targetKey ? { ...prev, is_read: true } : prev))
      } catch (err) {
        console.error('Error marking librarian notice as read:', err)
        toastError(err.message || 'Failed to mark notice as read.')
      }
    }
  }

  const handleMarkAllRead = async () => {
    const unread = notices.filter(n => !n.is_read)
    if (unread.length === 0 || markingAll) return
    try {
      setMarkingAll(true)
      await Promise.all(unread.map(n => markLibrarianNoticeRead(n.id, n.source || 'unified')))
      setNotices(prev => prev.map(n => ({ ...n, is_read: true })))
      toastSuccess('All notices marked as read.')
    } catch (err) {
      console.error('Error marking all librarian notices as read:', err)
      toastError(err.message || 'Failed to mark all notices as read.')
    } finally {
      setMarkingAll(false)
    }
  }

  const getPriorityColor = (p) => {
    if (p === 'urgent') return '#ef4444'
    if (p === 'info') return '#3b82f6'
    return '#22c55e'
  }

  const unreadCount = useMemo(() => notices.filter(n => !n.is_read).length, [notices])
  const urgentCount = useMemo(() => notices.filter(n => n.priority === 'urgent').length, [notices])

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase()
    return notices.filter((n) => {
      if (filter === 'unread' && n.is_read) return false
      if (filter === 'urgent' && n.priority !== 'urgent') return false
      if (!q) return true
      return (
        (n.title || '').toLowerCase().includes(q)
        || (n.body || '').toLowerCase().includes(q)
        || (n.posted_by_name || '').toLowerCase().includes(q)
      )
    })
  }, [notices, filter, search])

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
            School Notices
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Stay updated with the latest announcements from administration.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" icon={CheckCheck} loading={markingAll} onClick={handleMarkAllRead}>
              Mark All Read ({unreadCount})
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={fetchNotices} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div
        className="flex flex-col sm:flex-row gap-3 p-3 rounded-2xl"
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2"
            size={16}
            style={{ color: 'var(--color-text-muted)' }}
          />
          <input
            type="text"
            placeholder="Search notices by title, content, or sender..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm outline-none"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={filter === 'all' ? 'brand' : 'ghost'} onClick={() => setFilter('all')}>
            All ({notices.length})
          </Button>
          <Button size="sm" variant={filter === 'unread' ? 'brand' : 'ghost'} onClick={() => setFilter('unread')}>
            Unread ({unreadCount})
          </Button>
          <Button size="sm" variant={filter === 'urgent' ? 'brand' : 'ghost'} onClick={() => setFilter('urgent')}>
            Urgent ({urgentCount})
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 rounded-2xl animate-pulse bg-surface-raised border border-border" />
          ))}
        </div>
      ) : filteredNotices.length > 0 ? (
        <div className="grid gap-4">
          {filteredNotices.map((n) => {
            const formattedDate = formatNoticeDate(n.created_at, 'dd MMM yyyy, hh:mm a')
            return (
              <div
                key={getNoticeKey(n)}
                onClick={() => handleOpenNotice(n)}
                className={cn(
                  'group relative p-5 rounded-2xl cursor-pointer transition-all duration-200 hover:shadow-md border',
                  !n.is_read ? 'shadow-sm' : 'opacity-80'
                )}
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: !n.is_read ? 'var(--color-brand)' : 'var(--color-border)',
                }}
              >
                {!n.is_read && (
                  <div className="absolute top-4 right-4 w-2.5 h-2.5 rounded-full bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.5)]" />
                )}

                <div className="flex items-start gap-4">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${getPriorityColor(n.priority)}15` }}
                  >
                    <Bell size={18} style={{ color: getPriorityColor(n.priority) }} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>
                        {n.title}
                      </h3>
                      <Badge variant={n.priority === 'urgent' ? 'danger' : n.priority === 'info' ? 'brand' : 'success'} size="sm">
                        {n.priority || 'normal'}
                      </Badge>
                    </div>

                    <p className="text-sm line-clamp-2 mb-3" style={{ color: 'var(--color-text-secondary)' }}>
                      {n.body || 'No details provided.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                      {formattedDate && (
                        <div className="flex items-center gap-1">
                          <Calendar size={12} />
                          {formattedDate}
                        </div>
                      )}
                      {n.posted_by_name && (
                        <div className="flex items-center gap-1">
                          <User size={12} />
                          {n.posted_by_name}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="self-center hidden sm:block">
                    <ArrowRight size={18} className="text-text-muted opacity-50 group-hover:opacity-100 group-hover:text-brand transition-all" />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="py-20 text-center space-y-4 rounded-2xl border-2 border-dashed border-border">
          <div className="w-16 h-16 rounded-full bg-surface-raised flex items-center justify-center mx-auto text-text-muted">
            <Bell size={32} />
          </div>
          <p className="font-medium text-text-muted">
            {filter === 'unread'
              ? 'No unread notices.'
              : filter === 'urgent'
                ? 'No urgent notices.'
                : search.trim()
                  ? 'No notices match your search.'
                  : 'No notices found.'}
          </p>
        </div>
      )}

      {/* Notice Detail Modal */}
      <Modal
        open={Boolean(selectedNotice)}
        onClose={() => setSelectedNotice(null)}
        title={selectedNotice?.title}
        size="lg"
        footer={(
          <Button variant="ghost" onClick={() => setSelectedNotice(null)}>Close</Button>
        )}
      >
        {selectedNotice && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-4 py-3 border-y" style={{ borderColor: 'var(--color-border)' }}>
              {formatNoticeDate(selectedNotice.created_at, 'PPPP') && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  <Calendar size={14} />
                  <span>Posted on {formatNoticeDate(selectedNotice.created_at, 'PPPP')}</span>
                </div>
              )}
              {selectedNotice.posted_by_name && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  <User size={14} />
                  <span>By {selectedNotice.posted_by_name}</span>
                </div>
              )}
              <Badge variant={selectedNotice.priority === 'urgent' ? 'danger' : selectedNotice.priority === 'info' ? 'brand' : 'success'}>
                {selectedNotice.priority || 'normal'} Priority
              </Badge>
            </div>

            <div className="prose prose-sm max-w-none" style={{ color: 'var(--color-text-primary)' }}>
              {(selectedNotice.body || 'No details provided.').split('\n').map((para, i) => (
                <p key={i} className="mb-4 whitespace-pre-wrap leading-relaxed">{para}</p>
              ))}
            </div>

            {selectedNotice.attachment_path && (
              <div
                className="p-4 rounded-xl border flex items-center justify-between gap-4"
                style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center text-red-600 font-bold text-[10px] shrink-0">
                    FILE
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Attachment Available</p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }}>
                      {getAttachmentName(selectedNotice.attachment_path)}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => window.open(getFileUrl(selectedNotice.attachment_path), '_blank', 'noopener,noreferrer')}
                >
                  Download
                </Button>
              </div>
            )}

            {selectedNotice.is_read && (
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-green-600">
                <CheckCircle2 size={12} />
                <span>You have read this notice</span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default LibrarianNotices
