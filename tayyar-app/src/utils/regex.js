export const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const passRegex = /^(?=.*\d)(?=.*[a-zA-Z]).{8,}$/
export const nameRegex = /^[\p{L}][\p{L}\p{M}\s'-]+$/u
export const phoneRegex = /^\d{7,15}$/

// Handlers
export const escapeRegExp = (string = '') => {
  return String(string ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
