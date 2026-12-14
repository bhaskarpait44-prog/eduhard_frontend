// src/pages/sessions/AddHolidayModal.jsx
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle, Calendar, Repeat } from 'lucide-react'
import useSessionStore from '@/store/sessionStore'
import useToast from '@/hooks/useToast'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { formatDate } from '@/utils/helpers'

const WEEKDAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
]

const OCCURRENCE_OPTIONS = [
  { value: 1, label: '1st' },
  { value: 2, label: '2nd' },
  { value: 3, label: '3rd' },
  { value: 4, label: '4th' },
  { value: 5, label: '5th' },
  { value: 'last', label: 'Last' },
]

const RECURRING_PRESETS = [
  {
    id: 'fourth_sat',
    label: '4th Saturday',
    weekday: 6,
    occurrences: [4],
    defaultName: 'Fourth Saturday Holiday',
  },
  {
    id: 'second_fourth_sat',
    label: '2nd & 4th Saturdays',
    weekday: 6,
    occurrences: [2, 4],
    defaultName: 'Second & Fourth Saturday Holiday',
  },
  {
    id: 'every_sat',
    label: 'Every Saturday',
    weekday: 6,
    occurrences: [1, 2, 3, 4, 5],
    defaultName: 'Saturday Holiday',
  },
]

const PRESET_DEFAULT_NAMES = new Set(RECURRING_PRESETS.map((p) => p.defaultName))

const schema = z.object({
  holiday_date : z.string().min(1, 'Start Date is required'),
  end_date     : z.string().optional().or(z.literal('')),
  name         : z.string().trim().min(1, 'Holiday name is required').max(150),
  type         : z.enum(['national', 'regional', 'school'], {
    required_error: 'Please select a type',
  }),
}).refine((data) => {
  if (data.end_date && data.holiday_date) {
    return data.end_date >= data.holiday_date
  }
  return true
}, {
  message: 'End date must be on or after start date',
  path: ['end_date'],
})

const computeMatchingDates = ({ startDateStr, endDateStr, mode, weekday, occurrences }) => {
  if (!startDateStr) return []
  const effectiveEnd = endDateStr || startDateStr
  if (effectiveEnd < startDateStr) return []

  const start = new Date(`${startDateStr}T00:00:00Z`)
  const end = new Date(`${effectiveEnd}T00:00:00Z`)
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return []

  const occSet = new Set(occurrences)
  const dates = []
  const curr = new Date(start)

  while (curr <= end) {
    if (mode === 'single') {
      dates.push(curr.toISOString().slice(0, 10))
    } else if (curr.getUTCDay() === Number(weekday)) {
      const dayOfMonth = curr.getUTCDate()
      const nth = Math.floor((dayOfMonth - 1) / 7) + 1
      const nextWeek = new Date(Date.UTC(curr.getUTCFullYear(), curr.getUTCMonth(), dayOfMonth + 7))
      const isLast = nextWeek.getUTCMonth() !== curr.getUTCMonth()

      if (occSet.has(nth) || (isLast && occSet.has('last'))) {
        dates.push(curr.toISOString().slice(0, 10))
      }
    }
    curr.setUTCDate(curr.getUTCDate() + 1)
  }

  return dates
}

const AddHolidayModal = ({ open, onClose, sessionId, existingHolidays = [], sessionStart, sessionEnd }) => {
  const minDate = sessionStart ? String(sessionStart).slice(0, 10) : undefined
  const maxDate = sessionEnd ? String(sessionEnd).slice(0, 10) : undefined
  const { toastSuccess, toastError } = useToast()
  const { addHoliday, isSaving } = useSessionStore()

  const [mode, setMode] = useState('single') // 'single' | 'recurring'
  const [weekday, setWeekday] = useState(6) // Saturday
  const [occurrences, setOccurrences] = useState([4]) // 4th week
  const [skipExisting, setSkipExisting] = useState(true)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) })

  const selectedDate = watch('holiday_date')
  const watchEndDate = watch('end_date')
  const watchName = watch('name')
  const watchType = watch('type')

  const existingDateSet = useMemo(
    () => new Set(existingHolidays.filter(Boolean).map((h) => String(h.holiday_date).slice(0, 10))),
    [existingHolidays]
  )

  const matchedDates = useMemo(() => computeMatchingDates({
    startDateStr: selectedDate,
    endDateStr: mode === 'recurring' ? (watchEndDate || maxDate || selectedDate) : watchEndDate,
    mode,
    weekday,
    occurrences,
  }), [selectedDate, watchEndDate, maxDate, mode, weekday, occurrences])

  const conflictingDates = useMemo(
    () => matchedDates.filter((d) => existingDateSet.has(d)),
    [matchedDates, existingDateSet]
  )

  const newDates = useMemo(
    () => matchedDates.filter((d) => !existingDateSet.has(d)),
    [matchedDates, existingDateSet]
  )

  const isSingleConflict = mode === 'single' && conflictingDates.length > 0
  const isRecurringInvalid = mode === 'recurring' && (
    occurrences.length === 0 ||
    matchedDates.length === 0 ||
    (skipExisting ? newDates.length === 0 : conflictingDates.length > 0)
  )

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      setMode('single')
      setWeekday(6)
      setOccurrences([4])
      setSkipExisting(true)
      reset({
        holiday_date: '',
        end_date: '',
        name: '',
        type: '',
      })
    }
  }, [open, reset])

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode)
    if (nextMode === 'recurring') {
      if (!selectedDate && minDate) {
        setValue('holiday_date', minDate, { shouldValidate: false })
      }
      if (!watchEndDate && maxDate) {
        setValue('end_date', maxDate, { shouldValidate: false })
      }
      if (!watchName) {
        setValue('name', 'Fourth Saturday Holiday', { shouldValidate: false })
      }
      if (!watchType) {
        setValue('type', 'school', { shouldValidate: false })
      }
    } else {
      if (PRESET_DEFAULT_NAMES.has(watchName)) {
        setValue('name', '', { shouldValidate: false })
      }
      if (watchDateMatchesSessionRange(selectedDate, watchEndDate, minDate, maxDate)) {
        setValue('holiday_date', '', { shouldValidate: false })
        setValue('end_date', '', { shouldValidate: false })
      }
    }
  }

  const applyPreset = (preset) => {
    setWeekday(preset.weekday)
    setOccurrences(preset.occurrences)
    if (!watchName || PRESET_DEFAULT_NAMES.has(watchName)) {
      setValue('name', preset.defaultName, { shouldValidate: true })
    }
    if (!watchType) {
      setValue('type', 'school', { shouldValidate: true })
    }
  }

  const toggleOccurrence = (occValue) => {
    setOccurrences((prev) => (
      prev.includes(occValue)
        ? prev.filter((v) => v !== occValue)
        : [...prev, occValue]
    ))
  }

  const onSubmit = async (data) => {
    const trimmedName = data.name.trim()
    const payload = {
      holiday_date: data.holiday_date,
      end_date: mode === 'recurring' ? (data.end_date || maxDate || data.holiday_date) : (data.end_date || undefined),
      name: trimmedName,
      type: data.type,
      ...(mode === 'recurring'
        ? {
            skip_existing: skipExisting,
            recurrence: { weekday, occurrences },
          }
        : {}),
    }

    const result = await addHoliday(sessionId, payload)
    if (result.success) {
      const addedCount = result.data?.holidays?.length || 1
      const skippedCount = result.data?.skippedDates?.length || 0
      if (addedCount > 1) {
        toastSuccess(
          `${addedCount} holidays ("${trimmedName}") added${skippedCount ? ` · ${skippedCount} existing skipped` : ''}`
        )
      } else {
        toastSuccess(`Holiday "${trimmedName}" added`)
      }
      onClose()
    } else {
      toastError(result.message || 'Failed to add holiday')
    }
  }

  const saveButtonLabel = mode === 'recurring' && newDates.length > 0
    ? `Save ${skipExisting ? newDates.length : matchedDates.length} Holiday${(skipExisting ? newDates.length : matchedDates.length) === 1 ? '' : 's'}`
    : 'Save Holiday'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Holiday"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit(onSubmit)}
            loading={isSaving}
            disabled={isSingleConflict || isRecurringInvalid}
          >
            {saveButtonLabel}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

        {/* Mode Switcher */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
          }}
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('single')}
            className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer"
            style={{
              backgroundColor: mode === 'single' ? 'var(--color-surface)' : 'transparent',
              color: mode === 'single' ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'single' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            }}
          >
            <Calendar size={14} />
            Single / Date Range
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('recurring')}
            className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer"
            style={{
              backgroundColor: mode === 'recurring' ? 'var(--color-surface)' : 'transparent',
              color: mode === 'recurring' ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'recurring' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            }}
          >
            <Repeat size={14} />
            Recurring Pattern
          </button>
        </div>

        {/* Recurring Pattern Controls */}
        {mode === 'recurring' && (
          <div
            className="p-3.5 rounded-xl space-y-3"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
            }}
          >
            {/* Quick Presets */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                Quick Presets
              </p>
              <div className="flex flex-wrap gap-1.5">
                {RECURRING_PRESETS.map((preset) => {
                  const isActive =
                    weekday === preset.weekday &&
                    occurrences.length === preset.occurrences.length &&
                    preset.occurrences.every((o) => occurrences.includes(o))
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isActive ? 'var(--color-brand)' : 'var(--color-surface)',
                        color: isActive ? '#ffffff' : 'var(--color-text-primary)',
                        border: `1px solid ${isActive ? 'var(--color-brand)' : 'var(--color-border)'}`,
                      }}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Day of Week & Occurrences */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  Day of Week
                </label>
                <select
                  value={weekday}
                  onChange={(e) => setWeekday(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    border: '1.5px solid var(--color-border)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {WEEKDAYS.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  Week of Month
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {OCCURRENCE_OPTIONS.map((opt) => {
                    const selected = occurrences.includes(opt.value)
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => toggleOccurrence(opt.value)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--color-brand)' : 'var(--color-surface)',
                          color: selected ? '#ffffff' : 'var(--color-text-secondary)',
                          border: `1px solid ${selected ? 'var(--color-brand)' : 'var(--color-border)'}`,
                        }}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
                {occurrences.length === 0 && (
                  <p className="text-xs" style={{ color: '#dc2626' }}>
                    Select at least one week of the month.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Date Range */}
        <div className="grid grid-cols-2 gap-4">
          <Input
            label={mode === 'recurring' ? 'Apply From' : 'Start Date'}
            type="date"
            min={minDate}
            max={maxDate}
            error={errors.holiday_date?.message}
            required
            {...register('holiday_date')}
          />
          <Input
            label={mode === 'recurring' ? 'Apply Until' : 'End Date (Optional)'}
            type="date"
            min={selectedDate || minDate}
            max={maxDate}
            error={errors.end_date?.message}
            required={mode === 'recurring'}
            {...register('end_date')}
          />
        </div>

        {/* Single-mode date conflict warning */}
        {isSingleConflict && (
          <div
            className="flex items-center gap-3 p-3 rounded-xl text-sm"
            style={{
              backgroundColor : '#fffbeb',
              border          : '1px solid #fde68a',
              color           : '#92400e',
            }}
          >
            <AlertTriangle size={15} className="shrink-0" />
            <span>
              A holiday is already declared on: {conflictingDates.map((d) => formatDate(d)).join(', ')}. Choose a different range.
            </span>
          </div>
        )}

        {/* Recurring preview */}
        {mode === 'recurring' && selectedDate && (
          <div
            className="p-3 rounded-xl space-y-2 text-xs"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                Preview: {newDates.length} new date{newDates.length === 1 ? '' : 's'}
                {conflictingDates.length > 0 && ` (${conflictingDates.length} already declared)`}
              </span>
              {conflictingDates.length > 0 && (
                <label className="flex items-center gap-1.5 cursor-pointer select-none" style={{ color: 'var(--color-text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={skipExisting}
                    onChange={(e) => setSkipExisting(e.target.checked)}
                    className="rounded"
                  />
                  Skip existing holidays
                </label>
              )}
            </div>

            {matchedDates.length === 0 ? (
              <p style={{ color: '#b45309' }}>
                No dates match this pattern inside the selected date range.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-0.5">
                {matchedDates.map((d) => {
                  const isConflict = existingDateSet.has(d)
                  return (
                    <span
                      key={d}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium"
                      style={{
                        backgroundColor: isConflict ? '#fef3c7' : 'var(--color-surface)',
                        color: isConflict ? '#92400e' : 'var(--color-text-primary)',
                        border: `1px solid ${isConflict ? '#fcd34d' : 'var(--color-border)'}`,
                        textDecoration: isConflict && skipExisting ? 'line-through' : 'none',
                      }}
                      title={isConflict ? 'Already exists as a holiday' : 'Will be added'}
                    >
                      {formatDate(d)}
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Name */}
        <Input
          label="Holiday Name"
          placeholder={mode === 'recurring' ? 'e.g. Fourth Saturday Holiday' : 'e.g. Republic Day, Diwali'}
          error={errors.name?.message}
          required
          {...register('name')}
        />

        {/* Type */}
        <div className="flex flex-col gap-1.5">
          <label
            className="text-sm font-medium"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Holiday Type <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <select
            {...register('type')}
            className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
            style={{
              backgroundColor : 'var(--color-surface)',
              border          : `1.5px solid ${errors.type ? '#dc2626' : 'var(--color-border)'}`,
              color           : 'var(--color-text-primary)',
            }}
            onFocus={(e) => { e.target.style.borderColor = 'var(--color-brand)' }}
            onBlur={(e)  => { e.target.style.borderColor = errors.type ? '#dc2626' : 'var(--color-border)' }}
          >
            <option value="">Select type…</option>
            <option value="national">National — Gazetted government holiday</option>
            <option value="regional">Regional — State or district level</option>
            <option value="school">School — Institution specific</option>
          </select>
          {errors.type && (
            <p className="text-xs" style={{ color: '#dc2626' }}>{errors.type.message}</p>
          )}
        </div>

        {/* Type info */}
        <div
          className="p-3 rounded-xl text-xs"
          style={{
            backgroundColor : 'var(--color-surface-raised)',
            color           : 'var(--color-text-muted)',
          }}
        >
          Adding a holiday will retroactively update attendance records for {mode === 'recurring' ? 'matching dates' : 'that date'}.
          Students marked present on {mode === 'recurring' ? 'these dates' : 'this date'} will be moved to &ldquo;Holiday&rdquo; status.
        </div>
      </form>
    </Modal>
  )
}

function watchDateMatchesSessionRange(start, end, minDate, maxDate) {
  return Boolean(minDate && maxDate && start === minDate && end === maxDate)
}

export default AddHolidayModal