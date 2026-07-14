#!/usr/bin/env node
/**
 * optimize-titles.mjs — eBay Title Optimizer (free / offline / no API key)
 *
 * WHAT IT DOES
 *   Reads a CSV of items and writes a new CSV with one extra column,
 *   `optimized_title`: a buyer-intent, front-loaded eBay title of 80 characters
 *   or fewer. It runs on your own computer, offline, with no account and no key.
 *
 * HOW TO RUN
 *   node optimize-titles.mjs example-items.csv example-items-optimized.csv
 *
 *   Argument 1 = your input CSV  (default: example-items.csv)
 *   Argument 2 = the output file (default: <input>-optimized.csv)
 *
 * INPUT COLUMNS (header row, in any order):
 *   brand, item_type, size, condition, color, gender, key_features
 *   - key_features is a free-text list separated by ; (semicolons)
 *     e.g.  "Long Sleeve; Plaid; Slim Fit; fits 34x32"
 *
 * WANT DIFFERENT KEYWORDS?  Edit keyword-rules.json — no coding required.
 *
 * This is a simplified, shareable taste of a bigger idea. The full, automated
 * version — the one that prices, researches sold comps, and pushes revised
 * titles straight to your live store — is what we build at VetFlip.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const MAX_LEN = 80;

// ─── Load the editable rules ────────────────────────────────────────────────
const rules = JSON.parse(readFileSync(join(HERE, 'keyword-rules.json'), 'utf8'));
const BOTTOMS = new Set((rules.bottoms || []).map((s) => s.toLowerCase()));

// ─── Tiny, dependency-free CSV reader/writer (handles quoted commas) ─────────
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } // escaped quote
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c === '\r') { /* ignore */ }
    else field += c;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function toCsvField(value) {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function toCsv(headers, records) {
  const lines = [headers.map(toCsvField).join(',')];
  for (const rec of records) lines.push(headers.map((h) => toCsvField(rec[h])).join(','));
  return lines.join('\n') + '\n';
}

// ─── Small formatting helpers ───────────────────────────────────────────────
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function normalizeGender(gender) {
  const g = clean(gender).toLowerCase();
  if (!g) return '';
  if (/(women|ladies|female|girl)/.test(g)) return 'Womens';
  if (/(men|male|boy)/.test(g)) return 'Mens';
  return '';
}

function normalizeItemType(itemType) {
  const raw = clean(itemType);
  if (!raw) return '';
  // Don't let "Short Sleeve" trick the "short" (as in shorts) rules.
  const lower = raw.toLowerCase().replace(/short[- ]?sleeve[d]?/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [needle, replacement] of rules.itemTypeNormalization.rules) {
    if (lower.includes(needle)) return replacement;
  }
  return raw;
}

function formatSize(size) {
  let s = clean(size);
  if (!s) return '';
  s = s.replace(/W\s*(\d+)\s*L\s*(\d+)/i, '$1x$2');   // W34 L32 -> 34x32
  s = s.replace(/(\d+)\s*W\s+(\d+)\s*L\b/i, '$1x$2'); // 34W 32L -> 34x32
  s = s.replace(/(\d+)\s*\/\s*(\d+)/, '$1x$2');       // 34/32   -> 34x32
  const map = {
    small: 'S', medium: 'M', large: 'L', 'x-large': 'XL', xlarge: 'XL',
    'extra large': 'XL', 'xx-large': 'XXL', xxlarge: 'XXL', '2xl': 'XXL',
    '3xl': '3XL', '4xl': '4XL',
  };
  if (map[s.toLowerCase()]) s = map[s.toLowerCase()];
  return s.replace(/^size\s+/i, '');
}

function splitFeatures(keyFeatures) {
  return clean(keyFeatures)
    .split(/[;|]/)
    .map((f) => f.trim())
    .filter(Boolean);
}

// ─── Buyer-intent keyword lookup (brand + category + era), capped at 2 ───────
function buyerIntentTerms({ brand, itemType, features }) {
  const found = [];
  const push = (arr) => { for (const t of arr || []) if (!found.includes(t)) found.push(t); };

  const b = clean(brand).toLowerCase();
  for (const [key, terms] of Object.entries(rules.buyerIntent.brand)) {
    if (b === key || b.includes(key)) { push(terms); break; }
  }

  const hay = (itemType + ' ' + features.join(' ')).toLowerCase();
  for (const [key, terms] of Object.entries(rules.buyerIntent.category)) {
    if (hay.includes(key)) push(terms);
  }

  for (const [key, terms] of Object.entries(rules.buyerIntent.era)) {
    if (hay.includes(key)) push(terms);
  }

  return found.slice(0, 2);
}

function isVintage(condition, features) {
  const hay = (condition + ' ' + features.join(' ')).toLowerCase();
  return /\b(vintage|vtg|retro|70s|80s|90s)\b/.test(hay);
}

// ─── Apply the dead-word swaps to the finished title ─────────────────────────
function applyWordSwaps(title) {
  let out = title;
  for (const [bad, good] of Object.entries(rules.wordSwaps)) {
    if (bad.startsWith('_')) continue;
    out = out.replace(new RegExp('\\b' + bad + '\\b', 'gi'), good);
  }
  // eBay bans quotes in titles.
  return out.replace(/["']/g, '');
}

// ─── The title builder ───────────────────────────────────────────────────────
function buildTitle(item) {
  const brand = clean(item.brand);
  const gender = normalizeGender(item.gender);
  const itemType = normalizeItemType(item.item_type);
  const size = formatSize(item.size);
  const color = clean(item.color);
  const features = splitFeatures(item.key_features);
  const isBottom = BOTTOMS.has(itemType.toLowerCase());

  // A "fits WxL" measurement is the trust signal that lifts sell-through on
  // bottoms — pull it out of key_features so we can place it right after size.
  let fitDisclosure = '';
  const measured = features.find((f) => /fits?\s*\d+\s*x\s*\d+/i.test(f) || /\d+\s*x\s*\d+\s*measured/i.test(f));
  if (isBottom && measured) {
    const m = measured.match(/(\d+)\s*x\s*(\d+)/i);
    // Only surface the measured fit when it DIFFERS from the tag size — if they
    // match, "(fits 34x32)" right after "34x32" is just noise. When they differ
    // (vintage runs small, vanity sizing), the real measurement is the trust win.
    if (m && `${m[1]}x${m[2]}` !== size.toLowerCase().replace(/\s/g, '')) {
      fitDisclosure = `(fits ${m[1]}x${m[2]})`;
    }
  }

  // Descriptor features worth keeping in the title (pattern / fit / sleeve /
  // material). We keep them short and skip the measurement token (already used).
  const KEEP = /(slim|regular|relaxed|straight|athletic|classic|tapered|fit|plaid|striped|floral|check|camo|herringbone|long sleeve|short sleeve|sleeveless|corduroy|linen|wool|silk|cashmere|merino|flannel|denim|leather|quilted|fleece|ripstop|performance|stretch)/i;
  const descriptors = features
    .filter((f) => f !== measured)
    .filter((f) => KEEP.test(f))
    .map((f) => clean(f));

  const intent = buyerIntentTerms({ brand, itemType, features });

  // Front-load the highest-value, most-searched tokens first.
  const ordered = [
    brand,
    isVintage(item.condition, features) ? 'Vintage' : '',
    gender,
    itemType,
    size,
    fitDisclosure,
    color,
    ...descriptors,
    ...intent,
  ];

  // De-duplicate whole tokens (case-insensitive) while preserving order.
  const seen = new Set();
  const parts = [];
  for (const raw of ordered) {
    const p = clean(raw);
    if (!p) continue;
    const key = p.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(p);
  }

  let title = applyWordSwaps(parts.join(' '));
  title = title.replace(/\s+/g, ' ').trim();

  // Enforce 80 chars by dropping lowest-value tokens from the end first
  // (intent words, then descriptors), never the brand/type/size up front.
  if (title.length > MAX_LEN) {
    const droppable = [...intent, ...descriptors].map((s) => clean(s)).filter(Boolean);
    for (const token of droppable) {
      if (title.length <= MAX_LEN) break;
      title = title.replace(new RegExp('\\s*' + token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i'), ' ').replace(/\s+/g, ' ').trim();
    }
  }
  // Last-resort hard cut on a word boundary.
  if (title.length > MAX_LEN) {
    title = title.slice(0, MAX_LEN).replace(/\s+\S*$/, '').trim();
  }

  return title;
}

// ─── Main ────────────────────────────────────────────────────────────────────
function main() {
  const inputPath = process.argv[2] || join(HERE, 'example-items.csv');
  const outputPath = process.argv[3] || inputPath.replace(/\.csv$/i, '') + '-optimized.csv';

  let text;
  try {
    text = readFileSync(inputPath, 'utf8');
  } catch {
    console.error(`\n  Could not read "${inputPath}".`);
    console.error('  Usage: node optimize-titles.mjs <input.csv> [output.csv]\n');
    process.exit(1);
  }

  const rows = parseCsv(text);
  if (rows.length < 2) {
    console.error('  That CSV has a header but no item rows. Add at least one item and try again.');
    process.exit(1);
  }

  const headers = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = r[i] ?? ''; });
    return obj;
  });

  for (const rec of records) rec.optimized_title = buildTitle(rec);

  const outHeaders = headers.includes('optimized_title') ? headers : [...headers, 'optimized_title'];
  writeFileSync(outputPath, toCsv(outHeaders, records), 'utf8');

  // Friendly receipt so a first-timer sees it worked.
  console.log(`\n  Optimized ${records.length} item(s).`);
  console.log(`  Wrote: ${outputPath}\n`);
  const preview = records.slice(0, 3);
  for (const rec of preview) {
    console.log(`  ${rec.brand} ${rec.item_type}`.trim());
    console.log(`    -> ${rec.optimized_title}  (${rec.optimized_title.length} chars)\n`);
  }
}

main();
