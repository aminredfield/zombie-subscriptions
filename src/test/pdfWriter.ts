/**
 * pdfWriter.ts — a minimal PDF writer for SYNTHETIC test statements.
 *
 * One simple font (Helvetica, not embedded) whose byte codes are mapped to any
 * Unicode text, Cyrillic and U+200B included, through a ToUnicode CMap. pdf.js
 * extracts text through that map, so no font file is needed. Every glyph is
 * 500/1000 em wide, matching runWidth() in gravebank.ts. Test-only code.
 */
import { PAGE, type TextRun } from './gravebank.js';

function hex2(n: number): string {
  return n.toString(16).toUpperCase().padStart(2, '0');
}

function hex4(n: number): string {
  return n.toString(16).toUpperCase().padStart(4, '0');
}

/** Byte code per character: space stays 0x20, the rest get codes from 0x21 up. */
function codeTable(pages: readonly (readonly TextRun[])[]): Map<string, number> {
  const chars = new Set<string>();
  for (const p of pages) for (const r of p) for (const ch of r.text) chars.add(ch);
  chars.delete(' ');
  const table = new Map<string, number>([[' ', 0x20]]);
  let next = 0x21;
  for (const ch of [...chars].sort()) {
    if (next > 0xff) throw new Error('Too many distinct characters for one simple font');
    table.set(ch, next++);
  }
  return table;
}

function toUnicodeCMap(table: Map<string, number>): string {
  const entries = [...table.entries()].map(([ch, code]) => {
    const units = [...ch].map((c) => c.codePointAt(0) ?? 0);
    return `<${hex2(code)}> <${units.map(hex4).join('')}>`;
  });
  const blocks: string[] = [];
  for (let i = 0; i < entries.length; i += 100) {
    const chunk = entries.slice(i, i + 100);
    blocks.push(`${chunk.length} beginbfchar\n${chunk.join('\n')}\nendbfchar`);
  }
  return [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<00> <FF>',
    'endcodespacerange',
    ...blocks,
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');
}

function pageContent(runs: readonly TextRun[], table: Map<string, number>): string {
  const ops: string[] = [];
  for (const r of runs) {
    const bytes = [...r.text].map((ch) => hex2(table.get(ch) ?? 0x20)).join('');
    ops.push(`BT /F1 ${r.size} Tf ${r.x.toFixed(2)} ${(PAGE.height - r.y).toFixed(2)} Td <${bytes}> Tj ET`);
  }
  return ops.join('\n');
}

/**
 * A PDF with the given text runs on each page. With `scanned`, the pages only
 * have a filled rectangle and no text at all (like a scanned image).
 */
export function writePdf(pages: readonly (readonly TextRun[])[], scanned = false): Uint8Array {
  const table = codeTable(scanned ? [] : pages);
  const objects: string[] = [];
  const add = (body: string): number => {
    objects.push(body);
    return objects.length;
  };
  const stream = (content: string): string => `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;

  const catalog = add('');
  const pagesObj = add('');
  const cmap = add(stream(toUnicodeCMap(table)));
  const widths = Array.from({ length: 256 }, () => '500').join(' ');
  const font = add(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /FirstChar 0 /LastChar 255 /Widths [${widths}] /ToUnicode ${cmap} 0 R >>`,
  );
  const kids: number[] = [];
  for (const runs of pages) {
    const content = scanned ? '0.2 g 40 40 515 760 re f' : pageContent(runs, table);
    const contentObj = add(stream(content));
    kids.push(
      add(
        `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${contentObj} 0 R >>`,
      ),
    );
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objects[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Everything above is ASCII, so one char is one byte.
  return Uint8Array.from(out, (c) => c.charCodeAt(0));
}
