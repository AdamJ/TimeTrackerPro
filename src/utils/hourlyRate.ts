/** Reads a typed rate, such as "95", "95.50", or "$1,200". Null when it isn't one, undefined when empty. */
export function parseRate(text: string): number | null | undefined {
  const digits = text.replace(/[$,\s]/g, "");
  if (!digits) return undefined;
  return /^(\d+\.?\d*|\.\d+)$/.test(digits) ? parseFloat(digits) : null;
}

/** "95.00", or every digit of a rate with more than two decimals, so opening a form never rounds it. */
export function formatRate(rate: number): string {
  const cents = rate.toFixed(2);
  return Number(cents) === rate ? cents : String(rate);
}
