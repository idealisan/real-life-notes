(function () {
  'use strict';

  var DEFAULT_CONFIG = {
    site: { title: 'Real Life Notes', subtitle: '', author: '', footer: '' },
    categories: {},
    comments: { enabled: false, label: '评论' }
  };
  var PAGE_SIZE = 20;

  /* 界面图标：统一 24×24 描边风格（stroke=currentColor），替代原先的装饰性 Emoji。
     与 admin.js 的 ICONS 保持同一套视觉语言；这里只放前台需要的图标。 */
  var ICONS = {
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13l-7 7-9-9V4h7z"/><circle cx="8" cy="8" r="1.4"/></svg>'
  };

  function prefixRelativeImages(root) {
    if (!root || !root.querySelectorAll) return;
    Array.prototype.forEach.call(root.querySelectorAll('img[src^="content/"]'), function (img) {
      img.setAttribute('src', SITE_ROOT + img.getAttribute('src'));
    });
  }

  function iconSpan(name) {
    var node = document.createElement('span');
    node.className = 'icon';
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = ICONS[name] || ICONS.doc;
    return node;
  }

  var PATH_SEGS = location.pathname.split('/').filter(Boolean);
  var PATH_PREV = PATH_SEGS[PATH_SEGS.length - 2] || '';
  var PATH_LAST = PATH_SEGS[PATH_SEGS.length - 1] || '';
  var MODE = (PATH_LAST === 'post.html' || PATH_PREV === 'posts') ? 'post' : 'list';

  /* 静态页位于子目录时，所有站内链接/资源都要以站点根目录为基准，
     否则 page/3/ 里的 posts/… 会被浏览器解析成 page/3/posts/…。 */
  var ROUTE_NAME = (document.body && document.body.getAttribute('data-rln-route')) || '';
  var ROUTE_DEPTH = (ROUTE_NAME === 'page' || ROUTE_NAME === 'post' || ROUTE_NAME === 'cat' || ROUTE_NAME === 'tag') ? 2
    : (ROUTE_NAME === 'archive' || ROUTE_NAME === 'tags-index') ? 1 : 0;
  /* 用相对前缀而不是绝对路径，保证部署在任意子路径都能工作 */
  var SITE_ROOT = '';
  for (var d = 0; d < ROUTE_DEPTH; d++) SITE_ROOT += '../';

  var state = {
    config: DEFAULT_CONFIG,
    posts: [],
    view: null,
    cat: null,
    q: '',
    page: 1,
    p: null,
    pSlug: null
  };

  function parseParams() {
    var sp = new URLSearchParams(location.search);
    state.view = sp.get('view') || null;
    state.cat = sp.get('cat') || null;
    state.q = sp.get('q') || '';
    state.page = parseInt(sp.get('page'), 10);
    if (!state.page || state.page < 1) state.page = 1;
    state.p = sp.get('p');
    state.pSlug = null;
    /* 全量静态化后的真实路径优先；旧查询参数仍然可用 */
    var route = document.body && document.body.getAttribute('data-rln-route');
    var val = (document.body && document.body.getAttribute('data-rln-value')) || '';
    if (route === 'post') state.pSlug = val;
    else if (route === 'page') state.page = parseInt(val, 10) || 1;
    else if (route === 'archive') { state.view = 'archive'; state.cat = null; state.q = ''; }
    else if (route === 'tags-index') { state.view = 'tags'; state.cat = null; state.q = ''; }
    else if (route === 'cat') { state.cat = val; state.view = null; state.q = ''; }
    else if (route === 'tag') { state.q = val; state.cat = null; state.view = null; }
    else if (PATH_PREV === 'posts') state.pSlug = decodeURIComponent(PATH_LAST);
    else if (PATH_PREV === 'page') state.page = parseInt(decodeURIComponent(PATH_LAST), 10) || 1;
    else if (PATH_LAST === 'archive') { state.view = 'archive'; state.cat = null; state.q = ''; }
    else if (PATH_LAST === 'tags') { state.view = 'tags'; state.cat = null; state.q = ''; }
    else if (PATH_PREV === 'cat') { state.cat = decodeURIComponent(PATH_LAST); state.view = null; state.q = ''; }
    else if (PATH_PREV === 'tags') { state.q = decodeURIComponent(PATH_LAST); state.cat = null; state.view = null; }
  }

  function postSlug(p) {
    return p.slug || String(p.path || '').split('/').pop().replace(/\.md$/, '');
  }
  function postUrl(p) {
    /* 历史调用点传的是文章路径字符串，这里统一解析成索引条目以拿到 slug */
    var obj = typeof p === 'string'
      ? (state.posts.filter(function (x) { return x.path === p; })[0] || { path: p })
      : p;
    return SITE_ROOT + 'posts/' + encodeURIComponent(postSlug(obj)) + '/';
  }
  function catUrl(key) { return SITE_ROOT + (key ? 'cat/' + encodeURIComponent(key) + '/' : 'index.html'); }
  function tagUrl(t) { return SITE_ROOT + 'tags/' + encodeURIComponent(t) + '/'; }
  function resolvePostSlug() {
    if (!state.pSlug) return;
    var target = state.pSlug;
    for (var i = 0; i < state.posts.length; i++) {
      var p = state.posts[i];
      if (p.slug === target || postSlug(p) === target) { state.p = p.path; return; }
    }
    state.p = null;
  }

  function buildListUrl(pageOverride) {
    var p = pageOverride || state.page;
    if (state.cat) return catUrl(state.cat) + (p > 1 ? '?page=' + p : '');
    if (state.q) return tagUrl(state.q) + (p > 1 ? '?page=' + p : '');
    if (state.view === 'archive') return SITE_ROOT + 'archive/' + (p > 1 ? '?page=' + p : '');
    if (state.view === 'tags') return SITE_ROOT + 'tags/' + (p > 1 ? '?page=' + p : '');
    return SITE_ROOT + (p > 1 ? 'page/' + p + '/' : 'index.html');
  }

  var els = {
    view: document.getElementById('view'),
    catNav: document.getElementById('catNav'),
    siteTitle: document.getElementById('siteTitle'),
    footerText: document.getElementById('footerText'),
    metaDesc: document.querySelector('meta[name="description"]')
  };

  function setMetaDescription(text) {
    if (els.metaDesc) els.metaDesc.setAttribute('content', text || '');
  }

  function setMetaProperty(prop, content) {
    var node = document.querySelector('meta[property="og:' + prop + '"]');
    if (node) node.setAttribute('content', content == null ? '' : content);
  }

  function setMetaName(name, content) {
    var node = document.querySelector('meta[name="twitter:' + name + '"]');
    if (node) node.setAttribute('content', content == null ? '' : content);
  }

  function setPageMeta(title, desc) {
    document.title = title;
    setMetaDescription(desc || '');
    setMetaProperty('title', title);
    setMetaProperty('description', desc || '');
    setMetaProperty('url', location.href);
    var sn = document.querySelector('meta[property="og:site_name"]');
    if (sn) sn.setAttribute('content', (state.config && state.config.site && state.config.site.title) || '');
    setMetaName('title', title);
    setMetaName('description', desc || '');
    var can = document.querySelector('link[rel="canonical"]');
    if (!can) {
      can = document.createElement('link');
      can.setAttribute('rel', 'canonical');
      document.head.appendChild(can);
    }
    can.setAttribute('href', location.href);
  }

  function setOgImage(src) {
    if (!src) {
      setMetaProperty('image', '');
      setMetaProperty('image:alt', '');
      setMetaName('image', '');
      setMetaName('card', 'summary');
      return;
    }
    var resolved;
    try { resolved = new URL(src, location.href).href; } catch (e) { resolved = src; }
    setMetaProperty('image', resolved);
    setMetaProperty('image:alt', (document.title || '').slice(0, 80));
    setMetaName('image', resolved);
    setMetaName('card', 'summary_large_image');
  }

  function setStructuredData(data) {
    var node = document.getElementById('jsonld');
    if (!data) {
      if (node) node.remove();
      return;
    }
    if (!node) {
      node = document.createElement('script');
      node.type = 'application/ld+json';
      node.id = 'jsonld';
      document.head.appendChild(node);
    }
    node.textContent = JSON.stringify(data);
  }

  function setRobots(content) {
    var node = document.querySelector('meta[name="robots"]');
    if (!node) {
      node = document.createElement('meta');
      node.setAttribute('name', 'robots');
      document.head.appendChild(node);
    }
    node.setAttribute('content', content);
  }

  /* 可见性统一判断：草稿与私密文章都不出现在列表/归档/标签/搜索/随机/上下篇/相关/双链 */
  function isListed(p) {
    return !!p && !p.draft && !p.private;
  }

  /* 只接受 content/<目录>/<文件>.md；配合「必须精确命中 index」堵住 ?p=./content/x.md 旁路 */
  var POST_PATH_RE = /^content\/[a-z0-9][a-z0-9_-]*\/[^\/\\?#]+\.md$/;
  function isValidPostPath(path) {
    return typeof path === 'string' && path.length <= 512 &&
      path.indexOf('..') === -1 && POST_PATH_RE.test(path);
  }

  function sharePost() {
    var url = location.href;
    var title = document.title || '分享';
    function fallback() {
      return copyText(url).then(function () {
        toast('链接已复制，可粘贴分享 ✓');
      });
    }
    if (navigator.share && navigator.canShare && navigator.canShare({ url: url })) {
      return navigator.share({ title: title, url: url }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        return fallback();
      });
    }
    return fallback();
  }

  function renderShareRow(title, url) {
    var u = encodeURIComponent(url);
    var t = encodeURIComponent(title || document.title || '');
    var platforms = [
      { key: 'weibo', label: '微博', href: 'https://service.weibo.com/share/share.php?url=' + u + '&title=' + t },
      { key: 'qq', label: 'QQ', href: 'https://connect.qq.com/widget/shareqq/index.html?url=' + u + '&title=' + t + '&summary=' + t },
      { key: 'telegram', label: 'Telegram', href: 'https://t.me/share/url?url=' + u + '&text=' + t },
      { key: 'x', label: 'X', href: 'https://twitter.com/intent/tweet?url=' + u + '&text=' + t },
      { key: 'email', label: '邮件', href: 'mailto:?subject=' + t + '&body=' + u }
    ];
    return el('div', { class: 'share-platforms', role: 'group', 'aria-label': '分享到' }, platforms.map(function (p) {
      return el('a', {
        class: 'share-platform share-' + p.key, href: p.href, text: p.label,
        target: p.key === 'email' ? '' : '_blank', rel: 'noopener'
      });
    }));
  }

  var toastTimer = null;
  function toast(text) {
    var node = document.getElementById('toast') || (function () {
      var t = el('div', { id: 'toast', class: 'toast', role: 'status' });
      document.body.appendChild(t);
      return t;
    })();
    node.textContent = text;
    node.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.classList.remove('show'); }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  function fetchJSON(url, fallback) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error(res.statusText || ('HTTP ' + res.status));
      return res.json();
    }).catch(function (err) {
      if (fallback !== undefined) return fallback;
      throw err;
    });
  }

  function debounce(fn, delay) {
    var timer = null;
    var wrapped = function () {
      clearTimeout(timer);
      timer = setTimeout(fn, delay);
    };
    wrapped.cancel = function () { clearTimeout(timer); timer = null; };
    return wrapped;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'style') node.style.cssText = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on' && typeof attrs[k] === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        } else if (attrs[k] != null) node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c == null) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function notFoundView() {
    return el('div', {}, [
      el('div', { class: 'notice notice-error' }, [
        '找不到该页面。',
        el('a', { href: SITE_ROOT + 'index.html', text: ' 返回首页' })
      ]),
      el('form', { class: 'search-form', 'aria-label': '搜索文章', onSubmit: function (e) {
        e.preventDefault();
        var input = this.querySelector('input');
        window.location.href = SITE_ROOT + 'index.html?q=' + encodeURIComponent((input && input.value || '').trim());
      } }, [
        el('label', { class: 'search-box' }, [
          searchIcon(),
          el('input', { type: 'search', placeholder: '搜索文章…', 'aria-label': '搜索文章' })
        ]),
        el('button', { type: 'submit', class: 'search-submit', text: '搜索' })
      ])
    ]);
  }

  /* ---------- 分类导航（真实链接 + 真实导航） ---------- */
  function catLink(key, label) {
    var href = catUrl(key);
    return el('a', {
      class: state.cat === key ? 'active' : '',
      href: href,
      text: label,
      onClick: function (e) {
        e.preventDefault();
        window.location.href = href;
      }
    });
  }

  function renderCats() {
    els.catNav.textContent = '';
    els.catNav.appendChild(catLink(null, '全部'));
    Object.keys(state.config.categories).forEach(function (key) {
      els.catNav.appendChild(catLink(key, state.config.categories[key].label || key));
    });
  }

  /* 底部 tab bar 激活态（纯 UI 增强，不影响导航行为） */
  function updateTabBar() {
    var bar = document.querySelector('.tab-bar');
    if (!bar) return;
    var active = 'home';
    if (MODE === 'list' && state.view === 'archive') active = 'archive';
    else if (MODE === 'list' && state.view === 'tags') active = 'tags';
    Array.prototype.forEach.call(bar.querySelectorAll('.tab-bar-item'), function (a) {
      a.classList.toggle('is-active', a.getAttribute('data-tab') === active);
    });
  }

  /* ---------- 列表 ---------- */
  function searchScore(p, q) {
    var s = 0;
    if (p.title.toLowerCase().indexOf(q) !== -1) s += 100;
    if ((p.tags || []).some(function (t) { return t.toLowerCase().indexOf(q) !== -1; })) s += 40;
    if ((p.excerpt || '').toLowerCase().indexOf(q) !== -1) s += 20;
    if (typeof p.content === 'string' && p.content.toLowerCase().indexOf(q) !== -1) s += 5;
    return s;
  }

  function filteredPosts() {
    var q = state.q ? state.q.toLowerCase() : '';
    var posts = state.posts.filter(function (p) {
      if (!isListed(p)) return false;
      if (state.cat && p.category !== state.cat) return false;
      if (q) {
        var catLabel = (state.config.categories[p.category] || {}).label || p.category;
        var hay = (p.title + ' ' + catLabel + ' ' + (p.excerpt || '') + ' ' + (p.tags || []).join(' ') + ' ' + (typeof p.content === 'string' ? p.content : '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (q) {
      posts = posts.slice().sort(function (a, b) {
        return searchScore(b, q) - searchScore(a, q);
      });
    } else {
      posts = posts.slice().sort(function (a, b) {
        if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
        return (b.date || '').localeCompare(a.date || '');
      });
    }
    return posts;
  }

  function highlightText(text) {
    if (!state.q) return [text];
    var q = state.q.toLowerCase();
    var lower = text.toLowerCase();
    var out = [];
    var last = 0;
    var at = lower.indexOf(q);
    while (at !== -1) {
      if (at > last) out.push(text.slice(last, at));
      out.push(el('mark', { class: 'hl', text: text.slice(at, at + q.length) }));
      last = at + q.length;
      at = lower.indexOf(q, last);
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }

  function stripMd(s) {
    return String(s == null ? '' : s)
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`[^`]*`/g, ' ')
      .replace(/\$\$[\s\S]*?\$\$/g, ' ')
      .replace(/\$[^$]*\$/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/[*_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function excerptChildren(p) {
    if (state.q && typeof p.content === 'string') {
      var q = state.q.toLowerCase();
      var plain = stripMd(p.content);
      var lower = plain.toLowerCase();
      var at = lower.indexOf(q);
      if (at !== -1) {
        var start = Math.max(0, at - 50);
        var end = Math.min(plain.length, at + q.length + 80);
        var snip = (start > 0 ? '…' : '') + plain.slice(start, end) + (end < plain.length ? '…' : '');
        return highlightText(snip);
      }
    }
    return p.excerpt ? highlightText(p.excerpt) : null;
  }

  /* ---------- 搜索输入（手动提交） ---------- */
  var searchEl = null;
  function searchInputElement() {
    if (searchEl) return searchEl;
    searchEl = el('input', {
      type: 'search',
      placeholder: '搜索标题、标签、正文…',
      value: state.q,
      'aria-label': '搜索文章'
    });
    return searchEl;
  }

  function renderList() {
    var posts = filteredPosts();
    var total = posts.length;
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    var slice = posts.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    if (searchEl && document.activeElement !== searchEl && searchEl.value !== state.q) searchEl.value = state.q;

    var head = el('div', { class: 'list-head' }, [
      el('div', {}, [
        el('h1', {
          class: 'list-title',
          text: (state.cat && state.config.categories[state.cat])
            ? state.config.categories[state.cat].label || state.cat
            : '全部文章'
        }),
        state.q ? el('p', { class: 'list-subtitle' }, [
          '搜索「' + state.q + '」· ' + total + ' 篇 ',
          el('a', { class: 'search-clear', href: SITE_ROOT + 'index.html', text: '清除 ✕', onClick: function (e) {
            e.preventDefault();
            state.q = '';
            state.page = 1;
            state.cat = null;
            state.view = null;
            render();
          } })
        ])
          : el('p', { class: 'list-subtitle', text: (state.cat && state.config.categories[state.cat] && state.config.categories[state.cat].description) ? state.config.categories[state.cat].description + ' · ' + total + ' 篇' : total + ' 篇记录' })
      ]),
      state.cat ? el('a', { class: 'cat-archive-link', href: SITE_ROOT + 'index.html?view=archive&cat=' + encodeURIComponent(state.cat), text: '该分类归档 →', onClick: function (e) {
        e.preventDefault();
        state.view = 'archive';
        state.page = 1;
        render();
      } }) : null,
      el('form', { class: 'search-form', 'aria-label': '搜索文章', onSubmit: function (e) {
        e.preventDefault();
        if (searchEl) {
          state.q = searchEl.value;
          state.page = 1;
          state.view = null;
          state.cat = null;
          render();
        }
      } }, [
        el('label', { class: 'search-box' }, [
          searchIcon(),
          searchInputElement()
        ]),
        el('button', { type: 'submit', class: 'search-submit', text: '搜索' })
      ])
    ]);

    var body;
    if (!total) {
      body = el('div', { class: 'empty-state' }, [
        el('div', { class: 'big' }, [iconSpan('doc')]),
        el('p', { text: state.q ? '没有匹配「' + state.q + '」的文章' : (state.cat ? '该分类暂无文章' : '还没有文章') })
      ]);
    } else {
      body = el('div', {}, slice.map(postCard));
      if (pages > 1) body.appendChild(pager(pages, state.page));
    }

    els.view.textContent = '';
    els.view.appendChild(head);
    els.view.appendChild(body);
  }

  function postCard(p) {
    var mins = (typeof p.content === 'string' && p.content.trim()) ? wordCounts(p.content.replace(/\s+/g, ' ').trim()).minutes : null;
    var cover = p.cover ? el('img', { class: 'post-card-cover', src: p.cover, alt: '', loading: 'lazy', decoding: 'async' }) : null;
    return el('a', { class: 'post-card' + (cover ? ' has-cover' : ''), href: postUrl(p.path) }, [
      cover,
      el('div', { class: 'post-card-meta' }, [
        el('span', { class: 'cat-badge', text: (state.config.categories[p.category] || {}).label || p.category }),
        el('time', { datetime: p.date, text: md.formatDate(p.date) }),
        p.updated ? el('span', { text: '更新于 ' + md.formatDate(p.updated) }) : null,
        mins ? el('span', { text: '约 ' + mins + ' 分钟' }) : null
      ]),
      el('h2', { class: 'post-card-title' }, (p.pinned ? [el('span', { class: 'pin-badge', text: '置顶' }), el('span', { class: 'post-card-title-text' }, highlightText(p.title))] : highlightText(p.title))),
      excerptChildren(p) ? el('p', { class: 'post-card-excerpt' }, excerptChildren(p)) : null,
      (p.tags && p.tags.length) ? el('div', { class: 'post-card-tags' }, p.tags.map(tagLink)) : null
    ]);
  }

  function tagLink(t) {
    var href = tagUrl(t);
    return el('a', {
      class: 'tag', href: href, text: t,
      onClick: function (e) {
        e.preventDefault();
        window.location.href = href;
      }
    });
  }

  function searchIcon() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor');
    var circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', '7'); circle.setAttribute('cy', '7'); circle.setAttribute('r', '5');
    circle.setAttribute('fill', 'none'); circle.setAttribute('stroke', 'currentColor');
    circle.setAttribute('stroke-width', '1.5');
    var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', '11'); line.setAttribute('y1', '11'); line.setAttribute('x2', '14.5'); line.setAttribute('y2', '14.5');
    line.setAttribute('stroke', 'currentColor'); line.setAttribute('stroke-width', '1.5'); line.setAttribute('stroke-linecap', 'round');
    svg.appendChild(circle); svg.appendChild(line);
    return svg;
  }

  function pager(pages, current) {
    function goLink(n) {
      return el('a', {
        class: n === current ? 'is-active' : '',
        href: buildListUrl(n),
        text: String(n),
        'aria-current': n === current ? 'page' : null,
        onClick: function (e) {
          e.preventDefault();
          state.page = n;
          render();
        }
      });
    }
    function ellipsis() {
      return el('span', { class: 'pager-ellipsis', 'aria-hidden': 'true', text: '…' });
    }
    var RADIUS = 2;
    var start = Math.max(1, current - RADIUS);
    var end = Math.min(pages, current + RADIUS);
    /* 靠近首尾时扩展另一侧，保持可见按钮数量稳定 */
    if (current - start < RADIUS) end = Math.min(pages, end + (RADIUS - (current - start)));
    if (end - current < RADIUS) start = Math.max(1, start - (RADIUS - (end - current)));

    var nums = [];
    for (var i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || (i >= start && i <= end)) nums.push(i);
    }
    var links = [];
    if (current > 1) {
      links.push(el('a', {
        class: 'pager-prev', href: buildListUrl(current - 1), text: '← 上一页',
        onClick: function (e) { e.preventDefault(); state.page = current - 1; render(); }
      }));
    }
    nums.forEach(function (n, idx) {
      if (idx > 0 && n - nums[idx - 1] > 1) links.push(ellipsis());
      links.push(goLink(n));
    });
    if (current < pages) {
      links.push(el('a', {
        class: 'pager-next', href: buildListUrl(current + 1), text: '下一页 →',
        onClick: function (e) { e.preventDefault(); state.page = current + 1; render(); }
      }));
    }
    return el('nav', { class: 'pager', 'aria-label': '分页' }, links);
  }

  /* ---------- 详情 ---------- */
  function ensureWikiMaps() {
    if (state.wikiMapped) return;
    state.wikiMapped = true;
    state.wikiByPath = {};
    state.wikiByTitle = {};
    state.wikiBySlug = {};
    state.posts.forEach(function (p) {
      if (!isListed(p)) return;
      state.wikiByPath[String(p.path).toLowerCase()] = p;
      if (p.title) state.wikiByTitle[String(p.title).toLowerCase()] = p;
      var slug = p.path.split('/').pop().replace(/\.md$/, '');
      if (slug) state.wikiBySlug[slug.toLowerCase()] = p;
    });
  }

  function resolveWikiTarget(target) {
    ensureWikiMaps();
    var t = String(target).trim().toLowerCase();
    if (!t) return null;
    return state.wikiByPath[t] || state.wikiByTitle[t] || state.wikiBySlug[t] || null;
  }

  function applyWikiLinks(root) {
    ensureWikiMaps();
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentNode;
        if (!p || /^(PRE|CODE|A|SCRIPT|STYLE)$/.test(p.nodeName)) return NodeFilter.FILTER_REJECT;
        if (p.classList && p.classList.contains('wl')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var texts = [];
    var node;
    while ((node = walker.nextNode())) texts.push(node);
    texts.forEach(function (textNode) {
      var text = textNode.nodeValue;
      var re = /\[\[([^\]\]]+)\]\]/g;
      var m, last = 0, any = false;
      var frag = document.createDocumentFragment();
      while ((m = re.exec(text))) {
        var post = resolveWikiTarget(m[1]);
        var display = post ? (post.title || m[1].trim()) : m[1].trim();
        var span;
        if (post) {
          span = document.createElement('a');
          span.className = 'wl';
          span.href = postUrl(post.path);
        } else {
          span = document.createElement('span');
          span.className = 'wl wl-missing';
          span.title = '未找到对应文章';
        }
        span.textContent = display;
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        frag.appendChild(span);
        last = m.index + m[0].length;
        any = true;
      }
      if (!any) return;
      frag.appendChild(document.createTextNode(text.slice(last)));
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  function backlinksOf(path) {
    ensureWikiMaps();
    var cur = null;
    state.posts.forEach(function (p) { if (p.path === path) cur = p; });
    if (!cur) return [];
    var names = [];
    if (cur.title) names.push(String(cur.title).toLowerCase());
    var slug = cur.path.split('/').pop().replace(/\.md$/, '');
    if (slug) names.push(slug.toLowerCase());
    names = names.filter(function (s) { return !!s; });
    if (!names.length) return [];
    var out = [];
    state.posts.forEach(function (p) {
      if (!isListed(p) || p.path === path) return;
      if (typeof p.content !== 'string' || !p.content) return;
      var c = p.content.toLowerCase();
      if (names.some(function (name) { return c.indexOf('[[' + name + ']]') !== -1; })) out.push(p);
    });
    return out;
  }

  function showNotFound() {
    els.view.textContent = '';
    els.view.appendChild(notFoundView());
    setPageMeta(state.config.site.title, state.config.site.subtitle || state.config.site.title);
    setOgImage('');
    setStructuredData(null);
    var crumb = document.getElementById('jsonld-breadcrumb');
    if (crumb) crumb.remove();
    setRobots('noindex, nofollow');
  }

  /* ---------- 私密文章（浏览器内解密，不依赖后端） ---------- */
  var PRIVATE_KEY_FILE = SITE_ROOT + 'content/private-key.json';
  var PRIVATE_PASS_KEY = 'rln-private';

  function readPrivatePass() {
    try { return sessionStorage.getItem(PRIVATE_PASS_KEY) || ''; } catch (e) { return ''; }
  }

  function writePrivatePass(pass) {
    try {
      if (pass) sessionStorage.setItem(PRIVATE_PASS_KEY, pass);
      else sessionStorage.removeItem(PRIVATE_PASS_KEY);
    } catch (e) {}
  }

  function cryptoReady() {
    return !!(window.rlnCrypto && window.rlnCrypto.isSupported());
  }

  function loadPrivateKeyFile() {
    return fetch(PRIVATE_KEY_FILE).then(function (res) {
      return res.ok ? res.json() : null;
    }).catch(function () { return null; });
  }

  function privateMetaError(text) {
    els.view.textContent = '';
    els.view.appendChild(el('div', { class: 'notice notice-error' }, [text]));
  }

  function unlockPanel(path, keyFile, payload, wrong) {
    var pass = el('input', {
      id: 'privPass', type: 'password', autocomplete: 'current-password',
      maxlength: 128, placeholder: '后台解锁密码', 'aria-label': '解锁密码'
    });
    var btn = el('button', { class: 'btn-primary priv-submit', type: 'submit', text: '解锁阅读' });
    var form = el('form', {
      class: 'private-unlock', onSubmit: function (e) {
        e.preventDefault();
        var value = pass.value;
        if (!value) { pass.focus(); return; }
        btn.disabled = true;
        btn.textContent = '解密中…';
        window.rlnCrypto.unlockKey(keyFile, value).then(function (key) {
          return window.rlnCrypto.decryptJson(payload, key);
        }).then(function (data) {
          writePrivatePass(value);
          renderPrivateBody(path, data);
        }).catch(function () {
          els.view.textContent = '';
          els.view.appendChild(unlockPanel(path, keyFile, payload, true));
          var again = document.getElementById('privPass');
          if (again) again.focus();
        });
      }
    }, [
      el('div', { class: 'private-lock' }, [iconSpan('lock')]),
      el('h1', { class: 'private-title', text: '私密文章' }),
      el('p', { class: 'private-desc', text: '这篇文章已加密，输入后台解锁密码后在本机解密阅读。' }),
      el('div', { class: 'private-field' }, [pass, btn]),
      wrong ? el('div', { class: 'private-error', role: 'alert', text: '密码不正确，请重试' }) : null,
      el('p', { class: 'private-hint', text: '密码只在本标签页内保留，关闭标签即失效；解密过程不会把密码上传到任何服务器。' })
    ]);
    return form;
  }

  function renderPrivateBody(path, data) {
    renderDetailBody(path, {
      meta: {
        title: data.title || '私密文章',
        date: data.date || '',
        updated: data.updated || '',
        tags: data.tags || [],
        cover: data.cover || ''
      },
      body: data.body || ''
    }, { private: true });
  }

  function renderPrivateDetail(entry) {
    var path = entry.path;
    setPageMeta('私密文章 · ' + state.config.site.title, '');
    setOgImage('');
    setStructuredData(null);
    setRobots('noindex, nofollow');

    els.view.textContent = '';
    els.view.appendChild(skeletonDetail());

    fetch(SITE_ROOT + path).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (text) {
      var parsed = md.parseFrontmatter(text);
      var payload = window.rlnCrypto ? window.rlnCrypto.unfence(parsed.body) : null;
      if (!payload) throw new Error('私密文件已损坏');
      return loadPrivateKeyFile().then(function (keyFile) {
        if (!keyFile) throw new Error('缺少私密文章密钥文件（content/private-key.json）');
        if (!cryptoReady()) throw new Error('当前环境不支持解密（需 HTTPS）');
        els.view.textContent = '';
        els.view.appendChild(unlockPanel(path, keyFile, payload, false));
        var pass = readPrivatePass();
        if (!pass) return null;
        /* 本标签页内已解锁过：自动尝试，失败则静默回到解锁面板 */
        return window.rlnCrypto.unlockKey(keyFile, pass).then(function (key) {
          return window.rlnCrypto.decryptJson(payload, key);
        }).then(function (data) {
          renderPrivateBody(path, data);
        }).catch(function () {
          writePrivatePass('');
          return null;
        });
      });
    }).catch(function (err) {
      if (err && err.message === 'HTTP 404') { showNotFound(); return; }
      privateMetaError('无法打开私密文章：' + md.esc(err && err.message ? err.message : '未知错误'));
    });
  }

  function renderDetail(path) {
    var inIndex = null;
    state.posts.forEach(function (p) { if (p.path === path) inIndex = p; });
    /* 准入：路径必须合法且精确命中索引；草稿与私密互斥，草稿优先 */
    if (!isValidPostPath(path) || !inIndex || inIndex.draft) { showNotFound(); return; }
    if (inIndex.private) { renderPrivateDetail(inIndex); return; }
    els.view.textContent = '';
    if (inIndex && typeof inIndex.content === 'string') {
      var idxMeta = {
        title: inIndex.title || path.split('/').pop().replace(/\.md$/, ''),
        date: inIndex.date || '',
        updated: inIndex.updated || null,
        tags: inIndex.tags || []
      };
      setPageMeta(idxMeta.title + ' · ' + state.config.site.title, '');
      setRobots('index, follow');
      renderDetailBody(path, { meta: idxMeta, body: inIndex.content });
      return;
    }
    els.view.appendChild(skeletonDetail());
    fetch(SITE_ROOT + path).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (text) {
      var parsed = md.parseFrontmatter(text);
      var meta = parsed.meta;
      /* raw 回退分支必须复核可见性，否则 ?p= 直链可绕过索引 */
      if (meta.draft || meta.private) { showNotFound(); return; }
      if (!meta.title) meta.title = path.split('/').pop().replace(/\.md$/, '');
      setPageMeta(meta.title + ' · ' + state.config.site.title, '');
      setRobots('index, follow');
      renderDetailBody(path, parsed);
    }).catch(function (err) {
      els.view.textContent = '';
      if (err.message === 'HTTP 404') {
        els.view.appendChild(notFoundView());
      } else {
        els.view.appendChild(el('div', { class: 'notice notice-error' }, [
          '加载文章失败：' + md.esc(err.message)
        ]));
      }
    });
  }

  function buildBreadcrumb(catKey, cat, title) {
    var home = el('a', { href: SITE_ROOT + 'index.html', text: '首页' });
    var items = [home];
    if (catKey) {
      items.push(el('span', { class: 'crumb-sep', 'aria-hidden': 'true', text: '/' }));
      items.push(el('a', { href: catUrl(catKey), text: cat.label || catKey || '未分类' }));
    }
    items.push(el('span', { class: 'crumb-sep', 'aria-hidden': 'true', text: '/' }));
    items.push(el('span', { class: 'crumb-current', 'aria-current': 'page', text: title }));
    // schema.org BreadcrumbList
    try {
      var base = location.href;
      var list = [
        { '@type': 'ListItem', position: 1, name: '首页', item: new URL(SITE_ROOT + 'index.html', base).href }
      ];
      if (catKey) {
        list.push({
          '@type': 'ListItem', position: 2, name: cat.label || catKey || '未分类',
          item: new URL(catUrl(catKey), base).href
        });
      }
      list.push({ '@type': 'ListItem', position: list.length + 1, name: title });
      var node = document.getElementById('jsonld-breadcrumb');
      if (!node) {
        node = document.createElement('script');
        node.type = 'application/ld+json';
        node.id = 'jsonld-breadcrumb';
        document.head.appendChild(node);
      }
      node.textContent = JSON.stringify({
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list
      });
    } catch (e) {}
    return el('nav', { class: 'breadcrumb', 'aria-label': '面包屑导航' }, items);
  }

  function renderDetailBody(path, parsed, opts) {
    var meta = parsed.meta;
    var isPrivate = !!(opts && opts.private);
    var catKey = !isPrivate && (path.split('/')[1] || '') in (state.config.categories || {}) ? path.split('/')[1] : '';
    var cat = state.config.categories[catKey] || {};
    var tags = (meta.tags && meta.tags.length) ? el('div', { class: 'post-card-tags' }, meta.tags.map(tagLink)) : null;

    var body = el('article', { class: 'detail-body', html: md.render(parsed.body) });
    prefixRelativeImages(body);
    applyWikiLinks(body);
    applyFontSize(body);
    externalizeLinks(body);
    attachLightbox(body);
    attachCodeCopy(body);
    addCodeLines(body);

    var plain = body.textContent.replace(/\s+/g, ' ').trim();
    var counts = wordCounts(plain);
    var firstImg = body.querySelector('img');
    var firstImgSrc = firstImg ? firstImg.getAttribute('src') : '';
    var resolvedImg;
    if (firstImgSrc) {
      try { resolvedImg = new URL(firstImgSrc, location.href).href; } catch (e) { resolvedImg = firstImgSrc; }
    }

    /* 私密文章不向搜索引擎、社交卡片与结构化数据暴露任何内容 */
    if (!isPrivate) {
      setOgImage(firstImgSrc);
      if (plain) {
        setMetaDescription(plain.slice(0, 150));
        setMetaProperty('description', plain.slice(0, 150));
      }
      var apt = document.querySelector('meta[property="article:published_time"]');
      if (apt) apt.setAttribute('content', meta.date || '');
      var amt = document.querySelector('meta[property="article:modified_time"]');
      if (amt) amt.setAttribute('content', meta.updated || meta.date || '');
      setStructuredData({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        mainEntityOfPage: { '@type': 'WebPage', '@id': location.href },
        headline: meta.title,
        image: resolvedImg || undefined,
        datePublished: meta.date || undefined,
        dateModified: meta.updated || meta.date || undefined,
        description: plain.slice(0, 200),
        author: { '@type': 'Person', name: state.config.site.author || state.config.site.title },
        publisher: { '@type': 'Organization', name: state.config.site.title }
      });
    }

    var toc = buildToc(body);
    if (toc) {
      body.insertBefore(toc, body.firstChild);
      setupTocSpy(body);
    }
    if (meta.cover) {
      var coverImg = el('img', { class: 'detail-cover', src: meta.cover, alt: '', loading: 'lazy', decoding: 'async' });
      body.insertBefore(coverImg, toc || body.firstChild);
    }

    var sourceLink = null;
    if (!isPrivate && state.config.github && state.config.github.owner) {
      sourceLink = el('a', {
        href: 'https://github.com/' + encodeURIComponent(state.config.github.owner) + '/' +
          encodeURIComponent(state.config.github.repo) + '/blob/' +
          encodeURIComponent(state.config.github.branch || 'main') + '/' + path,
        target: '_blank', rel: 'noopener', text: '源文件'
      });
    }

    var fontCtl = renderFontCtl(body);
    els.view.textContent = '';
    if (!isPrivate) els.view.appendChild(buildBreadcrumb(catKey, cat, meta.title));
    els.view.appendChild(el('div', { class: 'detail-head' }, [
      el('h1', { class: 'detail-title', text: meta.title }),
      el('div', { class: 'detail-meta' }, [
        isPrivate
          ? el('span', { class: 'cat-badge cat-private', text: '私密' })
          : (catKey ? el('a', { class: 'cat-badge', href: catUrl(catKey), text: cat.label || catKey || '未分类' })
            : el('span', { class: 'cat-badge', text: '未分类' })),
        meta.date ? el('time', { datetime: meta.date, text: md.formatDate(meta.date) }) : null,
        meta.updated ? el('span', { text: '· 更新于 ' + md.fullDate(meta.updated) }) : null,
        counts.words ? el('span', { text: '· ' + counts.words + ' 字 · 约 ' + counts.minutes + ' 分钟' }) : null,
        fontCtl.btn
      ]),
      tags
    ]));
    els.view.appendChild(fontCtl.row);
    els.view.appendChild(body);

    if (!isPrivate) {
      els.view.appendChild(renderDetailNav(path));
      var related = relatedPosts(path);
      if (related) els.view.appendChild(related);
      var bl = backlinksOf(path);
      if (bl.length) {
        els.view.appendChild(el('section', { class: 'backlinks' }, [
          el('h2', { class: 'backlinks-title', text: '反向链接' }),
          el('ul', { class: 'backlinks-list' }, bl.map(function (p) {
            return el('li', {}, [el('a', { href: postUrl(p.path), text: p.title || p.path })]);
          }))
        ]));
      }
    }

    var footActions = [];
    if (!isPrivate) {
      footActions.push(renderShareRow(meta.title, location.href));
      footActions.push(el('span', { class: 'detail-foot-actions' }, [
        el('button', { type: 'button', class: 'link-copy', text: '分享', onClick: function (e) {
          e.preventDefault();
          sharePost();
        } }),
        el('a', { href: location.href, text: '复制链接', class: 'link-copy', onClick: function (e) {
          e.preventDefault();
          copyText(location.href).then(function () {
            var self = e.currentTarget;
            self.textContent = '已复制 ✓';
            setTimeout(function () { self.textContent = '复制链接'; }, 2000);
          }).catch(function () {});
        } }),
        el('button', { type: 'button', class: 'link-copy', text: '复制原文', onClick: function (e) {
          e.preventDefault();
          copyText(md.buildFrontmatter(meta) + parsed.body).then(function () {
            var self = e.currentTarget;
            self.textContent = '已复制 ✓';
            setTimeout(function () { self.textContent = '复制原文'; }, 2000);
          }).catch(function () {});
        } }),
        sourceLink
      ]));
    }
    els.view.appendChild(el('div', { class: 'detail-foot' }, [
      el('a', { href: SITE_ROOT + 'index.html', text: '← 返回列表' })
    ].concat(footActions)));

    if (!isPrivate) renderComments();
  }

  /* ---------- 评论（GitHub Issues，config 门控，默认关闭） ---------- */
  function commentsApi(path, query) {
    var g = state.config.github || {};
    return 'https://api.github.com/repos/' + encodeURIComponent(g.owner) + '/' +
      encodeURIComponent(g.repo) + path + (query || '');
  }

  function commentDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function linkifyMentions(html) {
    if (typeof DOMParser === 'undefined' || typeof NodeFilter === 'undefined' || typeof document === 'undefined') return html;
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var re = /(^|[\s(>（"'])@([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/g;
    var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || node.nodeValue.indexOf('@') === -1) return NodeFilter.FILTER_REJECT;
        var p = node.parentNode;
        if (p && /^(A|CODE|PRE|SCRIPT|STYLE)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }, false);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (textNode) {
      var text = textNode.nodeValue;
      var frag = doc.createDocumentFragment();
      var last = 0, m, hit = false;
      re.lastIndex = 0;
      while ((m = re.exec(text)) !== null) {
        hit = true;
        if (m.index > last) frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
        var handle = m[2];
        var a = doc.createElement('a');
        a.className = 'mention';
        a.setAttribute('href', 'https://github.com/' + handle);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
        a.textContent = '@' + handle;
        frag.appendChild(a);
        last = m.index + m[0].length;
      }
      if (hit) {
        if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
        textNode.parentNode.replaceChild(frag, textNode);
      }
    });
    return doc.body.innerHTML;
  }

  function renderCommentItem(c) {    return el('div', { class: 'comment' }, [
      el('div', { class: 'comment-head' }, [
        el('img', {
          class: 'comment-avatar', src: c.user && c.user.avatar_url, alt: '',
          loading: 'lazy', decoding: 'async'
        }),
        el('span', { class: 'comment-author', text: (c.user && (c.user.login || c.user.name)) || '匿名' }),
        el('time', { class: 'comment-date', datetime: c.created_at, text: commentDate(c.created_at) })
      ]),
      el('div', { class: 'comment-body', html: linkifyMentions(md.render(c.body || '')) })
    ]);
  }

  function renderComments() {
    var cfg = state.config.comments || {};
    var g = state.config.github || {};
    if (!cfg.enabled || !g.owner || !g.repo || !state.p) return;
    var path = state.p;
    var label = cfg.label || '评论';
    var perPage = 100;
    var allComments = [];
    var page = 1;
    var hasMore = false;
    var currentSort = 'desc';
    var issueNumber = null;
    var issueBodyItem = null;

    var sortDesc = el('button', { type: 'button', class: 'sort-btn active', 'data-sort': 'desc', text: '最新' });
    var sortAsc = el('button', { type: 'button', class: 'sort-btn', 'data-sort': 'asc', text: '最早' });
    function setSort(s) {
      currentSort = s;
      sortDesc.classList.toggle('active', s === 'desc');
      sortAsc.classList.toggle('active', s === 'asc');
      applyComments();
    }
    sortDesc.addEventListener('click', function () { setSort('desc'); });
    sortAsc.addEventListener('click', function () { setSort('asc'); });

    var issueBodyWrap = el('div', { class: 'comment-issue-body' });
    var commentList = el('div', { class: 'comments-list' });
    var loadMoreBtn = el('button', { type: 'button', class: 'comments-more', text: '加载更多评论' });
    loadMoreBtn.style.display = 'none';
    loadMoreBtn.addEventListener('click', function () {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = '加载中…';
      fetchPage();
    });

    var wrap = el('section', { class: 'post-comments', 'aria-label': '评论' }, [
      el('h2', { class: 'comments-title', text: '评论' }),
      el('div', { class: 'comments-status', text: '加载评论…' }),
      el('div', { class: 'comments-controls' }, [
        el('div', { class: 'comments-sort', role: 'group', 'aria-label': '评论排序' }, [sortDesc, sortAsc])
      ]),
      issueBodyWrap,
      commentList,
      loadMoreBtn
    ]);
    els.view.appendChild(wrap);
    var status = wrap.querySelector('.comments-status');
    function setStatus(text) { status.textContent = text; }

    function applyComments() {
      commentList.textContent = '';
      var arr = allComments.slice();
      arr.sort(function (a, b) {
        var ta = new Date(a.created_at).getTime() || 0;
        var tb = new Date(b.created_at).getTime() || 0;
        return currentSort === 'desc' ? tb - ta : ta - tb;
      });
      arr.forEach(function (c) { commentList.appendChild(renderCommentItem(c)); });
      if (hasMore) {
        loadMoreBtn.style.display = '';
        loadMoreBtn.disabled = false;
        loadMoreBtn.textContent = '加载更多评论';
      } else {
        loadMoreBtn.style.display = 'none';
      }
      if (!issueBodyItem && arr.length === 0) {
        if (!wrap.querySelector('.comments-empty')) {
          wrap.appendChild(el('p', { class: 'comments-empty', text: '还没有评论，来抢沙发。' }));
        }
      }
    }

    function fetchPage() {
      fetch(commentsApi('/issues/' + issueNumber + '/comments', '?per_page=' + perPage + '&page=' + page), {
        headers: { Accept: 'application/vnd.github+json' }
      }).then(function (res) { return res.ok ? res.json() : []; }).then(function (comments) {
        comments = Array.isArray(comments) ? comments : [];
        allComments = allComments.concat(comments);
        page++;
        hasMore = comments.length === perPage;
        applyComments();
        status.remove();
      }).catch(function (err) {
        setStatus('评论加载失败：' + (err.message || '未知错误'));
      });
    }

    fetch(commentsApi('/issues', '?state=all&labels=' + encodeURIComponent(label) + '&per_page=100'), {
      headers: { Accept: 'application/vnd.github+json' }
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (issues) {
      var issue = (Array.isArray(issues) ? issues : []).filter(function (i) {
        return i.title === path && i.pull_request === undefined;
      })[0];
      if (issue) {
        issueNumber = issue.number;
        wrap.appendChild(el('a', {
          class: 'comments-new', target: '_blank', rel: 'noopener',
          href: 'https://github.com/' + g.owner + '/' + g.repo + '/issues/' + issue.number,
          text: '在 GitHub 参与评论'
        }));
        if (issue.body) {
          issueBodyItem = renderCommentItem({ user: issue.user, created_at: issue.created_at, body: issue.body });
          issueBodyWrap.appendChild(issueBodyItem);
        }
        fetchPage();
      } else {
        wrap.appendChild(el('a', {
          class: 'comments-new', target: '_blank', rel: 'noopener',
          href: 'https://github.com/' + g.owner + '/' + g.repo + '/issues/new?title=' + encodeURIComponent(path) +
            '&labels=' + encodeURIComponent(label),
          text: '写第一条评论'
        }));
        status.remove();
      }
    }).catch(function (err) {
      setStatus('评论加载失败：' + (err.message || '未知错误'));
    });
  }

  function attachLightbox(root) {
    var overlay = null;
    Array.prototype.forEach.call(root.querySelectorAll('img'), function (img) {
      if (!img.hasAttribute('loading')) img.setAttribute('loading', 'lazy');
      if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
      img.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (overlay) overlay.remove();
        var big = el('img', { src: img.getAttribute('src'), alt: img.getAttribute('alt') || '' });
        overlay = el('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true' }, [big]);
        document.body.appendChild(overlay);
        function close() {
          if (overlay) { overlay.remove(); overlay = null; }
          document.removeEventListener('keydown', onKey, true);
        }
        function onKey(e) { if (e.key === 'Escape') close(); }
        document.addEventListener('keydown', onKey, true);
        overlay.addEventListener('click', function (ev) {
          if (ev.target === overlay || ev.target === big) close();
        });
      });
    });
  }

  function renderDetailNav(path) {
    var published = state.posts.filter(isListed)
      .slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var idx = -1;
    published.forEach(function (p, i) { if (p.path === path) idx = i; });
    var prev = idx > 0 ? published[idx - 1] : null;
    var next = idx !== -1 && idx < published.length - 1 ? published[idx + 1] : null;
    return el('nav', { class: 'detail-nav', 'aria-label': '文章导航' }, [
      prev ? el('a', { class: 'nav-prev', href: postUrl(prev.path) }, [
        el('span', { class: 'nav-dir', text: '← 上一篇' }),
        el('span', { class: 'nav-title', text: prev.title })
      ]) : el('span', { class: 'nav-prev is-empty' }),
      next ? el('a', { class: 'nav-next', href: postUrl(next.path) }, [
        el('span', { class: 'nav-dir', text: '下一篇 →' }),
        el('span', { class: 'nav-title', text: next.title })
      ]) : el('span', { class: 'nav-next is-empty' })
    ]);
  }

  function externalizeLinks(root) {
    var links = root.querySelectorAll('a');
    Array.prototype.forEach.call(links, function (a) {
      if (/^https?:\/\//i.test(a.getAttribute('href') || '')) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
    });
  }

  function wordCounts(plain) {
    if (!plain) return { words: 0, minutes: 0 };
    var cjk = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
    var latin = (plain.replace(/[\u4e00-\u9fff]/g, ' ').trim().match(/\S+/g) || []).length;
    var words = cjk + latin;
    var minutes = Math.max(1, Math.round(words / 400));
    return { words: words, minutes: minutes };
  }

  function addCodeLines(root) {
    function splitLines(code) {
      var nodes = Array.prototype.slice.call(code.childNodes);
      var lines = [[]];
      nodes.forEach(function (n) {
        if (n.nodeType === 3) {
          var seg = n.nodeValue.split('\n');
          for (var i = 0; i < seg.length; i++) {
            if (i > 0) lines.push([]);
            if (seg[i]) lines[lines.length - 1].push(document.createTextNode(seg[i]));
          }
        } else {
          lines[lines.length - 1].push(n);
        }
      });
      if (lines.length > 1 && lines[lines.length - 1].length === 0) lines.pop();
      return lines;
    }
    Array.prototype.forEach.call(root.querySelectorAll('pre code'), function (code) {
      var lines = splitLines(code);
      if (lines.length < 2) return;
      var frag = document.createDocumentFragment();
      lines.forEach(function (parts, i) {
        var span = document.createElement('span');
        span.className = 'cline';
        parts.forEach(function (n) { span.appendChild(n); });
        if (i < lines.length - 1) span.appendChild(document.createTextNode('\n'));
        frag.appendChild(span);
      });
      code.textContent = '';
      code.appendChild(frag);
    });
  }

  var touchCopy = !!(window.matchMedia && window.matchMedia('(hover: none)').matches);
  var copyPres = [];
  if (touchCopy) {
    document.addEventListener('click', function (e) {
      for (var i = copyPres.length - 1; i >= 0; i--) {
        var p = copyPres[i];
        if (!p.isConnected || !p.contains(e.target)) p.classList.remove('code-open');
      }
    });
  }
  function attachCodeCopy(root) {
    copyPres.length = 0;
    Array.prototype.forEach.call(root.querySelectorAll('pre code'), function (code) {
      var pre = code.parentNode;
      if (!pre || pre._copyBtn) return;
      pre.style.position = 'relative';
      pre.tabIndex = 0;
      var btn = el('button', {
        type: 'button', class: 'code-copy', 'aria-label': '复制代码',
        html: ICONS.copy,
        onClick: function (e) {
          var self = e.currentTarget;
          var text = code.textContent.replace(/\n$/, '');
          copyText(text).then(function () {
            self.innerHTML = ICONS.check;
            self.setAttribute('aria-label', '已复制');
            setTimeout(function () {
              self.innerHTML = ICONS.copy;
              self.setAttribute('aria-label', '复制代码');
            }, 2000);
            if (touchCopy) pre.classList.remove('code-open');
          }).catch(function () {});
        }
      });
      pre._copyBtn = btn;
      pre.appendChild(btn);
      if (touchCopy) {
        pre.addEventListener('click', function (e) {
          if (e.target === btn) return;
          pre.classList.add('code-open');
        });
        copyPres.push(pre);
      }
    });
  }

  /* ---------- 阅读字号 ---------- */
  var FONT_KEY = 'rln-fontsize';
  var FONT_MIN = 0, FONT_MAX = 250, FONT_DEFAULT = 50;
  function fontSteps() {
    var v;
    try { v = parseInt(localStorage.getItem(FONT_KEY), 10); } catch (e) { v = NaN; }
    if (isNaN(v)) return FONT_DEFAULT;
    if (v >= -3 && v <= 5) {
      var oldS = Math.round((1.02 + v * 0.05) * 100) / 100;
      var nv = Math.round((oldS - 0.5) * 100);
      try { localStorage.setItem(FONT_KEY, String(nv)); } catch (err) {}
      return Math.max(FONT_MIN, Math.min(FONT_MAX, nv));
    }
    return Math.max(FONT_MIN, Math.min(FONT_MAX, v));
  }
  function fontScale(v) {
    return Math.round((0.5 + v / 100) * 100) / 100;
  }
  function applyFontSize(body) {
    if (!body) return;
    var s = fontScale(fontSteps());
    body.style.fontSize = s + 'em';
    body.style.lineHeight = Math.min(2.1, Math.round((1.5 + s * 0.15) * 100) / 100).toFixed(2);
  }
  function renderFontCtl(body) {
    var slider = el('input', {
      type: 'range', class: 'read-slider', min: String(FONT_MIN), max: String(FONT_MAX), step: '1',
      value: String(fontSteps()), 'aria-label': '阅读字号',
      onInput: function () {
        var v = parseInt(slider.value, 10) || FONT_DEFAULT;
        try { localStorage.setItem(FONT_KEY, String(v)); } catch (err) {}
        applyFontSize(body);
        updateLabel();
      }
    });
    var label = el('span', { class: 'read-label' });
    function updateLabel() {
      label.textContent = fontScale(fontSteps()).toFixed(2) + '×';
    }
    updateLabel();
    var resetBtn = el('button', {
      type: 'button', class: 'read-reset', 'aria-label': '恢复默认字号', title: '恢复默认字号', text: '↺',
      onClick: function () {
        try { localStorage.removeItem(FONT_KEY); } catch (err) {}
        slider.value = String(FONT_DEFAULT);
        applyFontSize(body);
        updateLabel();
      }
    });
    var row = el('div', { class: 'read-slider-row', hidden: '' }, [resetBtn, slider, label]);
    var btn = el('button', {
      type: 'button', class: 'read-ctl-btn', 'aria-label': '调整字号', 'aria-expanded': 'false', title: '调整字号',
      onClick: function () {
        var open = row.hidden;
        row.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) slider.focus();
      }
    }, [el('span', { class: 'read-ctl-icon', text: 'Aa' })]);
    return { btn: btn, row: row };
  }

  /* ---------- 目录 TOC ---------- */
  var tocObserver = null;
  function buildToc(body) {
    var heads = body.querySelectorAll('h2, h3');
    if (heads.length < 2) return null;
    var items = [];
    Array.prototype.forEach.call(heads, function (h, i) {
      var id = h.id || 'toc-' + i;
      h.id = id;
      items.push(el('li', { class: 'toc-' + h.tagName.toLowerCase() }, [
        el('a', { href: '#' + id, text: h.textContent })
      ]));
    });
    return el('details', { class: 'toc' }, [
      el('summary', { text: '目录' }),
      el('ol', {}, items)
    ]);
  }
  function setupTocSpy(body) {
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    var links = body.querySelectorAll('.toc a');
    var heads = body.querySelectorAll('h2[id], h3[id]');
    if (!links.length || !heads.length) return;
    if (typeof IntersectionObserver === 'undefined') return;
    tocObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          Array.prototype.forEach.call(links, function (a) {
            a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id);
          });
        }
      });
    }, { rootMargin: '-72px 0px -72% 0px', threshold: 0 });
    Array.prototype.forEach.call(heads, function (h) { tocObserver.observe(h); });
  }

  /* ---------- 相关文章 ---------- */
  function relatedPosts(path) {
    var cur = null;
    state.posts.forEach(function (p) { if (p.path === path) cur = p; });
    if (!cur) return null;
    var tags = cur.tags || [];
    var rel = state.posts.filter(function (p) {
      return p.path !== path && isListed(p) && (p.tags || []).some(function (t) { return tags.indexOf(t) !== -1; });
    }).map(function (p) {
      var share = (p.tags || []).filter(function (t) { return tags.indexOf(t) !== -1; }).length;
      return { p: p, share: share };
    }).sort(function (a, b) {
      return b.share - a.share || (b.p.date || '').localeCompare(a.p.date || '');
    }).slice(0, 3);
    if (!rel.length) return null;
    return el('div', { class: 'related-posts' }, [
      el('h3', { class: 'related-title', text: '相关文章' }),
      el('ul', {}, rel.map(function (r) {
        return el('li', {}, [el('a', { href: postUrl(r.p.path), text: r.p.title })]);
      }))
    ]);
  }

  function skeletonDetail() {
    return el('div', {}, [
      el('div', { class: 'skeleton', style: 'height:36px;width:70%;margin:24px 0 16px' }),
      el('div', { class: 'skeleton', style: 'height:18px;width:40%;margin-bottom:24px' }),
      el('div', { class: 'skeleton', style: 'height:220px;width:100%' })
    ]);
  }

  function skeletonList() {
    var cards = [];
    for (var i = 0; i < 4; i++) {
      cards.push(el('div', { class: 'post-card' }, [
        el('div', { class: 'skeleton', style: 'height:18px;width:30%;margin-bottom:12px' }),
        el('div', { class: 'skeleton', style: 'height:24px;width:65%;margin-bottom:10px' }),
        el('div', { class: 'skeleton', style: 'height:16px;width:95%' })
      ]));
    }
    return el('div', {}, cards);
  }

  /* ---------- 阅读进度 ---------- */
  var progressPending = false;
  function updateReadingProgress() {
    var bar = document.getElementById('readingProgress');
    if (!bar) return;
    var hasDetail = !!document.querySelector('#view .detail-body');
    var w = 0;
    if (hasDetail && typeof document.documentElement.scrollTop === 'number') {
      var max = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (max > 0) w = Math.max(0, Math.min(100, (document.documentElement.scrollTop / max) * 100));
    }
    bar.style.width = w.toFixed(2) + '%';
    progressPending = false;
  }
  function scheduleProgress() {
    if (progressPending) return;
    progressPending = true;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(updateReadingProgress);
    else updateReadingProgress();
  }
  if (typeof document !== 'undefined' && typeof window !== 'undefined' && navigator.userAgent.indexOf('jsdom') === -1) {
    window.addEventListener('scroll', scheduleProgress, { passive: true });
    window.addEventListener('resize', scheduleProgress);
  }

  /* ---------- 返回顶部 ---------- */
  var backTop = document.getElementById('backTop');
  if (backTop) {
    var updateBackTop = function () {
      backTop.hidden = (window.scrollY || document.documentElement.scrollTop || 0) < 600;
    };
    if (navigator.userAgent.indexOf('jsdom') === -1) {
      document.addEventListener('scroll', updateBackTop, { passive: true });
    }
    updateBackTop();
    backTop.addEventListener('click', function () {
      if (window.scrollTo) window.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo(0, 0);
    });
  }

  /* ---------- 随机一篇 ---------- */
  var randomLink = document.getElementById('randomPost');
  if (randomLink) {
    randomLink.addEventListener('click', function (e) {
      e.preventDefault();
      var pub = state.posts.filter(isListed);
      if (!pub.length) return;
      var p = pub[Math.floor(Math.random() * pub.length)];
      window.location.href = postUrl(p.path);
    });
  }

  /* ---------- 快捷键：/ 聚焦搜索 ---------- */
  if (MODE === 'list' && navigator.userAgent.indexOf('jsdom') === -1) {
    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var input = document.querySelector('#view .search-box input');
      if (input) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });
  }

  /* ---------- 快捷键：详情页 ←/→ 上一篇/下一篇 ---------- */
  if (MODE === 'post' && navigator.userAgent.indexOf('jsdom') === -1) {
    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      var tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var sel = window.getSelection && window.getSelection();
      if (sel && sel.toString()) return;
      var href = null;
      if (e.key === 'ArrowRight') {
        var next = document.querySelector('.detail-nav .nav-next');
        href = next && next.getAttribute('href');
      } else if (e.key === 'ArrowLeft') {
        var prev = document.querySelector('.detail-nav .nav-prev');
        href = prev && prev.getAttribute('href');
      }
      if (href) {
        e.preventDefault();
        window.location.href = href;
      }
    });
  }

  /* ---------- 路由与渲染（MPA：index.html?cat&q&page&view / post.html?p） ---------- */
  function statsBlock(posts) {
    var totalWords = 0;
    var counted = 0;
    posts.forEach(function (p) {
      if (typeof p.content === 'string' && p.content.trim()) {
        totalWords += wordCounts(p.content.replace(/\s+/g, ' ').trim()).words;
        counted++;
      }
    });
    var tags = {};
    posts.forEach(function (p) {
      (p.tags || []).forEach(function (t) { tags[t] = (tags[t] || 0) + 1; });
    });
    var catCount = state.cat ? 1 : Object.keys(state.config.categories || {}).length;
    var items = [
      { label: '文章', value: posts.length },
      { label: '分类', value: catCount },
      { label: '标签', value: Object.keys(tags).length },
      { label: '字数', value: counted ? totalWords.toLocaleString('en-US') : '—' }
    ];
    return el('div', { class: 'stats-grid', 'aria-label': '站点统计' }, items.map(function (it) {
      return el('div', { class: 'stat' }, [
        el('span', { class: 'stat-value', text: String(it.value) }),
        el('span', { class: 'stat-label', text: it.label })
      ]);
    }));
  }

  function renderArchive() {
    var posts = state.posts.filter(function (p) { return isListed(p) && (!state.cat || p.category === state.cat); })
      .slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var groups = {};
    posts.forEach(function (p) {
      var m = (p.date || '').slice(0, 7) || '未知';
      if (!groups[m]) groups[m] = [];
      groups[m].push(p);
    });
    var months = Object.keys(groups).sort().reverse();

    els.view.textContent = '';
    var cat = state.cat && state.config.categories[state.cat];
    els.view.appendChild(el('div', { class: 'list-head' }, [
      el('div', {}, [
        el('h1', {
          class: 'list-title',
          text: cat ? (cat.label || state.cat) + ' 归档' : '归档'
        }),
        el('p', { class: 'list-subtitle', text: posts.length + ' 篇文章' })
      ])
    ]));
    if (!posts.length) {
      els.view.appendChild(el('div', { class: 'empty-state' }, [
        el('div', { class: 'big' }, [iconSpan('doc')]),
        el('p', { text: '还没有文章' })
      ]));
      return;
    }
    els.view.appendChild(statsBlock(posts));
    months.forEach(function (m) {
      var group = groups[m];
      els.view.appendChild(el('section', { class: 'archive-month' }, [
        el('h2', { class: 'archive-month-title', text: m.slice(0, 4) + ' 年 ' + parseInt(m.slice(5), 10) + ' 月 · ' + group.length + ' 篇' }),
        el('ul', { class: 'archive-list' }, group.map(function (p) {
          return el('li', {}, [
            el('div', { class: 'archive-item-title' }, [
              p.pinned ? el('span', { class: 'pin-badge', text: '置顶' }) : null,
              el('a', { href: postUrl(p.path), text: p.title })
            ]),
            el('div', { class: 'archive-item-meta' }, [
              el('time', { datetime: p.date, text: (p.date || '').slice(0, 10) }),
              p.excerpt ? el('span', { class: 'archive-excerpt', text: ' · ' + p.excerpt }) : null
            ])
          ]);
        }))
      ]));
    });
  }

  function renderTags() {
    var counts = {};
    state.posts.forEach(function (p) {
      if (!isListed(p)) return;
      (p.tags || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    var keys = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b, 'zh-CN');
    });
    els.view.textContent = '';
    els.view.appendChild(el('div', { class: 'list-head' }, [
      el('div', {}, [
        el('h1', { class: 'list-title', text: '标签' }),
        el('p', { class: 'list-subtitle', text: keys.length ? keys.length + ' 个标签' : '还没有标签' })
      ])
    ]));
    if (!keys.length) {
      els.view.appendChild(el('div', { class: 'empty-state' }, [
        el('div', { class: 'big' }, [iconSpan('tag')]),
        el('p', { text: '还没有标签' })
      ]));
      return;
    }
    els.view.appendChild(el('div', { class: 'tags-cloud' }, keys.map(function (t) {
      var href = tagUrl(t);
      return el('a', {
        class: 'tag', href: href, text: t + ' · ' + counts[t],
        onClick: function (e) {
          e.preventDefault();
          window.location.href = href;
        }
      });
    })));
  }

  function render() {
    if (state.pSlug && !state.p) resolvePostSlug();
    renderCats();
    updateTabBar();
    if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
    if (MODE === 'list' && navigator.userAgent.indexOf('jsdom') === -1) window.scrollTo(0, 0);
    updateReadingProgress();
    if (MODE === 'post') {
      setStructuredData(null);
      setOgImage('');
      if (!state.p) {
        els.view.textContent = '';
        els.view.appendChild(notFoundView());
        setPageMeta(state.config.site.title, state.config.site.subtitle || state.config.site.title);
        return;
      }
      renderDetail(state.p);
      return;
    }
    if (state.view === 'archive') {
      setPageMeta('归档 · ' + state.config.site.title, state.config.site.subtitle || state.config.site.title);
      renderArchive();
    } else if (state.view === 'tags') {
      setPageMeta('标签 · ' + state.config.site.title, state.config.site.subtitle || state.config.site.title);
      renderTags();
    } else {
      setPageMeta(state.config.site.title, state.config.site.subtitle || state.config.site.title);
      els.view.textContent = '';
      els.view.appendChild(skeletonList());
      renderList();
    }
    try { history.replaceState(null, '', buildListUrl()); } catch (e) {}
  }

  window.addEventListener('popstate', function () {
    if (MODE !== 'list') return;
    parseParams();
    renderCats();
    render();
  });

  function applyConfig(cfg) {
    if (cfg) state.config = Object.assign({}, DEFAULT_CONFIG, cfg);
    if (!state.config.site) state.config.site = DEFAULT_CONFIG.site;
    if (!state.config.categories) state.config.categories = {};
    if (els.siteTitle) els.siteTitle.textContent = state.config.site.title || DEFAULT_CONFIG.site.title;
    if (els.footerText) els.footerText.textContent = state.config.site.footer || '';
    document.title = state.config.site.title;
    renderCats();
  }

  function boot() {
    parseParams();
    /* 预渲染快照：先同步用水合数据渲染，弱网或点击静态分页链接跳到 ?page=N 后
       立即可见正确页面；随后的网络请求拿到最新索引会再渲染一次。 */
    var snapEl = document.getElementById('rln-snapshot');
    var snapshotRendered = false;
    if (snapEl) {
      try {
        var snap = JSON.parse(snapEl.textContent);
        applyConfig(snap.config);
        state.posts = Array.isArray(snap.posts) ? snap.posts : [];
        resolvePostSlug();
        render();
        snapshotRendered = true;
      } catch (e) {}
    }
    /* content/config.json、content/index.json 是用户内容，会随设置/发布频繁变动；
       它们不像代码资源那样走版本化目录，若不破缓存，保存设置（如开启评论）后
       刷新前台仍可能拿到 CDN/浏览器缓存的旧配置。加时间戳查询参强制每次取最新。 */
    var nocache = '?_=' + Date.now();
    fetchJSON(SITE_ROOT + 'content/config.json' + nocache, null).then(function (cfg) {
      /* 拉取失败返回 null 时不能套用默认空配置，否则会把已渲染的分类导航清空 */
      if (cfg) applyConfig(cfg);
      return fetchJSON(SITE_ROOT + 'content/index.json' + nocache, null);
    }).then(function (index) {
      if (!index || !Array.isArray(index.posts)) {
        /* 拉取失败时不要用空索引覆盖已渲染的预渲染快照 */
        if (snapshotRendered || document.body.getAttribute('data-prerendered')) return;
        state.posts = [];
        render();
        return;
      }
      state.posts = index.posts;
      resolvePostSlug();
      render();
    }).catch(function () {
      /* 已有预渲染内容时保留它，弱网/离线也能继续浏览首屏与分页 */
      if (snapshotRendered || document.body.getAttribute('data-prerendered')) return;
      els.view.textContent = '';
      els.view.appendChild(el('div', { class: 'notice notice-error' }, [
        '无法加载内容索引 content/index.json。请确认文件存在。'
      ]));
    });
  }

  boot();
})();
