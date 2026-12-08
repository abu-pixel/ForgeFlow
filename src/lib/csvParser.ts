import { DataRow } from '../types/automation';

export interface ParsedDataset {
  headers: string[];
  rows: DataRow[];
  detectedFormat: 'csv' | 'tsv' | 'json' | 'lines';
}

export function parseRawData(raw: string): ParsedDataset {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { headers: [], rows: [], detectedFormat: 'csv' };
  }

  // Try JSON array of objects
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      if (arr.length > 0 && typeof arr[0] === 'object' && arr[0] !== null) {
        const headerSet = new Set<string>();
        arr.forEach((item) => {
          if (item && typeof item === 'object') {
            Object.keys(item).forEach((k) => headerSet.add(k));
          }
        });
        const headers = Array.from(headerSet);
        const rows: DataRow[] = arr.map((item) => {
          const row: DataRow = {};
          headers.forEach((h) => {
            const val = item?.[h];
            row[h] = val === undefined || val === null ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
          });
          return row;
        });
        return { headers, rows, detectedFormat: 'json' };
      }
    } catch {
      // Fall through to delimited parsing
    }
  }

  // Detect delimiter (TSV vs CSV vs semicolon)
  const firstLine = trimmed.split(/\r?\n/)[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;

  if (tabCount === 0 && commaCount === 0 && semiCount === 0) {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    return {
      headers: ['line'],
      rows: lines.map((line) => ({ line })),
      detectedFormat: 'lines',
    };
  }

  const delimiter = tabCount > commaCount && tabCount >= semiCount ? '\t' : semiCount > commaCount ? ';' : ',';
  const matrix = parseDelimitedMatrix(trimmed, delimiter);
  if (matrix.length === 0) {
    return { headers: [], rows: [], detectedFormat: delimiter === '\t' ? 'tsv' : 'csv' };
  }

  const rawHeaders = matrix[0].map((h, i) => (h.trim() ? h.trim() : `col_${i + 1}`));
  // Deduplicate header names cleanly
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seen.get(h) || 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rows: DataRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r];
    if (cells.length === 1 && cells[0].trim() === '') continue;
    const row: DataRow = {};
    headers.forEach((h, idx) => {
      row[h] = cells[idx] ?? '';
    });
    rows.push(row);
  }

  return {
    headers,
    rows,
    detectedFormat: delimiter === '\t' ? 'tsv' : 'csv',
  };
}

function parseDelimitedMatrix(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

export function serializeToCsv(headers: string[], rows: DataRow[], delimiter = ','): string {
  const escapeCell = (val: string) => {
    const s = val ?? '';
    if (s.includes(delimiter) || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const headerLine = headers.map(escapeCell).join(delimiter);
  const bodyLines = rows.map((row) => headers.map((h) => escapeCell(row[h] ?? '')).join(delimiter));
  return [headerLine, ...bodyLines].join('\n');
}

export function serializeToJson(rows: DataRow[]): string {
  return JSON.stringify(rows, null, 2);
}

export function serializeToMarkdownTable(headers: string[], rows: DataRow[]): string {
  if (headers.length === 0) return '';
  const esc = (s: string) => (s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const head = `| ${headers.map(esc).join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${headers.map((h) => esc(r[h] ?? '')).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}
