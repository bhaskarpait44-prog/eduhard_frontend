// src/api/auth.js
import api from './axios'

export const login          = (data) => api.post('/auth/login', data)
export const studentLogin   = (data) => api.post('/auth/student/login', data)
export const changePassword = (data) => api.post('/auth/change-password', data)
export const forgotPassword = (data) => api.post('/auth/forgot-password', data)
export const resetPassword  = (data) => api.post('/auth/reset-password', data)
export const initQrLogin    = () => api.post('/auth/qr/init')
export const checkQrStatus  = (token) => api.get(`/auth/qr/status/${token}`)

