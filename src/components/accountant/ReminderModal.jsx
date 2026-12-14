import { useEffect, useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'

const PRESET_TEMPLATES = [
  {
    label: 'Gentle Reminder',
    text: 'Fee reminder: your fee payment is currently overdue. Please clear the outstanding dues at your earliest convenience.',
  },
  {
    label: 'Urgent Notice',
    text: 'Urgent notice: fee dues remain unpaid past the due date. Kindly settle the pending balance within 3 working days to avoid late fees.',
  },
  {
    label: 'Office Counter',
    text: 'Dear Parent, please visit the school fee counter or pay online to clear pending student fee dues.',
  },
]

const ReminderModal = ({ open, onClose, onSend, selectedCount = 1, loading = false }) => {
  const [type, setType] = useState('sms')
  const [message, setMessage] = useState(PRESET_TEMPLATES[0].text)

  useEffect(() => {
    if (open) {
      setType('sms')
      setMessage(PRESET_TEMPLATES[0].text)
    }
  }, [open])

  return (
    <Modal
      open={open}
      onClose={() => !loading && onClose()}
      title="Send Fee Reminder"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={() => onSend({ type, message })} loading={loading}>
            Send Reminder{selectedCount > 1 ? ` (${selectedCount})` : ''}
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
          Sending reminder notice for <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>{selectedCount}</span> student{selectedCount !== 1 ? 's' : ''}.
        </p>

        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
            Channel
          </label>
          <select
            value={type}
            disabled={loading}
            onChange={(event) => setType(event.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
          >
            <option value="sms">SMS & Portal Notice</option>
            <option value="whatsapp">WhatsApp & Portal Notice</option>
            <option value="letter">Printed Letter & Portal Notice</option>
          </select>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
              Message
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  disabled={loading}
                  onClick={() => setMessage(tpl.text)}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border transition-colors hover:bg-surface-raised cursor-pointer"
                  style={{ borderColor: 'var(--color-border)', color: 'var(--color-brand)' }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            value={message}
            disabled={loading}
            onChange={(event) => setMessage(event.target.value)}
            rows={4}
            placeholder="Write a fee payment reminder message..."
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
          />
        </div>
      </div>
    </Modal>
  )
}

export default ReminderModal
