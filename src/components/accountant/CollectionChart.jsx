import { formatCurrency } from '@/utils/helpers'

const CollectionChart = ({ items = [] }) => {
  const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0)

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <p className="text-xs font-medium py-2" style={{ color: 'var(--color-text-muted)' }}>
          No collections recorded today.
        </p>
      ) : items.map((item) => {
        const percentage = total > 0 ? (Number(item.amount || 0) / total) * 100 : 0
        return (
          <div key={item.payment_mode || item.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="capitalize" style={{ color: 'var(--color-text-primary)' }}>
                {item.payment_mode || item.label}
              </span>
              <span className="font-bold" style={{ color: 'var(--color-text-secondary)' }}>
                {formatCurrency(item.amount || 0)} • {percentage.toFixed(1)}%
              </span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface-raised)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${percentage}%`,
                  backgroundColor: 'var(--color-brand)',
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default CollectionChart

