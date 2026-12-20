// Amounts are kobo everywhere except on screen.
const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  currencyDisplay: 'narrowSymbol',
});

export const formatKobo = (kobo: number) => naira.format(kobo / 100);

// Turns typed naira such as "1,500.50" into kobo. Returns null if it isn't a valid amount.
export function nairaToKobo(text: string): number | null {
  const value = text.replaceAll(',', '').trim();
  return /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : null;
}
