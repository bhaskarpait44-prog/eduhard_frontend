import { useEffect, useMemo, useRef, useState } from 'react'
import { BellRing, Send, Eye, Paperclip, FileText, X, Trash2, Search } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import * as accountantApi from '@/api/accountantApi'
import { getClasses, getClassList } from '@/api/classApi'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Badge from '@/components/ui/Badge'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { getFileUrl } from '@/utils/helpers'

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
    }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 100,
      damping: 15
    }
  }
}

const getToday = () => new Date().toLocaleDateString('en-CA')

const initialForm = {
  audience: 'school_wide',
  class_id: '',
  student_id: '',
  priority: 'info',
  title: '',
  content: '',
  expiry_date: '',
}

const AccountantNotices = () => {
  usePageTitle('Fee Notices')
  const { toastSuccess, toastError } = useToast()
  const fileInputRef = useRef(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [classes, setClasses] = useState([])
  const [students, setStudents] = useState([])
  const [notices, setNotices] = useState([])
  const [form, setForm] = useState({ ...initialForm, attachment: null })
  const [selectedNotice, setSelectedNotice] = useState(null)
  const [filterScope, setFilterScope] = useState('all')
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const classOptions = useMemo(() => classes.map((row) => ({ value: String(row.id), label: row.name })), [classes])
  const studentOptions = useMemo(() => students.map((row) => {
    const id = String(row.id || row.student_id)
    const name = row.student_name || `${row.first_name || ''} ${row.last_name || ''}`.trim()
    const adm = row.admission_no ? ` (${row.admission_no})` : ''
    const cls = `${row.class_name || row.class || ''} ${row.section_name || row.section || ''}`.trim()
    return {
      value: id,
      label: cls ? `${name}${adm} · ${cls}` : `${name}${adm}`,
    }
  }), [students])

  const load = async () => {
    setLoading(true)
    try {
      const [classesRes, studentsRes, noticesRes] = await Promise.all([
        getClasses(),
        accountantApi.getStudentFeesList({ sort: 'name', limit: 500 }),
        accountantApi.getAccountantPortalNotices(),
      ])
      setClasses(getClassList(classesRes))
      setStudents(studentsRes?.data?.students || studentsRes?.data?.data || [])
      setNotices(noticesRes?.data?.notices || [])
    } catch {
      toastError('Failed to load fee notices.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase()
    return notices.filter((notice) => {
      if (filterScope === 'mine' && notice.posted_by_role !== 'accountant') return false
      if (filterScope === 'school' && notice.posted_by_role === 'accountant') return false
      if (
        q &&
        !notice.title?.toLowerCase().includes(q) &&
        !notice.body?.toLowerCase().includes(q) &&
        !notice.class_name?.toLowerCase().includes(q) &&
        !notice.target_student_name?.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [notices, filterScope, search])

  const clearAttachment = () => {
    setForm((p) => ({ ...p, attachment: null }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      toastError('Only PDF files are allowed.')
      e.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toastError('File size must be less than 5MB.')
      e.target.value = ''
      return
    }
    setForm((p) => ({ ...p, attachment: file }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (form.audience === 'class' && !form.class_id) {
      return toastError('Please select a class.')
    }
    if (form.audience === 'students' && !form.student_id) {
      return toastError('Please select a student.')
    }

    setSaving(true)
    try {
      const formData = new FormData()
      formData.append('audience', form.audience)
      formData.append('target_class_id', form.audience === 'class' ? Number(form.class_id) : '')
      formData.append('target_student_id', form.audience === 'students' ? Number(form.student_id) : '')
      formData.append('title', form.title.trim())
      formData.append('body', form.content.trim())
      formData.append('expires_at', form.expiry_date || '')
      formData.append('priority', form.priority || 'info')
      if (form.attachment) {
        formData.append('attachment', form.attachment)
      }

      await accountantApi.createAccountantNotice(formData)
      toastSuccess('Fee notice created.')
      setForm({ ...initialForm, attachment: null })
      if (fileInputRef.current) fileInputRef.current.value = ''
      await load()
    } catch (err) {
      toastError(err?.response?.data?.message || err?.message || 'Unable to create fee notice.')
    } finally {
      setSaving(false)
    }
  }

  const handleViewDetail = async (notice) => {
    setSelectedNotice(notice)
    if (!notice.is_read) {
      try {
        await accountantApi.markAccountantPortalNoticeRead(notice.id, notice.source || 'unified')
        setNotices((prev) =>
          prev.map((n) =>
            n.id === notice.id && (n.source || 'unified') === (notice.source || 'unified')
              ? { ...n, is_read: true, read_count: Number(n.read_count || 0) + 1 }
              : n
          )
        )
      } catch (err) {
        console.error('Failed to mark notice as read', err)
      }
    }
  }

  const handleDeleteNotice = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await accountantApi.deleteAccountantNotice(deleteTarget.id)
      toastSuccess('Fee notice deleted.')
      setNotices((prev) =>
        prev.filter(
          (n) => !(n.id === deleteTarget.id && (n.source || 'unified') === (deleteTarget.source || 'unified'))
        )
      )
      if (
        selectedNotice &&
        selectedNotice.id === deleteTarget.id &&
        (selectedNotice.source || 'unified') === (deleteTarget.source || 'unified')
      ) {
        setSelectedNotice(null)
      }
      setDeleteTarget(null)
    } catch (err) {
      toastError(err?.response?.data?.message || err?.message || 'Failed to delete fee notice.')
    } finally {
      setDeleting(false)
    }
  }

  const renderNoticeBadges = (notice) => {
    const isFeeOrigin = notice.posted_by_role === 'accountant'
    const priorityVariant = notice.priority === 'urgent' ? 'red' : notice.priority === 'normal' ? 'blue' : 'yellow'
    return (
      <>
        <Badge variant={isFeeOrigin ? 'yellow' : 'grey'}>
          {isFeeOrigin ? 'Fee Notice' : `${notice.posted_by_role || 'School'}`}
        </Badge>
        {notice.priority && (
          <Badge variant={priorityVariant} className="capitalize">{notice.priority}</Badge>
        )}
        <Badge variant="blue" className="capitalize">{notice.audience?.replace('_', ' ')}</Badge>
        {notice.class_name && <Badge variant="teal">{notice.class_name}</Badge>}
        {notice.target_student_name && (
          <Badge variant="amber">
            {notice.target_student_name}
            {notice.target_student_adm_no ? ` (${notice.target_student_adm_no})` : ''}
          </Badge>
        )}
        {!notice.is_read && <Badge variant="red">New</Badge>}
      </>
    )
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] border p-5 sm:p-6" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>Fee Notices</h1>
          <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            Create fee-only notices or view announcements from administration. These appear in the student/parent portal or your dashboard.
          </p>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="rounded-[24px] border p-5" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
          <div className="mb-4 flex items-center gap-2">
            <Send size={16} style={{ color: 'var(--color-brand)' }} />
            <h2 className="text-base font-semibold" style={{ color: 'var(--color-text-primary)' }}>Create Notice</h2>
          </div>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Audience"
                value={form.audience}
                onChange={(event) => setForm((prev) => ({ ...prev, audience: event.target.value, class_id: '', student_id: '' }))}
                options={[
                  { value: 'school_wide', label: 'School Wide' },
                  { value: 'class', label: 'Class (Students & Parents)' },
                  { value: 'students', label: 'Student & Parent' },
                  { value: 'parents', label: 'All Parents' },
                ]}
                required
              />
              <Select
                label="Priority"
                value={form.priority}
                onChange={(event) => setForm((prev) => ({ ...prev, priority: event.target.value }))}
                options={[
                  { value: 'info', label: 'Info' },
                  { value: 'normal', label: 'Normal' },
                  { value: 'urgent', label: 'Urgent' },
                ]}
              />
            </div>

            {form.audience === 'class' ? (
              <Select
                label="Class"
                value={form.class_id}
                onChange={(event) => setForm((prev) => ({ ...prev, class_id: event.target.value }))}
                options={classOptions}
                placeholder="Select class"
                required
              />
            ) : null}
            {form.audience === 'students' ? (
              <Select
                label="Student"
                value={form.student_id}
                onChange={(event) => setForm((prev) => ({ ...prev, student_id: event.target.value }))}
                options={studentOptions}
                placeholder={students.length === 0 ? 'Loading students...' : 'Select student'}
                required
              />
            ) : null}

            <Input label="Title" value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="Fee payment reminder" required />
            <label className="block">
              <span className="mb-1 block text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>Message*</span>
              <textarea
                value={form.content}
                onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
                className="min-h-32 w-full rounded-xl px-4 py-2.5 text-sm outline-none"
                style={{ backgroundColor: 'var(--color-surface)', border: '1.5px solid var(--color-border)', color: 'var(--color-text-primary)' }}
                placeholder="Write the fee notice message."
                required
              />
            </label>
            <Input
              type="date"
              label="Expiry Date"
              min={getToday()}
              value={form.expiry_date}
              onChange={(event) => setForm((prev) => ({ ...prev, expiry_date: event.target.value }))}
            />

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500">Attachment (PDF, Max 5MB)</span>
              <div className="flex items-center gap-3">
                <label className="flex flex-1 items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand transition-colors cursor-pointer group bg-slate-50 dark:bg-slate-900/50">
                  <Paperclip size={16} className="text-slate-400 group-hover:text-brand" />
                  <span className="text-xs text-slate-500 group-hover:text-brand truncate max-w-[220px]">
                    {form.attachment ? form.attachment.name : 'Upload PDF'}
                  </span>
                  <input ref={fileInputRef} type="file" accept=".pdf" onChange={handleFileChange} className="hidden" />
                </label>
                {form.attachment && (
                  <button
                    type="button"
                    onClick={clearAttachment}
                    className="p-2.5 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors cursor-pointer"
                    aria-label="Remove PDF"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            <Button type="submit" variant="primary" loading={saving} className="w-full">Send Fee Notice</Button>
          </form>
        </section>

        <section className="rounded-[24px] border p-5 space-y-4" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BellRing size={16} style={{ color: 'var(--color-text-secondary)' }} />
              <h2 className="text-base font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                Recent Notices ({filteredNotices.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notices..."
                  className="rounded-lg border pl-8 pr-3 py-1 text-xs outline-none w-36 sm:w-44"
                  style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                />
              </div>
              <div className="flex items-center gap-1 rounded-xl p-1 border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
                {[
                  { id: 'all', label: 'All' },
                  { id: 'mine', label: 'Sent by Me' },
                  { id: 'school', label: 'School' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterScope(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      filterScope === tab.id ? 'text-white shadow-xs' : 'text-text-secondary hover:text-text-primary'
                    }`}
                    style={filterScope === tab.id ? { backgroundColor: 'var(--color-brand)' } : undefined}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-2xl" style={{ backgroundColor: 'var(--color-surface-raised)' }} />)}
            </div>
          ) : filteredNotices.length === 0 ? (
            <EmptyState
              icon={BellRing}
              title="No fee notices"
              description={search || filterScope !== 'all' ? 'Try clearing your search or filter.' : 'Fee notices created by you or received from admin will appear here.'}
            />
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="space-y-3"
            >
              <AnimatePresence mode="popLayout">
                {filteredNotices.map((notice) => {
                  const key = `${notice.source || 'unified'}-${notice.id}`
                  const canDelete = notice.posted_by_role === 'accountant' && (notice.source || 'unified') === 'unified'
                  return (
                    <motion.div
                      key={key}
                      variants={itemVariants}
                      layout
                      exit={{ opacity: 0, scale: 0.95 }}
                    >
                      <article className="rounded-[22px] border p-4 hover:shadow-sm transition-all" style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-raised)', opacity: notice.is_read ? 0.85 : 1 }}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {renderNoticeBadges(notice)}
                          </div>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(notice)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                              title="Delete Fee Notice"
                              aria-label="Delete Fee Notice"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>

                        <h3 className="mt-2 text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{notice.title}</h3>
                        <div className="mt-1">
                          <p className="line-clamp-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>{notice.body}</p>
                          <button
                            type="button"
                            onClick={() => handleViewDetail(notice)}
                            className="mt-2 flex items-center gap-1.5 text-[11px] font-bold transition-all hover:opacity-70 cursor-pointer"
                            style={{ color: 'var(--color-brand)' }}
                          >
                            <Eye size={12} strokeWidth={2.5} />
                            <span className="underline decoration-1 underline-offset-2">View Detail</span>
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                          <span className="flex items-center gap-1">
                            <span className="font-medium" style={{ color: 'var(--color-text-secondary)' }}>Posted:</span> {new Date(notice.created_at).toLocaleDateString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="font-medium" style={{ color: 'var(--color-text-secondary)' }}>By:</span> {notice.posted_by_name}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="font-bold text-brand">{notice.read_count || 0}</span> Views
                          </span>
                        </div>
                      </article>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </section>
      </div>

      <Modal
        open={!!selectedNotice}
        onClose={() => setSelectedNotice(null)}
        title="Fee Notice Details"
        size="lg"
      >
        {selectedNotice && (
          <div className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {renderNoticeBadges(selectedNotice)}
              </div>
              <h3 className="text-lg font-bold" style={{ color: 'var(--color-text-primary)' }}>{selectedNotice.title}</h3>
              <p className="text-[11px] mt-1" style={{ color: 'var(--color-text-muted)' }}>
                Posted on {new Date(selectedNotice.created_at).toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--color-text-primary)' }}>
                {selectedNotice.body}
              </p>
            </div>

            {selectedNotice.attachment_path && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-brand/5 border border-brand/10">
                <div className="p-2 rounded-lg bg-brand text-white">
                  <FileText size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate">Attachment Document</div>
                  <div className="text-[9px] text-slate-500">PDF File</div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  className="shadow-sm"
                  onClick={() => window.open(getFileUrl(selectedNotice.attachment_path), '_blank')}
                >
                  View PDF
                </Button>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                <span>Total Views: <strong>{selectedNotice.read_count || 0}</strong></span>
                {selectedNotice.expires_at && (
                  <span>Expires: <strong>{new Date(selectedNotice.expires_at).toLocaleDateString()}</strong></span>
                )}
              </div>
              <Button variant="secondary" onClick={() => setSelectedNotice(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleDeleteNotice}
        title="Delete Fee Notice"
        description={`Are you sure you want to delete "${deleteTarget?.title || ''}"? It will be removed from student and parent notice boards.`}
        confirmLabel="Delete Notice"
        variant="danger"
        loading={deleting}
      />
    </div>
  )
}

export default AccountantNotices
