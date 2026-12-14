import { useEffect, useRef, useState } from 'react'
import { Loader2, Search, UserCheck, XCircle } from 'lucide-react'
import * as accountantApi from '@/api/accountantApi'
import { getStudents } from '@/api/studentsApi'
import { formatCurrency, getInitials } from '@/utils/helpers'

const normalizeStudent = (student = {}) => ({
  ...student,
  first_name: student.first_name || student.student_name?.split(' ')?.[0] || '',
  last_name: student.last_name || student.student_name?.split(' ')?.slice(1).join(' ') || '',
  class_name: student.class_name || student.current_enrollment?.class || '',
  section_name: student.section_name || student.current_enrollment?.section || '',
  pending_amount: student.pending_amount ?? student.balance ?? null,
})

const StudentSearchBox = ({ onSelect, autoFocus = false }) => {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const inputRef = useRef(null)
  const containerRef = useRef(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setIsSearching(false)
      setHasSearched(false)
      setIsOpen(false)
      return
    }

    let cancelled = false
    setIsSearching(true)
    const timer = window.setTimeout(async () => {
      try {
        const response = await accountantApi.searchStudents({ q: trimmed })
        const primaryResults = (response.data?.students || []).map(normalizeStudent)

        if (cancelled) return
        if (primaryResults.length > 0) {
          setResults(primaryResults)
          setActiveIndex(0)
          setHasSearched(true)
          setIsOpen(true)
          setIsSearching(false)
          return
        }

        const fallback = await getStudents({ search: trimmed, perPage: 12 })
        if (cancelled) return
        setResults((fallback.data?.students || []).map(normalizeStudent))
        setActiveIndex(0)
        setHasSearched(true)
        setIsOpen(true)
      } catch {
        try {
          const fallback = await getStudents({ search: trimmed, perPage: 12 })
          if (cancelled) return
          setResults((fallback.data?.students || []).map(normalizeStudent))
          setActiveIndex(0)
          setHasSearched(true)
          setIsOpen(true)
        } catch {
          if (!cancelled) {
            setResults([])
            setHasSearched(true)
            setIsOpen(true)
          }
        }
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, 180)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  useEffect(() => {
    const handler = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        inputRef.current?.focus()
        if (results.length > 0) setIsOpen(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [results.length])

  const handleSelectStudent = (student) => {
    onSelect(student)
    setQuery(`${student.first_name} ${student.last_name}`.trim())
    setIsOpen(false)
    setResults([])
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setIsOpen(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((current) => Math.min(current + 1, Math.max(results.length - 1, 0)))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((current) => Math.max(current - 1, 0))
    }
    if (event.key === 'Enter' && isOpen && results[activeIndex]) {
      event.preventDefault()
      handleSelectStudent(results[activeIndex])
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div
        className="flex items-center gap-3 rounded-2xl border px-4 py-3.5 shadow-xs transition-all focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10"
        style={{
          backgroundColor: 'var(--color-bg-input)',
          borderColor: 'var(--color-border)',
        }}
      >
        {isSearching ? (
          <Loader2 size={18} className="animate-spin shrink-0" style={{ color: 'var(--color-brand)' }} />
        ) : (
          <Search size={18} className="shrink-0" style={{ color: 'var(--color-text-muted)' }} />
        )}
        <input
          ref={inputRef}
          value={query}
          onFocus={() => {
            if (query.trim().length >= 2 && (results.length > 0 || hasSearched)) {
              setIsOpen(true)
            }
          }}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type student name or admission no. (min. 2 characters)..."
          className="flex-1 bg-transparent text-sm outline-none font-medium"
          style={{ color: 'var(--color-text-primary)' }}
        />
        <span
          className="hidden sm:inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold border select-none"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-muted)',
          }}
        >
          Ctrl + F
        </span>
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setResults([])
              setHasSearched(false)
              setIsOpen(false)
              inputRef.current?.focus()
            }}
            className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
            aria-label="Clear search"
          >
            <XCircle size={16} />
          </button>
        )}
      </div>

      {isOpen && query.trim().length >= 2 && (
        <div
          className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border shadow-xl"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          {results.length === 0 && hasSearched && !isSearching ? (
            <div className="px-4 py-8 text-center space-y-1">
              <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                No students found for "{query.trim()}"
              </p>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                Check the spelling or try searching by admission number.
              </p>
            </div>
          ) : (
            <>
              <div className="max-h-[360px] overflow-y-auto divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {results.map((student, index) => {
                  const isActive = index === activeIndex
                  const hasPending = Number(student.pending_amount || 0) > 0
                  return (
                    <button
                      key={student.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => handleSelectStudent(student)}
                      className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors cursor-pointer"
                      style={isActive ? { backgroundColor: 'var(--color-surface-raised)' } : undefined}
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                        style={{ backgroundColor: 'rgba(37, 99, 235, 0.12)', color: 'var(--color-brand)' }}
                      >
                        {getInitials(`${student.first_name} ${student.last_name}`)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                            {student.first_name} {student.last_name}
                          </span>
                          <span
                            className="inline-block rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold border shrink-0"
                            style={{
                              backgroundColor: 'var(--color-surface-raised)',
                              borderColor: 'var(--color-border)',
                              color: 'var(--color-text-secondary)',
                            }}
                          >
                            {student.admission_no}
                          </span>
                        </div>
                        <div className="text-xs mt-1 flex flex-wrap gap-x-2 gap-y-0.5 items-center" style={{ color: 'var(--color-text-muted)' }}>
                          <span className="font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                            {student.class_name || '-'} {student.section_name ? `• Sec ${student.section_name}` : ''}
                          </span>
                          {student.roll_no && <span>• Roll {student.roll_no}</span>}
                          {student.parent_name && (
                            <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--color-brand)' }}>
                              <UserCheck size={11} />
                              {student.parent_name}
                              {student.parent_phone ? ` (${student.parent_phone})` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className={`rounded-full px-3 py-1 text-xs font-bold shrink-0 ${
                          student.pending_amount == null
                            ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            : hasPending
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        }`}
                      >
                        {student.pending_amount == null
                          ? 'Check dues'
                          : hasPending
                            ? `Due ${formatCurrency(student.pending_amount)}`
                            : 'Settled'}
                      </div>
                    </button>
                  )
                })}
              </div>
              <div
                className="flex items-center justify-between px-4 py-2 text-[11px] border-t"
                style={{
                  backgroundColor: 'var(--color-surface-raised)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <span>{results.length} student{results.length === 1 ? '' : 's'} matched</span>
                <span className="hidden sm:inline">↑↓ Navigate · Enter Select · Esc Close</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default StudentSearchBox
