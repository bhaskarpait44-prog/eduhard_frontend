// src/components/admin/PermissionSelector.jsx
import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, CheckSquare, Square } from 'lucide-react'
import { PERMISSION_CATEGORIES } from '@/utils/permissions'
import { getPermissionTemplates } from '@/api/userManagementApi'

const PermissionSelector = ({ selected = [], onChange, showTemplates = false }) => {
  const [expanded, setExpanded] = useState(['fees']) // fees open by default
  const [hoveredPerm, setHoveredPerm] = useState(null)
  const [templates, setTemplates] = useState([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')

  useEffect(() => {
    if (!showTemplates) return
    let active = true
    getPermissionTemplates()
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setTemplates(res.data)
        }
      })
      .catch(() => {})
    return () => { active = false }
  }, [showTemplates])

  const toggle = (name) => {
    onChange(selected.includes(name)
      ? selected.filter(p => p !== name)
      : [...selected, name]
    )
  }

  const toggleCategory = (categoryPerms) => {
    const names  = categoryPerms.map(p => p.name)
    const allOn  = names.every(n => selected.includes(n))
    const others = selected.filter(n => !names.includes(n))
    onChange(allOn ? others : [...new Set([...others, ...names])])
  }

  const handleApplyTemplate = (tmplId) => {
    setSelectedTemplateId(tmplId)
    const tmpl = templates.find((t) => String(t.id) === String(tmplId))
    if (tmpl) {
      onChange(Array.isArray(tmpl.permission_names) ? tmpl.permission_names : [])
    }
  }

  const selectedCount = selected.length
  const totalCount    = PERMISSION_CATEGORIES.reduce((s, c) => s + c.permissions.length, 0)

  return (
    <div className="space-y-4">
      {showTemplates && templates.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
            Apply Permission Template
          </span>
          <select
            value={selectedTemplateId}
            onChange={(e) => handleApplyTemplate(e.target.value)}
            className="px-3 py-1.5 rounded-lg text-xs border outline-none"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
          >
            <option value="">Choose a template…</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({Array.isArray(t.permission_names) ? t.permission_names.length : 0} perms)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Count */}
      <div className="flex items-center justify-between text-xs" style={{ color:'var(--color-text-muted)' }}>
        <span>{selectedCount} of {totalCount} permissions selected</span>
        <div className="w-32 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor:'var(--color-surface-raised)' }}>
          <div className="h-full rounded-full" style={{ width:`${(selectedCount/totalCount)*100}%`, backgroundColor:'var(--color-brand)' }}/>
        </div>
      </div>

      {/* Accordion categories */}
      <div className="space-y-2">
        {PERMISSION_CATEGORIES.map(cat => {
          const isOpen      = expanded.includes(cat.key)
          const catNames    = cat.permissions.map(p => p.name)
          const allSelected = catNames.every(n => selected.includes(n))
          const someSelected= catNames.some(n => selected.includes(n))
          const catCount    = catNames.filter(n => selected.includes(n)).length

          return (
            <div key={cat.key} className="rounded-xl overflow-hidden"
              style={{ border:'1px solid var(--color-border)' }}>
              {/* Category header */}
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer"
                style={{ backgroundColor: isOpen ? 'var(--color-surface-raised)' : 'var(--color-surface)' }}
                onClick={() => setExpanded(prev => isOpen ? prev.filter(k=>k!==cat.key) : [...prev,cat.key])}
              >
                {isOpen ? <ChevronDown size={15} style={{ color:'var(--color-text-muted)' }}/> : <ChevronRight size={15} style={{ color:'var(--color-text-muted)' }}/>}
                <button
                  onClick={e => { e.stopPropagation(); toggleCategory(cat.permissions) }}
                  className="shrink-0"
                >
                  {allSelected
                    ? <CheckSquare size={16} style={{ color:'var(--color-brand)' }}/>
                    : someSelected
                    ? <div className="w-4 h-4 rounded flex items-center justify-center" style={{ backgroundColor:'var(--color-brand)' }}><div className="w-2 h-0.5 bg-white rounded"/></div>
                    : <Square size={16} style={{ color:'var(--color-text-muted)' }}/>
                  }
                </button>
                <span className="flex-1 text-sm font-semibold" style={{ color:'var(--color-text-primary)' }}>{cat.label}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: catCount>0 ? '#eff6ff' : 'var(--color-surface-raised)',
                    color          : catCount>0 ? 'var(--color-brand)' : 'var(--color-text-muted)',
                  }}>
                  {catCount}/{cat.permissions.length}
                </span>
              </div>

              {/* Permissions list */}
              {isOpen && (
                <div className="divide-y" style={{ borderColor:'var(--color-border)' }}>
                  {cat.permissions.map(perm => {
                    const isOn = selected.includes(perm.name)
                    return (
                      <div key={perm.name}
                        className="flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors"
                        onClick={() => toggle(perm.name)}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor='var(--color-surface-raised)'; setHoveredPerm(perm.name) }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor='transparent'; setHoveredPerm(null) }}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isOn
                            ? <CheckSquare size={15} style={{ color:'var(--color-brand)' }}/>
                            : <Square size={15} style={{ color:'var(--color-text-muted)' }}/>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium" style={{ color: isOn ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>
                            {perm.label}
                          </p>
                          <p className="text-xs mt-0.5" style={{ color:'var(--color-text-muted)' }}>
                            {perm.name}
                          </p>
                          {hoveredPerm === perm.name && perm.description && (
                            <p className="text-xs mt-1 italic" style={{ color:'var(--color-brand)' }}>
                              {perm.description}
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default PermissionSelector