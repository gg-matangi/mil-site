// Imports blog posts into content/blog/<slug>.mdx (plan/08 §4, OWNER DECISION D-01).
//
//   node scripts/import-wordpress-posts.mjs content-import/wordpress-export.xml
//       WordPress export (WXR): every published post -> content/blog/<slug>.mdx
//   node scripts/import-wordpress-posts.mjs --from-audit-html <source.html> --slug <slug>
//       One post captured by the site audit (raw HTML of the old post page), same HTML -> Markdown rules
//
// Options: --out <dir> (default content/blog), --log <file> (default reports/blog-import.log).
// A missing export file is not an error (exit 0): the build must work without it.
// Existing files in content/blog that this run does not write are never deleted.
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPORT_HINT,
  compareSlugs,
  convertAuditPost,
  convertWxr,
  countWords,
  postSlugsFromRedirectCsv,
  redactEmails,
} from './lib/wordpress.mjs';

const siteRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = path.resolve(siteRoot, '..');
const posix = (p) => p.split(path.sep).join('/');
const relSite = (p) => posix(path.relative(siteRoot, p)) || '.';

// ---- arguments ---------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i] ?? '';
  if (['--from-audit-html', '--slug', '--out', '--log'].includes(arg)) flags[arg.slice(2)] = argv[++i];
  else if (arg.startsWith('--')) usage(`unknown option ${arg}`);
  else positional.push(arg);
}
const auditHtml = flags['from-audit-html'];
const input = auditHtml ?? positional[0];
if (!input) usage('no input file given');
if (auditHtml && !flags.slug) usage('--from-audit-html needs --slug <slug>');
if (flags.slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(flags.slug)) usage('--slug must be lowercase kebab-case');

function usage(problem) {
  console.error(`import-wordpress-posts: ${problem}`);
  console.error('usage: node scripts/import-wordpress-posts.mjs content-import/wordpress-export.xml');
  console.error('       node scripts/import-wordpress-posts.mjs --from-audit-html <source.html> --slug <slug>');
  process.exit(1);
}

/** Paths are resolved against the working directory first, then against the site folder. */
function resolveInput(p) {
  const fromCwd = path.resolve(process.cwd(), p);
  return fs.existsSync(fromCwd) ? fromCwd : path.resolve(siteRoot, p);
}
const inputPath = resolveInput(input);
const outDir = flags.out ? path.resolve(process.cwd(), flags.out) : path.join(siteRoot, 'content', 'blog');
const logPath = flags.log ? path.resolve(process.cwd(), flags.log) : path.join(siteRoot, 'reports', 'blog-import.log');
const inputLabel = posix(input);

// ---- log ---------------------------------------------------------------------------------------
const startedAt = new Date().toISOString();
const lines = [`${startedAt} import-wordpress-posts input=${inputLabel}`];
function log(line = '') {
  const safe = redactEmails(line);
  console.log(safe);
  lines.push(safe);
}
function writeLog() {
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, lines.join('\n') + '\n', 'utf8');
}
const list = (values) => (values.length ? values.join(', ') : '(none)');
const counts = (record) => {
  const entries = Object.entries(record).sort(([a], [b]) => a.localeCompare(b));
  return entries.length ? entries.map(([k, n]) => `${k}: ${n}`).join(', ') : '(none)';
};

// ---- missing export: friendly message, exit 0 --------------------------------------------------
if (!fs.existsSync(inputPath)) {
  if (auditHtml) {
    console.error(`import-wordpress-posts: file not found: ${inputLabel}`);
    process.exit(1);
  }
  const message = `import-wordpress-posts: ${EXPORT_HINT}`;
  console.log(message);
  // Appended (not overwritten) so the log of the last real import stays readable.
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.appendFileSync(logPath, `${startedAt} input=${inputLabel} ${message}\n`, 'utf8');
  process.exit(0);
}

// ---- site context ------------------------------------------------------------------------------
const slugsIn = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')).sort()
    : [];
const markets = slugsIn(path.join(siteRoot, 'content', 'markets'));
const chemistries = slugsIn(path.join(siteRoot, 'content', 'chemistries'));
const auditImages = path.join(projectRoot, 'audit', '03_assets', 'images', 'blog');
const imageFiles = fs.existsSync(auditImages) ? fs.readdirSync(auditImages).sort() : [];

function redirectMapSlugs() {
  const candidates = [
    path.join(siteRoot, 'content', 'redirects', 'redirect-map.csv'),
    path.join(projectRoot, 'plan', 'redirect_map.csv'),
  ];
  const file = candidates.find((f) => fs.existsSync(f));
  if (!file) return null;
  return { file: posix(path.relative(projectRoot, file)), slugs: postSlugsFromRedirectCsv(fs.readFileSync(file, 'utf8')) };
}

const { blogSchema, formatIssues } = await import('../src/lib/content-schemas.ts');

/** Validates and writes the converted posts. Returns the slugs written. */
function writePosts(posts) {
  fs.mkdirSync(outDir, { recursive: true });
  const written = new Set();
  for (const post of posts) {
    const checked = blogSchema.safeParse(post.frontMatter);
    if (!post.slug || !checked.success) {
      const why = checked.success ? 'empty slug' : formatIssues(checked.error).join('; ');
      log(`  NOT WRITTEN "${post.frontMatter.title}" (${post.slug || 'no slug'}): ${why}`);
      continue;
    }
    if (written.has(post.slug)) log(`  duplicate slug in the input, the later post wins: ${post.slug}`);
    fs.writeFileSync(path.join(outDir, `${post.slug}.mdx`), post.file, 'utf8');
    written.add(post.slug);
  }
  return written;
}

function logConversionDetails(posts) {
  const shortcodes = {};
  let images = 0;
  let blocks = 0;
  let internal = 0;
  const unlinked = [];
  for (const post of posts) {
    for (const [name, n] of Object.entries(post.report.shortcodes)) shortcodes[name] = (shortcodes[name] ?? 0) + n;
    images += post.report.imagesDropped;
    blocks += post.report.blocksRemoved;
    internal += post.report.internalLinks;
    for (const link of post.report.unlinked) unlinked.push({ slug: post.slug, ...link });
  }
  const shortcodeTotal = Object.values(shortcodes).reduce((a, b) => a + b, 0);
  log(`shortcodes stripped: ${shortcodeTotal}${shortcodeTotal ? ` (${counts(shortcodes)})` : ''}`);
  log(`images dropped from bodies: ${images}`);
  log(`table of contents / share / related blocks removed: ${blocks}`);
  log(`internal links rewritten to site-relative paths: ${internal}`);
  log(`links turned into plain text: ${unlinked.length}`);
  for (const link of unlinked) log(`  ${link.slug}: "${link.text}" -> ${link.href || '(empty)'} (${link.reason})`);
  const noImage = posts.filter((p) => p.frontMatter.image === null);
  log(`posts without a featured image (image: null): ${noImage.length}`);
  for (const post of noImage) {
    log(`  ${post.slug}${post.imageFile ? ` (export names "${post.imageFile}", no such file in audit/03_assets/images/blog)` : ''}`);
  }
  return { shortcodeTotal, images };
}

function logSlugCheck(written, listMissing = true) {
  const map = redirectMapSlugs();
  if (!map) {
    log('slug check skipped: no redirect map found (content/redirects/redirect-map.csv or ../plan/redirect_map.csv)');
    return;
  }
  const { notInMap, missingFromExport } = compareSlugs(written, map.slugs);
  log(`slug check against ${map.file} (${map.slugs.length} post slugs):`);
  log(`  posts in this import but not in the redirect map: ${notInMap.length}${notInMap.length ? ` (${list(notInMap)})` : ''}`);
  const stillMissing = missingFromExport.filter((slug) => !fs.existsSync(path.join(outDir, `${slug}.mdx`)));
  log(`  redirect-map post slugs missing from this import: ${missingFromExport.length}`);
  if (listMissing) for (const slug of missingFromExport) log(`    ${slug}`);
  log(`  redirect-map post slugs without any file in ${relSite(outDir)}: ${stillMissing.length}`);
}

// ---- run ---------------------------------------------------------------------------------------
try {
  if (auditHtml) {
    const source = posix(path.relative(projectRoot, inputPath));
    const post = convertAuditPost(fs.readFileSync(inputPath, 'utf8'), {
      slug: flags.slug,
      source: source.startsWith('..') ? path.basename(inputPath) : source,
      markets,
      chemistries,
      imageFiles,
      knownBlogSlugs: [],
    });
    log(`mode: one captured post from audit HTML -> ${relSite(path.join(outDir, `${post.slug}.mdx`))}`);
    const written = writePosts([post]);
    log(`files written: ${written.size}`);
    log(`title: ${post.frontMatter.title}`);
    log(`date: ${post.frontMatter.date}${post.frontMatter.updated ? `, updated: ${post.frontMatter.updated}` : ''}`);
    log(`categories: ${list(post.frontMatter.categories)}; related: ${list(post.frontMatter.related)}; image: ${post.frontMatter.image ?? 'null'}`);
    log(`body word count: ${countWords(post.body)}`);
    logConversionDetails([post]);
    logSlugCheck(written, false);
  } else {
    const result = convertWxr(fs.readFileSync(inputPath, 'utf8'), {
      markets,
      chemistries,
      imageFiles,
      // links to posts that already have a file (e.g. the captured post) stay links
      knownBlogSlugs: slugsIn(outDir),
    });
    log(`mode: WordPress export (WXR), ${result.itemCount} items`);
    log(`published posts found: ${result.publishedCount}`);
    const written = writePosts(result.posts);
    log(`files written: ${written.size} -> ${relSite(outDir)}`);
    for (const post of result.posts) {
      if (post.slug !== post.originalSlug) {
        log(`  slug normalised (the old URL needs a redirect to the new slug): "${post.originalSlug}" -> "${post.slug}"`);
      }
    }
    const skippedType = Object.values(result.skippedByType).reduce((a, b) => a + b, 0);
    const skippedStatus = Object.values(result.skippedByStatus).reduce((a, b) => a + b, 0);
    log(`skipped by type: ${skippedType} (${counts(result.skippedByType)})`);
    log(`skipped by status: ${skippedStatus} (${counts(result.skippedByStatus)})`);
    const { shortcodeTotal, images } = logConversionDetails(result.posts);
    logSlugCheck(written);
    log(
      `totals: ${result.publishedCount} published posts found, ${written.size} files written, ` +
        `${skippedType} skipped by type, ${skippedStatus} skipped by status, ` +
        `${shortcodeTotal} shortcodes stripped, ${images} images dropped`,
    );
  }
  writeLog();
} catch (error) {
  log(`import-wordpress-posts: FAILED: ${error instanceof Error ? error.message : String(error)}`);
  writeLog();
  process.exit(1);
}
