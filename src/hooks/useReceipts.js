import { useEffect, useState } from 'react'
import * as accountantApi from '@/api/accountantApi'

const useReceipts = (params = {}) => {
  const [receipts, setReceipts] = useState([])
  const [meta, setMeta] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  const paramsKey = JSON.stringify(params)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)
    accountantApi.getReceipts(params)
      .then((response) => {
        if (!active) return
        setReceipts(response.data?.receipts || [])
        setMeta(response.data?.meta || null)
      })
      .catch((err) => {
        if (!active) return
        setReceipts([])
        setError(err?.message || 'Failed to load receipts')
      })
      .finally(() => active && setIsLoading(false))

    return () => { active = false }
  }, [paramsKey])

  return { receipts, meta, isLoading, error }
}

export default useReceipts
