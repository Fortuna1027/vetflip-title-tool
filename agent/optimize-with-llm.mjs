#!/usr/bin/env node
/**
 * optimize-with-llm.mjs — OPTIONAL "AI agent" batch runner.
 *
 * The plain `optimize-titles.mjs` in the folder above needs no account and no
 * key — use that first. THIS script is for people who want an AI model to write
 * the titles instead of the rule engine. It sends your CSV rows to Anthropic's
 * Claude (or, with one edit, any LLM) and writes the same optimized CSV back.
 *
 * You pay the model provider for these calls (usually a fraction of a cent per
 * item). The rule-based script is free — only reach for this if you want the
 * extra polish an LLM gives.
 *
 * SETUP (one time):
 *   1. Get an API key from https://console.anthropic.com  (or your provider)
 *   2. Put it in your terminal session:
 *        export ANTHROPIC_API_KEY="sk-ant-..."
 *
 * RUN:
 *   node agent/optimize-with-llm.mjs ../example-items.csv ../example-llm-optimized.csv
 *
 * No extra packages to install — it uses Node's built-in fetch (Node 18+).
 */

import { readFileSync, writeFileSync } from 'node:fs';

const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.LLM_MODEL || 'claude-3-5-haiku-latest'; // cheap + good enough for titles

// ─── Reuse the same tiny CSV helpers as the main script ──────────────────────
function parseCsv(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}
const csvField = (v) => (/[",\n]/.test(String(v ?? '')) ? '"' + String(v ?? '').replace(/"/g, '""') + '"' : String(v ?? ''));
const toCsv = (h, recs) => [h.map(csvField).join(','), ...recs.map((r) => h.map((k) => csvField(r[k])).join(','))].join('\n') + '\n';

const SYSTEM_PROMPT = `You are an expert eBay reseller who writes titles that sell.
Rules for every title:
- 80 characters MAX. Never exceed.
- Order: Brand, then Vintage (only if truly vintage), then Gender (Mens/Womens), Item Type, Size, Color, 1-2 key features, then 1-2 buyer-intent keywords (the lifestyle/use-case buyers search: Carhartt->Workwear, Peter Millar->Golf, Patagonia->Outdoor, Wrangler->Western, Nike->Athletic, Vineyard Vines->Prep Coastal, Tommy Bahama->Resort, Levi's->Classic Americana, etc.).
- Use search words, not tag words: "Pants" not "trousers", "Vest" not "gilet", "Button Down Shirt" not "dress shirt".
- Bottoms: include measured "(fits WxL)" only if it differs from the tag size.
- No quotes, no ALL CAPS, no spammy punctuation. Never invent missing details.
Respond with ONLY the finished title. No preamble, no quotes, no character count.`;

async function titleForItem(item) {
  const userMsg = `Write the eBay title for this item:
brand: ${item.brand || ''}
item_type: ${item.item_type || ''}
size: ${item.size || ''}
color: ${item.color || ''}
gender: ${item.gender || ''}
condition: ${item.condition || ''}
key_features: ${item.key_features || ''}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 100,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMsg }],
    }),
  });

  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return (data.content?.[0]?.text || '').trim().replace(/^["']|["']$/g, '').slice(0, 80);
}

async function main() {
  if (!API_KEY) {
    console.error('\n  No API key found. Set one first:');
    console.error('    export ANTHROPIC_API_KEY="sk-ant-..."');
    console.error('  (Or just use the free rule-based ../optimize-titles.mjs — no key needed.)\n');
    process.exit(1);
  }
  const input = process.argv[2] || '../example-items.csv';
  const output = process.argv[3] || input.replace(/\.csv$/i, '') + '-llm-optimized.csv';

  const rows = parseCsv(readFileSync(input, 'utf8'));
  const headers = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));

  console.log(`\n  Sending ${records.length} item(s) to ${MODEL}...\n`);
  for (const rec of records) {
    try {
      rec.optimized_title = await titleForItem(rec);
    } catch (err) {
      rec.optimized_title = '';
      console.error(`  ! ${rec.brand} ${rec.item_type}: ${err.message}`);
    }
    console.log(`  ${rec.brand} ${rec.item_type} -> ${rec.optimized_title}`);
  }

  const outHeaders = headers.includes('optimized_title') ? headers : [...headers, 'optimized_title'];
  writeFileSync(output, toCsv(outHeaders, records), 'utf8');
  console.log(`\n  Wrote: ${output}\n`);
}

main();
