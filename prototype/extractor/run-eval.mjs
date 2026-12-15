// THROWAWAY PROTOTYPE (ticket 02) — question:
// "Does the extraction contract (schema + prompt rules + normalization +
//  null-not-invented plumbing) hold on Egyptian-Arabic cases, and what is the
//  live model's field-level accuracy against the golden set?"
// Run:  node run-eval.mjs                     (offline plumbing check, annotated adapter)
//       GEMINI_API_KEY=... node run-eval.mjs --adapter=gemini   (live eval)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAndNormalize, cleanText, CONFIDENCE_THRESHOLD } from './core.mjs';
import { annotatedAdapter, geminiAdapter } from './adapters.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(here, 'golden-set.json'), 'utf8'));
const adapterName = process.argv.find((a) => a.startsWith('--adapter='))?.split('=')[1] ?? 'annotated';

console.log('Talab Extractor prototype — ticket 02 (THROWAWAY)');
console.log(`Question: contract+normalization plumbing holds? Live field accuracy >=90%?`);
console.log(`Adapter: ${adapterName}${adapterName === 'annotated' ? '  (PIPELINE FIDELITY only — not extraction accuracy)' : ''}\n`);

let extract;
try {
  extract = adapterName === 'gemini' ? geminiAdapter() : null;
} catch (e) {
  console.log(`SKIP live eval: ${e.message}`);
  console.log('Set GEMINI_API_KEY (and optionally GEMINI_MODEL) then re-run with --adapter=gemini.');
  process.exit(2);
}

const eq = (a, b) => cleanText(a) === cleanText(b) || (a == null && b == null);
const nameLoose = (a, b) => {
  const x = cleanText(a), y = cleanText(b);
  return x === y || (x && y && (x.includes(y) || y.includes(x)));
};

const totals = { fields: 0, correct: 0, fabrications: 0 };
const perField = {};

function score(field, ok, fabricated = false) {
  totals.fields += 1;
  perField[field] ??= { total: 0, ok: 0 };
  perField[field].total += 1;
  if (ok) { totals.correct += 1; perField[field].ok += 1; }
  if (fabricated) totals.fabrications += 1;
}

for (const c of cases) {
  const run = extract ?? annotatedAdapter(c);
  let normalized;
  try {
    const raw = await run(c.inputText);
    normalized = validateAndNormalize(raw);
  } catch (e) {
    console.log(`\n### ${c.id} (${c.kind}) — ERROR: ${e.issues ? JSON.stringify(e.issues) : e.message}`);
    score('schema_valid', false);
    continue;
  }
  const { draft, phoneE164, highlightedFields } = normalized;
  const exp = c.expected;
  console.log(`\n### ${c.id} (${c.kind})`);
  console.log(`  phoneE164=${phoneE164} missing=[${draft.missing_fields.join(', ')}] highlighted(<${CONFIDENCE_THRESHOLD})=[${highlightedFields.join(', ')}]`);

  score('schema_valid', true);
  for (const f of ['customer_name', 'address', 'delivery_notes', 'payment_hint']) {
    const ok = eq(draft[f], exp[f]);
    score(f, ok, exp[f] == null && draft[f] != null);
    if (!ok) console.log(`  ✗ ${f}: got=${JSON.stringify(draft[f])} expected=${JSON.stringify(exp[f])}`);
  }
  const phoneOk = phoneE164 === exp.phone_e164;
  score('phone_e164', phoneOk, exp.phone_e164 == null && phoneE164 != null);
  if (!phoneOk) console.log(`  ✗ phone_e164: got=${phoneE164} expected=${exp.phone_e164}`);

  const itemsOk =
    draft.items.length === exp.items.length &&
    draft.items.every((it, i) => nameLoose(it.name, exp.items[i].name) && it.quantity === exp.items[i].quantity && eq(it.variant, exp.items[i].variant));
  score('items', itemsOk, exp.items.length === 0 && draft.items.length > 0);
  if (!itemsOk) console.log(`  ✗ items: got=${JSON.stringify(draft.items)} expected=${JSON.stringify(exp.items)}`);

  const missOk = [...draft.missing_fields].sort().join() === [...exp.missing_fields].sort().join();
  score('missing_fields', missOk);
  if (!missOk) console.log(`  ✗ missing_fields: got=[${draft.missing_fields}] expected=[${exp.missing_fields}]`);
}

console.log(`\n===== SUMMARY (${adapterName}) =====`);
console.log(`Overall field accuracy: ${totals.correct}/${totals.fields} = ${((totals.correct / totals.fields) * 100).toFixed(1)}%`);
console.log(`Fabrications (value invented where expected null): ${totals.fabrications}`);
for (const [f, v] of Object.entries(perField)) console.log(`  ${f}: ${v.ok}/${v.total}`);
if (adapterName !== 'gemini') console.log('\nNote: annotated adapter — 100% here proves plumbing, NOT model quality. Run --adapter=gemini for real accuracy.');
process.exit(totals.fabrications > 0 || totals.correct < totals.fields ? 1 : 0);
