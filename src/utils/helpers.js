// src/utils/helpers.js
// Pure utility functions — no side effects

export { cn } from './cn'

/**
 * Resolve a full URL for an uploaded file
 * @param {string} path 
 */
export const getFileUrl = (path) => {
  if (!path) return ''
  const normalized = String(path).replace(/\\/g, '/').trim()
  if (/^(https?:|blob:|data:)/i.test(normalized)) return normalized
  // Derive server root from API base URL (removes /api)
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api\/?$/, '')
  return `${baseUrl}/${normalized.replace(/^\/+/, '')}`
}

/**
 * Format a date string to a readable format
 * @param {string|Date} date
 * @param {'short'|'long'|'numeric'} style
 */
export const formatDate = (date, style = 'short') => {
  if (!date) return '—'
  const d = new Date(date)
  if (isNaN(d)) return '—'

  const options = {
    short  : { day: '2-digit', month: 'short', year: 'numeric' },
    long   : { day: '2-digit', month: 'long',  year: 'numeric' },
    numeric: { day: '2-digit', month: '2-digit', year: 'numeric' },
  }
  return d.toLocaleDateString('en-IN', options[style] || options.short)
}

/**
 * Format a number as Indian currency
 * @param {number} amount
 */
export const formatCurrency = (amount) => {
  if (amount === null || amount === undefined) return '—'
  return new Intl.NumberFormat('en-IN', {
    style   : 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Format a percentage value
 * @param {number} value
 * @param {number} decimals
 */
export const formatPercent = (value, decimals = 1) => {
  if (value === null || value === undefined) return '—'
  return `${parseFloat(value).toFixed(decimals)}%`
}

/**
 * Get initials from a full name
 * @param {string} name
 */
export const getInitials = (name) => {
  if (!name) return '?'
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('')
}

/**
 * Truncate a string to a max length
 */
export const truncate = (str, max = 40) => {
  if (!str || str.length <= max) return str
  return str.slice(0, max) + '…'
}

/**
 * Capitalize first letter of each word
 */
export const titleCase = (str) => {
  if (!str) return ''
  return str.replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Convert snake_case or kebab-case to Title Case
 */
export const labelFromKey = (key) => {
  if (!key) return ''
  return key.replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Debounce a function call
 */
export const debounce = (fn, delay = 300) => {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

/**
 * Check if a value is empty (null, undefined, empty string, empty array)
 */
const isEmpty = (value) => {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.keys(value).length === 0
  return false
}

const EXAM_TYPE_LABELS = {
  term: 'Exam',
  midterm: 'Unit 2',
  final: 'Final',
  compartment: 'Compartment',
}

export const getExamTypeLabel = (examType, examName = '') => {
  const normalizedName = String(examName || '').trim().toLowerCase()
  if (normalizedName.includes('unit 1')) return 'Unit 1'
  if (normalizedName.includes('unit 2')) return 'Unit 2'
  if (normalizedName.includes('half yearly')) return 'Half Yearly'
  if (normalizedName.includes('unit 3')) return 'Unit 3'
  if (normalizedName.includes('final')) return 'Final'
  return EXAM_TYPE_LABELS[examType] || titleCase(String(examType || 'Exam'))
}

/**
 * Format a 24-hour time string to 12-hour AM/PM format
 * @param {string} timeStr (e.g., "14:30" or "14:30:00")
 */
export const formatTime = (timeStr) => {
  if (!timeStr) return '—'
  const parts = timeStr.split(':')
  if (parts.length < 2) return timeStr
  
  let hours = parseInt(parts[0], 10)
  const minutes = parts[1].slice(0, 2)
  const ampm = hours >= 12 ? 'PM' : 'AM'
  
  hours = hours % 12 || 12
  return `${hours}:${minutes} ${ampm}`
}

/**
 * Format a date string to a month label, e.g. "April 2026"
 * timezone-safe (splits by '-' to avoid timezone shifts)
 * @param {string} dateStr 
 */
export const getFeeMonthLabel = (dateStr) => {
  if (!dateStr) return ''
  const parts = String(dateStr).split('-')
  if (parts.length < 2) return ''
  const year = parts[0]
  const monthIndex = parseInt(parts[1], 10) - 1
  const date = new Date(year, monthIndex, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

/**
 * Format minutes to a human-readable string (e.g. "45m" or "1h 15m")
 * @param {number} minutes
 */
export const formatMinutes = (minutes) => {
  if (typeof minutes !== 'number' || isNaN(minutes)) return '—'
  if (minutes < 0) return '0m'
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs > 0) {
    return `${hrs}h ${mins}m`
  }
  return `${mins}m`
}
