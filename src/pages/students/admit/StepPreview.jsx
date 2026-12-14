import { useEffect, useMemo } from 'react'
import {
  User,
  MapPin,
  GraduationCap,
  Users,
  FileText,
  KeyRound,
  CheckCircle2,
  Pencil,
  Eye,
  HeartPulse,
  ShieldCheck,
} from 'lucide-react'
import Button from '@/components/ui/Button'
import { DOCUMENT_TYPES } from './StepDocuments'

const DOC_LABELS = Object.fromEntries(DOCUMENT_TYPES.map((d) => [d.id, d.label]))

const formatBytes = (bytes) => {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const SectionCard = ({ icon: Icon, title, subtitle, onEdit, editLabel = 'Edit', editDisabled = false, children }) => (
  <div
    className="rounded-2xl border p-5 space-y-4"
    style={{
      backgroundColor: 'var(--color-surface)',
      borderColor: 'var(--color-border)',
    }}
  >
    <div
      className="flex items-center justify-between gap-3 pb-3 border-b"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'rgba(99, 102, 241, 0.12)', color: 'var(--color-brand)' }}
        >
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-bold tracking-tight" style={{ color: 'var(--color-text-primary)' }}>
            {title}
          </h4>
          {subtitle && (
            <p className="text-xs truncate" style={{ color: 'var(--color-text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {onEdit && !editDisabled && (
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-950/30 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0"
          style={{
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <Pencil size={12} />
          {editLabel}
        </button>
      )}
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5">
      {children}
    </div>
  </div>
)

const PreviewField = ({ label, value, spanFull = false, spanTwo = false, highlight = false }) => (
  <div className={`min-w-0 ${spanFull ? 'sm:col-span-2 lg:col-span-3' : spanTwo ? 'sm:col-span-2' : ''}`}>
    <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
      {label}
    </p>
    <p
      className={`mt-0.5 text-sm font-medium break-words ${highlight ? 'font-bold text-indigo-600 dark:text-indigo-400' : ''}`}
      style={!highlight ? { color: 'var(--color-text-primary)' } : undefined}
    >
      {value !== undefined && value !== null && value !== '' ? (
        value
      ) : (
        <span className="italic font-normal" style={{ color: 'var(--color-text-muted)' }}>
          Not provided
        </span>
      )}
    </p>
  </div>
)

const FamilySubCard = ({ title, fields }) => {
  const hasAny = fields.some((f) => f.value !== undefined && f.value !== null && String(f.value).trim() !== '')
  if (!hasAny) return null
  return (
    <div
      className="sm:col-span-2 lg:col-span-3 rounded-xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-surface-raised)',
        borderColor: 'var(--color-border)',
      }}
    >
      <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
        {title}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
        {fields.map((f) => (
          <PreviewField key={f.label} label={f.label} value={f.value} highlight={f.highlight} />
        ))}
      </div>
    </div>
  )
}

const StepPreview = ({
  formData,
  currentSession,
  isPartialSuccess = false,
  onBack,
  onEditStep,
  onSubmit,
  isSaving,
}) => {
  const photoFile = formData.files?.photo || null
  const photoUrl = useMemo(() => (photoFile ? URL.createObjectURL(photoFile) : null), [photoFile])

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl)
    }
  }, [photoUrl])

  const openDocumentPreview = (file) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  const fullName = [formData.first_name, formData.last_name].filter(Boolean).join(' ')
  const initials = `${formData.first_name?.[0] || ''}${formData.last_name?.[0] || ''}`.toUpperCase() || 'ST'
  const currentAddressText = [
    formData.address,
    formData.village,
    formData.post_office ? `P.O. ${formData.post_office}` : '',
    formData.police_station ? `P.S. ${formData.police_station}` : '',
    formData.city,
    formData.district,
    formData.state,
    formData.pincode,
  ]
    .filter(Boolean)
    .join(', ')

  const permanentAddressText = formData.is_permanent_same
    ? 'Same as Current Address'
    : [
        formData.perm_address,
        formData.perm_village,
        formData.perm_post_office ? `P.O. ${formData.perm_post_office}` : '',
        formData.perm_police_station ? `P.S. ${formData.perm_police_station}` : '',
        formData.perm_city,
        formData.perm_district,
        formData.perm_state,
        formData.perm_pincode,
      ]
        .filter(Boolean)
        .join(', ')

  const fileEntries = formData.files ? Object.entries(formData.files).filter(([, file]) => Boolean(file)) : []
  const streamLabel = formData.stream
    ? formData.stream.charAt(0).toUpperCase() + formData.stream.slice(1)
    : 'Regular'

  return (
    <div className="space-y-5">
      {/* Top Student Summary Hero */}
      <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-6 sm:p-8 shadow-xl shadow-indigo-500/5 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-4 min-w-0">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={fullName}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-indigo-200 dark:border-indigo-800 shrink-0 shadow-sm"
              />
            ) : (
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-lg font-extrabold shrink-0"
                style={{
                  backgroundColor: 'rgba(99, 102, 241, 0.12)',
                  color: 'var(--color-brand)',
                  border: '1px solid rgba(99, 102, 241, 0.25)',
                }}
              >
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-extrabold tracking-tight truncate" style={{ color: 'var(--color-text-primary)' }}>
                  {fullName || 'New Student'}
                </h3>
                {formData.admission_no && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    {formData.admission_no}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                {formData._preview?.class_name && (
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {formData._preview.class_name}
                    {formData._preview?.section_name ? ` • ${formData._preview.section_name}` : ''}
                  </span>
                )}
                <span>• Stream: {streamLabel}</span>
                {currentSession?.name && <span>• Session: {currentSession.name}</span>}
                {formData.gender && <span className="capitalize">• {formData.gender}</span>}
                {formData.date_of_birth && <span>• DOB: {formData.date_of_birth}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck size={14} />
              Final Review
            </span>
          </div>
        </div>

        {/* 1. Identity Details */}
        <SectionCard
          icon={User}
          title="Student Identity"
          subtitle="Legal name, birth details & national IDs"
          onEdit={() => onEditStep?.(1)}
          editDisabled={isPartialSuccess}
        >
          <PreviewField label="Full Name" value={fullName} />
          <PreviewField label="Admission No." value={formData.admission_no} highlight />
          <PreviewField label="Date of Birth" value={formData.date_of_birth} />
          <PreviewField label="Gender" value={formData.gender ? formData.gender.charAt(0).toUpperCase() + formData.gender.slice(1) : ''} />
          <PreviewField label="Aadhaar No." value={formData.aadhar_no} />
          <PreviewField label="Nationality" value={formData.nationality} />
          <PreviewField label="Religion" value={formData.religion} />
          <PreviewField label="Caste" value={formData.caste} />
          <PreviewField label="Mother Tongue" value={formData.mother_tongue} />
          <PreviewField label="PEN No." value={formData.pen_no} />
          <PreviewField label="APAAR ID" value={formData.apaar_id} />
          <PreviewField label="Identification Marks" value={formData.identification_marks} />
        </SectionCard>

        {/* 2. Enrollment & Subjects */}
        <SectionCard
          icon={GraduationCap}
          title="Enrollment & Subjects"
          subtitle="Class placement, stream, logistics & assigned subjects"
          onEdit={() => onEditStep?.(3)}
        >
          <PreviewField label="Class" value={formData._preview?.class_name || formData.class_id} highlight />
          <PreviewField label="Section" value={formData._preview?.section_name || formData.section_id} />
          <PreviewField label="Stream" value={streamLabel} />
          <PreviewField label="Joining Type" value={formData.joining_type?.replace('_', ' ').toUpperCase()} />
          <PreviewField label="Joining Date" value={formData.joined_date} />
          <PreviewField label="Roll Number" value={formData.roll_number || 'Auto-assigned sequentially'} />
          <PreviewField label="Medium" value={formData.medium} />
          <PreviewField label="Hostel Required" value={formData.is_hostel ? 'Yes' : 'No'} />
          <PreviewField label="Distance from School" value={formData.distance_km ? `${formData.distance_km} km` : null} />
          <PreviewField label="Prev. Attendance (Days)" value={formData.prev_attendance_days} />

          <div className="sm:col-span-2 lg:col-span-3 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
              Selected Subjects ({formData.subject_ids?.length || 0})
            </p>
            {formData._preview?.subject_names?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {formData._preview.subject_names.map((name) => (
                  <span
                    key={name}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                  >
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm italic" style={{ color: 'var(--color-text-muted)' }}>
                {formData.subject_ids?.length ? `${formData.subject_ids.length} subject(s) selected` : 'No subjects selected'}
              </p>
            )}
          </div>
        </SectionCard>

        {/* 3. Contact, Address & Medical */}
        <SectionCard
          icon={MapPin}
          title="Contact, Address & Medical"
          subtitle="Residential details & emergency health info"
          onEdit={() => onEditStep?.(2)}
          editDisabled={isPartialSuccess}
        >
          <PreviewField label="Student Email" value={formData.email} />
          <PreviewField label="Student Phone" value={formData.phone} />
          <PreviewField label="Blood Group" value={formData.blood_group} />
          <PreviewField label="Current Address" value={currentAddressText} spanFull />
          <PreviewField label="Permanent Address" value={permanentAddressText} spanFull />
          <PreviewField
            label="Emergency Contact"
            value={
              formData.emergency_contact ? (
                <span className="inline-flex items-center gap-1.5">
                  <HeartPulse size={14} className="text-rose-500 shrink-0" />
                  {formData.emergency_contact}
                </span>
              ) : null
            }
          />
          <PreviewField label="Medical Notes" value={formData.medical_notes} spanTwo />
        </SectionCard>

        {/* 4. Family & Guardian */}
        <SectionCard
          icon={Users}
          title="Family & Guardian Details"
          subtitle="Parent contacts & family portal login link"
          onEdit={() => onEditStep?.(2)}
          editDisabled={isPartialSuccess}
        >
          <FamilySubCard
            title="Father"
            fields={[
              { label: "Father's Name", value: formData.father_name },
              { label: "Father's Phone", value: formData.father_phone },
              { label: "Father's Email (Parent Login)", value: formData.parent_email, highlight: true },
              { label: 'Occupation', value: formData.father_occupation },
              { label: 'Qualification', value: formData.father_qualification },
              { label: 'Aadhaar No.', value: formData.father_aadhar },
              { label: 'Annual Income', value: formData.father_annual_income },
            ]}
          />

          <FamilySubCard
            title="Mother"
            fields={[
              { label: "Mother's Name", value: formData.mother_name },
              { label: "Mother's Phone", value: formData.mother_phone },
              { label: "Mother's Email", value: formData.mother_email },
              { label: 'Occupation', value: formData.mother_occupation },
              { label: 'Qualification', value: formData.mother_qualification },
              { label: 'Aadhaar No.', value: formData.mother_aadhar },
              { label: 'Annual Income', value: formData.mother_annual_income },
            ]}
          />

          <FamilySubCard
            title="Guardian"
            fields={[
              { label: 'Guardian Name', value: formData.guardian_name },
              { label: 'Relation', value: formData.guardian_relation },
              { label: 'Phone', value: formData.guardian_phone },
              { label: 'Email', value: formData.guardian_email, highlight: !formData.parent_email },
              { label: 'Occupation', value: formData.guardian_occupation },
              { label: 'Qualification', value: formData.guardian_qualification },
              { label: 'Aadhaar No.', value: formData.guardian_aadhar },
            ]}
          />
        </SectionCard>

        {/* 5. Portal Access Summary */}
        <SectionCard
          icon={KeyRound}
          title="Portal Access Setup"
          subtitle="Credentials generated upon confirmation"
          onEdit={() => onEditStep?.(5)}
        >
          <PreviewField label="Student Login (Email)" value={formData.email || 'Uses Admission No.'} />
          <PreviewField label="Student Login (Admission No.)" value={formData.admission_no} />
          <PreviewField
            label="Student Password"
            value={formData.password ? 'Custom password set' : 'Auto-generated securely'}
          />
          <PreviewField
            label="Parent Portal Login"
            value={formData.parent_email || formData.guardian_email || formData.mother_email}
            highlight
          />
          <PreviewField
            label="Parent Password"
            value={formData.parent_password ? 'Custom password set (for new account)' : 'Auto-generated (for new account)'}
            spanTwo
          />
        </SectionCard>

        {/* 6. Uploaded Documents */}
        <SectionCard
          icon={FileText}
          title={`Uploaded Documents (${fileEntries.length} of ${DOCUMENT_TYPES.length})`}
          subtitle="Click Preview to inspect any attached scan or PDF"
          onEdit={() => onEditStep?.(4)}
          editLabel="Manage Docs"
        >
          <div className="sm:col-span-2 lg:col-span-3">
            {fileEntries.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {fileEntries.map(([key, file]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--color-surface-raised)',
                      borderColor: 'var(--color-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>
                        {DOC_LABELS[key] || key.replace(/_/g, ' ').toUpperCase()}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }}>
                        {file.name} {file.size ? `• ${formatBytes(file.size)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDocumentPreview(file)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition-colors shrink-0"
                    >
                      <Eye size={13} />
                      Preview
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm italic" style={{ color: 'var(--color-text-muted)' }}>
                No documents attached yet — you can also upload or scan documents later from the student profile.
              </p>
            )}
          </div>
        </SectionCard>

        {/* Ready Banner */}
        <div className="rounded-2xl p-4 flex items-start gap-3 bg-emerald-500/10 border border-emerald-500/25">
          <CheckCircle2 className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" size={20} />
          <div>
            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Ready to admit</p>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
              Confirming will create the student record, enroll them in the selected class/section, assign subjects, and display the generated login credentials.
            </p>
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
        <Button variant="secondary" onClick={onBack}>
          ← Back to Access
        </Button>
        <Button
          onClick={() => onSubmit(formData)}
          loading={isSaving}
          className="shadow-lg shadow-indigo-500/20"
        >
          Confirm & Admit Student
        </Button>
      </div>
    </div>
  )
}

export default StepPreview
