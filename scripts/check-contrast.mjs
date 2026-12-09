// Re-computes every colour pair the design uses and fails when one is below its WCAG threshold
// (4.5:1 text, 3:1 UI). Also re-checks the ratios written in the token file (tolerance 0.05).
import { buildPairs, checkDeclaredRatios, checkPairs } from './lib/contrast.mjs';
import { loadTokens } from './lib/tokens.mjs';

const { tokens, source } = loadTokens();
const results = checkPairs(buildPairs(tokens));
const declared = checkDeclaredRatios(tokens);
const pad = (s, n) => String(s).padEnd(n);

console.log(`check-contrast: ${results.length} pairs from ${source}`);
for (const r of results) {
  console.log(`  ${r.pass ? 'PASS' : 'FAIL'}  ${r.ratio.toFixed(2).padStart(5)}:1  >= ${r.min.toFixed(1)}  ${pad(r.kind, 4)}  ${pad(r.fg, 8)} on ${pad(r.bg, 8)}  ${r.name}`);
}
const badPairs = results.filter((r) => !r.pass);
const badDeclared = declared.filter((d) => !d.pass);
for (const d of badDeclared) console.error(`  MISMATCH  ${d.name}: token file says ${d.declared}, computed ${d.ratio.toFixed(2)}`);
console.log(`check-contrast: ${results.length - badPairs.length}/${results.length} pairs pass; ${declared.length - badDeclared.length}/${declared.length} declared ratios match the computed value`);
if (badPairs.length || badDeclared.length) process.exit(1);
