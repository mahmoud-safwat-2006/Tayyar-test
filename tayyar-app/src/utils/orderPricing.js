const toFiniteNonNegative = (value) => {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? num : 0
}

const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100

export function calculateOrderPricing({
  cart = [],
  discountPercent = 0,
  taxPercent = 0,
  delivery = 0,
  tip = 0
} = {}) {
  const items = Array.isArray(cart) ? cart : []
  const subtotal = round2(
    items.reduce(
      (total, item) =>
        total + toFiniteNonNegative(item?.price) * toFiniteNonNegative(item?.quantity),
      0
    )
  )

  const clampedDiscount = Math.min(100, toFiniteNonNegative(discountPercent))
  const discountedSubtotal = round2(subtotal - (clampedDiscount / 100) * subtotal)
  const deliveryAmount = round2(toFiniteNonNegative(delivery))
  const safeTaxPercent = toFiniteNonNegative(taxPercent)
  const taxationAmount = round2(((discountedSubtotal + deliveryAmount) / 100) * safeTaxPercent)
  const tipAmount = round2(toFiniteNonNegative(tip))

  return {
    subtotal,
    discountedSubtotal,
    discountAmount: round2(subtotal - discountedSubtotal),
    taxationAmount,
    tipAmount,
    total: round2(discountedSubtotal + deliveryAmount + taxationAmount + tipAmount)
  }
}
