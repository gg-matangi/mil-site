// Pure functions that turn content/redirects/redirect-map.csv into Next.js redirect rules
// (src/generated/redirects.json, returned by redirects() in next.config.ts). Hosting is Vercel, so
// this replaces the plan's Cloudflare `_redirects` file.
//
// Order of the output (first match wins):
//   1. exact rules for single old URLs
//   2. grouped exact rules: old URLs that share a parent folder and a destination are merged into one
//      rule with an alternation (`/products/:slug(a|b|c)/`), to stay well below host route limits
//   3. temporary (302) fallbacks for blog posts that are not migrated yet
//   4. the four pattern rules (products, synonyms, jobs, market-nested products)

/** Vercel documents a limit on routes per deployment; see DECISIONS.md for the value and date. */
export const MAX_RULES = 1024;
/** Keep each source pattern comfortably below Vercel's 4,096-character limit per route source. */
export const MAX_SOURCE_LENGTH = 3000;

export const PATTERN_RULES = [
  { source: '/industry/:market/:application/:product/', destination: '/industry/:market/#:application', statusCode: 301 },
  { source: '/products/:path*', destination: '/product/', statusCode: 301 },
  { source: '/synonyms/:path*', destination: '/chemistries/', statusCode: 301 },
  { source: '/job/:path*', destination: '/careers/', statusCode: 301 },
];

/** Pathname of an old URL exactly as it appears in the map (host and scheme dropped). */
export function oldPath(oldUrl) {
  const m = /^https?:\/\/[^/]+(\/.*)?$/.exec(oldUrl.trim());
  if (!m) throw new Error(`Not an absolute URL: ${oldUrl}`);
  return (m[1] ?? '/').split('#')[0].split('?')[0];
}

/** Escapes characters that are special in Next.js (path-to-regexp) sources. */
export function escapeSource(path) {
  return path.replace(/[\\()[\]{}?+*:!]/g, '\\$&');
}

const SIMPLE_SEGMENT = /^[a-z0-9][a-z0-9-]*$/;

/**
 * @param {Record<string,string>[]} rows parsed redirect-map.csv
 * @param {{ builtRoutes: Set<string>, migratedPosts: Set<string> }} site
 */
export function buildRedirects(rows, { builtRoutes, migratedPosts }) {
  const problems = [];
  const exact = new Map(); // source path -> destination
  const pendingPost = []; // old URLs whose destination is a blog post that is not migrated yet
  const isPendingPost = (dest) => dest.startsWith('/blog/') && dest.split('/').length === 4 && dest.endsWith('/') && !migratedPosts.has(dest.slice(6, -1));
  const blogFallbacks = [];
  const skipped = [];
  const counts = { keep: 0, static: 0, pattern: 0, notFound: 0 };

  for (const row of rows) {
    const path = oldPath(row.old_url);
    if (row.type === 'keep') {
      counts.keep++;
      if (row.seed_type === 'post') {
        const slug = row.new_url.replace(/^\/blog\//, '').replace(/\/$/, '');
        if (!migratedPosts.has(slug)) blogFallbacks.push({ source: escapeSource(`/blog/${slug}/`), destination: '/blog/', statusCode: 302 });
      }
      continue;
    }
    if (row.type === '404') {
      counts.notFound++;
      continue;
    }
    if (row.type !== '301') {
      problems.push(`Unknown type "${row.type}" for ${row.old_url}`);
      continue;
    }
    if (row.implementation.startsWith('pattern:')) {
      counts.pattern++;
      continue;
    }
    if (builtRoutes.has(path)) {
      skipped.push(path); // a page exists at this address (e.g. a product page added in phase 2)
      continue;
    }
    if (isPendingPost(row.new_url)) {
      // Avoid a chain (301 to the post, then the post's temporary 302): go to the blog index directly,
      // temporarily. Becomes a normal 301 to the post once its file exists.
      pendingPost.push({ source: escapeSource(path), destination: '/blog/', statusCode: 302 });
      counts.static++;
      continue;
    }
    if (exact.has(path) && exact.get(path) !== row.new_url) problems.push(`Two destinations for ${path}: ${exact.get(path)} and ${row.new_url}`);
    if (!exact.has(path)) counts.static++;
    exact.set(path, row.new_url);
  }

  // No chains: a destination must not be redirected again.
  for (const [source, destination] of exact) {
    const target = destination.split('#')[0];
    if (exact.has(target)) problems.push(`Chain: ${source} -> ${destination} -> ${exact.get(target)}`);
    if (target === source) problems.push(`Loop: ${source}`);
  }

  // Group by parent folder + destination where the last segment is a plain slug.
  const groups = new Map();
  const single = [];
  for (const [source, destination] of exact) {
    const m = /^(.*\/)([^/]+)(\/?)$/.exec(source);
    // Top-level pages ("/specialty-chemicals/") stay as readable one-to-one rules.
    if (m && m[1] !== '/' && SIMPLE_SEGMENT.test(m[2]) && !/[%\\()[\]{}?+*:!]/.test(m[1])) {
      const key = `${m[1]}|${m[3]}|${destination}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m[2]);
    } else single.push({ source: escapeSource(source), destination, statusCode: 301 });
  }
  const grouped = [];
  for (const [key, slugs] of groups) {
    const [parent, slash, destination] = key.split('|');
    if (slugs.length === 1) {
      single.push({ source: `${parent}${slugs[0]}${slash}`, destination, statusCode: 301 });
      continue;
    }
    slugs.sort();
    let chunk = [];
    let length = 0;
    const flush = () => {
      if (chunk.length) grouped.push({ source: `${parent}:slug(${chunk.join('|')})${slash}`, destination, statusCode: 301 });
      chunk = [];
      length = 0;
    };
    for (const slug of slugs) {
      if (length + slug.length + 1 > MAX_SOURCE_LENGTH) flush();
      chunk.push(slug);
      length += slug.length + 1;
    }
    flush();
  }
  single.sort((a, b) => a.source.localeCompare(b.source));
  grouped.sort((a, b) => a.source.localeCompare(b.source));
  blogFallbacks.sort((a, b) => a.source.localeCompare(b.source));

  const rules = [...single, ...grouped, ...pendingPost, ...blogFallbacks, ...PATTERN_RULES];
  const seen = new Set();
  for (const rule of rules) {
    if (seen.has(rule.source)) problems.push(`Duplicate source ${rule.source}`);
    seen.add(rule.source);
    if (rule.source.length > 4096) problems.push(`Source longer than 4,096 characters: ${rule.source.slice(0, 60)}…`);
  }
  return {
    rules,
    problems,
    skipped,
    stats: {
      rowsKeep: counts.keep,
      rows404: counts.notFound,
      rowsStatic: counts.static,
      rowsPattern: counts.pattern,
      exactRules: single.length + pendingPost.length,
      groupedRules: grouped.length,
      blogFallbackRules: blogFallbacks.length,
      pendingPostRules: pendingPost.length,
      patternRules: PATTERN_RULES.length,
      totalRules: rules.length,
    },
  };
}
