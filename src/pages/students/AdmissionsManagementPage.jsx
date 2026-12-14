import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ClipboardList, Search, Eye, CheckCircle, XCircle,
  User, BookOpen, GraduationCap, ArrowRight,
  Info, Mail, Copy, Check, ExternalLink, MapPin, Users, KeyRound
} from 'lucide-react'
import api from '@/api/axios'
import { getApplications, updateApplicationStatus } from '@/api/applicationsApi'
import { getClasses } from '@/api/classApi'
import PageHeader from '@/components/ui/PageHeader'
import DataTable from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import useToast from '@/hooks/useToast'
import Badge from '@/components/ui/Badge'
import { formatDate } from '@/utils/helpers'
import { ROUTES } from '@/constants/app'

const STATUS_TABS = [
  { value: 'pending', label: 'Pending', badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  { value: 'approved', label: 'Approved', badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300' },
  { value: 'admitted', label: 'Admitted', badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
  { value: 'rejected', label: 'Rejected', badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300' },
]

const AdmissionsManagementPage = () => {
  const navigate = useNavigate()
  const { toastSuccess, toastError } = useToast()
  const [applications, setApplications] = useState([])
  const [counts, setCounts] = useState({ pending: 0, approved: 0, admitted: 0, rejected: 0 })
  const [meta, setMeta] = useState({})
  const [loading, setLoading] = useState(true)
  const [classes, setClasses] = useState([])
  const [sections, setSections] = useState([])
  const [loadingSections, setLoadingSections] = useState(false)
  const [admissionOpen, setAdmissionOpen] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [copiedLink, setCopiedLink] = useState('')

  const [filters, setFilters] = useState({
    status: 'pending',
    search: '',
    class_id: '',
    page: 1,
    perPage: 10
  })

  // Modal Visibility States
  const [detailModal, setDetailModal] = useState(false)
  const [approvalModal, setApprovalModal] = useState(false)
  const [admitModal, setAdmitModal] = useState(false)
  const [credentialsModal, setCredentialsModal] = useState(false)
  const [emailModal, setEmailModal] = useState(false)
  const [rejectModal, setRejectModal] = useState(false)

  // Data States
  const [selectedApp, setSelectedApp] = useState(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(null)
  const [viewingDocKey, setViewingDocKey] = useState(null)
  const [approving, setApproving] = useState(false)
  const [approvalRemarks, setApprovalRemarks] = useState('')
  const [admitting, setAdmitting] = useState(false)
  const [admittedResult, setAdmittedResult] = useState(null)
  const [copiedCred, setCopiedCred] = useState('')
  const [admissionData, setAdmissionData] = useState({
    admission_no: '',
    section_id: '',
    roll_number: ''
  })
  const [emailData, setEmailData] = useState({ subject: '', message: '' })
  const [sendingEmail, setSendingEmail] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')

  const fetchApplications = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getApplications(filters)
      setApplications(res.data?.applications || [])
      if (res.data?.counts) setCounts(res.data.counts)
      setMeta(res.data?.meta || {})
    } catch (err) {
      toastError(err.response?.data?.message || err.message || 'Failed to load applications')
    } finally {
      setLoading(false)
    }
  }, [filters, toastError])

  const fetchSections = async (classId) => {
    if (!classId) return
    setLoadingSections(true)
    try {
      const res = await api.get(`/classes/${classId}/sections`)
      setSections(res.data || [])
    } catch {
      toastError('Failed to load sections for this class')
    } finally {
      setLoadingSections(false)
    }
  }

  const fetchAdmissionStatus = async () => {
    try {
      const res = await api.get('/settings')
      setAdmissionOpen(!!res.data?.online_admission_open)
    } catch { /* ignore */ }
  }

  const handleToggleAdmission = async () => {
    setToggling(true)
    try {
      const next = !admissionOpen
      await api.put('/settings', { online_admission_open: next })
      setAdmissionOpen(next)
      toastSuccess(`Online admission portal ${next ? 'OPENED' : 'CLOSED'}`)
    } catch {
      toastError('Failed to update admission status')
    } finally {
      setToggling(false)
    }
  }

  useEffect(() => {
    fetchApplications()
  }, [fetchApplications])

  useEffect(() => {
    getClasses().then(res => setClasses(res.data?.classes || []))
    fetchAdmissionStatus()
  }, [])

  // Load authenticated applicant passport photo when Detail modal opens
  useEffect(() => {
    let active = true
    let createdUrl = null

    if (detailModal && selectedApp?.id && selectedApp?.student_data?.documents?.photo) {
      api.get(`/applications/${selectedApp.id}/documents/photo`, { responseType: 'blob' })
        .then((blob) => {
          if (!active) return
          const imageBlob = blob instanceof Blob ? blob : new Blob([blob])
          createdUrl = window.URL.createObjectURL(imageBlob)
          setPhotoPreviewUrl(createdUrl)
        })
        .catch(() => {
          if (active) setPhotoPreviewUrl(null)
        })
    } else {
      setPhotoPreviewUrl(null)
    }

    return () => {
      active = false
      if (createdUrl) window.URL.revokeObjectURL(createdUrl)
    }
  }, [detailModal, selectedApp])

  const handleCopyPortalUrl = async (path, key) => {
    const url = `${window.location.origin}${path}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedLink(key)
      setTimeout(() => setCopiedLink(''), 1800)
      toastSuccess('Link copied to clipboard')
    } catch {
      toastError('Could not copy link')
    }
  }

  const handleViewDocument = async (appId, docKey) => {
    setViewingDocKey(docKey)
    try {
      const blob = await api.get(`/applications/${appId}/documents/${docKey}`, { responseType: 'blob' })
      const fileBlob = blob instanceof Blob ? blob : new Blob([blob])
      const url = window.URL.createObjectURL(fileBlob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => window.URL.revokeObjectURL(url), 60000)
    } catch (err) {
      toastError(err.response?.data?.message || err.message || 'Unable to open document')
    } finally {
      setViewingDocKey(null)
    }
  }

  const handleCopyValue = async (val, label) => {
    if (!val) return
    try {
      await navigator.clipboard.writeText(val)
      setCopiedCred(label)
      setTimeout(() => setCopiedCred(''), 1800)
    } catch { /* ignore */ }
  }

  const handleShowDetails = (app) => {
    setSelectedApp(app)
    setDetailModal(true)
  }

  const handleStartEmail = (app) => {
    setSelectedApp(app)
    setDetailModal(false)
    setEmailModal(true)
  }

  const handleApproveOnly = (app) => {
    setSelectedApp(app)
    setApprovalRemarks('')
    setDetailModal(false)
    setApprovalModal(true)
  }

  const handleStartAdmission = (app) => {
    setSelectedApp(app)
    setDetailModal(false)

    setAdmissionData({ admission_no: 'Loading...', section_id: '', roll_number: '' })
    api.get('/applications/next-admission-no')
      .then(res => setAdmissionData(prev => ({ ...prev, admission_no: res.data.next_admission_no })))
      .catch(() => {
        setAdmissionData(prev => ({ ...prev, admission_no: `ADM-${new Date().getFullYear()}-XXXX` }))
        toastError('Failed to fetch next admission number')
      })

    fetchSections(app.class_id)
    setAdmitModal(true)
  }

  const handleStartRejection = (app) => {
    setSelectedApp(app)
    setDetailModal(false)
    setRejectionReason('')
    setRejectModal(true)
  }

  const onRejectSubmit = async (e) => {
    e.preventDefault()
    if (!rejectionReason.trim()) return toastError('Please provide a reason')

    setRejecting(true)
    try {
      await updateApplicationStatus(selectedApp.id, {
        status: 'rejected',
        remarks: rejectionReason.trim()
      })
      toastSuccess('Application rejected and notification sent.')
      setRejectModal(false)
      setSelectedApp(null)
      fetchApplications()
    } catch (err) {
      toastError(err.response?.data?.message || err.message || 'Rejection failed')
    } finally {
      setRejecting(false)
    }
  }

  const onApproveSubmit = async (e) => {
    e.preventDefault()
    setApproving(true)
    try {
      await updateApplicationStatus(selectedApp.id, {
        status: 'approved',
        remarks: approvalRemarks.trim() || 'Application Approved'
      })
      toastSuccess('Application approved! Applicant has been notified.')
      setApprovalModal(false)
      setSelectedApp(null)
      fetchApplications()
    } catch (err) {
      toastError(err.response?.data?.message || err.message || 'Approval failed')
    } finally {
      setApproving(false)
    }
  }

  const onAdmitSubmit = async (e, override = false) => {
    if (e) e.preventDefault()
    setAdmitting(true)
    try {
      const payload = override ? { ...admissionData, override_capacity: true } : admissionData
      const res = await api.post(`/applications/${selectedApp.id}/admit`, payload)
      toastSuccess('Student admitted successfully!')
      setAdmitModal(false)
      setSelectedApp(null)
      setAdmittedResult(res.data || null)
      setCredentialsModal(Boolean(res.data))
      fetchApplications()
    } catch (err) {
      const isCapacityWarning = err.response?.data?.errors?.[0]?.capacityWarning || err.errors?.[0]?.capacityWarning
      if (isCapacityWarning) {
        const confirmOverride = window.confirm(
          `${err.response?.data?.message || err.message || 'Section is at full capacity.'}\n\nDo you want to override and admit anyway?`
        )
        if (confirmOverride) {
          onAdmitSubmit(null, true)
          return
        }
      } else {
        toastError(err.response?.data?.message || err.message || 'Admission failed')
      }
    } finally {
      setAdmitting(false)
    }
  }

  const handleSendEmail = async (e) => {
    e.preventDefault()
    setSendingEmail(true)
    try {
      await api.post(`/applications/${selectedApp.id}/email`, emailData)
      toastSuccess('Email sent to applicant!')
      setEmailModal(false)
      setSelectedApp(null)
      setEmailData({ subject: '', message: '' })
    } catch (err) {
      toastError(err.response?.data?.message || err.message || 'Failed to send email')
    } finally {
      setSendingEmail(false)
    }
  }

  const columns = [
    {
      header: 'Reference',
      accessor: 'reference_no',
      render: (val) => <span className="font-mono text-xs font-bold text-primary">{val}</span>
    },
    {
      header: 'Student Name',
      accessor: 'student_data',
      render: (data) => (
        <div className="flex flex-col">
          <span className="font-medium text-text-primary">{data.first_name} {data.last_name}</span>
          <span className="text-xs text-text-muted">{data.email || data.father_email || data.mother_email || '--'}</span>
        </div>
      )
    },
    {
      header: 'Applying For',
      render: (_, row) => (
        <div className="flex flex-col">
          <span className="text-sm font-medium">{row.class_name}</span>
          <span className="text-xs text-text-muted">{row.session_name}</span>
        </div>
      )
    },
    {
      header: 'Date Applied',
      accessor: 'created_at',
      render: (val) => <span className="text-sm text-text-secondary">{formatDate(val)}</span>
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (val) => (
        <Badge variant={
          val === 'pending' ? 'warning' :
          val === 'approved' ? 'primary' :
          val === 'admitted' ? 'success' : 'danger'
        }>
          {val.toUpperCase()}
        </Badge>
      )
    },
    {
      header: 'Actions',
      className: 'text-right',
      render: (_, row) => {
        const hasAnyEmail = Boolean(row.student_data?.email || row.student_data?.father_email || row.student_data?.mother_email)
        return (
          <div className="flex justify-end gap-2">
            {hasAnyEmail && (
              <Button
                variant="ghost"
                size="xs"
                icon={Mail}
                onClick={() => handleStartEmail(row)}
                title="Send Email"
              />
            )}
            {row.status === 'pending' && (
              <>
                <Button
                  variant="primary"
                  size="xs"
                  icon={CheckCircle}
                  onClick={() => handleApproveOnly(row)}
                >
                  Approve
                </Button>
                <Button
                  variant="danger"
                  size="xs"
                  icon={XCircle}
                  onClick={() => handleStartRejection(row)}
                >
                  Reject
                </Button>
              </>
            )}
            {row.status === 'approved' && (
              <Button
                variant="success"
                size="xs"
                icon={GraduationCap}
                onClick={() => handleStartAdmission(row)}
              >
                Admit
              </Button>
            )}
            <Button variant="ghost" size="xs" icon={Eye} onClick={() => handleShowDetails(row)}>
              Details
            </Button>
          </div>
        )
      }
    }
  ]

  const recipientEmail = selectedApp
    ? (selectedApp.student_data?.email || selectedApp.student_data?.father_email || selectedApp.student_data?.mother_email)
    : ''

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <PageHeader
          title="Admission Applications"
          subtitle="Manage public online applications and enroll approved applicants"
          icon={ClipboardList}
          className="flex-1"
        />

        <div className="flex flex-wrap items-center gap-3">
          {/* Quick Public Portal Share Links */}
          <div className="flex items-center gap-2 bg-surface px-3 py-2 rounded-2xl border border-border shadow-sm">
            <button
              type="button"
              onClick={() => handleCopyPortalUrl(ROUTES.ADMISSIONS, 'apply')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-primary transition-colors"
              title="Copy public admission form link"
            >
              {copiedLink === 'apply' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              Apply Link
            </button>
            <span className="h-4 w-px bg-border" />
            <button
              type="button"
              onClick={() => handleCopyPortalUrl(ROUTES.ADMISSION_STATUS, 'status')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-primary transition-colors"
              title="Copy application tracking link"
            >
              {copiedLink === 'status' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              Track Link
            </button>
            <span className="h-4 w-px bg-border" />
            <a
              href={ROUTES.ADMISSIONS}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              title="Open public portal in new tab"
            >
              Open <ExternalLink size={12} />
            </a>
          </div>

          {/* Open / Closed Toggle */}
          <div className="flex items-center gap-4 bg-surface p-3 rounded-2xl border border-border shadow-sm">
            <div className="flex flex-col">
              <span className="text-[10px] font-black uppercase text-text-muted tracking-widest">Portal Status</span>
              <span className={`text-xs font-bold ${admissionOpen ? 'text-success' : 'text-danger'}`}>
                {admissionOpen ? 'OPEN FOR PUBLIC' : 'CLOSED TO PUBLIC'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleAdmission}
              disabled={toggling}
              aria-label="Toggle public online admission portal"
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${admissionOpen ? 'bg-success' : 'bg-slate-300 dark:bg-slate-600'}`}
            >
              <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${admissionOpen ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Status Summary Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STATUS_TABS.map((tab) => {
          const isActive = filters.status === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilters(f => ({ ...f, status: tab.value, page: 1 }))}
              className={`flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-all ${
                isActive
                  ? 'bg-primary/10 border-primary shadow-sm'
                  : 'bg-surface border-border hover:bg-surface-raised'
              }`}
            >
              <span className={`text-sm font-bold ${isActive ? 'text-primary' : 'text-text-primary'}`}>
                {tab.label}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${tab.badgeClass}`}>
                {counts[tab.value] ?? 0}
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-surface p-4 rounded-xl border border-border">
        <Input
          placeholder="Search ref, name, email..."
          icon={Search}
          value={filters.search}
          onChange={(e) => setFilters(f => ({ ...f, search: e.target.value, page: 1 }))}
        />
        <Select
          placeholder="All Classes"
          value={filters.class_id}
          onChange={(e) => setFilters(f => ({ ...f, class_id: e.target.value, page: 1 }))}
          options={classes.map(c => {
            const streamPart = c.stream && c.stream !== 'regular'
              ? ` (${c.stream.charAt(0).toUpperCase() + c.stream.slice(1)})`
              : ''
            return { value: c.id, label: `${c.display_name || c.name}${streamPart}` }
          })}
        />
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => setFilters({ status: 'pending', search: '', class_id: '', page: 1, perPage: 10 })}>
            Reset Filters
          </Button>
          {meta.total > 0 && (
            <div className="text-[10px] font-black uppercase text-text-muted bg-surface-raised px-2.5 py-1 rounded-lg border border-border">
              {meta.total} Records
            </div>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={applications}
        loading={loading}
        pagination={{
          currentPage: meta.page,
          totalPages: meta.totalPages,
          total: meta.total,
          onPageChange: (p) => setFilters(f => ({ ...f, page: p }))
        }}
        emptyMessage="No applications found matching your filters."
      />

      {/* Detail Modal */}
      <Modal
        open={detailModal}
        onClose={() => { setDetailModal(false); setSelectedApp(null); }}
        title="Application Details"
        size="lg"
      >
        {selectedApp && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between p-4 bg-surface-alt rounded-xl border border-border">
              <div className="flex items-center gap-3 min-w-0">
                {photoPreviewUrl ? (
                  <img
                    src={photoPreviewUrl}
                    alt="Applicant"
                    className="h-14 w-14 rounded-xl object-cover border border-border shrink-0"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-xl bg-primary-soft flex items-center justify-center text-primary shrink-0">
                    <User size={24} />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-text-primary truncate">
                    {selectedApp.student_data.first_name} {selectedApp.student_data.last_name}
                  </h3>
                  <span className="text-xs font-mono text-text-muted">Ref: {selectedApp.reference_no}</span>
                </div>
              </div>
              <Badge variant={
                selectedApp.status === 'pending' ? 'warning' :
                selectedApp.status === 'approved' ? 'primary' :
                selectedApp.status === 'admitted' ? 'success' : 'danger'
              }>
                {selectedApp.status.toUpperCase()}
              </Badge>
            </div>

            {selectedApp.remarks && (
              <div className="p-3.5 rounded-xl bg-surface-raised border border-border text-xs">
                <span className="font-bold uppercase tracking-wider text-text-muted block mb-1">Review Remarks</span>
                <span className="text-text-primary">{selectedApp.remarks}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Section title="Student Identity" icon={User}>
                <InfoRow label="Gender" value={selectedApp.student_data.gender} />
                <InfoRow label="Date of Birth" value={selectedApp.student_data.date_of_birth} />
                <InfoRow label="Aadhar No" value={selectedApp.student_data.aadhar_no} />
                <InfoRow label="Nationality" value={selectedApp.student_data.nationality} />
                <InfoRow label="Religion" value={selectedApp.student_data.religion} />
                <InfoRow label="Caste" value={selectedApp.student_data.caste} />
                <InfoRow label="Mother Tongue" value={selectedApp.student_data.mother_tongue} />
                <InfoRow label="Blood Group" value={selectedApp.student_data.blood_group} />
                <InfoRow label="Stream" value={selectedApp.student_data.stream} />
                <InfoRow label="Medium" value={selectedApp.student_data.medium} />
                <InfoRow
                  label="Hostel"
                  value={selectedApp.student_data.is_hostel === true || selectedApp.student_data.is_hostel === 'yes' ? 'Yes' : 'No'}
                />
                <InfoRow
                  label="Distance"
                  value={selectedApp.student_data.distance_km ? `${selectedApp.student_data.distance_km} km` : null}
                />
                <InfoRow label="PEN No" value={selectedApp.student_data.pen_no} />
                <InfoRow label="APAAR ID" value={selectedApp.student_data.apaar_id} />
                <InfoRow label="ID Marks" value={selectedApp.student_data.identification_marks} colSpan="col-span-2" />
              </Section>

              <Section title="Applying For" icon={GraduationCap}>
                <InfoRow label="Class" value={selectedApp.class_name} />
                <InfoRow label="Session" value={selectedApp.session_name} />
                <InfoRow label="Joining Type" value={selectedApp.student_data.joining_type} />
                <InfoRow label="Applied On" value={formatDate(selectedApp.created_at)} />
              </Section>

              <Section title="Contact & Addresses" icon={MapPin}>
                <InfoRow label="Student Email" value={selectedApp.student_data.email} colSpan="col-span-2" />
                <InfoRow label="Phone" value={selectedApp.student_data.phone} />
                <InfoRow label="Emergency Contact" value={selectedApp.student_data.emergency_contact} />
                <InfoRow
                  label="Current Address"
                  value={[
                    selectedApp.student_data.address,
                    selectedApp.student_data.village,
                    selectedApp.student_data.post_office ? `P.O. ${selectedApp.student_data.post_office}` : '',
                    selectedApp.student_data.police_station ? `P.S. ${selectedApp.student_data.police_station}` : '',
                    selectedApp.student_data.district,
                    selectedApp.student_data.state,
                    selectedApp.student_data.pincode,
                  ].filter(Boolean).join(', ')}
                  colSpan="col-span-2"
                />
                <InfoRow
                  label="Permanent Address"
                  value={
                    selectedApp.student_data.is_permanent_same
                      ? 'Same as Current Address'
                      : [
                          selectedApp.student_data.perm_address,
                          selectedApp.student_data.perm_village,
                          selectedApp.student_data.perm_district,
                          selectedApp.student_data.perm_state,
                          selectedApp.student_data.perm_pincode,
                        ].filter(Boolean).join(', ')
                  }
                  colSpan="col-span-2"
                />
              </Section>

              <Section title="Family Details" icon={Users}>
                <InfoRow label="Father's Name" value={selectedApp.student_data.father_name} />
                <InfoRow label="Father's Phone" value={selectedApp.student_data.father_phone} />
                <InfoRow label="Father's Email (Parent Login)" value={selectedApp.student_data.father_email} colSpan="col-span-2" />
                <InfoRow label="Father's Aadhaar" value={selectedApp.student_data.father_aadhar} />
                <InfoRow label="Annual Income" value={selectedApp.student_data.father_annual_income} />
                <InfoRow label="Mother's Name" value={selectedApp.student_data.mother_name} />
                <InfoRow label="Mother's Phone" value={selectedApp.student_data.mother_phone} />
                <InfoRow label="Mother's Qualification" value={selectedApp.student_data.mother_qualification} />
                <InfoRow label="Mother's Occupation" value={selectedApp.student_data.mother_occupation} />
                <InfoRow label="Guardian" value={selectedApp.student_data.guardian_name} />
                <InfoRow label="Guardian Relation" value={selectedApp.student_data.guardian_relation} />
                <InfoRow label="Guardian Phone" value={selectedApp.student_data.guardian_phone} />
              </Section>

              <Section title="Previous Education" icon={BookOpen}>
                <InfoRow label="Previous School" value={selectedApp.student_data.prev_school_name} colSpan="col-span-2" />
                <InfoRow label="Last Class" value={selectedApp.student_data.prev_class} />
                <InfoRow label="Year" value={selectedApp.student_data.prev_year} />
                <InfoRow label="Grade / %" value={selectedApp.student_data.prev_percentage} />
                <InfoRow label="Prev. Attendance" value={selectedApp.student_data.prev_attendance_days} />
              </Section>

              {selectedApp.student_data.documents && Object.keys(selectedApp.student_data.documents).length > 0 && (
                <Section title="Documents" icon={ClipboardList}>
                  {Object.entries(selectedApp.student_data.documents).map(([key]) => (
                    <div key={key} className="col-span-2 flex items-center justify-between p-2.5 bg-surface rounded-lg border border-border">
                      <span className="text-xs font-bold text-text-muted capitalize">{key.replace(/_/g, ' ')}</span>
                      <button
                        type="button"
                        disabled={viewingDocKey === key}
                        onClick={() => handleViewDocument(selectedApp.id, key)}
                        className="text-xs text-primary font-bold hover:underline flex items-center gap-1 disabled:opacity-50"
                      >
                        {viewingDocKey === key ? 'Opening...' : 'View'} <ArrowRight size={12} />
                      </button>
                    </div>
                  ))}
                </Section>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              {recipientEmail && (
                <Button variant="ghost" icon={Mail} onClick={() => handleStartEmail(selectedApp)}>Message</Button>
              )}
              {selectedApp.status === 'pending' && (
                <>
                  <Button variant="danger" onClick={() => handleStartRejection(selectedApp)}>Reject</Button>
                  <Button variant="primary" onClick={() => handleApproveOnly(selectedApp)}>Approve Application</Button>
                </>
              )}
              {selectedApp.status === 'approved' && (
                <Button variant="success" onClick={() => handleStartAdmission(selectedApp)}>Finalize Admission</Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Email Modal */}
      <Modal
        open={emailModal}
        onClose={() => { setEmailModal(false); setSelectedApp(null); }}
        title="Send Email to Applicant"
        size="md"
      >
        <form onSubmit={handleSendEmail} className="flex flex-col gap-6">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              To: <span className="font-bold">{selectedApp?.student_data.first_name} {selectedApp?.student_data.last_name}</span> ({recipientEmail || 'No email'})
            </p>
            <Input
              label="Subject"
              required
              value={emailData.subject}
              onChange={(e) => setEmailData(d => ({ ...d, subject: e.target.value }))}
              placeholder="e.g. Interview Schedule"
            />
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-text-muted uppercase tracking-wider">Message</label>
              <textarea
                className="w-full p-4 bg-surface border border-border rounded-xl focus:ring-2 focus:ring-primary outline-none min-h-[150px] text-sm"
                required
                value={emailData.message}
                onChange={(e) => setEmailData(d => ({ ...d, message: e.target.value }))}
                placeholder="Type your message here..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button variant="ghost" onClick={() => { setEmailModal(false); setSelectedApp(null); }}>Cancel</Button>
            <Button type="submit" variant="primary" loading={sendingEmail} icon={Mail}>
              Send Email
            </Button>
          </div>
        </form>
      </Modal>

      {/* Approval Modal */}
      <Modal
        open={approvalModal}
        onClose={() => { setApprovalModal(false); setSelectedApp(null); }}
        title="Approve Application"
        size="md"
      >
        <form onSubmit={onApproveSubmit} className="flex flex-col gap-6">
          <div className="p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl flex items-start gap-3">
            <Info className="text-blue-500 mt-0.5 shrink-0" size={20} />
            <p className="text-sm text-blue-800 dark:text-blue-200 leading-relaxed">
              Approving this application notifies the family via email to visit the school for document verification and final enrollment.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-text-muted uppercase tracking-wider">Remarks / Instructions (Optional)</label>
            <textarea
              className="w-full p-3 bg-surface border border-border rounded-xl focus:ring-2 focus:ring-primary outline-none min-h-[90px] text-sm"
              value={approvalRemarks}
              onChange={(e) => setApprovalRemarks(e.target.value)}
              placeholder="e.g. Bring original birth certificate and TC between 10 AM - 2 PM"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button variant="ghost" onClick={() => { setApprovalModal(false); setSelectedApp(null); }} disabled={approving}>Cancel</Button>
            <Button type="submit" variant="primary" loading={approving} icon={CheckCircle}>
              Confirm Approval
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admission Modal */}
      <Modal
        open={admitModal}
        onClose={() => { setAdmitModal(false); setSelectedApp(null); }}
        title="Finalize Admission"
        size="md"
      >
        <form onSubmit={onAdmitSubmit} className="flex flex-col gap-6">
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-xl flex items-start gap-3">
            <GraduationCap className="text-emerald-500 mt-0.5 shrink-0" size={20} />
            <p className="text-sm text-emerald-800 dark:text-emerald-200 leading-relaxed">
              Confirming creates the student record, enrolls them in the selected section, assigns class core subjects, and links uploaded documents.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <Input
              label="Admission Number"
              required
              value={admissionData.admission_no}
              onChange={(e) => setAdmissionData(d => ({ ...d, admission_no: e.target.value }))}
              placeholder="e.g. ADM-2024-0001"
            />

            <Select
              label="Assign Section"
              required
              value={admissionData.section_id}
              onChange={(e) => setAdmissionData(d => ({ ...d, section_id: e.target.value }))}
              options={sections.map(s => {
                const cap = Number(s.capacity || 0)
                const enrolled = Number(s.enrolled_count || 0)
                const fullTag = cap > 0 && enrolled >= cap ? ' — Full' : ''
                return {
                  label: `Section ${s.name} (${enrolled}/${cap}${fullTag})`,
                  value: s.id
                }
              })}
              placeholder={loadingSections ? 'Loading sections...' : 'Select section'}
              disabled={loadingSections}
            />

            <Input
              label="Roll Number (Optional)"
              value={admissionData.roll_number}
              onChange={(e) => setAdmissionData(d => ({ ...d, roll_number: e.target.value }))}
              placeholder="Leave blank for auto-assign"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button variant="ghost" onClick={() => { setAdmitModal(false); setSelectedApp(null); }} disabled={admitting}>Cancel</Button>
            <Button type="submit" variant="success" loading={admitting} icon={CheckCircle}>
              Admit Student
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admitted Credentials Modal */}
      <Modal
        open={credentialsModal}
        onClose={() => { setCredentialsModal(false); setAdmittedResult(null); }}
        title="Student Admitted — Portal Credentials"
        size="md"
      >
        {admittedResult && (
          <div className="flex flex-col gap-5">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-start gap-3">
              <KeyRound className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" size={20} />
              <div className="text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
                <p className="font-bold text-sm">
                  {admittedResult.first_name} {admittedResult.last_name} has been admitted!
                </p>
                <p>Share these credentials with the family now. Passwords are shown once.</p>
              </div>
            </div>

            <div className="space-y-3">
              <CredentialBox
                label="Student Admission No."
                value={admittedResult.admission_no}
                copied={copiedCred === 'adm'}
                onCopy={() => handleCopyValue(admittedResult.admission_no, 'adm')}
              />
              <CredentialBox
                label="Student Password"
                value={admittedResult.password}
                copied={copiedCred === 'spwd'}
                onCopy={() => handleCopyValue(admittedResult.password, 'spwd')}
              />
              <CredentialBox
                label="Parent Portal Email"
                value={admittedResult.parentEmail}
                copied={copiedCred === 'pemail'}
                onCopy={() => handleCopyValue(admittedResult.parentEmail, 'pemail')}
              />
              <CredentialBox
                label="Parent Portal Password"
                value={
                  admittedResult.parentAccountCreated
                    ? admittedResult.parentPassword
                    : 'Existing parent account (use current password)'
                }
                copied={copiedCred === 'ppwd'}
                onCopy={admittedResult.parentAccountCreated ? () => handleCopyValue(admittedResult.parentPassword, 'ppwd') : null}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <Button variant="ghost" onClick={() => { setCredentialsModal(false); setAdmittedResult(null); }}>
                Close
              </Button>
              {admittedResult.studentId && (
                <Button
                  variant="primary"
                  icon={Eye}
                  onClick={() => navigate(`${ROUTES.STUDENTS}/${admittedResult.studentId}`)}
                >
                  View Student Profile
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Rejection Modal */}
      <Modal
        open={rejectModal}
        onClose={() => { setRejectModal(false); setSelectedApp(null); }}
        title="Reject Application"
        size="md"
      >
        <form onSubmit={onRejectSubmit} className="flex flex-col gap-6">
          <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-start gap-3">
            <XCircle className="text-red-500 mt-0.5 shrink-0" size={20} />
            <p className="text-sm text-red-800 dark:text-red-200 leading-relaxed">
              Rejecting this application sends a notification to the applicant and displays the reason below when they track their status.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-text-muted uppercase tracking-wider">Reason for Rejection <span className="text-red-500">*</span></label>
            <textarea
              className="w-full p-4 bg-surface border border-border rounded-xl focus:ring-2 focus:ring-red-500 outline-none min-h-[120px] text-sm"
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Incomplete documentation, Seat unavailable, etc."
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button variant="ghost" onClick={() => { setRejectModal(false); setSelectedApp(null); }} disabled={rejecting}>Cancel</Button>
            <Button type="submit" variant="danger" loading={rejecting} icon={XCircle}>
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

const CredentialBox = ({ label, value, copied, onCopy }) => (
  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-border bg-surface-raised">
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p>
      <p className="text-sm font-semibold text-text-primary break-all">{value || '--'}</p>
    </div>
    {onCopy && (
      <button
        type="button"
        onClick={onCopy}
        className="p-2 rounded-lg border border-border bg-surface text-text-secondary hover:text-primary shrink-0"
        title={`Copy ${label}`}
      >
        {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
      </button>
    )}
  </div>
)

const Section = ({ title, icon: Icon, children }) => (
  <div className="flex flex-col gap-4">
    <div className="flex items-center gap-2 pb-2 border-b border-border">
      <Icon size={16} className="text-primary" />
      <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">{title}</h4>
    </div>
    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
      {children}
    </div>
  </div>
)

const InfoRow = ({ label, value, colSpan = 'col-span-1' }) => (
  <div className={`flex flex-col gap-0.5 min-w-0 ${colSpan}`}>
    <span className="text-[10px] font-bold text-text-muted uppercase tracking-tight">{label}</span>
    <span className="text-sm font-medium text-text-primary break-words">{value || '--'}</span>
  </div>
)

export default AdmissionsManagementPage
