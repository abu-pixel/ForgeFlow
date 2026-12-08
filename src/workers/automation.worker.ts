import { DataRow, PipelineStep } from '../types/automation';

export interface WorkerRequest {
  jobId: string;
  rows: DataRow[];
  headers: string[];
  steps: PipelineStep[];
  outputFormat: 'csv' | 'json' | 'markdown' | 'rendered_text';
}

export interface WorkerResponse {
  jobId: string;
  type: 'progress' | 'complete' | 'error';
  progress?: number;
  rows?: DataRow[];
  headers?: string[];
  renderedOutputs?: string[];
  exportedText?: string;
  durationMs?: number;
  stepsExecuted?: number;
  error?: string;
}

// Safe arithmetic expression evaluator (Shunting-Yard, zero eval/Function)
function evaluateMathExpression(expr: string, row: DataRow): string {
  const substituted = expr.replace(/\{\{([^}]+)\}\}|([a-zA-Z_][a-zA-Z0-9_]*)/g, (match, braced, bare) => {
    const key = (braced || bare || '').trim();
    if (key in row) {
      const num = parseFloat(String(row[key]).replace(/[$,%\s,]/g, ''));
      return Number.isFinite(num) ? String(num) : '0';
    }
    return match;
  });

  // Tokenize numbers, operators, parens
  const tokens: string[] = [];
  let i = 0;
  while (i < substituted.length) {
    const ch = substituted[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch) || (ch === '-' && (tokens.length === 0 || ['(', '+', '-', '*', '/', '%'].includes(tokens[tokens.length - 1])))) {
      let num = ch;
      i++;
      while (i < substituted.length && /[0-9.]/.test(substituted[i])) {
        num += substituted[i++];
      }
      tokens.push(num);
      continue;
    }
    if (['+', '-', '*', '/', '%', '(', ')'].includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    return '0';
  }

  const prec: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 };
  const output: string[] = [];
  const ops: string[] = [];

  for (const tok of tokens) {
    if (!Number.isNaN(Number(tok)) && tok !== '') {
      output.push(tok);
    } else if (tok in prec) {
      while (ops.length && ops[ops.length - 1] !== '(' && prec[ops[ops.length - 1]] >= prec[tok]) {
        output.push(ops.pop()!);
      }
      ops.push(tok);
    } else if (tok === '(') {
      ops.push(tok);
    } else if (tok === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') {
        output.push(ops.pop()!);
      }
      if (ops[ops.length - 1] === '(') ops.pop();
    }
  }
  while (ops.length) {
    output.push(ops.pop()!);
  }

  const stack: number[] = [];
  for (const tok of output) {
    if (tok in prec) {
      const b = stack.pop() ?? 0;
      const a = stack.pop() ?? 0;
      if (tok === '+') stack.push(a + b);
      else if (tok === '-') stack.push(a - b);
      else if (tok === '*') stack.push(a * b);
      else if (tok === '/') stack.push(b === 0 ? 0 : a / b);
      else if (tok === '%') stack.push(b === 0 ? 0 : a % b);
    } else {
      stack.push(parseFloat(tok) || 0);
    }
  }
  const result = stack[0] ?? 0;
  return Number.isFinite(result) ? (Math.round(result * 100) / 100).toString() : '0';
}

function toTitleCase(input: string): string {
  return input.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
}

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function redactPIIValue(input: string, mode: string): string {
  let out = input;
  if (mode === 'all' || mode === 'emails') {
    out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
  }
  if (mode === 'all' || mode === 'phones') {
    out = out.replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/g, '[REDACTED_PHONE]');
  }
  if (mode === 'all' || mode === 'cards_ssn') {
    out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]');
    out = out.replace(/\b(?:\d[ -]*?){13,16}\b/g, '[REDACTED_CARD]');
  }
  if (mode === 'all' || mode === 'keys') {
    out = out.replace(/\b(?:sk|pk|api|tok|ghp|AIza)[_-]?[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_KEY]');
  }
  return out;
}

function escapeCsvCell(val: string): string {
  const s = val ?? '';
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function executePipelineSync(req: WorkerRequest, onProgress?: (pct: number) => void): WorkerResponse {
  const start = performance.now();
  let rows = req.rows.map((r) => ({ ...r }));
  let headers = [...req.headers];
  const renderedOutputs: string[] = [];

  const activeSteps = req.steps.filter((s) => s.enabled);
  const totalSteps = Math.max(activeSteps.length, 1);

  for (let sIdx = 0; sIdx < activeSteps.length; sIdx++) {
    const step = activeSteps[sIdx];
    const cfg = step.config;

    switch (step.type) {
      case 'trim_normalize': {
        const collapseSpaces = cfg.collapseSpaces !== false;
        rows = rows.map((row) => {
          const next: DataRow = {};
          headers.forEach((h) => {
            let v = (row[h] ?? '').trim();
            if (collapseSpaces) v = v.replace(/\s+/g, ' ');
            next[h] = v;
          });
          return next;
        });
        break;
      }

      case 'deduplicate': {
        const keyCol = String(cfg.column || '');
        const ignoreCase = cfg.ignoreCase !== false;
        const seen = new Set<string>();
        rows = rows.filter((row) => {
          const rawKey = keyCol && keyCol !== '__ALL__' ? row[keyCol] ?? '' : headers.map((h) => row[h] ?? '').join('||');
          const key = ignoreCase ? rawKey.trim().toLowerCase() : rawKey.trim();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        break;
      }

      case 'filter_rows': {
        const col = String(cfg.column || headers[0] || '');
        const op = String(cfg.operator || 'not_empty');
        const val = String(cfg.value || '');
        const action = String(cfg.action || 'keep');

        rows = rows.filter((row) => {
          const cell = (row[col] ?? '').trim();
          let matched = false;
          if (op === 'not_empty') matched = cell.length > 0;
          else if (op === 'equals') matched = cell.toLowerCase() === val.toLowerCase();
          else if (op === 'contains') matched = cell.toLowerCase().includes(val.toLowerCase());
          else if (op === 'gt') matched = parseFloat(cell.replace(/[^0-9.-]/g, '')) > parseFloat(val);
          else if (op === 'lt') matched = parseFloat(cell.replace(/[^0-9.-]/g, '')) < parseFloat(val);
          else if (op === 'regex') {
            try {
              matched = new RegExp(val, 'i').test(cell);
            } catch {
              matched = false;
            }
          }
          return action === 'keep' ? matched : !matched;
        });
        break;
      }

      case 'format_case': {
        const col = String(cfg.column || '__ALL__');
        const mode = String(cfg.mode || 'title');
        const targetCols = col === '__ALL__' ? headers : [col];
        rows = rows.map((row) => {
          const next = { ...row };
          targetCols.forEach((c) => {
            if (!(c in next)) return;
            const v = next[c] ?? '';
            if (mode === 'title') next[c] = toTitleCase(v);
            else if (mode === 'lower') next[c] = v.toLowerCase();
            else if (mode === 'upper') next[c] = v.toUpperCase();
            else if (mode === 'slug') next[c] = toSlug(v);
          });
          return next;
        });
        break;
      }

      case 'split_column': {
        const src = String(cfg.sourceColumn || headers[0] || '');
        const delimiter = String(cfg.delimiter || ' ');
        const colA = String(cfg.firstTarget || `${src}_1`);
        const colB = String(cfg.secondTarget || `${src}_2`);
        if (colA && !headers.includes(colA)) headers.push(colA);
        if (colB && !headers.includes(colB)) headers.push(colB);

        rows = rows.map((row) => {
          const val = (row[src] ?? '').trim();
          const idx = val.indexOf(delimiter);
          const partA = idx === -1 ? val : val.slice(0, idx).trim();
          const partB = idx === -1 ? '' : val.slice(idx + delimiter.length).trim();
          return { ...row, [colA]: partA, [colB]: partB };
        });
        break;
      }

      case 'merge_columns': {
        const target = String(cfg.targetColumn || 'merged');
        const pattern = String(cfg.pattern || '');
        if (!headers.includes(target)) headers.push(target);
        rows = rows.map((row) => {
          const rendered = pattern.replace(/\{\{([^}]+)\}\}/g, (_, k) => row[k.trim()] ?? '');
          return { ...row, [target]: rendered.trim() };
        });
        break;
      }

      case 'regex_extract': {
        const src = String(cfg.sourceColumn || headers[0] || '');
        const target = String(cfg.targetColumn || 'extracted');
        const pattern = String(cfg.pattern || '');
        if (!headers.includes(target)) headers.push(target);
        let rx: RegExp | null = null;
        try {
          rx = new RegExp(pattern, 'i');
        } catch {
          rx = null;
        }
        rows = rows.map((row) => {
          if (!rx) return { ...row, [target]: '' };
          const m = (row[src] ?? '').match(rx);
          return { ...row, [target]: m ? (m[1] ?? m[0] ?? '') : '' };
        });
        break;
      }

      case 'find_replace': {
        const col = String(cfg.column || '__ALL__');
        const findStr = String(cfg.find || '');
        const replaceStr = String(cfg.replace || '');
        const useRegex = Boolean(cfg.useRegex);
        const targetCols = col === '__ALL__' ? headers : [col];

        let rx: RegExp | null = null;
        if (useRegex && findStr) {
          try {
            rx = new RegExp(findStr, 'g');
          } catch {
            rx = null;
          }
        }

        rows = rows.map((row) => {
          const next = { ...row };
          targetCols.forEach((c) => {
            if (!(c in next) || !findStr) return;
            const v = next[c] ?? '';
            next[c] = rx ? v.replace(rx, replaceStr) : v.split(findStr).join(replaceStr);
          });
          return next;
        });
        break;
      }

      case 'compute_formula': {
        const target = String(cfg.targetColumn || 'total');
        const formula = String(cfg.formula || '0');
        if (!headers.includes(target)) headers.push(target);
        rows = rows.map((row) => ({
          ...row,
          [target]: evaluateMathExpression(formula, row),
        }));
        break;
      }

      case 'redact_pii': {
        const col = String(cfg.column || '__ALL__');
        const mode = String(cfg.mode || 'all');
        const targetCols = col === '__ALL__' ? headers : [col];
        rows = rows.map((row) => {
          const next = { ...row };
          targetCols.forEach((c) => {
            if (c in next) next[c] = redactPIIValue(next[c] ?? '', mode);
          });
          return next;
        });
        break;
      }

      case 'sort_rows': {
        const col = String(cfg.column || headers[0] || '');
        const direction = String(cfg.direction || 'asc');
        const numeric = Boolean(cfg.numeric);
        rows = [...rows].sort((a, b) => {
          const va = a[col] ?? '';
          const vb = b[col] ?? '';
          let cmp = 0;
          if (numeric) {
            const na = parseFloat(va.replace(/[^0-9.-]/g, '')) || 0;
            const nb = parseFloat(vb.replace(/[^0-9.-]/g, '')) || 0;
            cmp = na - nb;
          } else {
            cmp = va.localeCompare(vb);
          }
          return direction === 'desc' ? -cmp : cmp;
        });
        break;
      }

      case 'stamp_id': {
        const target = String(cfg.targetColumn || 'batch_id');
        const prefix = String(cfg.prefix || 'FF-');
        if (!headers.includes(target)) headers.unshift(target);
        rows = rows.map((row, idx) => ({
          ...row,
          [target]: `${prefix}${String(idx + 1).padStart(4, '0')}`,
        }));
        break;
      }

      case 'aggregate_group': {
        const groupCol = String(cfg.groupColumn || headers[0] || '');
        const valueCol = String(cfg.valueColumn || headers[1] || headers[0] || '');
        const op = String(cfg.operation || 'sum');
        const groups = new Map<string, number[]>();

        rows.forEach((row) => {
          const g = (row[groupCol] ?? '(empty)').trim() || '(empty)';
          const num = parseFloat((row[valueCol] ?? '0').replace(/[^0-9.-]/g, '')) || 0;
          const list = groups.get(g) || [];
          list.push(num);
          groups.set(g, list);
        });

        const metricCol = `${op}_${valueCol}`;
        headers = [groupCol, 'count', metricCol];
        rows = Array.from(groups.entries()).map(([g, vals]) => {
          const sum = vals.reduce((a, b) => a + b, 0);
          let metric = sum;
          if (op === 'avg') metric = vals.length ? sum / vals.length : 0;
          else if (op === 'min') metric = Math.min(...vals);
          else if (op === 'max') metric = Math.max(...vals);
          return {
            [groupCol]: g,
            count: String(vals.length),
            [metricCol]: (Math.round(metric * 100) / 100).toString(),
          };
        });
        break;
      }

      case 'render_template': {
        const template = String(cfg.template || '');
        const target = String(cfg.targetColumn || 'rendered_output');
        if (!headers.includes(target)) headers.push(target);
        renderedOutputs.length = 0;
        rows = rows.map((row, idx) => {
          const out = template
            .replace(/\{\{_index\}\}/g, String(idx + 1))
            .replace(/\{\{([^}]+)\}\}/g, (_, k) => row[k.trim()] ?? '');
          renderedOutputs.push(out);
          return { ...row, [target]: out };
        });
        break;
      }
    }

    onProgress?.(Math.round(((sIdx + 1) / totalSteps) * 90));
  }

  let exportedText = '';
  if (req.outputFormat === 'json') {
    exportedText = JSON.stringify(rows, null, 2);
  } else if (req.outputFormat === 'markdown') {
    const esc = (s: string) => (s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
    const head = `| ${headers.map(esc).join(' | ')} |`;
    const sep = `| ${headers.map(() => '---').join(' | ')} |`;
    const body = rows.map((r) => `| ${headers.map((h) => esc(r[h] ?? '')).join(' | ')} |`);
    exportedText = [head, sep, ...body].join('\n');
  } else if (req.outputFormat === 'rendered_text' && renderedOutputs.length > 0) {
    exportedText = renderedOutputs.join('\n\n---\n\n');
  } else {
    const headerLine = headers.map(escapeCsvCell).join(',');
    const bodyLines = rows.map((r) => headers.map((h) => escapeCsvCell(r[h] ?? '')).join(','));
    exportedText = [headerLine, ...bodyLines].join('\n');
  }

  onProgress?.(100);
  return {
    jobId: req.jobId,
    type: 'complete',
    progress: 100,
    rows,
    headers,
    renderedOutputs,
    exportedText,
    durationMs: Math.max(1, Math.round(performance.now() - start)),
    stepsExecuted: activeSteps.length,
  };
}

// Worker listener when running inside Web Worker thread
if (typeof self !== 'undefined' && typeof (self as unknown as { WorkerGlobalScope?: unknown }).WorkerGlobalScope !== 'undefined') {
  self.onmessage = (event: MessageEvent<WorkerRequest>) => {
    try {
      const result = executePipelineSync(event.data, (pct) => {
        self.postMessage({ jobId: event.data.jobId, type: 'progress', progress: pct } satisfies WorkerResponse);
      });
      self.postMessage(result);
    } catch (err) {
      self.postMessage({
        jobId: event.data.jobId,
        type: 'error',
        error: err instanceof Error ? err.message : 'Worker execution failed',
      } satisfies WorkerResponse);
    }
  };
}
