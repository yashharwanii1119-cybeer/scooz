/**
 * CSV Utility for FootFlow
 * Implements RFC 4180 CSV serialization with:
 * - UTF-8 Byte Order Mark (BOM) for Microsoft Excel & Google Sheets compatibility
 * - Strict Formula Injection protection
 * - Safe quoting for commas, quotes, and newlines
 */

export const UTF8_BOM = '\uFEFF';

const FORMULA_INJECTION_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

export function sanitizeCellValue(val: unknown): string {
  if (val === null || val === undefined) {
    return '';
  }

  if (val instanceof Date) {
    return val.toISOString();
  }

  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }

  if (typeof val === 'object' && 'toString' in val && typeof val.toString === 'function') {
    val = val.toString();
  }

  let str = String(val);

  if (str.length > 0 && FORMULA_INJECTION_PREFIXES.includes(str[0])) {
    str = `'${str}`;
  }

  return str;
}

export function quoteCsvCell(cell: string): string {
  const needsQuoting =
    cell.includes('"') || cell.includes(',') || cell.includes('\n') || cell.includes('\r');
  if (needsQuoting) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

export function formatCsvRow(row: unknown[]): string {
  return row.map((val) => quoteCsvCell(sanitizeCellValue(val))).join(',');
}

export function createCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = formatCsvRow(headers);
  const dataLines = rows.map((r) => formatCsvRow(r));
  const fullContent = [headerLine, ...dataLines].join('\r\n');
  return `${UTF8_BOM}${fullContent}`;
}
