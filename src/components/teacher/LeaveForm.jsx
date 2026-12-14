import { useMemo, useState } from 'react'
import { AlertCircle, CalendarCheck2, CheckCircle2, Info } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import Textarea from '@/components/ui/Textarea'
import { cn } from '@/utils/helpers'

const BASE_LEAVE_OPTIONS = [
  { value: 'casual', label: 'Casual Leave' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'emergency', label: 'Emergency Leave' },
  { value: 'earned', label: 'Earned Leave' },
  { value: 'without_pay', label: 'Without Pay Leave' },
]

const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const toLocalDateKey = (date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const getTodayLocalDate = () => toLocalDateKey(new Date())

const parseLocalDate = (value) => {
  if (!value) return null
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

const LeaveForm = ({
  workingDays,
  holidays = [],
  balances = [],
  prefillSelection = null,
  onSubmit,
  saving,
}) => {
  const [form, setForm] = useState(() => ({
    leave_type: 'casual',
    from_date: getTodayLocalDate(),
    to_date: getTodayLocalDate(),
    reason: '',
    document_path: '',
  }))
  const [errors, setErrors] = useState({})
  const [prevPrefillToken, setPrevPrefillToken] = useState(prefillSelection?.token || 0)

  if (prefillSelection && prefillSelection.token !== prevPrefillToken) {
    setPrevPrefillToken(prefillSelection.token)
    if (prefillSelection.date) {
      setForm((prev) => ({
        ...prev,
        from_date: prefillSelection.date,
        to_date: prev.to_date && prev.to_date >= prefillSelection.date ? prefillSelection.date : prefillSelection.date,
      }))
    }
  }

  const holidaySet = useMemo(
    () => new Set((holidays || []).map((holiday) => String(holiday.holiday_date).slice(0, 10))),
    [holidays]
  )

  const balanceMap = useMemo(() => {
    const map = new Map()
    ;(balances || []).forEach((b) => map.set(b.leave_type, b))
    return map
  }, [balances])

  const leaveOptions = useMemo(() => (
    BASE_LEAVE_OPTIONS.map((opt) => {
      if (opt.value === 'without_pay') return { ...opt, label: `${opt.label} (Unpaid)` }
      const bal = balanceMap.get(opt.value)
      if (!bal) return opt
      return {
        ...opt,
        label: `${opt.label} (${bal.remaining} / ${bal.total_allowed} left)`,
      }
    })
  ), [balanceMap])

  const computedDays = useMemo(() => {
    if (!form.from_date || !form.to_date || form.to_date < form.from_date) return 0

    const start = parseLocalDate(form.from_date)
    const end = parseLocalDate(form.to_date)
    if (!start || !end) return 0

    let count = 0
    const current = new Date(start)
    while (current <= end) {
      const key = toLocalDateKey(current)
      const dayKey = DAY_KEYS[current.getDay()]
      const isWorking = workingDays?.[dayKey] ?? (dayKey !== 'saturday' && dayKey !== 'sunday')
      if (isWorking && !holidaySet.has(key)) {
        count += 1
      }
      current.setDate(current.getDate() + 1)
    }

    return count
  }, [form.from_date, form.to_date, holidaySet, workingDays])

  const selectedBalance = form.leave_type !== 'without_pay' ? balanceMap.get(form.leave_type) : null
  const hasInsufficientBalance = Boolean(
    selectedBalance && computedDays > 0 && Number(selectedBalance.remaining) < computedDays
  )
  const hasZeroWorkingDays = Boolean(form.from_date && form.to_date && form.to_date >= form.from_date && computedDays === 0)
  const reasonLength = form.reason.trim().length

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (hasZeroWorkingDays) {
      setErrors({ dates: 'Selected date range has 0 working days (only weekends or holidays).' })
      return
    }
    if (hasInsufficientBalance) {
      setErrors({ leave_type: `Insufficient balance (${selectedBalance.remaining} day(s) remaining).` })
      return
    }
    if (reasonLength < 20) {
      setErrors({ reason: 'Please write at least 20 characters explaining the reason for leave.' })
      return
    }

    setErrors({})
    try {
      await onSubmit({
        ...form,
        reason: form.reason.trim(),
        document_path: form.document_path.trim() || null,
      })
      setForm((prev) => ({ ...prev, reason: '', document_path: '' }))
    } catch {
      // Preserve form fields when server submission fails so user does not lose text
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Select
            label="Leave Type"
            value={form.leave_type}
            onChange={(event) => {
              setForm((prev) => ({ ...prev, leave_type: event.target.value }))
              if (errors.leave_type) setErrors((prev) => ({ ...prev, leave_type: null }))
            }}
            options={leaveOptions}
            error={errors.leave_type}
            required
          />
          {selectedBalance ? (
            <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              Remaining quota:{' '}
              <strong style={{ color: Number(selectedBalance.remaining) > 0 ? 'var(--color-brand)' : '#dc2626' }}>
                {selectedBalance.remaining}
              </strong>{' '}
              of {selectedBalance.total_allowed} days
            </p>
          ) : form.leave_type === 'without_pay' ? (
            <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              Unpaid leave does not deduct from paid quotas.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
            Working Days Count
          </label>
          <div
            className="h-[42px] px-4 rounded-xl border flex items-center justify-between text-sm font-bold"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              borderColor: hasZeroWorkingDays ? '#f59e0b' : 'var(--color-border)',
              color: hasZeroWorkingDays ? '#d97706' : 'var(--color-text-primary)',
            }}
          >
            <span>{computedDays} working day{computedDays === 1 ? '' : 's'}</span>
            <CalendarCheck2 size={15} style={{ color: hasZeroWorkingDays ? '#d97706' : 'var(--color-brand)' }} />
          </div>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Weekends and declared holidays are excluded automatically.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          type="date"
          label="From Date"
          value={form.from_date}
          onChange={(event) => {
            const val = event.target.value
            setForm((prev) => ({
              ...prev,
              from_date: val,
              to_date: prev.to_date && prev.to_date < val ? val : prev.to_date,
            }))
            if (errors.dates) setErrors((prev) => ({ ...prev, dates: null }))
          }}
          required
        />
        <Input
          type="date"
          label="To Date"
          value={form.to_date}
          min={form.from_date}
          onChange={(event) => {
            const val = event.target.value
            setForm((prev) => ({
              ...prev,
              to_date: val && prev.from_date && val < prev.from_date ? prev.from_date : val,
            }))
            if (errors.dates) setErrors((prev) => ({ ...prev, dates: null }))
          }}
          required
        />
      </div>

      {/* Inline Warnings */}
      {hasZeroWorkingDays && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
          <Info size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>No working days fall in this range (weekends or holidays only). Choose a working school day.</span>
        </div>
      )}

      {hasInsufficientBalance && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-rose-800 dark:text-rose-200">
          <AlertCircle size={15} className="shrink-0 text-rose-600 dark:text-rose-400" />
          <span>
            This request requires <strong>{computedDays}</strong> day(s), but only{' '}
            <strong>{selectedBalance.remaining}</strong> day(s) remain under {form.leave_type.replace('_', ' ')} leave.
          </span>
        </div>
      )}

      <div>
        <Textarea
          label="Reason"
          value={form.reason}
          onChange={(event) => {
            setForm((prev) => ({ ...prev, reason: event.target.value }))
            if (errors.reason) setErrors((prev) => ({ ...prev, reason: null }))
          }}
          placeholder={`Respected Principal,\nI kindly request leave from ${form.from_date || '[from date]'} to ${form.to_date || '[to date]'} due to [reason]. Pending academic handovers will be coordinated.\nThank you.`}
          rows={4}
          required
          error={errors.reason}
        />
        <div className="mt-1.5 flex items-center justify-between text-xs px-0.5">
          <span style={{ color: 'var(--color-text-muted)' }}>
            Include dates and handover notes if applicable.
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-semibold',
              reasonLength >= 20 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            )}
          >
            {reasonLength >= 20 && <CheckCircle2 size={12} />}
            {reasonLength}/20 min chars
          </span>
        </div>
      </div>

      <Input
        label="Supporting Document Reference (Optional)"
        value={form.document_path}
        onChange={(event) => setForm((prev) => ({ ...prev, document_path: event.target.value }))}
        placeholder="e.g. Medical certificate URL or reference ID"
      />

      <div className="flex justify-end pt-1">
        <Button
          type="submit"
          variant="primary"
          loading={saving}
          disabled={hasZeroWorkingDays || hasInsufficientBalance}
        >
          Submit Leave Application
        </Button>
      </div>
    </form>
  )
}

export default LeaveForm
