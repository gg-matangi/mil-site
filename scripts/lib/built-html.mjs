// Resolves prerendered HTML produced by `next build` (Vercel hosting, no `out/` folder).
// Layout confirmed on Next 16.5.1: .next/server/app/index.html, .next/server/app/<route>.html,
// and the not-found page at .next/server/app/_not-found.html.
import fs from 'node:fs';
import path from 'node:path';

export const siteRoot = path.resolve(import.meta.dirname, '..', '..');
export const distDir = path.resolve(siteRoot, process.env.NEXT_DIST_DIR || '.next');
export const appDir = path.join(distDir, 'server', 'app');

/** '/chemistry/peg/' -> absolute path of the prerendered HTML file. '/404.html' -> not-found page. */
export function builtHtmlPath(route) {
  let r = route.split('#')[0].split('?')[0];
  if (r === '/404.html' || r === '/404/' || r === '/404') return path.join(appDir, '_not-found.html');
  r = r.replace(/^\/+|\/+$/g, '');
  if (r === '') return path.join(appDir, 'index.html');
  return path.join(appDir, ...r.split('/')) + '.html';
}

export function readBuiltHtml(route) {
  const file = builtHtmlPath(route);
  if (!fs.existsSync(file)) throw new Error(`No prerendered HTML for route ${route} (expected ${file}). Run "npm run build" first.`);
  return fs.readFileSync(file, 'utf8');
}

export function hasBuiltHtml(route) {
  return fs.existsSync(builtHtmlPath(route));
}

/** Every prerendered page as { route, file }. The not-found page is reported as '/404.html'. */
export function listBuiltHtml() {
  if (!fs.existsSync(appDir)) throw new Error(`Build output not found at ${appDir}. Run "npm run build" first.`);
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith('.html')) {
        const rel = path.relative(appDir, full).split(path.sep).join('/').replace(/\.html$/, '');
        if (rel === '_global-error') continue;
        if (rel === '_not-found') out.push({ route: '/404.html', file: full });
        else if (rel === 'index') out.push({ route: '/', file: full });
        else out.push({ route: `/${rel}/`, file: full });
      }
    }
  };
  walk(appDir);
  return out.sort((a, b) => a.route.localeCompare(b.route));
}

/** Content pages only (no 404). */
export function listBuiltRoutes() {
  return listBuiltHtml()
    .filter((p) => p.route !== '/404.html')
    .map((p) => p.route);
}
