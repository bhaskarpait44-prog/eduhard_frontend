// src/api/fees.js
import api from './axios'

export const createFeeStructure  = (data)          => api.post('/fees/structure', data)
export const updateFeeStructure  = (id, data)      => api.patch(`/fees/structure/${id}`, data)
export const getFeeStructures    = (params)         => api.get('/fees/structures', { params })
export const downloadFeeStructure = (params)         => api.get('/fees/structure/download', { params, responseType: 'blob' })
export const downloadFeeStructurePdf = (params)      => api.get('/fees/structure/download', { params, responseType: 'blob' })
export const deleteFeeStructure  = (id)             => api.delete(`/fees/structure/${id}`)
export const getStudentFees      = (enrollmentId)   => api.get(`/fees/${enrollmentId}`)
export const recordPayment       = (data)           => api.post('/fees/payment', data)
export const carryForwardFees    = (data)           => api.post('/fees/carry-forward', data)
export const generateInvoices    = (data)           => api.post('/fees/generate', data)
export const getFeeReport        = (params)         => api.get('/fees/report', { params })
export const getFeeDashboard     = (params)         => api.get('/fees/dashboard', { params })
export const getFeeInvoices      = (params)         => api.get('/fees/invoices', { params })
export const getFeeReceipts      = (params)         => api.get('/fees/receipts', { params })
export const getFeeDefaulters    = (params)         => api.get('/fees/defaulters', { params })
export const downloadFeeDefaultersPdf = (params) => api.get('/fees/defaulters/download', { params, responseType: 'blob' })
