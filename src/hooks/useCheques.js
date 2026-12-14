import { useCallback, useEffect, useState } from 'react'
import * as accountantApi from '@/api/accountantApi'

const useCheques = (params = {}) => {
  const [cheques, setCheques] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const paramsKey = JSON.stringify(params)

  const fetchCheques = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await accountantApi.getCheques(params)
      setCheques(response.data?.cheques || [])
    } catch (err) {
      setCheques([])
      setError(err?.message || 'Failed to load cheques')
    } finally {
      setIsLoading(false)
    }
  }, [paramsKey])

  useEffect(() => {
    fetchCheques()
  }, [fetchCheques])

  return { cheques, isLoading, error, refetch: fetchCheques }
}

export default useCheques
