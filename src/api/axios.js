// src/api/axios.js
import axios from 'axios'
import useAuthStore from '@/store/authStore'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

const api = axios.create({
  baseURL : API_BASE_URL,
  timeout : 30000,
  headers : { 'Content-Type': 'application/json' },
})

// ── Track if we're already refreshing (prevent parallel refresh storms) ───
let isRefreshing = false
let failedQueue  = []   // Requests waiting while refresh is in progress

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error)
    else       prom.resolve(token)
  })
  failedQueue = []
}

// ── Request interceptor — inject access token ─────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token
    if (token) config.headers.Authorization = `Bearer ${token}`

    // Let axios set Content-Type automatically for FormData (multipart/form-data + boundary)
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type']
    }

    return config
  },
  (error) => Promise.reject(error)
)

// ── Response interceptor — handle 401 + auto refresh ─────────────────────
api.interceptors.response.use(
  // Success: unwrap to { success, data, message, errors }
  (response) => response.data,

  async (error) => {
    const originalRequest = error.config
    const status          = error.response?.status
    const message         = error.response?.data?.message || error.message
    const errors          = error.response?.data?.errors  || []

    if (status === 403 && error.response?.data?.force_password_change) {
      useAuthStore.getState().setForcePasswordChange(true)
    }

    // ── 401 handling ──────────────────────────────────────────────────────
    if (status === 401 && !originalRequest._retry) {
      const refreshTkn = useAuthStore.getState().refreshToken

      // No refresh token → go to login immediately
      if (!refreshTkn) {
        clearAuthAndRedirect()
        return Promise.reject({ status, message, errors })
      }

      // Already refreshing — queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        })
      }

      // Start refresh
      originalRequest._retry = true
      isRefreshing = true

      try {
        const response = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          { refresh_token: refreshTkn }
        )
        const { token: newToken, refresh_token: newRefresh } = response.data.data

        // Store new tokens in Zustand (which persists them)
        useAuthStore.getState().updateToken(newToken, newRefresh)

        // Update default header
        api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

        processQueue(null, newToken)
        isRefreshing = false

        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)

      } catch (refreshError) {
        // Refresh failed → clear everything and send to login
        processQueue(refreshError, null)
        isRefreshing = false
        clearAuthAndRedirect()
        return Promise.reject({ status: 401, message: 'Session expired. Please log in again.', errors: [] })
      }
    }

    return Promise.reject({ status, message, errors, raw: error })
  }
)

const clearAuthAndRedirect = () => {
  // Call store logout to clear both Zustand state and localStorage
  useAuthStore.getState().logout()
  if (window.location.pathname !== '/login') {
    window.location.href = '/login'
  }
}

export default api
