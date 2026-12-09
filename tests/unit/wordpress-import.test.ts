import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import { blogSchema, splitFrontMatter } from '@/lib/content-schemas';
import {
  autop,
  cleanCategories,
  compareSlugs,
  convertAuditPost,
  convertWxr,
  countWords,
  htmlToMarkdown,
  imageIdForFile,
  makeExcerpt,
  parseWxr,
  postSlugsFromRedirectCsv,
  redactEmails,
  rewriteHref,
  selectPublishedPosts,
  seoFor,
  stripShortcodes,
  suggestRelated,
} from '../../scripts/lib/wordpress.mjs';

const siteRoot = path.resolve(__dirname, '..', '..');
const xml = fs.readFileSync(path.join(siteRoot, 'tests', 'fixtures', 'wordpress', 'export.xml'), 'utf8');

const context = {
  markets: ['agrochemicals', 'textile'],
  chemistries: ['peg', 'eopo-block-copolymer', 'phenoxyethanol-blends'],
  imageFiles: ['Example-Surface-Tension-Chart.png', 'Unrelated_File-1.jpg'],
};
const result = convertWxr(xml, context);

function must<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) throw new Error('expected a value');
  return value;
}
const primer = must(result.posts.find((p) => p.slug === 'nonionic-surfactants-lower-surface-tension'));
const guide = must(result.posts.find((p) => p.slug === 'choosing-a-wetting-agent'));
const headingLevels = (markdown: string) =>
  markdown
    .split('\n')
    .map((line) => /^(#{1,6}) /.exec(line)?.[1]?.length)
    .filter((n): n is number => typeof n === 'number');

describe('WordPress export (WXR) parsing', () => {
  it('returns exactly the 2 published posts and counts everything else', () => {
    const items = parseWxr(xml);
    expect(items).toHaveLength(5);
    const selected = selectPublishedPosts(items);
    expect(selected.posts.map((p) => p.slug)).toEqual([
      'nonionic-surfactants-lower-surface-tension',
      'choosing-a-wetting-agent',
    ]);
    expect(selected.skippedByType).toEqual({ page: 1, attachment: 1 });
    expect(selected.skippedByStatus).toEqual({ draft: 1 });

    expect(result.itemCount).toBe(5);
    expect(result.publishedCount).toBe(2);
    expect(result.posts).toHaveLength(2);
  });

  it('reads slug, decoded title, date and updated', () => {
    expect(primer.frontMatter.title).toBe(
      'How Nonionic Surfactants Lower Surface Tension: A Short Primer for Formulators',
    );
    expect(primer.frontMatter.slug).toBe('nonionic-surfactants-lower-surface-tension');
    expect(primer.frontMatter.date).toBe('2025-03-10');
    expect(primer.frontMatter.updated).toBe('2025-04-02');

    expect(guide.frontMatter.title).toBe('Choosing a Wetting Agent & Dispersant');
    expect(guide.frontMatter.date).toBe('2025-01-15');
    // modified on the same day: no "updated"
    expect(guide.frontMatter.updated).toBeUndefined();
  });

  it('rejects input that is not a WXR file', () => {
    expect(() => parseWxr('<html><body>nope</body></html>')).toThrow(/not a WordPress export/);
  });

  it('never imports drafts, pages or author data', () => {
    const everything = result.posts.map((p) => p.file).join('\n');
    expect(everything).not.toContain('DRAFT-ONLY-TEXT');
    expect(everything).not.toContain('PAGE-ONLY-TEXT');
    expect(everything).not.toContain('example.invalid');
    expect(everything).not.toContain('fixture-author');
  });
});

describe('HTML to Markdown conversion', () => {
  it('strips shortcodes and reports each distinct name with a count', () => {
    expect(primer.report.shortcodes).toEqual({ caption: 1, vc_row: 1, vc_column: 1, vc_column_text: 1 });
    expect(primer.body).not.toMatch(/\[\/?(vc_|caption)/);
    expect(primer.body).not.toContain('Figure 1');
    // bracketed text that is not a shortcode stays
    expect(primer.body).toContain('\\[EO\\]n');
    expect(guide.report.shortcodes).toEqual({});
  });

  it('keeps prose inside wrapper shortcodes and leaves ordinary brackets alone', () => {
    const out = stripShortcodes('[vc_row][vc_column_text el_class="x"]Kept prose [sic] and [CH2CH2O]n.[/vc_column_text][/vc_row][embed]https://example.org/v/1[/embed]');
    expect(out.html).toBe('Kept prose [sic] and [CH2CH2O]n.');
    expect(out.shortcodes).toEqual({ vc_row: 1, vc_column_text: 1, embed: 1 });
  });

  it('removes images from the body and counts them', () => {
    expect(primer.report.imagesDropped).toBe(2);
    expect(primer.body).not.toContain('![');
    expect(primer.body).not.toContain('.png');
    expect(guide.report.imagesDropped).toBe(0);
  });

  it('rewrites internal links to site-relative paths with a trailing slash', () => {
    expect(primer.body).toContain('[polyethylene glycol](/chemistry/peg/)');
    expect(primer.body).toContain('[crop formulations](/industry/agrochemicals/)');
    expect(primer.body).toContain('[surfactant basics](https://example.org/surfactant-basics)');
    expect(primer.report.internalLinks).toBe(2);
    // a link to another imported post stays a link
    expect(guide.body).toContain('[primer on surface tension](/blog/nonionic-surfactants-lower-surface-tension/)');
  });

  it('turns links to pages that do not exist in phase 1 into plain text', () => {
    expect(primer.body).toContain('A fictional grade is Matexample 100, and');
    expect(primer.body).not.toContain('/products/');
    expect(primer.report.unlinked.map((l) => l.href)).toEqual(['/products/matexample-100/']);
    expect(guide.body).toContain('and the older note.');
    expect(guide.report.unlinked.map((l) => l.href)).toEqual(['/blog/a-post-that-is-not-in-the-export/']);
  });

  it('classifies single hrefs', () => {
    expect(rewriteHref('https://www.matangiindustries.com/chemistry/peg')).toEqual({ type: 'internal', href: '/chemistry/peg/' });
    expect(rewriteHref('http://matangiindustries.com/contact/?x=1#form')).toEqual({ type: 'internal', href: '/contact/?x=1#form' });
    expect(rewriteHref('/custom-synthesis')).toEqual({ type: 'internal', href: '/custom-synthesis/' });
    expect(rewriteHref('https://www.matangiindustries.com/')).toEqual({ type: 'internal', href: '/' });
    expect(rewriteHref('https://example.org/a b(1)').href).toBe('https://example.org/a%20b%281%29');
    expect(rewriteHref('https://www.matangiindustries.com/wp-content/uploads/2025/03/x.pdf').type).toBe('unlink');
    expect(rewriteHref('#section').type).toBe('unlink');
    expect(rewriteHref('javascript:alert(1)').type).toBe('unlink');
    expect(rewriteHref('https://other.example/wp-content/uploads/x.png').type).toBe('unlink');
  });

  it('normalises headings: the highest level is H2 and no level is skipped', () => {
    expect(primer.body).toContain('## Why surface tension matters');
    expect(primer.body).toContain('### Typical values');
    expect(primer.body).toContain('#### How to read the table');
    expect(headingLevels(primer.body)).toEqual([2, 3, 4]);
    // <h2><strong>…</strong></h2> then <h4>: H2, H3
    expect(guide.body).toContain('## Checklist');
    expect(headingLevels(guide.body)).toEqual([2, 3]);
    for (const post of result.posts) {
      const levels = headingLevels(post.body);
      expect(Math.min(...levels)).toBe(2);
      levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 1)).toBeLessThanOrEqual(1));
    }
  });

  it('converts HTML tables to GFM pipe tables and escapes pipes in cells', () => {
    expect(primer.body).toContain(
      [
        '| Surfactant | Surface tension (mN/m) |',
        '| --- | --- |',
        '| Example ethoxylate A | 29 |',
        '| Example ethoxylate B \\| blend | 31 |',
      ].join('\n'),
    );
    // without <th>: the first row is the header; short rows are padded
    const { markdown } = htmlToMarkdown('<table><tr><td>A</td><td>B</td></tr><tr><td>1</td></tr></table>');
    expect(markdown).toBe('| A | B |\n| --- | --- |\n| 1 |  |');
  });

  it('drops scripts, iframes, forms, inline styles and event handlers', () => {
    const everything = result.posts.map((p) => p.body).join('\n');
    expect(everything).not.toMatch(/fixtureShouldNotAppear|alert\(|onclick|color: red|<script|<iframe|<form|Subscribe/);
    expect(primer.body).toContain('Lower values mean better wetting. Water is H₂O.');
  });

  it('keeps lists and fenced code', () => {
    expect(primer.body).toContain('- Measure at 25 °C\n- Use deionised water');
    expect(guide.body).toContain('1. Define the substrate\n2. Check foam limits');
    expect(guide.body).toContain('```\ndose = area * rate\n\ntotal = dose * 1.05\n```');
  });

  it('turns classic-editor line breaks into paragraphs (wpautop)', () => {
    expect(autop('One\ntwo\n\nThree')).toBe('<p>One<br />\ntwo</p>\n\n<p>Three</p>');
    expect(htmlToMarkdown('First paragraph.\n\nSecond paragraph.\n<h2>Title</h2>\nThird.').markdown).toBe(
      'First paragraph.\n\nSecond paragraph.\n\n## Title\n\nThird.',
    );
    expect(primer.body).toContain('written \\[EO\\]n in the trade.  \nSecond line of the same paragraph.');
  });

  it('removes table-of-contents and share blocks, and in-page anchor links', () => {
    const { markdown, report } = htmlToMarkdown(
      '<div id="ez-toc-container"><ul><li><a href="#a">Part A</a></li></ul></div><p>Text with <a href="#a">a jump</a>.</p><div class="sharedaddy">Share this</div>',
    );
    expect(markdown).toBe('Text with a jump.');
    expect(report.blocksRemoved).toBe(2);
  });

  it('leaves no wp-content URL and no absolute link to the old site', () => {
    for (const post of result.posts) {
      expect(post.file).not.toContain('wp-content');
      expect(post.file).not.toContain('](https://www.matangiindustries.com');
      expect(post.file).not.toContain('](http://matangiindustries.com');
    }
  });
});

describe('front matter', () => {
  it('cleans and merges categories', () => {
    expect(primer.frontMatter.categories).toEqual(['EO/PO Block Copolymers', 'Phenoxyethanol Blends', 'Agrochemicals']);
    expect(guide.frontMatter.categories).toEqual(['Phenoxyethanol Blends']);
    expect(cleanCategories([' Emulsifiers ', 'emulsifiers', 'anonymous', 'Uncategorized', 'Phenoxy Blends', 'PEG Esters'])).toEqual([
      'Emulsifiers',
      'Phenoxyethanol Blends',
      'PEG Esters',
    ]);
  });

  it('suggests related slugs only when the content file exists (max 4)', () => {
    expect(primer.frontMatter.related).toEqual(['agrochemicals', 'eopo-block-copolymer', 'phenoxyethanol-blends']);
    expect(guide.frontMatter.related).toEqual(['phenoxyethanol-blends']);
    expect(suggestRelated({ categories: ['Agrochemicals'], title: 'Polysorbate 80 in textile scouring' }, { markets: [], chemistries: [] })).toEqual([]);
    const many = suggestRelated(
      { categories: ['Agrochemicals', 'Polysorbate', 'Sorbitan ester', 'PEG Esters'], title: 'Paints, textile and food' },
      {
        markets: ['agrochemicals', 'paints-and-pigments', 'textile', 'food-additives'],
        chemistries: ['ethoxylated-sorbitan-ester', 'sorbitan-ester', 'peg-esters', 'peg'],
      },
    );
    expect(many).toEqual(['agrochemicals', 'ethoxylated-sorbitan-ester', 'sorbitan-ester', 'peg-esters']);
  });

  it('builds an excerpt of at most 160 characters', () => {
    const excerpt = primer.frontMatter.excerpt;
    expect(excerpt.length).toBeLessThanOrEqual(160);
    expect(excerpt.startsWith('Nonionic surfactants place themselves at the boundary between water and air')).toBe(true);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt).not.toMatch(/\s…$/);
    // the WXR excerpt wins when present (entities decoded)
    expect(guide.frontMatter.excerpt).toBe('A short, fictional guide to choosing a wetting agent & dispersant for a spray tank.');
    expect(makeExcerpt('word '.repeat(100)).length).toBeLessThanOrEqual(160);
    expect(makeExcerpt('Short text.')).toBe('Short text.');
  });

  it('applies the SEO title rule (39 characters)', () => {
    expect(primer.frontMatter.seo).toEqual({
      title: primer.frontMatter.title,
      absoluteTitle: true,
      description: primer.frontMatter.excerpt,
    });
    expect(guide.frontMatter.seo).toEqual({ title: 'Choosing a Wetting Agent & Dispersant', description: guide.frontMatter.excerpt });
    expect(seoFor('x'.repeat(39), 'd').absoluteTitle).toBeUndefined();
    expect(seoFor('x'.repeat(40), 'd').absoluteTitle).toBe(true);
  });

  it('resolves the featured image through _thumbnail_id and the audit file list', () => {
    expect(primer.imageSource).toBe('_thumbnail_id');
    expect(primer.frontMatter.image).toBe('blog/example-surface-tension-chart');
    expect(guide.frontMatter.image).toBeNull();
    // no such file in the audit folder -> null
    const without = convertWxr(xml, { ...context, imageFiles: [] });
    expect(without.posts.every((p) => p.frontMatter.image === null)).toBe(true);
    expect(imageIdForFile('Unrelated_File-1-1024x512.JPG', context.imageFiles)).toBe('blog/unrelated-file-1');
    expect(imageIdForFile(null, context.imageFiles)).toBeNull();
  });

  it('produces files whose front matter passes blogSchema and whose slug is the file name', () => {
    for (const post of result.posts) {
      expect(() => blogSchema.parse(post.frontMatter)).not.toThrow();
      const { yaml, body } = splitFrontMatter(post.file);
      const parsed = blogSchema.parse(parseYaml(yaml));
      expect(parsed.slug).toBe(post.slug);
      expect(parsed.source).toBe('wordpress-export');
      expect(parsed.placeholders).toEqual([]);
      expect(parsed.seo.description?.length ?? 0).toBeLessThanOrEqual(160);
      expect(body.trim()).toBe(post.body);
    }
  });

  it('is deterministic', () => {
    const again = convertWxr(xml, context);
    expect(again.posts.map((p) => p.file)).toEqual(result.posts.map((p) => p.file));
  });
});

describe('redirect map and log helpers', () => {
  it('reads the post slugs of the redirect map and compares them', () => {
    const csv = [
      'old_url,new_url,type,rationale,implementation,seed_type,seed_source',
      'https://www.matangiindustries.com/about/,/about/,keep,"Kept, same URL",none,page,live_sitemap',
      'https://www.matangiindustries.com/blog/choosing-a-wetting-agent,/blog/choosing-a-wetting-agent/,keep,"Post ""kept""",host-trailing-slash,post,live_sitemap',
      'https://www.matangiindustries.com/blog/only-in-map,/blog/only-in-map/,keep,x,host-trailing-slash,post,live_sitemap',
    ].join('\r\n');
    const slugs = postSlugsFromRedirectCsv(csv);
    expect(slugs).toEqual(['choosing-a-wetting-agent', 'only-in-map']);
    expect(compareSlugs(result.posts.map((p) => p.slug), slugs)).toEqual({
      notInMap: ['nonionic-surfactants-lower-surface-tension'],
      missingFromExport: ['only-in-map'],
    });
    expect(postSlugsFromRedirectCsv('')).toEqual([]);
  });

  it('removes e-mail addresses from log lines', () => {
    expect(redactEmails('author fixture.author@example.invalid wrote')).toBe('author [e-mail removed] wrote');
  });
});

describe('captured post page (audit HTML)', () => {
  const html = `<!DOCTYPE html><html><head>
    <title>SEO title of the fixture</title>
    <meta name="description" content="Fictional meta description about wetting agents &amp; coverage.">
    <meta property="article:section" content="Emulsifiers">
    <meta property="article:published_time" content="2024-11-25T08:55:28+05:30">
    <meta property="article:modified_time" content="2025-07-09T13:09:01+05:30">
    <script>var shouldNotAppear = '<div class="blog-content-container">';</script>
    </head><body>
    <nav><a href="/blog/">Blog</a></nav>
    <h1 class="blog-name">Fictional Benefits of Wetting Agents in Pesticide Sprays</h1>
    <div class="container toc-blog-container"><div class="blog-content-container">
    <p><img src="https://cdn.example/www.matangiindustries.com/wp-content/uploads/2024/11/Example-Surface-Tension-Chart.png" alt=""></p>
    <p>Wetting agents help a spray spread. See <a href="https://www.matangiindustries.com/industry/agrochemicals/">agrochemicals</a>,
    <a href="https://www.matangiindustries.com/products/matexample-100/">Matexample 100</a>,
    <a href="/synonyms/example-synonym/">a synonym</a> and <a href="https://www.matangiindustries.com/blog/another-post">another post</a>.</p>
    <h2 style="font-size:32px">1. Better coverage</h2>
    <div><p>Nested <strong>text</strong>.</p></div>
    </div></div>
    <div class="related">RELATED-TEASER</div><footer>FOOTER-TEXT</footer></body></html>`;
  const post = convertAuditPost(html, {
    slug: 'fictional-benefits-wetting-agents',
    source: 'audit/02_pages/blog__fictional/source.html',
    markets: ['agrochemicals'],
    chemistries: [],
    imageFiles: ['Example-Surface-Tension-Chart.png'],
  });

  it('reads title, dates, description, category and featured image from the page', () => {
    expect(post.frontMatter).toEqual({
      title: 'Fictional Benefits of Wetting Agents in Pesticide Sprays',
      slug: 'fictional-benefits-wetting-agents',
      date: '2024-11-25',
      updated: '2025-07-09',
      categories: ['Emulsifiers'],
      related: ['agrochemicals'],
      image: 'blog/example-surface-tension-chart',
      excerpt: 'Fictional meta description about wetting agents & coverage.',
      seo: {
        title: 'Fictional Benefits of Wetting Agents in Pesticide Sprays',
        absoluteTitle: true,
        description: 'Fictional meta description about wetting agents & coverage.',
      },
      source: ['audit/02_pages/blog__fictional/source.html'],
      placeholders: [],
    });
    expect(() => blogSchema.parse(parseYaml(splitFrontMatter(post.file).yaml))).not.toThrow();
  });

  it('keeps only the article body and unlinks product, synonym and other blog links', () => {
    expect(post.body).toBe(
      [
        'Wetting agents help a spray spread. See [agrochemicals](/industry/agrochemicals/), Matexample 100, a synonym and another post.',
        '## 1. Better coverage',
        'Nested **text**.',
      ].join('\n\n'),
    );
    expect(post.report.unlinked.map((l) => l.href)).toEqual([
      '/products/matexample-100/',
      '/synonyms/example-synonym/',
      '/blog/another-post/',
    ]);
    expect(post.report.imagesDropped).toBe(1);
    expect(countWords(post.body)).toBe(20);
  });

  it('fails clearly when the page has no article container', () => {
    expect(() => convertAuditPost('<html><h1>T</h1></html>', { slug: 'x', source: 's' })).toThrow(/blog-content-container/);
  });
});

describe('CLI', () => {
  it('exits 0 with a hint when the export file is missing', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-import-'));
    try {
      const log = path.join(tmp, 'blog-import.log');
      const out = path.join(tmp, 'blog');
      const run = spawnSync(
        process.execPath,
        [path.join(siteRoot, 'scripts', 'import-wordpress-posts.mjs'), 'content-import/does-not-exist.xml', '--log', log, '--out', out],
        { cwd: siteRoot, encoding: 'utf8' },
      );
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('content-import/wordpress-export.xml');
      expect(run.stdout).toContain('Tools → Export → Posts');
      expect(run.stdout.trim().split('\n')).toHaveLength(1);
      expect(fs.readFileSync(log, 'utf8')).toContain('content-import/wordpress-export.xml');
      expect(fs.existsSync(out)).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
