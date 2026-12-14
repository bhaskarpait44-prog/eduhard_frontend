import { useCallback, useEffect, useState } from 'react'

const useReports = (loader, params = {}, options = {}) => {
  const { enabled = true } = options
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [reloadTick, setReloadTick] = useState(0)
  const serializedParams = JSON.stringify(params)

  const refetch = useCallback(() => {
    setReloadTick((t) => t + 1)
  }, [])

  useEffect(() => {
    if (!enabled) return undefined
    let active = true
    setIsLoading(true)
    setError(null)
    loader(JSON.parse(serializedParams))
      .then((response) => {
        if (active) setData(response.data)
      })
      .catch((err) => {
        if (!active) return
        setError(err?.response?.data?.message || err?.message || 'Unable to load report.')
        setData(null)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [loader, serializedParams, enabled, reloadTick])

  return { data, isLoading, error, refetch }
}

export default useReports
