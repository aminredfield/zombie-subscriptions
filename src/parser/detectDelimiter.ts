/**
 * detectDelimiter.ts
 * Sniff the CSV delimiter from the header line.
 */

/**
 * Count how many times `ch` appears in `line`, skipping content inside
 * double-quoted fields (RFC 4180 style).
 */
function countOutsideQuotes(line: string, ch: string): number {
  let count = 0;
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      // Handle escaped quote ""
      if (inQuote && line[i + 1] === '"') {
        i++;
      } else {
        inQuote = !inQuote;
      }
    } else if (!inQuote && c === ch) {
      count++;
    }
  }
  return count;
}

/**
 * Detect the delimiter used in a CSV header line.
 * Returns ',' | ';' | '\t'.
 * Tie-break priority: comma > semicolon > tab.
 */
export function detectDelimiter(headerLine: string): ',' | ';' | '\t' {
  const comma = countOutsideQuotes(headerLine, ',');
  const semi = countOutsideQuotes(headerLine, ';');
  const tab = countOutsideQuotes(headerLine, '\t');

  if (comma >= semi && comma >= tab) return ',';
  if (semi >= tab) return ';';
  return '\t';
}
