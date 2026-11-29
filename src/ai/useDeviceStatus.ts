// React hook over getDeviceStatus(): re-checks while the model downloads, and when the tab regains focus.
import { useCallback, useEffect, useState } from 'react'
import { getDeviceStatus, type DeviceStatus } from './device'

export function useDeviceStatus() {
  const [status, setStatus] = useState<DeviceStatus | null>(null) // null = still checking

  const refresh = useCallback(async () => setStatus(await getDeviceStatus()), [])

  useEffect(() => {
    void refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  useEffect(() => {
    if (status !== 'downloading') return
    const id = window.setInterval(refresh, 3000)
    return () => window.clearInterval(id)
  }, [status, refresh])

  return { status, refresh }
}
