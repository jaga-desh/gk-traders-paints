import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const Catalogue = createContext(null)
const keys = { favourites: 'gk-catalogue-favourites', view: 'gk-catalogue-view' }

function read(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value === null ? fallback : JSON.parse(value)
  } catch { return fallback }
}

export function CatalogueProvider({ children }) {
  const [favourites, setFavourites] = useState(() => {
    const value = read(keys.favourites, [])
    return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : []
  })
  const [view, setViewState] = useState(() => read(keys.view, 'grid') === 'list' ? 'list' : 'grid')
  const [compareIds, setCompareIds] = useState([])
  const [storageAvailable, setStorageAvailable] = useState(true)

  useEffect(() => {
    try { window.localStorage.setItem(keys.favourites, JSON.stringify(favourites)) }
    catch { setStorageAvailable(false) }
  }, [favourites])

  useEffect(() => {
    try { window.localStorage.setItem(keys.view, JSON.stringify(view)) }
    catch { setStorageAvailable(false) }
  }, [view])

  const value = useMemo(() => ({
    favourites, compareIds, view, storageAvailable,
    setView: setViewState,
    toggleFavourite(id) {
      const key = String(id)
      setFavourites(current => current.includes(key) ? current.filter(value => value !== key) : [...current, key])
    },
    toggleCompare(id) {
      const key = String(id)
      setCompareIds(current => current.includes(key) ? current.filter(value => value !== key) :
        current.length < 3 ? [...current, key] : current)
    },
    removeCompare(id) { setCompareIds(current => current.filter(value => value !== String(id))) },
    clearFavourites() { setFavourites([]) },
    clearCompare() { setCompareIds([]) }
  }), [favourites, compareIds, view, storageAvailable])

  return <Catalogue.Provider value={value}>{children}</Catalogue.Provider>
}

export function useCatalogue() {
  const context = useContext(Catalogue)
  if (!context) throw new Error('useCatalogue must be used inside CatalogueProvider.')
  return context
}
