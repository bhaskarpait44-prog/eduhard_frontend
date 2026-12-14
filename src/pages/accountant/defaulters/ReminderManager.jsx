import { useCallback, useEffect, useState } from 'react'
import { Bell, History, Search } from 'lucide-react'
import usePageTitle from '@/hooks/usePageTitle'
import useToast from '@/hooks/useToast'
import * as accountantApi from '@/api/accountantApi'
import { formatDate } from '@/utils/helpers'
import PageHeader from '@/components/ui/PageHeader'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import EmptyState from '@/components/ui/EmptyState'
import TableSkeleton from '@/components/ui/TableSkeleton'
import DefaulterList from './DefaulterList'

const ReminderManager = () => {
  usePageTitle('Reminder Manager')
  const { toastError } = useToast()
  const [tab, setTab] = useState('send')
  const [history, setHistory] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [channel, setChannel] = useState('')
  const [search, setSearch] = useState('')

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true)
    try {
      const res = await accountantApi.getDefaulterReminders({
        channel: channel || undefined,
        search: search.trim() || undefined,
      })
      setHistory(res.data?.reminders || [])
    } catch (err) {
      toastError(err?.message || 'Failed to load reminder history')
      setHistory([])
    } finally {
      setLoadingHistory(false)
    }
  }, [channel, search, toastError])

  useEffect(() => {
    if (tab === 'history') loadHistory()
  }, [tab, loadHistory])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fee Reminders"
        subtitle="Dispatch fee payment reminders to defaulters and review past reminder logs"
        action={
          <div className="flex items-center gap-1.5 rounded-xl p-1 border border-border" style={{ backgroundColor: 'var(--color-surface-raised)' }}>
            {[
              { id: 'send', label: 'Send Reminders', icon: Bell },
              { id: 'history', label: 'Sent History', icon: History },
            ].map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active ? 'text-white shadow-xs' : 'text-text-secondary hover:text-text-primary'
                  }`}
                  style={active ? { backgroundColor: 'var(--color-brand)' } : undefined}
                >
                  <Icon size={13} />
                  {item.label}
                </button>
              )
            })}
          </div>
        }
      />

      {tab === 'send' ? (
        <DefaulterList embedded onReminderSent={loadHistory} />
      ) : (
        <Card
          title="Sent Reminder Log"
          headerAction={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student or message..."
                  className="rounded-lg border pl-8 pr-3 py-1.5 text-xs outline-none"
                  style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                />
              </div>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
              >
                <option value="">All Channels</option>
                <option value="sms">SMS</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="letter">Letter</option>
              </select>
            </div>
          }
        >
          <div className="-mx-5 -mb-5 overflow-x-auto">
            {loadingHistory ? (
              <TableSkeleton rows={6} cols={5} />
            ) : history.length === 0 ? (
              <EmptyState
                icon={History}
                title="No sent reminders found"
                description="Fee payment reminders dispatched from Defaulters or Reminder Manager will appear here."
              />
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-raised)' }}>
                    {['Sent At', 'Student', 'Channel', 'Message', 'Sent By'].map((head) => (
                      <th key={head} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                  {history.map((item) => (
                    <tr key={item.id} className="hover:bg-surface-raised/60">
                      <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: 'var(--color-text-muted)' }}>
                        {formatDate(item.sent_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
                          {item.student_name}
                        </div>
                        <div className="text-[11px] font-mono" style={{ color: 'var(--color-text-muted)' }}>
                          {item.admission_no}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge variant={item.contact_channel === 'whatsapp' ? 'green' : item.contact_channel === 'letter' ? 'amber' : 'blue'}>
                          {item.contact_channel}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs max-w-md" style={{ color: 'var(--color-text-secondary)' }}>
                        {item.message}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: 'var(--color-text-muted)' }}>
                        {item.sent_by_name || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}

export default ReminderManager
