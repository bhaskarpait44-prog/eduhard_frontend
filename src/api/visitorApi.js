import api from './axios'

export const getTodayStats = (params) => api.get('/visitors/stats', { params })
export const listVisitors = (params) => api.get('/visitors', { params })
export const logVisitor = (data) => api.post('/visitors', data)
export const checkoutVisitor = (id) => api.patch(`/visitors/${id}/checkout`)
export const deleteVisitor = (id) => api.delete(`/visitors/${id}`)
