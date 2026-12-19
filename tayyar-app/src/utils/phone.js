import {
  PhoneNumberUtil,
  PhoneNumberFormat,
  PhoneNumberType,
  AsYouTypeFormatter
} from 'google-libphonenumber'

const phoneUtil = PhoneNumberUtil.getInstance()

const normalizeRegion = (region) =>
  typeof region === 'string' ? region.trim().toUpperCase() : ''

// Keep only the digits a user actually typed for the national number.
export const getNationalDigits = (input = '') => String(input ?? '').replace(/\D/g, '')

// Format national digits as-you-type for a region, e.g. 'EG' -> "010 12345678".
// Returns the raw digits unchanged if the region is unknown/formatting fails.
export function formatPhoneNumber(input, region) {
  const digits = getNationalDigits(input)
  const normalizedRegion = normalizeRegion(region)
  if (!digits || !normalizedRegion) return digits
  try {
    const formatter = new AsYouTypeFormatter(normalizedRegion)
    let formatted = ''
    for (const d of digits) formatted = formatter.inputDigit(d)
    return formatted
  } catch {
    return digits
  }
}

// True only when the number is valid for that specific region.
export function isValidPhoneNumber(input, region) {
  const raw = typeof input === 'string' ? input.trim() : String(input ?? '').trim()
  const normalizedRegion = normalizeRegion(region)
  const digits = getNationalDigits(raw)
  if (!digits || !normalizedRegion) return false
  try {
    const candidate = raw.startsWith('+') ? raw : digits
    return phoneUtil.isValidNumberForRegion(
      phoneUtil.parse(candidate, normalizedRegion),
      normalizedRegion
    )
  } catch {
    return false
  }
}

// Convert national digits + region to E.164 (e.g. 'EG' + '01012345678' -> '+201012345678').
// Handles trunk/leading zeros correctly, unlike a naive '+' + callingCode + digits concat.
export function toE164(input, region) {
  const raw = typeof input === 'string' ? input.trim() : String(input ?? '').trim()
  const normalizedRegion = normalizeRegion(region)
  const digits = getNationalDigits(raw)
  if (!digits || !normalizedRegion) return digits
  try {
    const candidate = raw.startsWith('+') ? raw : digits
    return phoneUtil.format(
      phoneUtil.parse(candidate, normalizedRegion),
      PhoneNumberFormat.E164
    )
  } catch {
    return digits
  }
}

// An example national number for the region, used in friendly error messages.
export function getPhoneExample(region) {
  const normalizedRegion = normalizeRegion(region)
  if (!normalizedRegion) return ''
  try {
    const example =
      phoneUtil.getExampleNumberForType(normalizedRegion, PhoneNumberType.MOBILE) ||
      phoneUtil.getExampleNumber(normalizedRegion)
    if (!example) return ''
    return phoneUtil.format(example, PhoneNumberFormat.NATIONAL)
  } catch {
    return ''
  }
}

// Maximum count of national digits for the selected region's example mobile
// number. Used to stop extra digit entry before validation fails later.
export function getPhoneMaxLength(region) {
  const example = getPhoneExample(region)
  const digits = getNationalDigits(example)
  return digits.length > 0 ? digits.length : 20
}

// Self-check
export function _demo() {
  const ok = isValidPhoneNumber('01012345678', 'EG') === true
  const rejectsWrongRegion = isValidPhoneNumber('01012345678', 'US') === false
  const formats = formatPhoneNumber('01012345678', 'EG').includes(' ')
  if (!ok || !rejectsWrongRegion || !formats) throw new Error('phone helper self-check failed')
  return true
}
