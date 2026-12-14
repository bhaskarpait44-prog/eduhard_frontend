import { useEffect, useMemo, useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import Badge from '@/components/ui/Badge'

const getTodayLocalDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const buildInitialForm = (initialData, sections) => {
  if (initialData) {
    return {
      section_key: `${initialData.class_id}:${initialData.section_id}`,
      subject_id: String(initialData.subject_id || ''),
      title: initialData.title || '',
      description: initialData.description || '',
      due_date: initialData.due_date ? String(initialData.due_date).slice(0, 10) : getTodayLocalDate(),
      submission_type: initialData.submission_type || 'written',
      max_marks: initialData.max_marks ?? '',
      attachment_path: initialData.attachment_path || '',
      status: initialData.status || 'active',
    }
  }
  const firstSection = sections[0]
  return {
    section_key: firstSection ? `${firstSection.class_id}:${firstSection.section_id}` : '',
    subject_id: '',
    title: '',
    description: '',
    due_date: getTodayLocalDate(),
    submission_type: 'written',
    max_marks: '',
    attachment_path: '',
    status: 'active',
  }
}

const HomeworkForm = ({
  open,
  onClose,
  onSubmit,
  loading,
  sections,
  getSectionSubjects,
  initialData = null,
}) => {
  const syncKey = open ? `${initialData?.id || 'new'}:${sections.length}` : 'closed'
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey)
  const [form, setForm] = useState(() => buildInitialForm(initialData, sections))
  const [fieldErrors, setFieldErrors] = useState({})
  const [subjectOptions, setSubjectOptions] = useState([])
  const [loadingSubjects, setLoadingSubjects] = useState(false)

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey)
    if (open) {
      setForm(buildInitialForm(initialData, sections))
      setFieldErrors({})
    }
  }

  useEffect(() => {
    let active = true

    if (!open || !form.section_key) {
      return () => { active = false }
    }

    const section = sections.find((item) => `${item.class_id}:${item.section_id}` === form.section_key)
    if (!section) {
      return () => { active = false }
    }

    Promise.resolve()
      .then(() => {
        if (active) setLoadingSubjects(true)
        return getSectionSubjects({
          classId: section.class_id,
          sectionId: section.section_id,
          isClassTeacher: section.is_class_teacher,
        })
      })
      .then((rows) => {
        if (!active) return
        const options = rows.map((subject) => ({
          value: String(subject.id),
          label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
        }))
        setSubjectOptions(options)
        setForm((prev) => ({
          ...prev,
          subject_id: options.some((option) => option.value === prev.subject_id)
            ? prev.subject_id
            : (options[0]?.value || ''),
        }))
      })
      .catch(() => {
        if (active) setSubjectOptions([])
      })
      .finally(() => {
        if (active) setLoadingSubjects(false)
      })

    return () => { active = false }
  }, [form.section_key, getSectionSubjects, open, sections])

  const selectedSection = useMemo(() => (
    sections.find((item) => `${item.class_id}:${item.section_id}` === form.section_key) || null
  ), [form.section_key, sections])

  const handleSubmit = async (event) => {
    event?.preventDefault()
    const errs = {}
    if (!selectedSection) errs.section_key = 'Please select a class and section.'
    if (!form.subject_id) errs.subject_id = 'Please select a subject.'
    if (!form.title.trim()) errs.title = 'Please enter a homework title.'
    if (!form.due_date) errs.due_date = 'Please pick a due date.'
    if (!form.description.trim()) errs.description = 'Please enter homework instructions.'
    if (form.max_marks !== '' && Number(form.max_marks) < 0) errs.max_marks = 'Max marks cannot be negative.'

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      return
    }

    setFieldErrors({})
    await onSubmit({
      class_id: selectedSection.class_id,
      section_id: selectedSection.section_id,
      subject_id: Number(form.subject_id),
      title: form.title.trim(),
      description: form.description.trim(),
      due_date: form.due_date,
      submission_type: form.submission_type,
      max_marks: form.max_marks === '' ? null : Number(form.max_marks),
      attachment_path: form.attachment_path.trim() || null,
      ...(initialData ? { status: form.status } : {}),
    })
  }

  return (
    <Modal
      open={open}
      onClose={() => !loading && onClose()}
      title={initialData ? 'Edit Homework' : 'Assign Homework'}
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading}>
            {initialData ? 'Save Changes' : 'Assign Homework'}
          </Button>
        </>
      )}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {selectedSection ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={selectedSection.is_class_teacher ? 'green' : 'blue'} dot>
              {selectedSection.is_class_teacher ? 'Class Teacher Access' : 'Subject Teacher Access'}
            </Badge>
            <Badge variant="grey">{selectedSection.class_name} {selectedSection.section_name}</Badge>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label="Class and Section"
            value={form.section_key}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, section_key: event.target.value, subject_id: '' }))
              if (fieldErrors.section_key) setFieldErrors((prev) => ({ ...prev, section_key: null }))
            }}
            options={sections.map((section) => ({ value: `${section.class_id}:${section.section_id}`, label: section.label }))}
            disabled={Boolean(initialData)}
            error={fieldErrors.section_key}
            required
          />
          <Select
            label="Subject"
            value={form.subject_id}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, subject_id: event.target.value }))
              if (fieldErrors.subject_id) setFieldErrors((prev) => ({ ...prev, subject_id: null }))
            }}
            options={subjectOptions}
            placeholder={loadingSubjects ? 'Loading subjects...' : 'Select subject'}
            disabled={loadingSubjects || Boolean(initialData)}
            error={fieldErrors.subject_id}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Title"
            value={form.title}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, title: event.target.value }))
              if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: null }))
            }}
            placeholder="e.g. Chapter 4 Algebra Worksheet"
            error={fieldErrors.title}
            required
          />
          <Input
            type="date"
            label="Due Date"
            value={form.due_date}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, due_date: event.target.value }))
              if (fieldErrors.due_date) setFieldErrors((prev) => ({ ...prev, due_date: null }))
            }}
            error={fieldErrors.due_date}
            required
          />
        </div>

        <Textarea
          label="Instructions & Description"
          value={form.description}
          onChange={(event) => {
            setForm((prev) => ({ ...prev, description: event.target.value }))
            if (fieldErrors.description) setFieldErrors((prev) => ({ ...prev, description: null }))
          }}
          rows={4}
          placeholder="Write clear instructions and exercises for students to complete..."
          error={fieldErrors.description}
          required
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Select
            label="Submission Mode"
            value={form.submission_type}
            onChange={(event) => setForm((prev) => ({ ...prev, submission_type: event.target.value }))}
            options={[
              { value: 'written', label: 'Written (In Class)' },
              { value: 'online', label: 'Online Portal' },
              { value: 'both', label: 'Both (Written / Online)' },
            ]}
            required
          />
          <Input
            type="number"
            min="0"
            step="0.01"
            label="Max Marks (Optional)"
            value={form.max_marks}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, max_marks: event.target.value }))
              if (fieldErrors.max_marks) setFieldErrors((prev) => ({ ...prev, max_marks: null }))
            }}
            placeholder="e.g. 20"
            error={fieldErrors.max_marks}
          />
          {initialData ? (
            <Select
              label="Status"
              value={form.status}
              onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
          ) : (
            <Input
              label="Reference Link / Attachment"
              value={form.attachment_path}
              onChange={(event) => setForm((prev) => ({ ...prev, attachment_path: event.target.value }))}
              placeholder="Optional URL or file path"
            />
          )}
        </div>

        {initialData ? (
          <Input
            label="Reference Link / Attachment"
            value={form.attachment_path}
            onChange={(event) => setForm((prev) => ({ ...prev, attachment_path: event.target.value }))}
            placeholder="Optional URL or file path"
          />
        ) : null}
      </form>
    </Modal>
  )
}

export default HomeworkForm
