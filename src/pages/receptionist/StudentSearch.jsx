import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Search,
  User,
  Phone,
  School,
  Hash,
  X,
  Eye,
  MapPin,
  Bus,
  HeartPulse,
  Users,
} from 'lucide-react'
import { getStudents, getStudent, getClasses } from '@/api/studentsApi'
import TableSkeleton from '@/components/ui/TableSkeleton'
import EmptyState from '@/components/ui/EmptyState'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import useToast from '@/hooks/useToast'
import { formatDate, getFileUrl, getInitials } from '@/utils/helpers'

const STATUS_BADGE = {
  active: { label: 'Active', variant: 'success' },
  suspended: { label: 'Suspended', variant: 'warning' },
  left: { label: 'Left', variant: 'neutral' },
  graduated: { label: 'Graduated', variant: 'info' },
}

const getStatusBadge = (student) => {
  if (student?.status === 'left') return STATUS_BADGE.left
  if (student?.status === 'graduated') return STATUS_BADGE.graduated
  if (student?.is_active === false) return STATUS_BADGE.suspended
  return STATUS_BADGE.active
}

const getPrimaryContact = (student) => {
  if (student.father_phone) return { number: student.father_phone, label: student.father_name ? `Father (${student.father_name})` : 'Father' }
  if (student.mother_phone) return { number: student.mother_phone, label: student.mother_name ? `Mother (${student.mother_name})` : 'Mother' }
  if (student.guardian_phone) return { number: student.guardian_phone, label: student.guardian_name ? `Guardian (${student.guardian_name})` : 'Guardian' }
  if (student.phone) return { number: student.phone, label: 'Student' }
  if (student.emergency_contact) return { number: student.emergency_contact, label: 'Emergency' }
  return null
}

const formatClassSection = (student) => {
  const cls = student.current_enrollment?.class || student.class_name
  const sec = student.current_enrollment?.section || student.section_name
  if (!cls && !sec) return 'Not Enrolled'
  if (cls && sec) return `${cls} - ${sec}`
  return cls || sec
}

const StudentAvatar = ({ student, sizeClass = 'w-9 h-9', textClass = 'text-xs' }) => {
  const fullName = `${student?.first_name || ''} ${student?.last_name || ''}`.trim()
  if (student?.photo_path) {
    return (
      <img
        src={getFileUrl(student.photo_path)}
        alt={fullName}
        className={`${sizeClass} rounded-xl object-cover border border-border shrink-0`}
      />
    )
  }
  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center shrink-0 font-bold ${textClass}`}
      style={{ backgroundColor: 'color-mix(in srgb, var(--color-brand) 14%, transparent)', color: 'var(--color-brand)' }}
    >
      {getInitials(fullName) || <User size={14} />}
    </div>
  )
}

const StudentSearch = () => {
  const { toastError } = useToast()

  const [students, setStudents] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [classId, setClassId] = useState('')
  const [status, setStatus] = useState('')
  const [meta, setMeta] = useState({ page: 1, total: 0, totalPages: 1 })
  const [hasSearched, setHasSearched] = useState(false)

  const [selectedStudent, setSelectedStudent] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const requestSeqRef = useRef(0)

  useEffect(() => {
    let active = true
    getClasses()
      .then((res) => {
        if (active) setClasses(res.data?.classes || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const executeSearch = useCallback(async (pageNum = 1) => {
    const canQuery = debouncedSearch.length >= 2 || Boolean(classId)
    if (!canQuery) {
      requestSeqRef.current += 1
      setStudents([])
      setMeta({ page: 1, total: 0, totalPages: 1 })
      setHasSearched(false)
      setLoading(false)
      return
    }

    const seq = ++requestSeqRef.current
    try {
      setLoading(true)
      setHasSearched(true)
      const res = await getStudents({
        search: debouncedSearch || undefined,
        class_id: classId || undefined,
        status: status || undefined,
        page: pageNum,
        perPage: 20,
      })
      if (seq !== requestSeqRef.current) return
      setStudents(res.data?.students || [])
      setMeta(res.data?.meta || { page: 1, total: 0, totalPages: 1 })
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      console.error('Error searching students:', err)
      toastError(err.message || 'Failed to search students')
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false)
      }
    }
  }, [debouncedSearch, classId, status, toastError])

  useEffect(() => {
    const timer = setTimeout(() => {
      executeSearch(1)
    }, 0)
    return () => clearTimeout(timer)
  }, [executeSearch])

  const handleOpenDetail = async (student) => {
    setSelectedStudent(student)
    setDetailLoading(true)
    try {
      const res = await getStudent(student.id)
      setSelectedStudent(res.data)
    } catch (err) {
      toastError(err.message || 'Failed to load full student details')
    } finally {
      setDetailLoading(false)
    }
  }

  const clearAll = () => {
    setSearch('')
    setDebouncedSearch('')
    setClassId('')
    setStatus('')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-text-primary)' }}>
          Student Search
        </h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Quickly look up student details, class info, and parent contacts.
        </p>
      </div>

      {/* Search & Filters */}
      <div
        className="flex flex-col md:flex-row gap-3 p-4 rounded-2xl shadow-sm"
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        <div className="relative flex-1 group">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-brand"
            size={18}
            style={{ color: 'var(--color-text-muted)' }}
          />
          <input
            type="text"
            placeholder="Search by student name, admission no, or parent phone..."
            className="w-full pl-11 pr-10 py-2.5 rounded-xl text-sm outline-none transition-all"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-black/5"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            className="px-3.5 py-2.5 rounded-xl text-sm outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            aria-label="Filter by class"
          >
            <option value="">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.display_name || cls.name}
              </option>
            ))}
          </select>

          <select
            className="px-3.5 py-2.5 rounded-xl text-sm outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="left">Left</option>
            <option value="graduated">Graduated</option>
          </select>

          {(search || classId || status) && (
            <Button variant="ghost" size="sm" onClick={clearAll}>
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="space-y-4">
        {loading ? (
          <div
            className="rounded-2xl p-6"
            style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
          >
            <TableSkeleton rows={5} cols={5} />
          </div>
        ) : students.length > 0 ? (
          <>
            {/* Mobile Cards */}
            <div className="grid grid-cols-1 gap-3 sm:hidden">
              {students.map((s) => {
                const contact = getPrimaryContact(s)
                const badge = getStatusBadge(s)
                return (
                  <div
                    key={s.id}
                    onClick={() => handleOpenDetail(s)}
                    className="p-4 rounded-2xl border border-border bg-surface shadow-sm space-y-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <StudentAvatar student={s} />
                        <div className="min-w-0">
                          <h3 className="font-semibold truncate text-text-primary">
                            {s.first_name} {s.last_name}
                          </h3>
                          <p className="text-xs text-text-muted">#{s.admission_no}</p>
                        </div>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/50 text-xs">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-text-muted font-bold block">
                          Class
                        </span>
                        <span className="text-text-secondary font-medium">{formatClassSection(s)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-text-muted font-bold block">
                          Contact
                        </span>
                        {contact ? (
                          <a
                            href={`tel:${contact.number}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-medium underline-offset-2 hover:underline"
                            style={{ color: 'var(--color-brand)' }}
                          >
                            {contact.number}
                          </a>
                        ) : (
                          <span className="text-text-muted">No contact</span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop Table */}
            <div
              className="hidden sm:block rounded-2xl overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr
                      className="text-left border-b"
                      style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
                    >
                      <th className="px-6 py-4 font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                        Student
                      </th>
                      <th className="px-6 py-4 font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                        Admission No
                      </th>
                      <th className="px-6 py-4 font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                        Class &amp; Section
                      </th>
                      <th className="px-6 py-4 font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                        Parent / Contact
                      </th>
                      <th className="px-6 py-4 font-semibold text-right" style={{ color: 'var(--color-text-primary)' }}>
                        Status &amp; View
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                    {students.map((s) => {
                      const contact = getPrimaryContact(s)
                      const badge = getStatusBadge(s)
                      return (
                        <tr
                          key={s.id}
                          onClick={() => handleOpenDetail(s)}
                          className="hover:bg-black/5 transition-colors cursor-pointer"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <StudentAvatar student={s} />
                              <div>
                                <div className="font-medium" style={{ color: 'var(--color-text-primary)' }}>
                                  {s.first_name} {s.last_name}
                                </div>
                                {s.father_name && (
                                  <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                                    S/o or D/o {s.father_name}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5" style={{ color: 'var(--color-text-secondary)' }}>
                              <Hash size={13} />
                              <span>{s.admission_no}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5" style={{ color: 'var(--color-text-secondary)' }}>
                              <School size={13} />
                              <span>{formatClassSection(s)}</span>
                            </div>
                            {s.roll_number && (
                              <div className="text-xs pl-5" style={{ color: 'var(--color-text-muted)' }}>
                                Roll #{s.roll_number}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            {contact ? (
                              <div>
                                <a
                                  href={`tel:${contact.number}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1.5 font-medium hover:underline"
                                  style={{ color: 'var(--color-brand)' }}
                                >
                                  <Phone size={13} />
                                  <span>{contact.number}</span>
                                </a>
                                <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                                  {contact.label}
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                                No contact
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <Badge variant={badge.variant}>{badge.label}</Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={Eye}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleOpenDetail(s)
                                }}
                                aria-label={`View ${s.first_name} ${s.last_name}`}
                              />
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {meta.totalPages > 1 && (
              <div
                className="px-5 py-3 rounded-2xl flex items-center justify-between"
                style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
              >
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  Showing {students.length} of {meta.total} students (Page {meta.page} of {meta.totalPages})
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={meta.page <= 1 || loading}
                    onClick={() => executeSearch(meta.page - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={meta.page >= meta.totalPages || loading}
                    onClick={() => executeSearch(meta.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : hasSearched ? (
          <div
            className="py-12 rounded-2xl"
            style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
          >
            <EmptyState
              title="No students found"
              description={
                debouncedSearch
                  ? `We couldn't find any student matching "${debouncedSearch}".`
                  : 'No students match the selected class or status filter.'
              }
              icon={Search}
            />
          </div>
        ) : (
          <div
            className="py-20 text-center space-y-4 rounded-2xl"
            style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
          >
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
              <Search size={24} className="text-slate-400" />
            </div>
            <div>
              <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                Find a Student
              </p>
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                Type at least 2 characters (name, admission no, or phone) or select a class above.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Student Quick-View Modal */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title="Student Quick Details"
        size="lg"
        footer={(
          <div className="flex justify-end w-full">
            <Button variant="ghost" onClick={() => setSelectedStudent(null)}>
              Close
            </Button>
          </div>
        )}
      >
        {selectedStudent && (
          <div className="space-y-5">
            {/* Header Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
              <div className="flex items-center gap-4">
                <StudentAvatar student={selectedStudent} sizeClass="w-16 h-16" textClass="text-lg" />
                <div>
                  <h3 className="text-lg font-bold text-text-primary">
                    {selectedStudent.first_name} {selectedStudent.last_name}
                  </h3>
                  <p className="text-xs text-text-muted">
                    Admission No: {selectedStudent.admission_no} • {formatClassSection(selectedStudent)}
                    {selectedStudent.current_enrollment?.roll_number || selectedStudent.roll_number
                      ? ` • Roll #${selectedStudent.current_enrollment?.roll_number || selectedStudent.roll_number}`
                      : ''}
                  </p>
                  {selectedStudent.date_of_birth && (
                    <p className="text-xs text-text-muted mt-0.5 capitalize">
                      {selectedStudent.gender || '--'} • DOB: {formatDate(selectedStudent.date_of_birth)}
                    </p>
                  )}
                </div>
              </div>
              <Badge variant={getStatusBadge(selectedStudent).variant}>
                {getStatusBadge(selectedStudent).label}
              </Badge>
            </div>

            {detailLoading && (
              <p className="text-xs text-text-muted">Loading full contact and transport details...</p>
            )}

            {/* Family & Contacts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-1">
                <p className="text-[11px] uppercase tracking-wider font-bold text-text-muted">Father</p>
                <p className="font-medium text-text-primary">{selectedStudent.father_name || '--'}</p>
                {selectedStudent.father_phone ? (
                  <a href={`tel:${selectedStudent.father_phone}`} className="text-xs font-medium hover:underline" style={{ color: 'var(--color-brand)' }}>
                    {selectedStudent.father_phone}
                  </a>
                ) : (
                  <p className="text-xs text-text-muted">No phone</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-1">
                <p className="text-[11px] uppercase tracking-wider font-bold text-text-muted">Mother</p>
                <p className="font-medium text-text-primary">{selectedStudent.mother_name || '--'}</p>
                {selectedStudent.mother_phone ? (
                  <a href={`tel:${selectedStudent.mother_phone}`} className="text-xs font-medium hover:underline" style={{ color: 'var(--color-brand)' }}>
                    {selectedStudent.mother_phone}
                  </a>
                ) : (
                  <p className="text-xs text-text-muted">No phone</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-1">
                <p className="text-[11px] uppercase tracking-wider font-bold text-text-muted">
                  Guardian {selectedStudent.guardian_relation ? `(${selectedStudent.guardian_relation})` : ''}
                </p>
                <p className="font-medium text-text-primary">{selectedStudent.guardian_name || '--'}</p>
                {selectedStudent.guardian_phone ? (
                  <a href={`tel:${selectedStudent.guardian_phone}`} className="text-xs font-medium hover:underline" style={{ color: 'var(--color-brand)' }}>
                    {selectedStudent.guardian_phone}
                  </a>
                ) : (
                  <p className="text-xs text-text-muted">No phone</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-1">
                <p className="text-[11px] uppercase tracking-wider font-bold text-text-muted">
                  Student &amp; Emergency
                </p>
                <p className="text-xs text-text-secondary">
                  Student:{' '}
                  {selectedStudent.phone ? (
                    <a href={`tel:${selectedStudent.phone}`} className="font-medium hover:underline" style={{ color: 'var(--color-brand)' }}>
                      {selectedStudent.phone}
                    </a>
                  ) : '--'}
                </p>
                <p className="text-xs text-text-secondary">
                  Emergency:{' '}
                  {selectedStudent.emergency_contact ? (
                    <a href={`tel:${selectedStudent.emergency_contact}`} className="font-medium text-red-500 hover:underline">
                      {selectedStudent.emergency_contact}
                    </a>
                  ) : '--'}
                </p>
              </div>
            </div>

            {/* Address, Transport, Medical */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-text-primary">
                  <MapPin size={14} />
                  <span>Address</span>
                </div>
                <p className="text-text-secondary leading-relaxed">
                  {[
                    selectedStudent.address,
                    selectedStudent.city,
                    selectedStudent.state,
                    selectedStudent.pincode,
                  ]
                    .filter(Boolean)
                    .join(', ') || '--'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-text-primary">
                  <Bus size={14} />
                  <span>Transport &amp; Medical</span>
                </div>
                <p className="text-text-secondary">
                  Route:{' '}
                  {selectedStudent.transport_route
                    ? `${selectedStudent.transport_route}${selectedStudent.transport_stop ? ` (${selectedStudent.transport_stop})` : ''}`
                    : 'Not assigned'}
                </p>
                <p className="text-text-secondary flex items-center gap-1">
                  <HeartPulse size={12} />
                  <span>
                    Blood Group: {selectedStudent.blood_group || '--'}
                    {selectedStudent.medical_notes ? ` • ${selectedStudent.medical_notes}` : ''}
                  </span>
                </p>
              </div>
            </div>

            {/* Siblings */}
            {Array.isArray(selectedStudent.siblings) && selectedStudent.siblings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-surface-raised border border-border space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-text-primary">
                  <Users size={14} />
                  <span>Siblings in School</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedStudent.siblings.map((sib) => (
                    <span
                      key={sib.id}
                      className="px-2.5 py-1 rounded-lg border border-border bg-surface text-text-secondary"
                    >
                      {sib.first_name} {sib.last_name} ({sib.class_name || 'N/A'} {sib.section_name || ''})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default StudentSearch
