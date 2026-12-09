export const formatNumber = (amount: number, locale: string = 'en-US') => {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return new Intl.NumberFormat(locale || 'en-US', {
    maximumFractionDigits: 2,
  }).format(safeAmount);
};

export const formatNumberWithCurrency = (
  amount: number,
  currency: string = 'EGP',
  locale: string = 'en-US'
) => {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const _locale = locale || 'en-US';
  const _currency = (currency || 'EGP').trim().toUpperCase();

  try {
    return new Intl.NumberFormat(_locale, {
      style: 'currency',
      currency: _currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return new Intl.NumberFormat(_locale, {
      style: 'currency',
      currency: 'EGP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  }
};