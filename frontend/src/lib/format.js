export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtCurrency(n) {
  const val = Number(n) || 0;
  return '$' + Math.round(val).toLocaleString('en-US');
}

export function fmtCompact(n) {
  const val = Number(n) || 0;
  if (val >= 1000000) return '$' + (val / 1000000).toFixed(2) + 'M';
  if (val >= 1000) return '$' + Math.round(val / 1000) + 'K';
  return '$' + Math.round(val);
}
