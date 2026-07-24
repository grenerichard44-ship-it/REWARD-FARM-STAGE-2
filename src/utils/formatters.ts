/**
 * Utility for formatting GEM COIN and GEM CENT amounts across the app.
 * Rule:
 * - 1 GEM COIN = 100 GEM CENTS.
 * - If amount >= 100 Cents (>= 1.00 GEM COIN): Displays as e.g. "5.00 GEM COIN".
 * - If amount < 100 Cents (< 1.00 GEM COIN): Displays as e.g. "0.70 GC" or "70 GEM CENT".
 */

export function formatGemAmount(cents: number = 0): string {
  const gems = cents / 100;
  if (Math.abs(gems) < 1) {
    return `${gems.toFixed(2)} GC (${cents} GEM CENT)`;
  } else {
    return `${gems.toFixed(2)} GEM COIN`;
  }
}

export function formatGemShort(cents: number = 0): string {
  const gems = cents / 100;
  if (Math.abs(gems) < 1) {
    return `${gems.toFixed(2)} GC`;
  } else {
    return `${gems.toFixed(2)} GEM COIN`;
  }
}

export function formatGemCentsOnly(cents: number = 0): string {
  const gems = cents / 100;
  if (Math.abs(gems) < 1) {
    return `${cents} GEM CENT (${gems.toFixed(2)} GC)`;
  } else {
    return `${cents} GEM CENT (${gems.toFixed(2)} GEM COIN)`;
  }
}

export function getInitials(name: string = ''): string {
  if (!name || !name.trim()) return 'A';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

