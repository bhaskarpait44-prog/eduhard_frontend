import { useEffect, useState } from 'react'
import api from '@/api/axios'
import { getFileUrl } from '@/utils/helpers'

/**
 * Fetches a protected file URL (e.g. /uploads/...) using the authenticated Axios client
 * and returns a revocable object URL suitable for <img src>.
 */
export default function useAuthorizedFileUrl(filePath) {
  const [state, setState] = useState({ path: null, url: '', error: false })

  useEffect(() => {
    if (!filePath) return undefined

    const resolvedUrl = getFileUrl(filePath)
    if (!resolvedUrl) return undefined

    if (/^(blob:|data:)/i.test(resolvedUrl)) {
      return undefined
    }

    let active = true
    let objectUrl = null

    api.get(resolvedUrl, { baseURL: '', responseType: 'blob' })
      .then((blob) => {
        if (!active || !(blob instanceof Blob)) return
        objectUrl = URL.createObjectURL(blob)
        setState({ path: filePath, url: objectUrl, error: false })
      })
      .catch(() => {
        if (!active) return
        setState({ path: filePath, url: '', error: true })
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [filePath])

  if (!filePath) return { url: '', error: false }
  const direct = getFileUrl(filePath)
  if (/^(blob:|data:)/i.test(direct)) return { url: direct, error: false }
  if (state.path !== filePath) return { url: '', error: false }
  return { url: state.url, error: state.error }
}
