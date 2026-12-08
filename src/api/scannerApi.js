import api from './axios'

export const getScannerDevices = () =>
  api.get('/scanner/devices', { timeout: 30000 })

export const scanWithHardware = (payload) =>
  api.post('/scanner/scan', payload, { timeout: 125000 })

export const combinePagesToPdf = (pageFiles = []) => {
  const formData = new FormData()
  pageFiles.forEach((file, idx) => {
    formData.append('pages', file, file.name || `page-${idx + 1}.jpg`)
  })
  return api.post('/scanner/to-pdf', formData, {
    responseType: 'blob',
    timeout: 60000,
  })
}
