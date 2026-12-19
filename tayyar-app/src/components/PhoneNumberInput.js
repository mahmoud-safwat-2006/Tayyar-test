import React, { useRef, useEffect } from 'react'
import { TextInput } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  getNationalDigits,
  getPhoneMaxLength,
  formatPhoneNumber,
  isValidPhoneNumber,
  getPhoneExample
} from '../utils/phone'

const PhoneNumberInput = ({
  setError,
  placeholder,
  placeholderTextColor,
  style,
  region, // ISO country code, e.g. 'EG' — drives country-specific format & validation
  countryCode, // calling code digits, e.g. '20'
  value,
  onChange
}) => {
  const { t } = useTranslation()
  const debounceRef = useRef(null)

  // Clear pending validation on unmount or region change.
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [region])

  const handleChange = (text) => {
    const rawText = typeof text === 'string' ? text.trim() : ''
    let digits = getNationalDigits(rawText)

    const maxDigits = getPhoneMaxLength(region)
    // Strip the country calling code only when pasted/typed with '+'/'00' or exceeding max length.
    const cc = String(countryCode || '').replace(/\D/g, '')
    if (
      cc &&
      digits.startsWith(cc) &&
      digits.length > cc.length &&
      (rawText.startsWith('+') || rawText.startsWith(`00${cc}`) || digits.length > maxDigits)
    ) {
      digits = digits.slice(cc.length)
    }

    if (digits.length > maxDigits) {
      digits = digits.slice(0, maxDigits)
    }

    onChange?.(digits)

    // Hide any error while typing; only validate once the user pauses.
    setError?.('')
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      if (digits && region && !isValidPhoneNumber(digits, region)) {
        const example = getPhoneExample(region)
        setError?.(example ? t('mobileErrFormat', { example }) : t('mobileErr2'))
      }
    }, 700)
  }

  return (
    <TextInput
      style={style}
      placeholder={placeholder}
      placeholderTextColor={placeholderTextColor}
      keyboardType='phone-pad'
      value={formatPhoneNumber(value, region)}
      onChangeText={handleChange}
      maxLength={Math.max(getPhoneMaxLength(region) + 4, 8)}
    />
  )
}

export default PhoneNumberInput
