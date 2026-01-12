const FAVORITES_KEY = 'enikoru:favorites:v1'
const THEME_KEY = 'enikoru:theme:v1'
const ADMIN_TOKEN_KEY = 'enikoru:admin:token:v1'
const ADMIN_ROLE_KEY = 'enikoru:admin:role:v1'
const ADMIN_PORTAL_KEY = 'enikoru:admin:portal:v1'

export function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveFavorites(ids) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.isArray(ids) ? ids : []))
}

export function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || ''
  } catch {
    return ''
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    return
  }
}

export function loadAdminToken() {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAdminToken(token) {
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token)
  } catch {
    return
  }
}

export function clearAdminToken() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    localStorage.removeItem(ADMIN_ROLE_KEY)
  } catch {
    return
  }
}

export function loadAdminRole() {
  try {
    return localStorage.getItem(ADMIN_ROLE_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAdminRole(role) {
  try {
    localStorage.setItem(ADMIN_ROLE_KEY, String(role || ''))
  } catch {
    return
  }
}

export function loadAdminPortalOpen() {
  try {
    return sessionStorage.getItem(ADMIN_PORTAL_KEY) === '1'
  } catch {
    return false
  }
}

export function openAdminPortal() {
  try {
    sessionStorage.setItem(ADMIN_PORTAL_KEY, '1')
  } catch {
    return
  }
}

export function closeAdminPortal() {
  try {
    sessionStorage.removeItem(ADMIN_PORTAL_KEY)
  } catch {
    return
  }
}
