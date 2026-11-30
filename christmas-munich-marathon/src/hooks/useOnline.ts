import { useEffect } from 'react'
import { useApp } from '../store/appStore'

export function useOnline() {
  const setOnline = useApp((s) => s.setOnline)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [setOnline])
}
