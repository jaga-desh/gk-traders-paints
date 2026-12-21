import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: reduce)'

function subscribe(notify) {
  const media = window.matchMedia(query)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

function snapshot() {
  return window.matchMedia(query).matches
}

export function useReducedMotionPreference() {
  return useSyncExternalStore(subscribe, snapshot, () => true)
}
