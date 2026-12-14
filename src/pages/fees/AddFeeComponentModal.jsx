import { useEffect, useState, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CheckCircle2,
  LayoutGrid,
  Check,
  IndianRupee,
  CalendarDays,
  Sparkles,
  FileText,
  Receipt,
} from 'lucide-react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import useToast from '@/hooks/useToast'
import { getClasses, getClassOptions } from '@/api/classApi'
import * as feesApi from '@/api/feesApi'
import * as accountantApi from '@/api/accountantApi'
import { formatCurrency } from '@/utils/helpers'

const schema = z.object({
  name: z.string()
    .trim()
    .min(3, 'Name must be at least 3 characters')
    .max(100, 'Name too long'),
  amount: z.string().min(1, 'Amount is required')
    .refine(
      (value) => !Number.isNaN(parseFloat(value)) && parseFloat(value) > 0,
      'Enter a valid amount',
    )
    .refine(v => parseFloat(v) <= 100000, 'Amount cannot exceed ₹1,00,000'),
  frequency: z.enum(['monthly', 'quarterly', 'annual', 'one_time'], {
    required_error: 'Frequency is required',
  }),
  due_day: z.string().refine((value) => {
    const day = parseInt(value, 10)
    return day >= 1 && day <= 28
  }, 'Due day must be between 1 and 28'),
  class_id: z.string().optional(),
  is_optional: z.boolean().optional(),
  remarks: z.string().max(255, 'Remarks too long').optional(),
})

const FREQUENCY_OPTIONS = [
  { value: 'monthly',   label: 'Monthly',   sub: '12 invoices / yr', hint: '12 invoices generated per student (one per month)' },
  { value: 'quarterly', label: 'Quarterly', sub: '4 invoices / yr',  hint: '4 invoices generated per student (every 3 months)' },
  { value: 'annual',    label: 'Annual',    sub: '1 invoice / yr',   hint: '1 annual invoice generated per student for the session' },
  { value: 'one_time',  label: 'One Time',  sub: 'Charged once',     hint: '1 one-time invoice (e.g. admission, ID card, or exam fee)' },
]

const FEE_PRESETS = [
  { name: 'Tuition Fee',   frequency: 'monthly' },
  { name: 'Admission Fee', frequency: 'one_time' },
  { name: 'Exam Fee',      frequency: 'quarterly' },
  { name: 'Transport Fee', frequency: 'monthly' },
  { name: 'Library Fee',   frequency: 'annual' },
  { name: 'Lab Fee',       frequency: 'annual' },
  { name: 'Hostel Fee',    frequency: 'monthly' },
]

const AddFeeComponentModal = ({
  open,
  onClose,
  sessionId,
  classId: preSelectedClass,
  apiMode = 'default',
  onCreated,
  editTarget,
}) => {
  const { toastError } = useToast()
  const [classes, setClasses] = useState([])
  const [isSaving, setIsSaving] = useState(false)
  const [saveProgress, setSaveProgress] = useState(null)
  const [submitSuccess, setSubmitSuccess] = useState(false)

  // Bulk Selection State
  const [isBulk, setIsBulk] = useState(false)
  const [selectedClasses, setSelectedClasses] = useState([])

  useEffect(() => {
    getClasses()
      .then((response) => setClasses(getClassOptions(response)))
      .catch(() => {})
  }, [])

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      amount: '',
      frequency: 'monthly',
      due_day: '10',
      class_id: preSelectedClass || '',
      is_optional: false,
      remarks: '',
    },
  })

  const [rawAmount, frequency, dueDay, isOptional, feeName, selectedClassId] = useWatch({
    control,
    name: ['amount', 'frequency', 'due_day', 'is_optional', 'name', 'class_id'],
  })
  const amount = parseFloat(rawAmount) || 0

  useEffect(() => {
    if (frequency === 'one_time') {
      setValue('due_day', '1')
    }
  }, [frequency, setValue])

  const annualCost = useMemo(() => {
    if (frequency === 'monthly') return amount * 12
    if (frequency === 'quarterly') return amount * 4
    return amount
  }, [amount, frequency])

  const [prevOpen, setPrevOpen] = useState(open)
  const [prevEditTarget, setPrevEditTarget] = useState(editTarget)
  const [prevPreSelectedClass, setPrevPreSelectedClass] = useState(preSelectedClass)

  if (open !== prevOpen || editTarget !== prevEditTarget || preSelectedClass !== prevPreSelectedClass) {
    setPrevOpen(open)
    setPrevEditTarget(editTarget)
    setPrevPreSelectedClass(preSelectedClass)

    if (open) {
      setSubmitSuccess(false)
      setIsBulk(false)
      setSelectedClasses(preSelectedClass ? [preSelectedClass] : [])

      if (editTarget) {
        reset({
          name: editTarget.name,
          amount: String(editTarget.amount),
          frequency: editTarget.frequency,
          due_day: String(editTarget.due_day),
          class_id: String(editTarget.class_id),
          is_optional: !!editTarget.is_optional,
          remarks: editTarget.remarks || '',
        })
      } else {
        reset({
          name: '',
          amount: '',
          frequency: 'monthly',
          due_day: '10',
          class_id: preSelectedClass || '',
          is_optional: false,
          remarks: '',
        })
      }
    }
  }

  const onSubmit = async (data) => {
    if (!editTarget && !isBulk && !data.class_id) {
      setError('class_id', { type: 'manual', message: 'Please select a target class' })
      return
    }

    const targetClassIds = editTarget
      ? [String(editTarget.class_id)]
      : isBulk
        ? selectedClasses
        : [data.class_id]

    if (targetClassIds.length === 0) {
      toastError('Please select at least one class')
      return
    }

    setIsSaving(true)
    try {
      const client = apiMode === 'accountant' ? accountantApi : feesApi
      const createdRows = []
      let lastRes = null
      for (let i = 0; i < targetClassIds.length; i++) {
        if (isBulk) setSaveProgress(`Saving ${i + 1}/${targetClassIds.length}...`)

        const payload = {
          session_id: parseInt(sessionId, 10),
          class_id: parseInt(targetClassIds[i], 10),
          name: data.name.trim(),
          amount: data.amount,
          frequency: data.frequency,
          due_day: parseInt(data.due_day, 10),
          is_optional: !!data.is_optional,
          remarks: data.remarks?.trim() || null,
        }

        if (editTarget) {
          lastRes = await client.updateFeeStructure(editTarget.id, payload)
        } else {
          lastRes = await client.createFeeStructure(payload)
          if (lastRes?.data) createdRows.push(lastRes.data)
        }
      }

      setSubmitSuccess(true)
      onCreated?.(editTarget ? lastRes.data : createdRows)

      setTimeout(() => {
        onClose()
        setSubmitSuccess(false)
        setSaveProgress(null)
      }, 900)
    } catch (error) {
      toastError(error?.message || 'Failed to save component')
    } finally {
      setIsSaving(false)
      setSaveProgress(null)
    }
  }

  const toggleClass = (id) => {
    setSelectedClasses(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    )
  }

  const freqMeta = FREQUENCY_OPTIONS.find(f => f.value === frequency) || FREQUENCY_OPTIONS[0]
  const targetClassCount = editTarget ? 1 : isBulk ? selectedClasses.length : (selectedClassId ? 1 : 0)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editTarget ? 'Edit Fee Component' : 'Add Fee Component'}
      size="md"
      footer={!submitSuccess && (
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={isSaving}>
            {saveProgress || (editTarget ? 'Update Component' : isBulk && selectedClasses.length > 1 ? `Save for ${selectedClasses.length} Classes` : 'Save Component')}
          </Button>
        </>
      )}
    >
      {submitSuccess ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/40 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-4">
            <CheckCircle2 size={32} />
          </div>
          <h3 className="text-lg font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Component {editTarget ? 'Updated' : 'Added'}!
          </h3>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            Updating fee structure table...
          </p>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
          {/* Class Selection */}
          {!editTarget ? (
            <div
              className="rounded-2xl border p-4 space-y-3"
              style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                    Target Class
                  </span>
                  {isBulk && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                      {selectedClasses.length} of {classes.length} selected
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isBulk && classes.length > 0 && (
                    <div className="flex items-center gap-2 text-[11px] font-semibold mr-1">
                      <button
                        type="button"
                        onClick={() => setSelectedClasses(classes.map(c => c.value))}
                        className="hover:underline"
                        style={{ color: 'var(--color-brand)' }}
                      >
                        Select All
                      </button>
                      <span style={{ color: 'var(--color-text-muted)' }}>·</span>
                      <button
                        type="button"
                        onClick={() => setSelectedClasses([])}
                        className="hover:underline"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsBulk(!isBulk)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: isBulk ? 'var(--color-brand)' : 'var(--color-border)',
                      color: isBulk ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                    }}
                  >
                    <LayoutGrid size={13} />
                    <span>Apply to Multiple</span>
                    <div
                      className={`w-7 h-4 rounded-full relative transition-colors ${
                        isBulk ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 w-3 h-3 bg-white rounded-full shadow-sm transition-all ${
                          isBulk ? 'left-3.5' : 'left-0.5'
                        }`}
                      />
                    </div>
                  </button>
                </div>
              </div>

              {isBulk ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[160px] overflow-y-auto pr-1">
                  {classes.map(c => {
                    const checked = selectedClasses.includes(c.value)
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => toggleClass(c.value)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-all ${
                          checked
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                            : 'border-border bg-surface text-text-secondary hover:border-blue-300'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border ${
                            checked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className="truncate">{c.label}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <Select
                  required
                  placeholder="Choose a class..."
                  options={classes}
                  error={errors.class_id?.message}
                  {...register('class_id', {
                    onChange: () => clearErrors('class_id'),
                  })}
                />
              )}
            </div>
          ) : (
            <div
              className="rounded-xl border px-4 py-2.5 flex items-center justify-between text-xs"
              style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <span style={{ color: 'var(--color-text-muted)' }}>Editing Class</span>
              <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                {classes.find(c => c.value === String(editTarget.class_id))?.label || editTarget.class_name || `Class #${editTarget.class_id}`}
              </span>
            </div>
          )}

          {/* Quick Presets (Create only) */}
          {!editTarget && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                <Sparkles size={12} style={{ color: 'var(--color-brand)' }} />
                <span>Quick Fill</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FEE_PRESETS.map((preset) => {
                  const active = feeName?.trim().toLowerCase() === preset.name.toLowerCase()
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setValue('name', preset.name, { shouldValidate: true })
                        setValue('frequency', preset.frequency, { shouldValidate: true })
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                          : 'border-border bg-surface-raised text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {preset.name}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Fee Name & Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <Input
                label="Fee Name"
                placeholder="e.g. Tuition Fee, Transport Fee"
                required
                icon={FileText}
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <div className="sm:col-span-5">
              <Input
                label="Amount (INR)"
                type="number"
                placeholder="1200.00"
                required
                min="1"
                step="0.01"
                icon={IndianRupee}
                error={errors.amount?.message}
                {...register('amount')}
              />
            </div>
          </div>

          {/* Billing Frequency Selector */}
          <div className="space-y-2">
            <label className="block text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              Billing Frequency <span className="text-rose-500">*</span>
            </label>
            <input type="hidden" {...register('frequency')} />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FREQUENCY_OPTIONS.map((opt) => {
                const active = frequency === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue('frequency', opt.value, { shouldValidate: true })}
                    className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 shadow-sm'
                        : 'border-border bg-surface hover:border-blue-300'
                    }`}
                  >
                    <p
                      className="text-xs font-bold"
                      style={{ color: active ? 'var(--color-brand)' : 'var(--color-text-primary)' }}
                    >
                      {opt.label}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                      {opt.sub}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Due Day + Optional Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            {frequency !== 'one_time' ? (
              <Input
                label="Due Day of Month (1–28)"
                type="number"
                min="1"
                max="28"
                placeholder="10"
                required
                icon={CalendarDays}
                error={errors.due_day?.message}
                {...register('due_day')}
              />
            ) : (
              <div
                className="rounded-xl border px-3.5 py-2.5 text-xs"
                style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
              >
                <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>One-Time Billing</p>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                  Charged once at admission or session start.
                </p>
              </div>
            )}

            <label
              className="flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors hover:bg-surface-raised/60 sm:mt-6"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div>
                <p className="text-xs font-bold" style={{ color: 'var(--color-text-primary)' }}>Optional Fee</p>
                <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Exclude from mandatory total</p>
              </div>
              <div className="relative inline-flex items-center shrink-0">
                <input type="checkbox" className="sr-only peer" {...register('is_optional')} />
                <div className="w-10 h-5 bg-slate-300 dark:bg-slate-600 rounded-full peer peer-checked:bg-blue-600 peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:shadow-sm after:transition-all" />
              </div>
            </label>
          </div>

          <Input
            label="Remarks (Optional)"
            placeholder="e.g. Covers science lab consumables & annual practicals"
            error={errors.remarks?.message}
            {...register('remarks')}
          />

          {/* Live Billing Preview Card */}
          <div
            className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: 'rgba(37, 99, 235, 0.12)', color: 'var(--color-brand)' }}
              >
                <Receipt size={16} />
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                  {freqMeta.hint}
                </p>
                <p style={{ color: 'var(--color-text-muted)' }}>
                  {isOptional ? 'Marked Optional' : 'Marked Mandatory'}
                  {targetClassCount > 0 ? ` • Applies to ${targetClassCount} class${targetClassCount > 1 ? 'es' : ''}` : ''}
                </p>
              </div>
            </div>

            {amount > 0 && (
              <div className="sm:text-right shrink-0 pl-10 sm:pl-0">
                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: 'var(--color-text-muted)' }}>
                  Annual / Student
                </span>
                <span className="text-lg font-bold" style={{ color: 'var(--color-brand)' }}>
                  {formatCurrency(annualCost)}
                </span>
              </div>
            )}
          </div>
        </form>
      )}
    </Modal>
  )
}

export default AddFeeComponentModal
