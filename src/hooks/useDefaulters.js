import { useCallback, useEffect, useState } from 'react'
import * as accountantApi from '@/api/accountantApi'

const useDefaulters = (params = {}) => {
  const [defaulters, setDefaulters] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const paramsKey = JSON.stringify(params)

  const fetchDefaulters = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await accountantApi.getDefaulters(params)
      setDefaulters(response.data?.defaulters || [])
    } catch (err) {
      setDefaulters([])
      setError(err?.message || 'Failed to load defaulters')
    } finally {
      setIsLoading(false)
    }
  }, [paramsKey])

  useEffect(() => {
    fetchDefaulters()
  }, [fetchDefaulters])

  return { defaulters, isLoading, error, refetch: fetchDefaulters }
}

export default useDefaulters
