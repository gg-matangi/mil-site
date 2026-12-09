// WCAG 2.x contrast maths + the list of colour pairs the design relies on (plan/03 §2, plan/07 §B4).

/** @param {string} hex */
export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Not a 6-digit hex colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** @param {string} hex */
export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** @param {string} a @param {string} b */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export const TEXT = 4.5;
export const UI = 3.0;

/**
 * Every foreground/background pair used by the components, with its threshold.
 * @param {any} tokens parsed design-tokens.json
 * @returns {{name: string, fg: string, bg: string, min: number, kind: 'text'|'ui'}[]}
 */
export function buildPairs(tokens) {
  const c = tokens.color;
  const b = c.brand;
  const n = c.neutral;
  const s = c.status;
  const white = n.paper.value;
  const pairs = [];
  const text = (name, fg, bg) => pairs.push({ name, fg, bg, min: TEXT, kind: 'text' });
  const ui = (name, fg, bg) => pairs.push({ name, fg, bg, min: UI, kind: 'ui' });

  // core text
  text('ink on paper', n.ink.value, white);
  text('ink on surface', n.ink.value, n.surface.value);
  text('ink-muted on paper', n.inkMuted.value, white);
  text('ink-muted on surface', n.inkMuted.value, n.surface.value);
  text('paper on ink-band', white, n.inkBand.value);
  text('muted-on-band on ink-band', n.mutedOnBand.value, n.inkBand.value);
  // brand
  text('brand-blue on paper (links)', b.blue.value, white);
  text('brand-blue on surface (links)', b.blue.value, n.surface.value);
  text('brand-blue on accent default tint', b.blue.value, c.accent.defaultTint.value);
  text('white on brand-blue', white, b.blue.value);
  text('white on brand-blue-deep (primary button)', white, b.blueDeep.value);
  text('brand-blue-deep on paper (link hover)', b.blueDeep.value, white);
  text('ink on brand-gold', n.ink.value, b.gold.value);
  text('brand-gold-deep on paper', b.goldDeep.value, white);
  // signal (owner-added): text on a signal fill is ink only; signal on paper is UI/decorative only
  text('ink on brand-signal (CTA fill)', n.ink.value, b.signal.value);
  text('brand-signal-deep on paper', b.signalDeep.value, white);
  text('brand-signal-deep on surface', b.signalDeep.value, n.surface.value);
  text('white on brand-signal-deep (CTA hover)', white, b.signalDeep.value);
  ui('brand-signal on paper (UI / graphics only)', b.signal.value, white);
  ui('brand-signal on surface (UI / graphics only)', b.signal.value, n.surface.value);
  ui('brand-signal on ink-band (CTA button edge)', b.signal.value, n.inkBand.value);
  // status + UI boundaries
  text('error on paper', s.error.value, white);
  text('success on paper', s.success.value, white);
  ui('border on paper (form fields)', n.border.value, white);
  ui('focus ring on paper', s.focusRing.value, white);
  ui('focus ring on surface', s.focusRing.value, n.surface.value);
  // accent default
  ui('accent default on paper', c.accent.default.value, white);

  // board hues: default (ink/deep on tint), hover = focus (white on deep), accent use (deep on paper)
  for (const [name, hue] of Object.entries(c.hue)) {
    if (name.startsWith('$')) continue;
    text(`hue ${name}: ink on tint (tile title)`, hue.ink, hue.tint);
    text(`hue ${name}: deep on tint (tile symbol)`, hue.deep, hue.tint);
    text(`hue ${name}: white on deep (tile hover/focus)`, white, hue.deep);
    text(`hue ${name}: deep on paper (accent text/rules)`, hue.deep, white);
    text(`hue ${name}: ink-muted on tint (tile description)`, n.inkMuted.value, hue.tint);
    ui(`hue ${name}: focus ring on tint`, s.focusRing.value, hue.tint);
    ui(`hue ${name}: deep on surface (accent strip/rules)`, hue.deep, n.surface.value);
  }
  return pairs;
}

/** @param {ReturnType<typeof buildPairs>} pairs */
export function checkPairs(pairs) {
  return pairs.map((p) => {
    const ratio = contrastRatio(p.fg, p.bg);
    return { ...p, ratio, pass: ratio >= p.min };
  });
}

/**
 * Compares the ratios written in the plan's token file with the computed ones (tolerance 0.05).
 * @param {any} tokens
 */
export function checkDeclaredRatios(tokens) {
  const c = tokens.color;
  const white = c.neutral.paper.value;
  const surface = c.neutral.surface.value;
  const ink = c.neutral.ink.value;
  const out = [];
  const add = (name, declared, fg, bg) => {
    const ratio = contrastRatio(fg, bg);
    out.push({ name, declared, ratio, pass: Math.abs(ratio - declared) <= 0.05 });
  };
  for (const group of ['brand', 'neutral', 'status']) {
    for (const [key, t] of Object.entries(c[group])) {
      if (!t.contrast) continue;
      for (const [rel, declared] of Object.entries(t.contrast)) {
        if (rel === 'onPaper') add(`${group}.${key} on paper`, declared, t.value, white);
        else if (rel === 'onSurface') add(`${group}.${key} on surface`, declared, t.value, surface);
        else if (rel === 'whiteOn' || rel === 'paperOn') add(`white on ${group}.${key}`, declared, white, t.value);
        else if (rel === 'inkOn') add(`ink on ${group}.${key}`, declared, ink, t.value);
        else if (rel === 'mutedOnBand') add(`muted-on-band on ${group}.${key}`, declared, c.neutral.mutedOnBand.value, t.value);
      }
    }
  }
  for (const [name, hue] of Object.entries(c.hue)) {
    if (name.startsWith('$')) continue;
    add(`hue ${name} ink on tint`, hue.contrast.inkOnTint, hue.ink, hue.tint);
    add(`hue ${name} deep on tint`, hue.contrast.deepOnTint, hue.deep, hue.tint);
    add(`hue ${name} white on deep`, hue.contrast.whiteOnDeep, white, hue.deep);
  }
  return out;
}
