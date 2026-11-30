#!/usr/bin/env node
/* 全量静态化：用站点自身的渲染逻辑，把 content/index.json 渲染成真实路径的 HTML。
   产物：首页、分页、文章、归档、标签、分类页 + RSS/sitemap/robots。
   运行时依赖 jsdom（CI 中 npm install --no-save jsdom）。 */
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/config.json'), 'utf8'));
const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/index.json'), 'utf8'));
const sourceHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const siteJs = fs.readFileSync(path.join(ROOT, 'assets/js/site.js'), 'utf8');
const mdJs = fs.readFileSync(path.join(ROOT, 'assets/js/md.js'), 'utf8');
const marked = require(path.join(ROOT, 'assets/vendor/marked.min.js'));
const vendor = (p) => fs.readFileSync(path.join(ROOT, 'assets/vendor', p), 'utf8');
const json = (d) => Promise.resolve({ ok: true, json: () => Promise.resolve(d), text: () => Promise.resolve(JSON.stringify(d)) });

const publicPosts = index.posts.filter((p) => !p.draft && !p.private)
  .slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
const PAGE_SIZE = 20;
const pages = Math.max(1, Math.ceil(publicPosts.length / PAGE_SIZE));
const postSlug = (p) => p.slug || String(p.path || '').split('/').pop().replace(/\.md$/, '');
const postRel = (p) => 'posts/' + encodeURIComponent(postSlug(p)) + '/';

function escXml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
}
function escAttr(s) { return escXml(s); }
function siteBase() { return String((config.site || {}).url || '').replace(/\/+$/, ''); }
function absUrl(p) { const b = siteBase(); return b ? b + '/' + p : p; }
function homeUrl() { const b = siteBase(); return b ? b + '/' : 'index.html'; }

/* ---- 派生文件（与 admin 的生成逻辑一致，URL 换成静态路径） ---- */
function writeDerived() {
  const site = config.site || {};
  const items = publicPosts.slice(0, 20).map((p) => {
    const pub = (function () { const d = new Date(p.date); return isNaN(d.getTime()) ? '' : d.toUTCString(); })();
    const cats = [];
    if (p.category && (config.categories || {})[p.category]) cats.push('<category>' + escXml(config.categories[p.category].label) + '</category>');
    (p.tags || []).forEach((t) => cats.push('<category>' + escXml(t) + '</category>'));
    let html = String(p.content || '');
    try { html = marked.parse(html); } catch (e) { html = escXml(p.excerpt || ''); }
    html = html.replace(/src="(?!https?:|data:|#)([^"]+)"/gi, (m, u) => 'src="' + escXml(absUrl(u)) + '"')
      .replace(/href="(?!https?:|mailto:|#)([^"]+)"/gi, (m, u) => 'href="' + escXml(absUrl(u)) + '"')
      .replace(/\]\]>/g, ']]]]><![CDATA[>');
    return '  <item>\n' +
      '    <title>' + escXml(p.title) + '</title>\n' +
      '    <link>' + escXml(absUrl(postRel(p))) + '</link>\n' +
      '    <guid isPermaLink="false">' + escXml(p.path + '@' + (p.updated || p.date)) + '</guid>\n' +
      '    <pubDate>' + pub + '</pubDate>\n' +
      (site.author ? '    <author>' + escXml(site.author) + '</author>\n' : '') +
      cats.join('\n') + (cats.length ? '\n' : '') +
      '    <description><![CDATA[' + html + ']]></description>\n' +
      '  </item>';
  }).join('\n');
  fs.writeFileSync(path.join(ROOT, 'content/rss.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n' +
    '  <title>' + escXml(site.title || '') + '</title>\n' +
    '  <link>' + escXml(homeUrl()) + '</link>\n' +
    '  <description>' + escXml(site.subtitle || '') + '</description>\n' +
    '  <atom:link href="' + escXml(absUrl('content/rss.xml')) + '" rel="self" type="application/rss+xml"/>\n' +
    '  <lastBuildDate>' + new Date().toUTCString() + '</lastBuildDate>\n' + items + '\n</channel>\n</rss>\n');

  const urls = publicPosts.map((p) => {
    const lastmod = String(p.updated || p.date || '').slice(0, 10);
    return '  <url>\n    <loc>' + escXml(absUrl(postRel(p))) + '</loc>\n' +
      (lastmod ? '    <lastmod>' + escXml(lastmod) + '</lastmod>\n' : '') + '  </url>';
  }).join('\n');
  const catUrls = Object.keys(config.categories || {}).map((key) =>
    '  <url>\n    <loc>' + escXml(absUrl('cat/' + encodeURIComponent(key) + '/')) + '</loc>\n  </url>').join('\n');
  fs.writeFileSync(path.join(ROOT, 'content/sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    '  <url>\n    <loc>' + escXml(homeUrl()) + '</loc>\n  </url>\n' +
    '  <url>\n    <loc>' + escXml(absUrl('archive/')) + '</loc>\n  </url>\n' +
    '  <url>\n    <loc>' + escXml(absUrl('tags/')) + '</loc>\n  </url>\n' +
    (catUrls ? catUrls + '\n' : '') + (urls ? urls + '\n' : '') + '</urlset>\n');
  fs.writeFileSync(path.join(ROOT, 'content/robots.txt'),
    'User-agent: *\nAllow: /\n\nSitemap: ' + absUrl('content/sitemap.xml') + '\n');
}

function cleanTemplate() {
  let t = sourceHtml;
  t = t.replace(/  <script type="application\/json" id="rln-snapshot">[\s\S]*?<\/script>\n/, '');
  t = t.replace(/(<nav class="cat-nav" id="catNav"[^>]*>)[\s\S]*?(<\/nav>)/, '$1$2');
  t = t.replace(/(<main class="container" id="view"[^>]*>)[\s\S]*?(<\/main>)/, '$1$2');
  t = t.replace(/<!-- 预渲染首屏[\s\S]*?-->\n?/, '');
  return t;
}

async function renderOne(route, tpl) {
  const attrs = route.name ? ' data-prerendered="1" data-rln-route="' + escAttr(route.name) + '" data-rln-value="' + escAttr(route.value) + '"' : ' data-prerendered="1"';
  const doc = tpl.replace('<body>', '<body' + attrs + '>');
  const dom = new JSDOM(doc, { url: route.url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.fetch = (u) => {
    const s = String(u);
    if (s.indexOf('config.json') >= 0) return json(config);
    if (s.indexOf('index.json') >= 0) return json(index);
    /* 评论走 GitHub Issues API：预渲染时返回空列表，避免把加载失败写进静态 HTML */
    if (/api\.github\.com/.test(s)) return json([]);
    return Promise.reject(new Error('blocked'));
  };
  for (const f of ['marked.min.js', 'purify.min.js', 'hljs/highlight.min.js', 'katex/katex.min.js']) w.eval(vendor(f));
  w.eval(mdJs);
  w.eval(siteJs);
  await new Promise((r) => setTimeout(r, 80));
  /* 卡片外层是 <a>，标签也是 <a>；序列化后再解析会被浏览器拆开，
     因此先把卡片内的标签链接降为 <span>（标签云里的真实链接不变）。 */
  w.document.querySelectorAll('.post-card a.tag').forEach((a) => {
    const span = w.document.createElement('span');
    span.className = a.className;
    while (a.firstChild) span.appendChild(a.firstChild);
    a.parentNode.replaceChild(span, a);
  });
  let out = dom.serialize();
  /* 页面在子目录时，模板里写死的 href/src（CSS/JS/favicon/页脚/tab 栏）也要补 ../ */
  const depth = (route.name === 'page' || route.name === 'post' || route.name === 'cat' || route.name === 'tag') ? 2
    : (route.name === 'archive' || route.name === 'tags-index') ? 1 : 0;
  if (depth) {
    const prefix = '../'.repeat(depth);
    out = out.replace(/(<(?:a|link|script|img|source)\b[^>]*?\b(?:href|src)=["'])([^"']+)(["'])/gi,
      (m, a, u, b) => {
        if (/^(https?:|data:|#|\/\/|\/|mailto:|tel:|\.\.\/)/i.test(u)) return m;
        return a + prefix + u + b;
      });
  }
  /* 全静态后这些控件没有 JS 支撑，直接从生成结果里去掉，避免点了没反应 */
  out = out.replace(/<form class="search-form"[\s\S]*?<\/form>/g, '')
    .replace(/<span class="footer-sep">·<\/span>\s*<a href="#" id="randomPost">[^<]*<\/a>/g, '')
    .replace(/<button id="backTop"[\s\S]*?<\/button>/g, '')
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, '<noscript>本站阅读页面为纯静态 HTML，无需 JavaScript。</noscript>');
  const file = path.join(ROOT, route.file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  dom.window.close();
}

(async () => {
  writeDerived();
  const tpl = cleanTemplate();
  const routes = [{ file: 'index.html', url: 'http://localhost/index.html', name: '', value: '' }];
  for (let n = 2; n <= pages; n++) routes.push({ file: 'page/' + n + '/index.html', url: 'http://localhost/page/' + n + '/', name: 'page', value: String(n) });
  publicPosts.forEach((p) => routes.push({
    file: 'posts/' + postSlug(p) + '/index.html',
    url: 'http://localhost/posts/' + encodeURIComponent(postSlug(p)) + '/',
    name: 'post', value: postSlug(p)
  }));
  routes.push({ file: 'archive/index.html', url: 'http://localhost/archive/', name: 'archive', value: '' });
  routes.push({ file: 'tags/index.html', url: 'http://localhost/tags/', name: 'tags-index', value: '' });
  Object.keys(config.categories || {}).forEach((key) => routes.push({
    file: 'cat/' + key + '/index.html', url: 'http://localhost/cat/' + encodeURIComponent(key) + '/', name: 'cat', value: key
  }));
  const tags = Array.from(new Set(publicPosts.reduce((a, p) => a.concat(p.tags || []), [])));
  tags.forEach((t) => routes.push({
    file: 'tags/' + encodeURIComponent(t) + '/index.html',
    url: 'http://localhost/tags/' + encodeURIComponent(t) + '/', name: 'tag', value: t
  }));
  for (const r of routes) await renderOne(r, tpl);
  console.log('prerender: 页面', routes.length, '公开文章', publicPosts.length, '分页', pages);
})().catch((e) => { console.error(e); process.exit(1); });
