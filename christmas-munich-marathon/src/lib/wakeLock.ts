/** Thin wrapper around the Screen Wake Lock API. */
type Sentinel = { release(): Promise<void>; released: boolean; addEventListener(t: 'release', cb: () => void): void }

let sentinel: Sentinel | null = null

export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator
}

export async function acquireWakeLock(): Promise<boolean> {
  if (!wakeLockSupported()) return false
  if (sentinel && !sentinel.released) return true
  if (document.visibilityState !== 'visible') return false
  try {
    sentinel = (await (navigator as unknown as { wakeLock: { request(t: 'screen'): Promise<Sentinel> } }).wakeLock.request('screen')) as Sentinel
    sentinel.addEventListener('release', () => {
      sentinel = null
    })
    return true
  } catch (e) {
    console.warn('wake lock failed', e)
    return false
  }
}

export async function releaseWakeLock(): Promise<void> {
  const s = sentinel
  sentinel = null
  if (s && !s.released) await s.release().catch(() => {})
}

export function wakeLockActive(): boolean {
  return !!sentinel && !sentinel.released
}
