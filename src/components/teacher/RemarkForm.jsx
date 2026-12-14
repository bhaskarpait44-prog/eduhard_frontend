import { useMemo, useState } from 'react'
import { MessageSquarePlus } from 'lucide-react'
import Select from '@/components/ui/Select'
import Input from '@/components/ui/Input'
import Textarea from '@/components/ui/Textarea'
import Button from '@/components/ui/Button'

const REMARK_TYPES = [
  { value: 'academic', label: 'Academic' },
  { value: 'behavioral', label: 'Behavioral' },
  { value: 'achievement', label: 'Achievement' },
  { value: 'health', label: 'Health' },
  { value: 'parent_communication', label: 'Parent Communication' },
  { value: 'general', label: 'General' },
]

const VISIBILITY_OPTIONS = [
  { value: 'private', label: 'Private (Teachers Only)' },
  { value: 'share_student', label: 'Share with Student' },
]

const getTodayLocalDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const RemarkForm = ({
  students = [],
  sections = [],
  value,
  onChange,
  onSubmit,
  loading = false,
  submitLabel = 'Submit Remark',
}) => {
  const [sectionFilter, setSectionFilter] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const scopedStudents = useMemo(() => {
    if (!sectionFilter) return students
    return students.filter((s) => `${s.class_id}:${s.section_id}` === sectionFilter)
  }, [students, sectionFilter])

  const studentOptions = useMemo(() => scopedStudents.map((student) => ({
    value: String(student.id),
    label: `${student.first_name} ${student.last_name} · ${student.class_name} ${student.section_name} · Roll #${student.roll_number || '--'}`,
  })), [scopedStudents])

  const handleFormSubmit = (e) => {
    e.preventDefault()
    const errs = {}
    if (!value.student_id) errs.student_id = 'Please select a student.'
    if (!value.remark_type) errs.remark_type = 'Please select a remark type.'
    if (!value.remark_text?.trim()) errs.remark_text = 'Please write the remark before submitting.'

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      return
    }
    setFieldErrors({})
    onSubmit()
  }

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 shadow-sm"
      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
    >
      <div className="flex items-center gap-3 pb-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <div
          className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-brand) 12%, transparent)',
            color: 'var(--color-brand)',
          }}
        >
          <MessageSquarePlus size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-text-primary leading-tight">Add Student Remark</h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Record academic, behavioral, health, or parent communication notes with student visibility controls.
          </p>
        </div>
      </div>

      <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {sections.length > 0 && (
            <Select
              label="Filter by Section (Optional)"
              value={sectionFilter}
              onChange={(event) => {
                const nextSec = event.target.value
                setSectionFilter(nextSec)
                if (nextSec && value.student_id) {
                  const currentStudent = students.find((s) => String(s.id) === String(value.student_id))
                  if (currentStudent && `${currentStudent.class_id}:${currentStudent.section_id}` !== nextSec) {
                    onChange('student_id', '')
                  }
                }
              }}
              options={sections}
              placeholder="All assigned sections"
              className="h-[42px]"
            />
          )}

          <div className={sections.length > 0 ? '' : 'lg:col-span-2'}>
            <Select
              label="Student"
              value={value.student_id}
              onChange={(event) => {
                onChange('student_id', event.target.value)
                if (fieldErrors.student_id) setFieldErrors((prev) => ({ ...prev, student_id: null }))
              }}
              options={studentOptions}
              placeholder="Select student"
              error={fieldErrors.student_id}
              required
              className="h-[42px]"
            />
          </div>

          <Select
            label="Remark Type"
            value={value.remark_type}
            onChange={(event) => {
              onChange('remark_type', event.target.value)
              if (fieldErrors.remark_type) setFieldErrors((prev) => ({ ...prev, remark_type: null }))
            }}
            options={REMARK_TYPES}
            placeholder="Select remark type"
            error={fieldErrors.remark_type}
            required
            className="h-[42px]"
          />

          <Select
            label="Visibility"
            value={value.visibility}
            onChange={(event) => onChange('visibility', event.target.value)}
            options={VISIBILITY_OPTIONS}
            placeholder="Select visibility"
            className="h-[42px]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="lg:col-span-3">
            <Textarea
              label="Remark Note"
              rows={3}
              value={value.remark_text}
              onChange={(event) => {
                onChange('remark_text', event.target.value)
                if (fieldErrors.remark_text) setFieldErrors((prev) => ({ ...prev, remark_text: null }))
              }}
              placeholder="Write detailed observation or feedback here..."
              error={fieldErrors.remark_text}
              required
            />
          </div>
          <div className="flex flex-col justify-between gap-3">
            <Input
              type="date"
              label="Date"
              value={value.date}
              max={getTodayLocalDate()}
              onChange={(event) => onChange('date', event.target.value)}
            />
            <Button type="submit" loading={loading} fullWidth className="h-[42px]">
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    </section>
  )
}

export default RemarkForm
