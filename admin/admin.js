(function () {
  'use strict';

  var DEFAULT_CONFIG = function () {
    var snap = gh.snapshot();
    return {
      schema: 1,
      site: { title: 'Real Life Notes', subtitle: '', author: '', footer: 'Powered by Real Life Notes', url: '' },
      github: { owner: snap.owner, repo: snap.repo, branch: snap.branch || 'main' },
      categories: {
        notes: { label: '笔记', icon: 'doc', description: '' },
        life: { label: '生活', icon: 'leaf', description: '' },
        work: { label: '工作', icon: 'briefcase', description: '' }
      }
    };
  };

  var state = {
    cfg: null,
    index: { posts: [] },
    token: null,
    user: null,
    view: 'posts',
    editing: null,
    busy: false,
    integrity: null,
    emptyRepo: false,
    sourceRepo: null,
    listSel: {},
    detailPost: null,
    detailCat: null,
    encryptedToken: null,
    encTokenSaved: false,
    privateKey: null,
    privatePass: '',
    privateMeta: {},
    privateKeyFile: null,
    privateKeyLoaded: false,
    privateKeyDirty: false
  };

  var els = {
    connectView: document.getElementById('connectView'),
    workspace: document.getElementById('workspace'),
    connectForm: document.getElementById('connectForm'),
    connectError: document.getElementById('connectError'),
    connectMeta: document.getElementById('connectMeta'),
    connectTarget: document.getElementById('connectTarget'),
    connectTargetText: document.getElementById('connectTargetText'),
    connectTip: document.getElementById('connectTip'),
    unlockForm: document.getElementById('unlockForm'),
    unlockPass: document.getElementById('unlockPass'),
    unlockTip: document.getElementById('unlockTip'),
    modeToggle: document.getElementById('modeToggle'),
    mainContent: document.getElementById('mainContent'),
    repoBadge: document.getElementById('repoBadge'),
    disconnectBtn: document.getElementById('disconnectBtn'),
    repoWarn: document.getElementById('repoWarn'),
    busyOverlay: document.getElementById('busyOverlay'),
    toast: document.getElementById('toast'),
    sheetRoot: document.getElementById('sheetRoot'),
    sheetTitle: document.getElementById('sheetTitle'),
    sheetBody: document.getElementById('sheetBody'),
    sheetDone: document.getElementById('sheetDone')
  };

  /* ---------- 基础工具 ---------- */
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

  /* 内联 SVG 图标（stroke=currentColor，跟随按钮/文字颜色）
     统一尺寸由 CSS（.icon / .icon svg）控制，避免 emoji 在各平台字体差异。 */
  var ICONS = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
    wand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8L19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2L19 5"/><path d="M3 21l9-9"/><path d="M12.2 6.2L11 5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    checklist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><path d="M3 6l1.5 1.5L7 5"/><path d="M3 12l1.5 1.5L7 11"/><path d="M3 18l1.5 1.5L7 17"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    unlink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.84 12.25l1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M5.17 11.75l-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71"/><line x1="8" y1="2" x2="8" y2="5"/><line x1="2" y1="8" x2="5" y2="8"/><line x1="16" y1="19" x2="16" y2="22"/><line x1="19" y1="16" x2="22" y2="16"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>',
    contrast: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18" fill="currentColor" stroke="none"/></svg>',
    /* 与前台 site.js 同款 24×24 描边图标，统一视觉语言 */
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 4C10 4 4 9 4 16a4 4 0 0 0 4 4c7 0 12-6 12-16z"/><path d="M4 20c2-5 6-9 12-12"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12h18"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>'
  };
  var CAT_ICON_BY_ID = { notes: 'doc', life: 'leaf', work: 'briefcase' };
  function catIconName(key, c) {
    var v = c && c.icon;
    if (typeof v === 'string' && ICONS[v]) return v;
    return CAT_ICON_BY_ID[key] || 'folder';
  }
  function icon(name, cls) {
    return el('span', { class: 'icon' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', html: ICONS[name] || ICONS.folder });
  }

  function toast(msg, type) {
    els.toast.textContent = msg;
    els.toast.className = 'toast' + (type ? ' toast-' + type : '');
    els.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { els.toast.hidden = true; }, type === 'error' ? 5000 : 2600);
  }

  /* 桌面端（≥761px）走表格布局；jsdom 等无 matchMedia 环境按移动端处理 */
  function isDesktop() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 761px)').matches;
  }

  function setBusy(b) {
    state.busy = b;
    Array.prototype.forEach.call(document.querySelectorAll('button'), function (btn) {
      btn.disabled = b;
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

  /* ---------- Token 加密存储（AES-256-GCM + PBKDF2） ----------
     方案：用户用一个密码把 Token 加密后存入仓库 content/.admin-token。
     之后在后台首页输入密码解密即可连接，无需再粘贴长 Token。
     密文结构：{ v, kdf, iter, algo, salt, iv, ct }（均为 base64）。 */
  var TOKEN_FILE = 'content/.admin-token';

  /* Token 加密复用 assets/js/crypto.js（rlnCrypto），payload 结构保持不变 */
  function encSupported() { return !!(window.rlnCrypto && window.rlnCrypto.isSupported()); }

  function encryptToken(token, password) {
    return window.rlnCrypto.encryptWithPassword(token, password);
  }

  function decryptToken(payload, password) {
    return window.rlnCrypto.decryptWithPassword(payload, password);
  }

  function saveEncryptedToken(password) {
    if (!state.token) { toast('请先连接，再保存 Token', 'error'); return; }
    if (!encSupported()) { toast('当前环境不支持加密（需 HTTPS）', 'error'); return; }
    setBusy(true);
    var createdKeyFile = null;
    encryptToken(state.token, password).then(function (payload) {
      /* 同一密码顺手建立私密文章的密钥文件；已存在则沿用（不覆盖已有私密内容） */
      return ensureKeyFileWithPassword(password).then(function (file) {
        createdKeyFile = file;
        var files = [{ path: TOKEN_FILE, content: payload }];
        if (file) files.push({ path: PRIVATE_KEY_FILE, content: JSON.stringify(file, null, 2) + '\n' });
        return gh.commitFiles({ message: '保存加密的登录 Token', files: files });
      });
    }).then(function () {
      setBusy(false);
      state.encTokenSaved = true;
      toast(createdKeyFile
        ? '已加密保存到仓库 ✓ 同一密码也可用于私密文章'
        : '已加密保存到仓库 ✓ 之后输入密码即可解锁', 'ok');
      render();
    }).catch(function (err) {
      setBusy(false);
      toast('保存失败：' + errMsg(err), 'error');
    });
  }

  function clearEncryptedToken() {
    if (!confirm('确定从仓库删除已保存的加密 Token 吗？')) return;
    setBusy(true);
    gh.commitFiles({ message: '删除加密的登录 Token', deletes: [TOKEN_FILE] }).then(function () {
      setBusy(false);
      state.encTokenSaved = false;
      state.encryptedToken = null;
      toast('已删除 ✓', 'ok');
      render();
    }).catch(function (err) {
      setBusy(false);
      toast('删除失败：' + errMsg(err), 'error');
    });
  }

  function escXml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }

  function siteBaseUrl() {
    var site = state.cfg.site || {};
    if (site.url) return site.url.replace(/\/+$/, '');
    return '';
  }

  function absUrl(path) {
    var base = siteBaseUrl();
    return base ? base + '/' + path : path;
  }

  function absolutizeRss(html) {
    return String(html)
      .replace(/src="(?!https?:|data:|#)([^"]+)"/gi, function (m, u) { return 'src="' + escXml(absUrl(u)) + '"'; })
      .replace(/href="(?!https?:|mailto:|#)([^"]+)"/gi, function (m, u) { return 'href="' + escXml(absUrl(u)) + '"'; });
  }

  function homeUrl() {
    var base = siteBaseUrl();
    return base ? base + '/' : 'index.html';
  }

  function publicUrl(path) {
    var base = siteBaseUrl();
    return base ? base + '/' + path : '../' + path;
  }

  /* 当前仓库标记：state.cfg.github 始终等于所连接仓库（fetchRepoConfig 强制同步）。
     检测站点链接实际指向的仓库与当前仓库是否一致。
     站点地址已配置时：能解析出 github.io owner/repo 就比对；自定义域名无法判定则信任用户配置。
     未配置站点地址时：链接是相对路径，落在后台所在站点（state.sourceRepo），与之比对。 */
  function repoMismatch() {
    var g = (state.cfg || {}).github || {};
    if (!g.owner || !g.repo) return null;
    var url = ((state.cfg || {}).site || {}).url || '';
    var cur = g.owner.toLowerCase() + '/' + g.repo.toLowerCase();
    if (url) {
      var m = url.match(/github\.io\/([^/]+)\/([^/?]+)/);
      if (m && (m[1].toLowerCase() + '/' + m[2].toLowerCase()) !== cur) {
        return '站点地址指向了其他仓库（' + m[1] + '/' + m[2] + '），而当前管理的是 ' + g.owner + '/' + g.repo + '。请到「设置」中改为当前仓库的站点地址。';
      }
      return null;
    }
    var sr = state.sourceRepo;
    if (sr && (sr.owner.toLowerCase() + '/' + sr.repo.toLowerCase()) !== cur) {
      return '当前后台所在站点属于仓库 ' + sr.owner + '/' + sr.repo + '，不是当前管理的 ' + g.owner + '/' + g.repo + '。预览链接将指向错误仓库。请到该仓库部署的站点使用后台，或在「设置」中填写正确的站点地址。';
    }
    return null;
  }

  var repoWarnDismissed = false;
  function updateRepoWarn() {
    if (!els.repoWarn) return;
    var m = repoWarnDismissed ? null : repoMismatch();
    els.repoWarn.textContent = '';
    els.repoWarn.hidden = !m;
    if (m) {
      els.repoWarn.appendChild(el('span', { text: m }));
      var close = el('button', {
        class: 'repo-warn-close', type: 'button', 'aria-label': '关闭提醒', text: '✕',
        onClick: function () { repoWarnDismissed = true; updateRepoWarn(); }
      });
      els.repoWarn.appendChild(close);
    }
  }

  function assertRepoTargets() {
    var m = repoMismatch();
    if (m) { toast(m, 'error'); return false; }
    return true;
  }

  /* 可公开的条目：草稿与私密文章都不进 RSS/sitemap/bulk 重建 */
  function isPublicPost(p) {
    return !!p && !p.draft && !p.private;
  }

  function buildRss(list) {
    var site = state.cfg.site || {};
    var base = siteBaseUrl();
    var published = (list || state.index.posts || []).filter(isPublicPost)
      .slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); })
      .slice(0, 20);
    var items = published.map(function (p) {
      var link = absUrl('post.html?p=' + encodeURIComponent(p.path));
      var pub = (function () { var d = new Date(p.date); return isNaN(d.getTime()) ? '' : d.toUTCString(); })();
      var cats = [];
      var catKey = p.category || '';
      if (catKey && state.cfg.categories[catKey]) cats.push('<category>' + escXml(state.cfg.categories[catKey].label) + '</category>');
      (p.tags || []).forEach(function (t) { cats.push('<category>' + escXml(t) + '</category>'); });
      var desc = typeof p.content === 'string' && p.content.trim() ? absolutizeRss(md.render(p.content)) : (p.excerpt || '');
      return '  <item>\n' +
        '    <title>' + escXml(p.title) + '</title>\n' +
        '    <link>' + escXml(link) + '</link>\n' +
        '    <guid isPermaLink="false">' + escXml(p.path + '@' + (p.updated || p.date)) + '</guid>\n' +
        '    <pubDate>' + pub + '</pubDate>\n' +
        (site.author ? '    <author>' + escXml(site.author) + '</author>\n' : '') +
        cats.join('\n') + (cats.length ? '\n' : '') +
        '    <description><![CDATA[' + desc + ']]></description>\n' +
        '  </item>';
    }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
      '<channel>\n' +
      '  <title>' + escXml(site.title || '') + '</title>\n' +
      '  <link>' + escXml(homeUrl()) + '</link>\n' +
      '  <description>' + escXml(site.subtitle || '') + '</description>\n' +
      '  <atom:link href="' + escXml(absUrl('content/rss.xml')) + '" rel="self" type="application/rss+xml"/>\n' +
      '  <lastBuildDate>' + new Date().toUTCString() + '</lastBuildDate>\n' +
      items + '\n' +
      '</channel>\n</rss>\n';
  }

  function buildSitemap(list) {
    var published = (list || state.index.posts || []).filter(isPublicPost);
    var urls = published.map(function (p) {
      var lastmod = (p.updated || p.date || '').slice(0, 10);
      return '  <url>\n' +
        '    <loc>' + escXml(absUrl('post.html?p=' + encodeURIComponent(p.path))) + '</loc>\n' +
        (lastmod ? '    <lastmod>' + escXml(lastmod) + '</lastmod>\n' : '') +
        '  </url>';
    }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      '  <url>\n    <loc>' + escXml(homeUrl()) + '</loc>\n  </url>\n' +
      '  <url>\n    <loc>' + escXml(absUrl('index.html?view=archive')) + '</loc>\n  </url>\n' +
      '  <url>\n    <loc>' + escXml(absUrl('index.html?view=tags')) + '</loc>\n  </url>\n' +
      (urls ? urls + '\n' : '') +
      '</urlset>\n';
  }

  function buildRobots() {
    return 'User-agent: *\n' +
      'Allow: /\n\n' +
      'Sitemap: ' + absUrl('content/sitemap.xml') + '\n';
  }

  function errMsg(err) {
    if (!err) return '未知错误';
    if (err.status === 401) return 'Token 无效或已被撤销';
    if (err.status === 403) return '没有权限（403）。请确认 Token 已授权本仓库的 Contents: Read and write，并开启了写权限';
    if (err.status === 404) return '资源不存在（404）。请确认仓库名与所有者正确';
    if (err.status === 422) return 'GitHub 拒绝了这次提交（422）。请检查文件路径与内容是否合法';
    if (err.status === 429) return 'GitHub API 请求过频（429），请稍等一分钟再试';
    return (err.message || String(err)) + (err.status ? '（HTTP ' + err.status + '）' : '');
  }

  function fmtLocalInput(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- 连接流程 ---------- */
  function showConnect() {
    els.connectView.hidden = false;
    els.workspace.hidden = true;
    els.connectError.hidden = true;
    els.connectMeta.hidden = true;
    els.connectForm.reset();
    els.unlockForm.reset();
    els.connectForm.hidden = false;
    els.unlockForm.hidden = true;
    els.connectTip.hidden = false;
    els.unlockTip.hidden = true;
    els.modeToggle.hidden = true;
  }

  function showUnlockMode() {
    els.connectForm.hidden = true;
    els.unlockForm.hidden = false;
    els.connectTip.hidden = true;
    els.unlockTip.hidden = false;
    els.connectError.hidden = true;
    els.modeToggle.textContent = '改用 Token 手动登录';
    els.modeToggle.hidden = false;
    setTimeout(function () { els.unlockPass.focus(); }, 50);
  }

  function showManualMode() {
    els.connectForm.hidden = false;
    els.unlockForm.hidden = true;
    els.connectTip.hidden = false;
    els.unlockTip.hidden = true;
    els.connectError.hidden = true;
    els.modeToggle.textContent = '使用已保存的 Token 解锁';
    els.modeToggle.hidden = false;
  }

  function parseRepoAddress(addr) {
    var s = String(addr || '').trim().replace(/\/+$/, '');
    if (!s) return null;
    if (s.indexOf('://') !== -1) {
      s = s.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/]+)\//, '');
      if (s.indexOf('://') !== -1) return null;
    } else if (s.indexOf('@') !== -1 && s.indexOf(':') !== -1) {
      s = s.slice(s.lastIndexOf(':') + 1);
    }
    var parts = s.split('/').filter(function (x) { return x.length; });
    if (parts.length < 2) return null;
    var owner = parts[0];
    var repo = parts[1].replace(/\.git$/, '');
    var branch = null;
    if (parts.length >= 4 && parts[2] === 'tree' && parts[3]) branch = parts[3];
    if (!owner || !repo || owner === 'github.com' || owner === 'www.github.com') return null;
    return { owner: owner, repo: repo, branch: branch };
  }

  function connect(token, repoAddr) {
    setBusy(true);
    els.connectError.hidden = true;
    state.token = token;
    gh.config({ token: token });
    var parsed = parseRepoAddress(repoAddr);
    if (parsed) {
      gh.config({ owner: parsed.owner, repo: parsed.repo });
      if (parsed.branch) gh.config({ branch: parsed.branch });
    }
    gh.getUser().then(function (user) {
      state.user = user;
      els.connectMeta.textContent = '已登录：' + user.login;
      els.connectMeta.hidden = false;
      return gh.getRepo().then(function (repo) {
        if (!parsed || !parsed.branch) gh.config({ branch: repo.default_branch });
        return gh.getBranchRef().then(function (ref) {
          state.emptyRepo = !ref;
          return Promise.all([
            fetchRepoConfig(),
            fetchRepoIndex()
          ]);
        });
      });
    }).then(function () {
      setBusy(false);
      writeSession('adminToken', token);
      writeSession('adminRepo', repoAddr || '');
      storeCredential(token);
      els.connectView.hidden = true;
      els.workspace.hidden = false;
      els.repoBadge.hidden = false;
      els.repoBadge.textContent = state.cfg.github.owner + '/' + state.cfg.github.repo + ' @' + state.cfg.github.branch;
      if (state.emptyRepo) {
        state.view = 'settings';
        toast('检测到空仓库，请先一键初始化再发布内容', 'ok');
      }
      updateRepoWarn();
      render();
      /* 已持有解锁密码时顺手派生内容密钥，解锁私密文章元数据 */
      initPrivate().then(function (changed) { if (changed) render(); });
    }).catch(function (err) {
      setBusy(false);
      gh.config({ token: null });
      state.token = null;
      els.connectError.textContent = errMsg(err);
      els.connectError.hidden = false;
    });
  }

  function readSession(key) {
    try { return sessionStorage.getItem(key) || ''; } catch (e) { return ''; }
  }
  function writeSession(key, val) {
    try { sessionStorage.setItem(key, val); } catch (e) {}
  }
  function clearSession() {
    try { sessionStorage.removeItem('adminToken'); sessionStorage.removeItem('adminRepo'); } catch (e) {}
  }

  /* ---------- 私密文章（内容密钥 = 后台解锁密码派生） ----------
     密码只存在内存与 sessionStorage；内容密钥为不可导出的 CryptoKey。
     密钥文件 content/private-key.json 只含 salt 与 verifier。 */
  var PRIVATE_KEY_FILE = 'content/private-key.json';
  var PRIVATE_PASS_KEY = 'rln-private';

  function setPrivatePass(pass) {
    state.privatePass = pass || '';
    writeSession(PRIVATE_PASS_KEY, pass || '');
  }

  function privateCryptoReady() {
    return !!(window.rlnCrypto && window.rlnCrypto.isSupported());
  }

  function loadPrivateKeyFile() {
    if (state.privateKeyLoaded) return Promise.resolve(state.privateKeyFile);
    return fetch('../content/private-key.json').then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).catch(function () {
      var snap = gh.snapshot();
      if (!snap.owner || !snap.repo) return null;
      return gh.getContentPublic(snap.owner, snap.repo, PRIVATE_KEY_FILE).then(function (text) {
        return text ? JSON.parse(text) : null;
      }).catch(function () { return null; });
    }).then(function (file) {
      state.privateKeyLoaded = true;
      state.privateKeyFile = file || null;
      return state.privateKeyFile;
    });
  }

  /* 私密文章的内容密钥完全复用「后台解锁密码」：
     - 用密码解锁后台时，登录过程就已拿到密码，这里静默派生，绝不再弹框；
     - 首次发布私密文章时用同一密码自动创建 private-key.json（随那次提交一起写入）；
     - 用 Token 直接登录（没有密码）时无法派生，给出明确指引而不是要求再设一个密码。 */
  function privatePass() {
    return state.privatePass || readSession(PRIVATE_PASS_KEY);
  }

  function ensurePrivateKey(createIfMissing) {
    if (state.privateKey) return Promise.resolve(state.privateKey);
    if (!privateCryptoReady()) return Promise.reject(new Error('当前环境不支持加密（需 HTTPS）'));
    var pass = privatePass();
    if (!pass) {
      return Promise.reject(new Error('私密文章沿用后台解锁密码：请改用「密码解锁」登录后再操作'));
    }
    return loadPrivateKeyFile().then(function (file) {
      if (file) {
        return window.rlnCrypto.unlockKey(file, pass).then(function (key) {
          state.privateKeyFile = file;
          state.privateKeyLoaded = true;
          state.privateKey = key;
          return key;
        });
      }
      if (!createIfMissing) return Promise.reject(new Error('尚未创建私密文章密钥（发布第一篇私密文章时会自动创建）'));
      return window.rlnCrypto.createKeyFile(pass).then(function (res) {
        state.privateKeyFile = res.file;
        state.privateKeyLoaded = true;
        state.privateKeyDirty = true;
        state.privateKey = res.key;
        return res.key;
      });
    });
  }

  function decryptPrivateDoc(text) {
    var parsed = md.parseFrontmatter(text);
    var payload = window.rlnCrypto ? window.rlnCrypto.unfence(parsed.body) : null;
    if (!payload) return Promise.reject(new Error('私密文件已损坏'));
    return window.rlnCrypto.decryptJson(payload, state.privateKey).then(function (data) {
      return { parsed: parsed, data: data };
    });
  }

  /* 批量解密私密条目元数据（只存内存，用于列表/详情展示） */
  function loadPrivateMeta() {
    if (!state.privateKey) return Promise.resolve(false);
    var todo = state.index.posts.filter(function (p) { return p.private && !state.privateMeta[p.path]; });
    if (!todo.length) return Promise.resolve(false);
    return Promise.all(todo.map(function (p) {
      return gh.getContent(p.path).then(function (text) {
        return decryptPrivateDoc(text).then(function (res) {
          state.privateMeta[p.path] = res.data;
        });
      }).catch(function () {});
    })).then(function () { return true; });
  }

  /* 展示用元数据：私密条目在解锁前只有占位 */
  function postMeta(p) {
    if (!p.private) return p;
    var m = state.privateMeta[p.path];
    if (!m) return { path: p.path, private: true, title: '私密文章', date: '', tags: [] };
    return Object.assign({}, p, m, { private: true, content: m.body });
  }

  function initPrivate() {
    var pass = state.privatePass || readSession(PRIVATE_PASS_KEY);
    if (!pass || !privateCryptoReady()) return Promise.resolve(false);
    return loadPrivateKeyFile().then(function (file) {
      if (!file) return false;
      return window.rlnCrypto.unlockKey(file, pass).then(function (key) {
        state.privateKey = key;
        return loadPrivateMeta();
      }).catch(function () {
        setPrivatePass('');
        return false;
      });
    }).catch(function () { return false; });
  }

  function storeCredential(token) {
    // 已放弃把此作为触发「保存密码」的主方案（见 docs/experiment-login-save-password.md）：
    // PasswordCredential 为实验特性且正被 Web 标准移除，现代 Chrome 不再可靠触发。
    // 仅作老浏览器最佳努力，静默失败；主方案是引导用户手动在密码管理器添加。
    if (!state.user || !window.PasswordCredential) return;
    if (!navigator.credentials || !navigator.credentials.store) return;
    try {
      var cred = new PasswordCredential({ id: state.user.login, password: token });
      navigator.credentials.store(cred).catch(function () {});
    } catch (e) { /* 浏览器不支持或策略拒绝时静默忽略 */ }
  }

  function fetchRepoConfig() {
    return gh.getContent('content/config.json').then(function (text) {
      try {
        state.cfg = Object.assign(DEFAULT_CONFIG(), JSON.parse(text));
        if (!state.cfg.categories) state.cfg.categories = {};
        if (!state.cfg.site) state.cfg.site = {};
        var snap = gh.snapshot();
        state.cfg.github = Object.assign(state.cfg.github, {
          owner: snap.owner,
          repo: snap.repo,
          branch: snap.branch
        });
        gh.config({ branch: state.cfg.github.branch });
      } catch (e) {
        state.cfg = DEFAULT_CONFIG();
      }
    }).catch(function (err) {
      if (err.status === 404) {
        state.cfg = DEFAULT_CONFIG();
      } else {
        throw err;
      }
    });
  }

  function fetchRepoIndex() {
    return gh.getContent('content/index.json').then(function (text) {
      try {
        state.index = JSON.parse(text);
        if (!Array.isArray(state.index.posts)) state.index.posts = [];
      } catch (e) {
        state.index = { posts: [] };
      }
    }).catch(function (err) {
      if (err.status === 404) {
        state.index = { posts: [] };
      } else {
        throw err;
      }
    });
  }

  function disconnect() {
    state.token = null;
    state.user = null;
    state.cfg = null;
    state.index = { posts: [] };
    state.privateKey = null;
    state.privateMeta = {};
    state.privateKeyFile = null;
    state.privateKeyLoaded = false;
    state.privateKeyDirty = false;
    setPrivatePass('');
    gh.config({ token: null });
    clearSession();
    showConnect();
  }

  els.connectForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var token = els.connectForm.elements.adminToken.value.trim();
    if (!token) return;
    var addr = els.connectForm.elements.adminRepo.value.trim();
    var parsed = addr ? parseRepoAddress(addr) : null;
    // 预填隐藏的用户名字段（密码管理器把 Token 存到该用户名下，保存提示才会弹出）
    var userEl = els.connectForm.elements.adminUser;
    if (userEl) userEl.value = (parsed && parsed.owner) || 'github';
    connect(token, addr);
  });

  els.unlockForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var pass = els.unlockPass.value;
    if (!pass) return;
    if (!state.encryptedToken) { toast('未找到已保存的加密 Token', 'error'); return; }
    if (!encSupported()) { toast('当前环境不支持解密（需 HTTPS）', 'error'); return; }
    setBusy(true);
    decryptToken(state.encryptedToken, pass).then(function (token) {
      setBusy(false);
      /* 复用同一个密码作为私密文章的内容密钥口令 */
      setPrivatePass(pass);
      // 用解出的 Token 连接 sourceRepo（若用户填过仓库则优先用）
      var addr = els.connectForm.elements.adminRepo.value.trim();
      connect(token, addr);
    }).catch(function () {
      setBusy(false);
      toast('密码错误或数据损坏，解锁失败', 'error');
    });
  });

  els.modeToggle.addEventListener('click', function (e) {
    e.preventDefault();
    if (!els.unlockForm.hidden) showManualMode();
    else showUnlockMode();
  });

  var repoHint = document.getElementById('connectRepoHint');
  var repoHintTimer = null;
  els.connectForm.elements.adminRepo.addEventListener('input', function () {
    clearTimeout(repoHintTimer);
    repoHintTimer = setTimeout(function () {
      var addr = els.connectForm.elements.adminRepo.value.trim();
      var parsed = addr ? parseRepoAddress(addr) : null;
      if (addr && parsed) {
        repoHint.textContent = '已识别：' + parsed.owner + ' / ' + parsed.repo +
          (parsed.branch ? '  @' + parsed.branch : '');
        repoHint.hidden = false;
      } else if (addr) {
        repoHint.textContent = '无法识别为 GitHub 仓库地址';
        repoHint.hidden = false;
      } else {
        repoHint.hidden = true;
      }
    }, 200);
  });
  els.disconnectBtn.addEventListener('click', disconnect);

  Array.prototype.forEach.call(document.querySelectorAll('.side-nav button'), function (btn) {
    btn.addEventListener('click', function () {
      if (state.view === 'editor' && editor && editor.dirty) {
        if (!confirm('有未保存的修改，确定离开吗？')) return;
      }
      var view = btn.getAttribute('data-view');
      if (view === 'home') {
        // 「主页」Tab：回到站点前台
        window.location.href = '../';
        return;
      }
      state.view = view;
      editor = null;
      render();
    });
  });

  /* ---------- 底部筛选 Sheet ---------- */
  var sheetDoneCb = null;
  function openSheet(title, bodyEl, onDone) {
    if (!els.sheetRoot) return;
    sheetDoneCb = onDone || null;
    els.sheetTitle.textContent = title;
    els.sheetBody.textContent = '';
    els.sheetBody.appendChild(bodyEl);
    els.sheetRoot.hidden = false;
    requestAnimationFrame(function () { els.sheetRoot.classList.add('open'); });
  }
  function closeSheet() {
    if (!els.sheetRoot) return;
    els.sheetRoot.classList.remove('open');
    els.sheetRoot.hidden = true;
    sheetDoneCb = null;
  }
  els.sheetDone.addEventListener('click', function () {
    var cb = sheetDoneCb;
    closeSheet();
    if (cb) cb();
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-sheet-close]'), function (m) {
    m.addEventListener('click', closeSheet);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !els.sheetRoot.hidden) closeSheet();
  });

  window.addEventListener('beforeunload', function (e) {
    if (state.view === 'editor' && editor && editor.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  /* ---------- 渲染分发 ---------- */
  var lastRenderedView = null;
  function render() {
    var viewChanged = lastRenderedView !== state.view;
    Array.prototype.forEach.call(document.querySelectorAll('.side-nav button'), function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === state.view);
    });
    els.mainContent.textContent = '';
    if (state.view === 'posts') renderPosts();
    else if (state.view === 'editor') renderEditor();
    else if (state.view === 'categories') renderCategories();
    else if (state.view === 'settings') renderSettings();
    else if (state.view === 'token') renderTokenPage();
    else if (state.view === 'post-detail') renderPostDetail();
    else if (state.view === 'post-read') renderPostRead();
    else if (state.view === 'cat-detail') renderCategoryDetail();
    updateRepoWarn();
    // 切换视图后回到顶部：否则从长页面底部（如设置页）进入子页时，
    // 短页面顶部留白、画面"空白"，必须滚动才出现（iOS Safari 保留滚动位置所致）。
    if (viewChanged) {
      lastRenderedView = state.view;
      window.scrollTo(0, 0);
      if (window.requestAnimationFrame) requestAnimationFrame(function () { window.scrollTo(0, 0); });
    }
  }

  function sortedPosts() {
    return state.index.posts.slice().map(postMeta).sort(function (a, b) {
      return (b.date || '').localeCompare(a.date || '');
    });
  }

  function wordCount(text) {
    var cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
    var latin = (text.replace(/[\u4e00-\u9fff]/g, ' ').trim().match(/\S+/g) || []).length;
    return cjk + latin;
  }

  /* ---------- 文章列表 ---------- */
  var listFilter = { cat: '', q: '', status: 'all' };
  var filterInputEl = null;
  var filterComposing = false;
  var filterSettleTimer = null;
  var debouncedFilter = debounce(function () {
    if (filterComposing) return;
    listFilter.q = filterInputEl ? filterInputEl.value : '';
    renderPosts();
  }, 300);
  function filterImeSettle() {
    filterComposing = false;
    if (filterInputEl && filterInputEl.value !== listFilter.q) {
      listFilter.q = filterInputEl.value;
      renderPosts();
    }
  }
  function onFilterImeKeydown() {
    filterComposing = true;
    if (filterSettleTimer) clearTimeout(filterSettleTimer);
    filterSettleTimer = setTimeout(filterImeSettle, 400);
  }
  function filterInputElement() {
    if (filterInputEl) return filterInputEl;
    filterInputEl = el('input', {
      type: 'search', placeholder: '搜索标题…', value: listFilter.q, 'aria-label': '搜索文章'
    });
    filterInputEl.addEventListener('compositionstart', function () {
      filterComposing = true;
      if (filterSettleTimer) clearTimeout(filterSettleTimer);
    });
    filterInputEl.addEventListener('compositionend', function () {
      filterComposing = false;
      if (filterSettleTimer) clearTimeout(filterSettleTimer);
      debouncedFilter();
    });
    filterInputEl.addEventListener('input', function (e) {
      if (filterComposing || e.isComposing) return;
      debouncedFilter();
    });
    filterInputEl.addEventListener('keydown', function (e) {
      if (e.keyCode === 229 || e.key === 'Process') { onFilterImeKeydown(); return; }
      if (filterComposing || e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        debouncedFilter.cancel();
        filterInputEl.value = '';
        listFilter.q = '';
        renderPosts();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        debouncedFilter.cancel();
        listFilter.q = filterInputEl.value;
        renderPosts();
      }
    });
    return filterInputEl;
  }

  function renderPosts() {
    els.mainContent.textContent = '';
    var posts = sortedPosts().filter(function (p) {
      if (listFilter.cat && p.category !== listFilter.cat) return false;
      if (listFilter.status === 'pub' && (p.draft || p.private)) return false;
      if (listFilter.status === 'draft' && !p.draft) return false;
      if (listFilter.status === 'private' && !p.private) return false;
      if (listFilter.status === 'pin' && !p.pinned) return false;
      if (listFilter.q) {
        var hay = ((p.title || '') + ' ' + (p.tags || []).join(' ') + ' ' + (p.category || '')).toLowerCase();
        if (hay.indexOf(listFilter.q.toLowerCase()) === -1) return false;
      }
      return true;
    });

    var cats = Object.keys(state.cfg.categories);

    if (filterInputEl && document.activeElement !== filterInputEl && filterInputEl.value !== listFilter.q) filterInputEl.value = listFilter.q;

    var notices = [];
    if (state.emptyRepo) {
      notices.push(el('div', { class: 'notice notice-error' }, [
        el('strong', { text: '这是一个空仓库。' }),
        el('span', { text: ' 发布文章前需要先初始化（把本站程序文件提交进来）。' }),
        el('button', { class: 'btn-primary', style: 'margin-left:8px', text: '去初始化 →', onClick: function () { state.view = 'settings'; render(); } })
      ]));
    }
    if (state.integrity && state.integrity.length) {
      notices.push(el('div', { class: 'notice notice-error' }, [
        el('strong', { text: '以下索引中的文件缺失：' }),
        state.integrity.map(function (p) { return el('div', { class: 'integrity-item', text: p }); })
      ]));
    }

    if (isDesktop()) els.mainContent.appendChild(renderPostsDesktop(posts, cats, notices));
    else els.mainContent.appendChild(renderPostsMobile(posts, cats, notices));
  }

  function chip(val, label, active) {
    return el('button', {
      class: 'chip' + (active ? ' active' : ''), type: 'button',
      'aria-pressed': active ? 'true' : 'false',
      onClick: function () { if (listFilter.cat === val) return; listFilter.cat = val; renderPosts(); }
    }, [label]);
  }

  /* 全选/取消全选：title 栏按钮控制（移动端），desktop 用 bar 里的复选框 */
  function toggleSelectAll(posts) {
    var allChecked = posts.length > 0 && posts.every(function (p) { return state.listSel[p.path]; });
    state.listSel = {};
    if (!allChecked) posts.forEach(function (p) { state.listSel[p.path] = true; });
    renderPosts();
  }

  function bulkBar(posts, cats, showAll) {
    var selKeys = Object.keys(state.listSel);
    var selCount = selKeys.length;

    /* 桌面端：全选 + 内联按钮 */
    if (showAll) {
      var children = [];
      var allChecked = posts.length > 0 && posts.every(function (p) { return state.listSel[p.path]; });
      children.push(el('label', { class: 'bulk-all', 'aria-label': '全选当前列表' }, [
        el('input', {
          type: 'checkbox',
          checked: allChecked ? '' : null,
          onChange: function (e) {
            state.listSel = {};
            if (e.target.checked) posts.forEach(function (p) { state.listSel[p.path] = true; });
            renderPosts();
          }
        }),
        el('span', { text: '全选' })
      ]));
      if (!selCount) return el('div', { class: 'bulk-bar' }, children);
      children.push(el('span', { class: 'bulk-count', text: '已选 ' + selCount + ' 篇' }));
      var bar = el('div', { class: 'bulk-bar' }, children);
      bar.appendChild(el('div', { class: 'bulk-actions' }, [
        el('button', { text: '批量发布', onClick: function () { bulkAction(selKeys, 'publish'); } }),
        el('button', { text: '批量存草稿', onClick: function () { bulkAction(selKeys, 'draft'); } }),
        el('label', { text: '移动到分类', style: 'display:inline-flex;align-items:center;gap:4px' }, [
          el('select', {
            id: 'bulkMoveCat', 'aria-label': '选择目标分类',
            onChange: function () { bar.dataset.movedone = '1'; }
          }, cats.map(function (c) {
            return el('option', { value: c, text: state.cfg.categories[c].label || c });
          }))
        ]),
        el('button', { text: '移动', onClick: function () {
          var sel = document.getElementById('bulkMoveCat');
          if (!sel || !sel.value) { toast('请先选择目标分类', 'error'); return; }
          bulkMoveCategory(selKeys, sel.value);
        } }),
        el('button', { class: 'btn-danger', text: '批量删除', onClick: function () { bulkAction(selKeys, 'delete'); } }),
        el('span', { class: 'spacer' }),
        el('button', { text: '取消选择', onClick: function () { state.listSel = {}; renderPosts(); } })
      ]));
      return bar;
    }

    /* 移动端：紧凑条 + 「批量操作 ▾」下拉菜单 */
    if (!selCount) return null;
    var bar2 = el('div', { class: 'bulk-bar' }, [
      el('span', { class: 'bulk-count', text: '已选 ' + selCount + ' 篇' })
    ]);
    var catSel = el('select', { 'aria-label': '选择目标分类', class: 'bulk-cat' }, cats.map(function (c) {
      return el('option', { value: c, text: state.cfg.categories[c].label || c });
    }));
    var menu = el('div', { class: 'menu-dropdown bulk-menu', hidden: '', role: 'menu' }, [
      el('button', { class: 'menu-action', role: 'menuitem', text: '批量发布', onClick: function () { closeAllMenus(); bulkAction(selKeys, 'publish'); } }),
      el('button', { class: 'menu-action', role: 'menuitem', text: '批量存草稿', onClick: function () { closeAllMenus(); bulkAction(selKeys, 'draft'); } }),
      el('div', { class: 'menu-sep' }),
      el('label', { class: 'bulk-move-row' }, [el('span', { text: '移动到分类' }), catSel]),
      el('button', { class: 'menu-action', role: 'menuitem', text: '移动', onClick: function () { var v = catSel.value; closeAllMenus(); if (!v) { toast('请先选择目标分类', 'error'); return; } bulkMoveCategory(selKeys, v); } }),
      el('div', { class: 'menu-sep' }),
      el('button', { class: 'menu-action menu-danger', role: 'menuitem', text: '批量删除', onClick: function () { closeAllMenus(); bulkAction(selKeys, 'delete'); } }),
      el('button', { class: 'menu-action', role: 'menuitem', text: '取消选择', onClick: function () { closeAllMenus(); state.listSel = {}; renderPosts(); } })
    ]);
    menu.addEventListener('click', function (e) { e.stopPropagation(); });
    var moreBtn = el('button', {
      type: 'button', class: 'bulk-more', text: '批量操作 ▾', 'aria-haspopup': 'menu',
      onClick: function (e) {
        e.stopPropagation();
        var open = menu.hidden;
        closeAllMenus();
        if (open) { menu.hidden = false; moreBtn.classList.add('open'); positionMenuDropdown(menu, moreBtn); }
      }
    });
    bar2.appendChild(moreBtn);
    bar2.appendChild(menu);
    return bar2;
  }

  function openFilterSheet() {
    var statuses = [['all', '全部状态'], ['pub', '已发布'], ['draft', '草稿'], ['private', '私密'], ['pin', '置顶']];
    var seg = el('div', { class: 'sheet-segment' }, statuses.map(function (s) {
      return el('button', {
        class: 'seg-btn' + (listFilter.status === s[0] ? ' active' : ''), type: 'button',
        'data-s': s[0],
        'aria-pressed': listFilter.status === s[0] ? 'true' : 'false',
        onClick: function (e) {
          listFilter.status = s[0];
          Array.prototype.forEach.call(seg.querySelectorAll('.seg-btn'), function (b) {
            var on = b.getAttribute('data-s') === s[0];
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
        }
      }, [s[1]]);
    }));
    var tools = el('div', { class: 'sheet-actions' }, [
      el('button', { class: 'btn', text: '完整性检查', onClick: function () { closeSheet(); setTimeout(checkIntegrity, 0); } }),
      el('button', { class: 'btn-ghost', text: '重置筛选', onClick: function () {
        listFilter.cat = '';
        listFilter.status = 'all';
        listFilter.q = '';
        if (filterInputEl) filterInputEl.value = '';
      } })
    ]);
    openSheet('筛选', el('div', {}, [
      el('div', { class: 'sheet-section' }, [el('div', { class: 'sheet-label', text: '状态' }), seg]),
      el('div', { class: 'sheet-section' }, [el('div', { class: 'sheet-label', text: '工具' }), tools])
    ]), function () { renderPosts(); });
  }

  /* 移动端：iOS 列表式文章页（大标题 + 搜索栏 + 分类标签 + 列表） */
  function renderPostsMobile(posts, cats, notices) {
    var allChecked = posts.length > 0 && posts.every(function (p) { return state.listSel[p.path]; });
    var head = el('div', { class: 'ios-titlebar' }, [
      el('h1', { class: 'ios-title' }, ['文章',
        posts.length ? el('span', { class: 'ios-title-count', text: '共 ' + posts.length + ' 篇' }) : null]),
      el('div', { class: 'ios-title-actions' }, [
        el('button', {
          class: 'ios-icon-btn' + (allChecked ? ' ios-icon-btn-on' : ''), type: 'button',
          'aria-label': allChecked ? '取消全选' : '全选当前列表', title: allChecked ? '取消全选' : '全选/反选',
          onClick: function () { toggleSelectAll(posts); }
        }, [icon('checklist')]),
        el('button', { class: 'ios-icon-btn', type: 'button', 'aria-label': '筛选', title: '筛选', onClick: openFilterSheet }, [icon('sliders')]),
        el('button', { class: 'ios-icon-btn ios-icon-btn-primary', type: 'button', 'aria-label': '新建文章', title: '新建文章', onClick: startNewPost }, [icon('plus')])
      ])
    ]);

    var search = el('div', { class: 'search-bar' }, [
      el('span', { class: 'search-bar-icon' }, [icon('search')]),
      filterInputElement()
    ]);
    search.appendChild(el('button', {
      class: 'search-clear', type: 'button', 'aria-label': '清除搜索',
      onClick: function () { if (!filterInputEl) return; filterInputEl.value = ''; listFilter.q = ''; renderPosts(); }
    }, ['✕']));
    var clearBtn = search.querySelector('.search-clear');
    if (clearBtn) clearBtn.hidden = !listFilter.q;

    var chips = el('div', { class: 'filter-chips', 'aria-label': '分类筛选' }, [
      chip('', '全部', listFilter.cat === '')
    ].concat(cats.map(function (c) {
      return chip(c, state.cfg.categories[c].label || c, listFilter.cat === c);
    })));

    var list = el('div', { class: 'post-list' }, []);
    if (!posts.length) {
      list.appendChild(el('div', { class: 'notice notice-info', text: '没有匹配的文章。点击右上角「＋」新建，或调整筛选条件。' }));
    } else {
      posts.forEach(function (p) { list.appendChild(postCell(p)); });
    }

    /* 批量操作条放在列表「外侧」独立区域（列表 .post-list 有 overflow:hidden，
       放内部会被裁切），位于筛选 chips 与列表之间 */
    var bulk = bulkBar(posts, cats, false);

    return el('section', { class: 'ios-page' }, [head, search, chips].concat(notices, bulk ? [bulk] : [], [list]));
  }

  function postCell(p) {
    var catLabel = p.private ? '私密' : ((state.cfg.categories[p.category] || {}).label || p.category);
    var sel = !!state.listSel[p.path];
    var meta = p.private && !state.privateMeta[p.path]
      ? ['已加密 · 需解锁查看']
      : [catLabel, md.formatDate(p.date)];
    if (typeof p.content === 'string' && p.content.trim()) meta.push(wordCount(p.content) + ' 字');
    return el('div', { class: 'post-cell' + (sel ? ' sel' : '') }, [
      el('label', { class: 'cell-check', 'aria-label': '选择《' + p.title + '》' }, [
        el('input', {
          type: 'checkbox',
          checked: sel ? '' : null,
          onChange: function (e) {
            if (e.target.checked) state.listSel[p.path] = true;
            else delete state.listSel[p.path];
            renderPosts();
          }
        })
      ]),
      el('div', {
        class: 'cell-main', role: 'button', tabindex: '0', 'aria-label': '查看《' + p.title + '》详情',
        onClick: function () { openPostDetail(p); },
        onKeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPostDetail(p); } }
      }, [
        el('div', { class: 'cell-title' }, [
          p.title,
          p.pinned ? el('span', { class: 'pin-badge', text: '置顶' }) : null,
          p.draft ? el('span', { class: 'draft-badge', text: '草稿' }) : null,
          p.private ? el('span', { class: 'draft-badge private-badge', text: '私密' }) : null
        ]),
        el('div', { class: 'cell-sub', text: meta.join(' · ') })
      ]),
      el('span', { class: 'cell-chevron', 'aria-hidden': 'true' }, [icon('chevron')])
    ]);
  }

  /* 文章详情页：iOS 列表行点击后进入，集中提供查看/编辑/删除 */
  function openPostDetail(p) {
    state.detailPost = p;
    state.view = 'post-detail';
    render();
  }

  function renderPostDetail() {
    var p = state.detailPost;
    if (!p) { state.view = 'posts'; render(); return; }
    var catLabel = p.private ? '—（私密文章不使用分类）' : ((state.cfg.categories[p.category] || {}).label || p.category);
    var isDraft = !!p.draft;
    var isPrivate = !!p.private;
    var previewUrl = publicUrl('post.html?p=' + encodeURIComponent(p.path));
    var wordCountStr = (typeof p.content === 'string' && p.content.trim()) ? wordCount(p.content) + ' 字' : '—';

    var meta = [
      iosCell('分类', el('span', { class: 'ios-value', text: catLabel })),
      iosCell('状态', el('span', { class: 'ios-value ' + (isDraft ? 'status-draft' : (isPrivate ? 'status-private' : 'status-pub')), text: isDraft ? '草稿（仅自己可见）' : (isPrivate ? '私密（整篇加密）' : '已发布') })),
      iosCell('日期', el('span', { class: 'ios-value', text: md.formatDate(p.date) + (p.updated ? ' · 更新 ' + md.formatDate(p.updated) : '') })),
      iosCell('字数', el('span', { class: 'ios-value', text: wordCountStr })),
      iosCell('标签', el('span', { class: 'ios-value', text: (p.tags || []).join('、') || '（无）' })),
      iosCell('文件', el('span', { class: 'ios-value', text: p.path }))
    ];

    els.mainContent.appendChild(el('section', { class: 'ios-page settings-page' }, [
      el('div', { class: 'token-nav' }, [
        el('button', {
          class: 'ios-back', type: 'button', 'aria-label': '返回文章列表', title: '返回文章列表',
          onClick: function () { state.view = 'posts'; render(); }
        }, [icon('back'), el('span', { text: '文章' })])
      ]),
      el('h1', { class: 'token-title', text: p.title }),
      el('div', { class: 'ios-stack' }, [iosGroup('文章信息', meta)]),
      el('div', { class: 'detail-actions' }, [
        isDraft
          ? el('div', { class: 'detail-draft-hint', text: '草稿仅自己可见，无法预览' })
          : (isPrivate
            ? el('button', { class: 'btn-ghost', text: '阅读全文', onClick: function () { state.view = 'post-read'; render(); } })
            : el('a', { class: 'btn-ghost', href: previewUrl, target: '_blank', rel: 'noopener', text: '查看页面 ↗' })),
        el('button', { class: 'btn-primary', text: '进入编辑', onClick: function () { startEditPost(p); } }),
        el('button', { class: 'btn-danger', text: '删除文章', onClick: function () {
          deletePost(p);
        } })
      ])
    ]));
  }

  /* 私密文章在后台直接阅读：内容已解密在内存里，不跳前台、不再要密码 */
  function renderPostRead() {
    var p = postMeta(state.detailPost || {});
    var data = state.privateMeta[p.path] || {};
    var body = data.body || p.content || '';
    els.mainContent.appendChild(el('section', { class: 'ios-page settings-page' }, [
      el('div', { class: 'token-nav' }, [
        el('button', {
          class: 'ios-back', type: 'button', 'aria-label': '返回文章详情', title: '返回文章详情',
          onClick: function () { state.view = 'post-detail'; render(); }
        }, [icon('back'), el('span', { text: '文章' })])
      ]),
      el('h1', { class: 'token-title', text: p.title || '私密文章' }),
      el('div', { class: 'ios-stack-desc', text: (p.date ? md.formatDate(p.date) + ' · ' : '') + '私密文章（仅登录后可见）' }),
      el('div', { class: 'preview-pane detail-body', html: md.render(body) })
    ]));
  }

  /* 桌面端：表格 + 工具栏（保持原有功能） */
  function renderPostsDesktop(posts, cats, notices) {
    var toolbar = el('div', { class: 'panel-toolbar' }, [
      el('button', { class: 'btn-primary', text: '＋ 新建文章', onClick: startNewPost }),
      el('select', {
        'aria-label': '按分类过滤',
        onChange: function (e) { listFilter.cat = e.target.value; renderPosts(); }
      }, [
        el('option', { value: '', text: '全部分类' })
      ].concat(cats.map(function (c) {
        return el('option', { value: c, text: state.cfg.categories[c].label, selected: listFilter.cat === c ? '' : null });
      }))),
      el('select', {
        'aria-label': '按状态过滤',
        value: listFilter.status,
        onChange: function (e) { listFilter.status = e.target.value; renderPosts(); }
      }, ['all', 'pub', 'draft', 'private', 'pin'].map(function (s) {
        var label = { all: '全部状态', pub: '已发布', draft: '草稿', private: '私密', pin: '置顶' }[s];
        return el('option', { value: s, text: label, selected: listFilter.status === s ? '' : null });
      })),
      filterInputElement(),
      el('div', { class: 'spacer' }),
      el('button', { text: '完整性检查', onClick: checkIntegrity }),
      el('span', { class: 'repo-badge', style: 'font-size:0.85em', text: '共 ' + posts.length + ' 篇' })
    ]);

    var body;
    if (!posts.length) {
      body = el('div', { class: 'notice notice-info', text: '还没有文章。点击「新建文章」开始记录。' });
    } else {
      var allChecked = posts.length > 0 && posts.every(function (p) { return state.listSel[p.path]; });
      var bar = bulkBar(posts, cats, true);
      var rows = posts.map(function (p) {
        var catLabel = (state.cfg.categories[p.category] || {}).label || p.category;
        return el('tr', {}, [
          el('td', {}, [
            el('input', {
              type: 'checkbox', 'aria-label': '选择《' + p.title + '》',
              checked: state.listSel[p.path] ? '' : null,
              onChange: function (e) {
                if (e.target.checked) state.listSel[p.path] = true;
                else delete state.listSel[p.path];
                renderPosts();
              }
            })
          ]),
          el('td', { class: 'row-title' }, [
            p.title,
            p.pinned ? el('span', { class: 'pin-badge', text: '置顶' }) : null,
            p.draft ? el('span', { class: 'draft-badge', text: '草稿' }) : null
          ]),
          el('td', { text: catLabel }),
          el('td', {}, [
            el('span', { text: md.formatDate(p.date) }),
            p.updated && !p.draft ? el('span', { class: 'status-pub', text: ' · 已更新' }) : null
          ]),
          el('td', { text: (typeof p.content === 'string' && p.content.trim()) ? wordCount(p.content) + ' 字' : '' }),
          el('td', {}, [
            el('span', { class: p.draft ? 'status-draft' : 'status-pub', text: p.draft ? '草稿' : '已发布' })
          ]),
          el('td', { class: 'row-actions' }, [
            el('button', { text: '编辑', onClick: function () { startEditPost(p); } }),
            p.draft ? null : el('button', { text: '查看', onClick: function () { if (!assertRepoTargets()) return; window.open(publicUrl('post.html?p=' + encodeURIComponent(p.path)), '_blank'); } }),
            el('button', { class: 'btn-danger', text: '删除', onClick: function () { deletePost(p); } })
          ])
        ]);
      });
      body = el('div', {}, [
        bar,
        el('div', { class: 'table-scroll' }, [
          el('table', { class: 'posts-table' }, [
            el('thead', {}, [el('tr', {}, [
              el('th', {}, [
                el('input', {
                  type: 'checkbox', 'aria-label': '全选当前列表',
                  checked: allChecked ? '' : null,
                  onChange: function (e) {
                    state.listSel = {};
                    if (e.target.checked) {
                      posts.forEach(function (p) { state.listSel[p.path] = true; });
                    }
                    renderPosts();
                  }
                })
              ]),
              el('th', { text: '标题' }), el('th', { text: '分类' }),
              el('th', { text: '日期' }), el('th', { text: '字数' }), el('th', { text: '状态' }), el('th', {})
            ])]),
            el('tbody', {}, rows)
          ])
        ])
      ]);
    }

    var root = el('div', {}, notices.slice());
    root.appendChild(el('section', { class: 'panel' }, [
      el('h2', { class: 'panel-title', text: '文章管理' }),
      toolbar, body
    ]));
    return root;
  }

  function checkIntegrity() {
    if (!state.index.posts.length) { toast('暂无文章，无需检查', 'ok'); return; }
    setBusy(true);
    toast('正在检查文件一致性…', 'ok');
    Promise.all(state.index.posts.map(function (p) {
      return gh.getContent(p.path).then(function (text) {
        // 顺带补全正文，供列表字数统计使用（草稿/旧索引缺少 content 时也能显示）
        // 私密条目不能把密文当正文：解锁后的元数据由 state.privateMeta 提供
        if (p.private) return null;
        var parsed = md.parseFrontmatter(text);
        p.content = parsed.body;
        return null;
      }).catch(function () { return p.path; });
    })).then(function (missing) {
      setBusy(false);
      missing = missing.filter(Boolean);
      state.integrity = missing;
      if (!missing.length) {
        toast('全部 ' + state.index.posts.length + ' 篇索引文件完整 ✓', 'ok');
      } else {
        toast('发现 ' + missing.length + ' 个缺失文件', 'error');
      }
      renderPosts();
    });
  }

  function startNewPost() {
    state.editing = {
      mode: 'new', path: null,
      title: '', category: Object.keys(state.cfg.categories)[0] || '',
      date: md.isoNow(), tags: [], draft: false, pinned: false, cover: '', body: '',
      private: false
    };
    state.view = 'editor';
    render();
  }

  function openEditor(p, parsed, data, isPrivate) {
    state.editing = {
      mode: 'edit', path: p.path,
      title: isPrivate ? (data.title || p.title || '') : (parsed.meta.title || p.title),
      category: p.category || Object.keys(state.cfg.categories)[0] || '',
      date: isPrivate ? (data.date || p.date) : (parsed.meta.date || p.date),
      tags: isPrivate
        ? (data.tags || [])
        : (parsed.meta.tags.length ? parsed.meta.tags : (p.tags || [])),
      draft: parsed.meta.draft !== undefined ? parsed.meta.draft : !!p.draft,
      pinned: isPrivate ? false : (parsed.meta.pinned !== undefined ? parsed.meta.pinned : !!p.pinned),
      cover: isPrivate ? (data.cover || '') : (parsed.meta.cover || p.cover || ''),
      private: isPrivate,
      body: isPrivate ? (data.body || '') : parsed.body
    };
    state.view = 'editor';
    render();
  }

  function startEditPost(p) {
    gh.getContent(p.path).then(function (text) {
      var parsed = md.parseFrontmatter(text);
      var isPrivate = !!(p.private || parsed.meta.private);
      if (!isPrivate) { openEditor(p, parsed, null, false); return; }
      var payload = window.rlnCrypto ? window.rlnCrypto.unfence(parsed.body) : null;
      if (!payload) { toast('私密文件已损坏，无法编辑', 'error'); return; }
      ensurePrivateKey(false)
        .then(function () {
          return window.rlnCrypto.decryptJson(payload, state.privateKey);
        })
        .then(function (data) {
          state.privateMeta[p.path] = data;
          openEditor(p, parsed, data, true);
        })
        .catch(function (err) {
          toast('解锁失败：' + (err && err.message ? err.message : '密码不正确'), 'error');
        });
    }).catch(function (err) {
      toast('读取文章失败：' + errMsg(err), 'error');
    });
  }

  /* ---------- 编辑器 ---------- */
  var editor = null;

  /* 编辑草稿自动保存：写内容中途意外退出/刷新/崩溃时，下次打开可恢复，避免丢稿 */
  var ED_DRAFT_KEY = 'rln-editor-draft';
  var edDraftTimer = null;
  function readEditorDraft() {
    try { var v = localStorage.getItem(ED_DRAFT_KEY); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function clearEditorDraft() {
    try { localStorage.removeItem(ED_DRAFT_KEY); } catch (e) {}
  }
  function editorDraftSnapshot() {
    if (!editor) return null;
    var ed = state.editing;
    return {
      mode: ed.mode,
      path: ed.path || null,
      title: editor.title.value,
      category: editor.category.value,
      date: editor.date.value,
      tags: editor.tags.value,
      body: editor.body.value,
      cover: editor.cover ? editor.cover.value : '',
      draft: !!(editor.draft && editor.draft.checked),
      pinned: !!(editor.pinned && editor.pinned.checked),
      private: !!(editor.private && editor.private.checked),
      savedAt: Date.now()
    };
  }
  function persistEditorDraft() {
    if (!editor || !editor.dirty) return;
    /* 私密文章的正文是明文，绝不允许写入 localStorage */
    if (state.editing && state.editing.private) {
      clearEditorDraft();
      var hint = document.getElementById('edAutoSave');
      if (hint) hint.textContent = '私密文章不自动保存';
      return;
    }
    var snap = editorDraftSnapshot();
    if (!snap) return;
    try { localStorage.setItem(ED_DRAFT_KEY, JSON.stringify(snap)); } catch (e) { return; }
    var st = document.getElementById('edAutoSave');
    if (st) {
      var d = new Date();
      var t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
      st.textContent = '已自动保存 ' + t;
    }
  }
  function scheduleAutoSave() {
    if (!editor) return;
    if (state.editing && state.editing.private) return;
    if (edDraftTimer) clearTimeout(edDraftTimer);
    edDraftTimer = setTimeout(persistEditorDraft, 800);
  }
  function draftMatches(snap) {
    if (!snap) return false;
    var ed = state.editing;
    return snap.mode === ed.mode && (ed.mode === 'new' || snap.path === ed.path);
  }

  function computeSlug(over) {
    var title = over ? over.title : editor.title.value;
    var base = md.slugify(title) || 'post';
    var prefix = (over ? over.date : editor.date.value).slice(0, 10) || md.isoNow().slice(0, 10);
    var slug = prefix + '-' + base;
    var taken = {};
    state.index.posts.forEach(function (p) {
      if (state.editing && state.editing.path === p.path) return;
      taken[p.slug] = true;
    });
    var n = 2;
    while (taken[slug]) { slug = prefix + '-' + base + '-' + n++; }
    return slug;
  }

  function renderEditor() {
    var ed = state.editing;
    editor = { title: null, date: null, tags: null, body: null, draft: null, private: null, category: null, preview: null, slug: null };

    var titleField = el('div', { class: 'field' }, [
      el('label', { for: 'edTitle', text: '标题' }),
      el('input', { id: 'edTitle', type: 'text', value: ed.title, required: true, maxlength: 100, oninput: updateSlug })
    ]);

    var catOptions = Object.keys(state.cfg.categories).map(function (c) {
      return el('option', { value: c, text: state.cfg.categories[c].label, selected: ed.category === c ? '' : null });
    });
    if (!catOptions.length) {
      catOptions.push(el('option', { value: '', text: '（暂无分类，请先到「分类管理」添加）' }));
    }

    var fieldRow = el('div', { class: 'field-row' }, [
      el('div', { class: 'field' }, [
        el('label', { for: 'edCategory', text: '分类' }),
        el('select', { id: 'edCategory', onChange: updateSlug }, catOptions)
      ]),
      el('div', { class: 'field' }, [
        el('label', { for: 'edDate', text: '日期时间' }),
        el('input', { id: 'edDate', type: 'datetime-local', value: fmtLocalInput(ed.date), onChange: updateSlug })
      ])
    ]);

    var slugField = el('div', { class: 'field' }, [
      el('label', { for: 'edSlug', text: '文件名（自动）' }),
      el('input', { id: 'edSlug', type: 'text', readonly: true }),
      el('div', { class: 'hint', text: '由日期与标题自动生成，保存后即为 GitHub 上的文件路径' })
    ]);

    var tagsField = el('div', { class: 'field' }, [
      el('label', { for: 'edTags', text: '标签' }),
      el('input', { id: 'edTags', type: 'text', value: (ed.tags || []).join(', '), placeholder: '用逗号分隔', oninput: markDirty }),
      el('div', { class: 'hint', text: '多个标签用逗号分隔' })
    ]);

    var coverField = el('div', { class: 'field' }, [
      el('label', { for: 'edCover', text: '封面图（可选）' }),
      el('input', { id: 'edCover', type: 'text', value: ed.cover || '', placeholder: '图片 URL 或仓库内路径 content/images/xxx.png', oninput: markDirty }),
      el('div', { class: 'hint', text: '列表卡片与详情页顶部展示；留空则取正文首图' })
    ]);

    var draftField = el('div', { class: 'field' }, [
      el('div', { class: 'ios-check-row' }, [
        el('span', { class: 'cell-label', text: '草稿（仅自己可见，不公开显示）' }),
        iosToggle('edDraft', !!ed.draft, markDirty, '草稿')
      ]),
      el('div', { class: 'ios-check-row' }, [
        el('span', { class: 'cell-label', text: '置顶（列表与归档优先展示）' }),
        iosToggle('edPinned', !!ed.pinned, markDirty, '置顶')
      ]),
      el('div', { class: 'ios-check-row' }, [
        el('span', { class: 'cell-label', text: '私密（整篇加密，用后台解锁密码阅读）' }),
        iosToggle('edPrivate', !!ed.private, markDirty, '私密')
      ]),
      el('div', { class: 'hint', text: '私密文章的标题/标签/日期/正文全部加密，不会出现在公开列表、搜索、归档、标签与 RSS 中。加密密码就是后台解锁密码——你登录时输入过，之后自动解密，不用再输一次。' })
    ]);

    var imageInput = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    imageInput.addEventListener('change', function () {
      if (imageInput.files && imageInput.files[0]) uploadImage(imageInput.files[0]);
      imageInput.value = '';
    });

    var bodyField = el('div', { class: 'field' }, [
      el('label', { for: 'edBody', text: '正文（Markdown，支持 $LaTeX$ 公式）' }),
      buildEditorToolbar(imageInput),
      el('textarea', { id: 'edBody', 'aria-label': '正文', oninput: updatePreview }),
      el('div', { class: 'editor-status' }, [
        el('span', { id: 'edStats', text: '0 字' }),
        el('span', { id: 'edAutoSave', class: 'hint' }),
        el('span', { class: 'hint', text: '快捷键：Ctrl+B 加粗 · Ctrl+I 斜体 · Ctrl+K 链接 · Ctrl+E 代码 · Ctrl+Shift+E 代码块 · Tab 缩进' })
      ])
    ]);

    var preview = el('div', { class: 'preview-pane', 'aria-label': '预览' }, [
      el('p', { class: 'preview-placeholder', text: '预览将在此显示…' })
    ]);

    editor.title = titleField.querySelector('#edTitle');
    editor.category = fieldRow.querySelector('#edCategory');
    editor.date = fieldRow.querySelector('#edDate');
    editor.tags = tagsField.querySelector('#edTags');
    editor.cover = coverField.querySelector('#edCover');
    editor.draft = draftField.querySelector('#edDraft');
    editor.pinned = draftField.querySelector('#edPinned');
    editor.private = draftField.querySelector('#edPrivate');
    if (editor.private) {
      editor.private.addEventListener('change', function () { ed.private = editor.private.checked; });
    }
    editor.body = bodyField.querySelector('#edBody');
    editor.preview = preview;
    editor.slug = slugField.querySelector('#edSlug');

    var footer = el('div', { class: 'editor-footer' }, [
      el('button', { class: 'ef-back', text: '← 返回列表', onClick: function () {
        if (editor.dirty && !confirm('有未保存的修改，确定离开吗？')) return;
        state.view = 'posts';
        editor = null;
        render();
      } }),
      ed.mode === 'edit' ? el('button', { class: 'ef-view', text: '查看页面 ↗', onClick: function () {
        if (!assertRepoTargets()) return;
        window.open(publicUrl('post.html?p=' + encodeURIComponent(ed.path)), '_blank');
      } }) : null,
      ed.mode === 'edit' ? el('button', { class: 'btn-danger ef-del', text: '删除文章', onClick: function () { deletePostByPath(ed.path, ed.title); } }) : null,
      el('button', { class: 'ef-draft', text: '保存草稿', onClick: function () { savePost(true); } }),
      el('button', { class: 'btn-primary ef-pub', text: '发布', onClick: function () { savePost(false); } })
    ]);

    var grid = el('div', { class: 'editor-grid' }, [
      el('div', { class: 'editor-pane' }, [titleField, fieldRow, slugField, tagsField, coverField, draftField, bodyField]),
      el('div', { class: 'preview-wrap' }, [el('label', { text: '预览' }), preview])
    ]);

    els.mainContent.appendChild(el('section', { class: 'panel' }, [
      el('h2', { class: 'panel-title', text: ed.mode === 'edit' ? '编辑文章' : '新建文章' }),
      grid, footer
    ]));

    editor.body.value = ed.body;
    editor.dirty = false;
    autoGrowTextarea(editor.body);
    editor.body.addEventListener('input', function () { autoGrowTextarea(editor.body); });
    editor.body.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.items;
      for (var i = 0; items && i < items.length; i++) {
        if (items[i].kind === 'file' && ALLOWED_IMAGE[items[i].type]) {
          e.preventDefault();
          uploadImage(items[i].getAsFile());
          return;
        }
      }
    });
    editor.body.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) {
        e.preventDefault();
        uploadImage(files[0]);
      }
    });
    editor.body.focus();
    attachEditorKeys(editor.body);
    updateSlug();
    updatePreview();
    editor.dirty = false;

    /* 恢复上次未保存的编辑草稿 */
    var edDraft = readEditorDraft();
    if (edDraft && draftMatches(edDraft)) {
      var pristine = {
        title: ed.title || '', category: ed.category || '', date: ed.date ? fmtLocalInput(ed.date) : '',
        tags: (ed.tags || []).join(', '), body: ed.body || '',
        cover: ed.cover || '', draft: !!ed.draft, pinned: !!ed.pinned, private: !!ed.private
      };
      var changed = edDraft.title !== pristine.title || edDraft.body !== pristine.body
        || edDraft.tags !== pristine.tags || edDraft.category !== pristine.category
        || edDraft.date !== pristine.date || edDraft.cover !== pristine.cover
        || !!edDraft.draft !== pristine.draft || !!edDraft.pinned !== pristine.pinned
        || !!edDraft.private !== pristine.private;
      if (changed) {
        var when = new Date(edDraft.savedAt || Date.now());
        var stamp = ('0' + when.getMonth()).slice(-2) + '/' + ('0' + when.getDate()).slice(-2) + ' ' +
          ('0' + when.getHours()).slice(-2) + ':' + ('0' + when.getMinutes()).slice(-2);
        var bar = el('div', { class: 'editor-restore', role: 'status' }, [
          el('span', { class: 'editor-restore-text', text: '检测到未保存的编辑（' + stamp + ' 自动保存），是否恢复？' }),
          el('div', { class: 'editor-restore-actions' }, [
            el('button', { class: 'btn-primary', text: '恢复', onClick: function () {
              editor.title.value = edDraft.title;
              editor.category.value = edDraft.category;
              editor.date.value = edDraft.date;
              editor.tags.value = edDraft.tags;
              editor.body.value = edDraft.body;
              editor.cover.value = edDraft.cover || '';
              editor.draft.checked = !!edDraft.draft;
              if (editor.pinned) editor.pinned.checked = !!edDraft.pinned;
              if (editor.private) editor.private.checked = !!edDraft.private;
              state.editing.private = !!edDraft.private;
              editor.dirty = true;
              autoGrowTextarea(editor.body);
              updateSlug();
              updatePreview();
              bar.remove();
            } }),
            el('button', { text: '丢弃', onClick: function () {
              clearEditorDraft();
              bar.remove();
            } })
          ])
        ]);
        els.mainContent.insertBefore(bar, els.mainContent.firstChild);
      }
    }
  }

  function markDirty() {
    if (editor) editor.dirty = true;
    scheduleAutoSave();
  }

  function updateSlug() {
    if (!editor) return;
    editor.dirty = true;
    scheduleAutoSave();
    var ed = state.editing;
    var dateVal = editor.date.value || md.isoNow().slice(0, 10);
    var slug = md.slugify(editor.title.value) || 'post';
    editor.slug.value = dateVal.slice(0, 10) + '-' + slug;
    ed._catForSlug = editor.category.value;
  }

  function wrapSelection(ta, before, after, placeholder) {
    var s = ta.selectionStart;
    var e = ta.selectionEnd;
    var sel = ta.value.slice(s, e);
    var ins = sel ? before + sel + after : before + placeholder + after;
    ta.value = ta.value.slice(0, s) + ins + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = s + (sel ? before.length : before.length + placeholder.length);
    ta.focus();
    updatePreview();
  }

  function autoGrowTextarea(ta) {
    ta.style.height = 'auto';
    ta.style.height = ta.scrollHeight + 'px';
  }

  function lineAction(ta, prefix) {
    var s = ta.selectionStart;
    var start = ta.value.lastIndexOf('\n', s - 1) + 1;
    var end = ta.value.indexOf('\n', s);
    if (end === -1) end = ta.value.length;
    var line = ta.value.slice(start, end);
    if (line.indexOf(prefix) === 0) {
      ta.value = ta.value.slice(0, start) + line.slice(prefix.length) + ta.value.slice(end);
    } else {
      ta.value = ta.value.slice(0, start) + prefix + line + ta.value.slice(end);
    }
    ta.selectionStart = ta.selectionEnd = Math.min(start + prefix.length + line.length, ta.value.length);
    ta.focus();
    updatePreview();
  }

  var EMOJIS = ['😀', '😂', '🤣', '😊', '😍', '😎', '🤔', '🥳', '😤', '😴', '🤗', '😇', '👍', '👎', '👏', '🙏', '💪', '🔥', '✨', '🎉', '💡', '📌', '🚀', '❤️', '🌟', '🍀', '🎯', '💯'];

  function closeAllMenus() {
    document.querySelectorAll('.menu-dropdown').forEach(function (dd) { dd.hidden = true; });
    document.querySelectorAll('.menu-trigger.open, .bulk-more.open, .editor-select-wrap.open').forEach(function (b) { b.classList.remove('open'); });
  }

  function buildMenuButton(label, items) {
    var dd = el('div', { class: 'menu-dropdown', hidden: '', role: 'menu' });
    dd.addEventListener('click', function (e) { e.stopPropagation(); });
    items.forEach(function (it) {
      if (it === 'sep') { dd.appendChild(el('div', { class: 'menu-sep' })); return; }
      if (it.node) { dd.appendChild(it.node); return; }
      if (it.emoji) {
        dd.appendChild(el('div', { class: 'menu-emoji-grid' }, EMOJIS.map(function (em) {
          return el('button', {
            type: 'button', class: 'emoji-btn', 'aria-label': em, text: em,
            onClick: function () { closeAllMenus(); wrapSelection(editor.body, '', '', em); }
          });
        })));
        return;
      }
      dd.appendChild(el('button', {
        type: 'button',
        class: it.cls ? ('menu-action ' + it.cls) : 'menu-action',
        role: 'menuitem',
        title: it.title || '',
        text: it.label,
        onClick: function () { closeAllMenus(); it.onClick(); }
      }));
    });
    var trigger = el('button', {
      type: 'button', class: 'menu-trigger', text: label, 'aria-haspopup': 'menu',
      onClick: function (e) {
        e.stopPropagation();
        var willOpen = dd.hidden;
        closeAllMenus();
        if (willOpen) {
          dd.hidden = false;
          trigger.classList.add('open');
          positionMenuDropdown(dd, trigger);
        }
      }
    });
    return el('div', { class: 'menu' }, [trigger, dd]);
  }

  /* 菜单下拉在手机上可能超出屏幕右/下边缘：改为 fixed 并按触发器位置钳制到视口内 */
  function positionMenuDropdown(dd, trigger) {
    var rect = trigger.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    dd.style.position = 'fixed';
    dd.style.left = 'auto';
    dd.style.right = 'auto';
    dd.style.top = 'auto';
    var w = dd.offsetWidth;
    var h = dd.offsetHeight;
    dd.style.top = Math.max(6, Math.min(rect.bottom + 4, vh - h - 8)) + 'px';
    dd.style.left = Math.max(6, Math.min(rect.left, vw - w - 6)) + 'px';
  }

  function buildEditorToolbar(imageInput) {
    /* 格式 / 段落：原生 <select>，iOS 上直接唤起系统滚轮选择器，体验最佳 */
    function fmtSelect() {
      var sel = el('select', { class: 'editor-select', 'aria-label': '插入格式' }, [
        el('option', { value: '', disabled: '', selected: '', text: '格式' }),
        el('option', { value: 'bold', text: '加粗' }),
        el('option', { value: 'italic', text: '斜体' }),
        el('option', { value: 'strike', text: '删除线' }),
        el('option', { value: 'code', text: '行内代码' }),
        el('option', { value: 'link', text: '链接' }),
        el('option', { value: 'image', text: '图片' })
      ]);
      sel.addEventListener('change', function () {
        var v = sel.value; sel.selectedIndex = 0;
        if (v === 'bold') wrapSelection(editor.body, '**', '**', '加粗文字');
        else if (v === 'italic') wrapSelection(editor.body, '*', '*', '斜体文字');
        else if (v === 'strike') wrapSelection(editor.body, '~~', '~~', '删除线文字');
        else if (v === 'code') wrapSelection(editor.body, '`', '`', '代码');
        else if (v === 'link') wrapSelection(editor.body, '[', '](https://example.com)', '链接文字');
        else if (v === 'image') wrapSelection(editor.body, '![', '](https://example.com/image.png)', '图片描述');
      });
      return sel;
    }
    function paraSelect() {
      var sel = el('select', { class: 'editor-select', 'aria-label': '插入段落' }, [
        el('option', { value: '', disabled: '', selected: '', text: '段落' }),
        el('option', { value: 'quote', text: '引用' }),
        el('option', { value: 'ul', text: '无序列表' }),
        el('option', { value: 'ol', text: '有序列表' }),
        el('option', { value: 'task', text: '任务列表' }),
        el('option', { value: 'hr', text: '分隔线' }),
        el('option', { value: 'table', text: '表格' }),
        el('option', { value: 'codeblock', text: '代码块' })
      ]);
      sel.addEventListener('change', function () {
        var v = sel.value; sel.selectedIndex = 0;
        if (v === 'quote') lineAction(editor.body, '> ');
        else if (v === 'ul') lineAction(editor.body, '- ');
        else if (v === 'ol') lineAction(editor.body, '1. ');
        else if (v === 'task') lineAction(editor.body, '- [ ] ');
        else if (v === 'hr') wrapSelection(editor.body, '\n\n---\n\n', '', '');
        else if (v === 'table') wrapSelection(editor.body, '\n\n| 列1 | 列2 |\n| --- | --- |\n| 内容 | 内容 |\n', '', '');
        else if (v === 'codeblock') wrapSelection(editor.body, '\n```\n', '\n```\n', '代码');
      });
      return sel;
    }

    /* 插入：iOS 26 风格毛玻璃弹层（上传图片 + emoji 网格） */
    var imgBtn = el('button', {
      type: 'button', class: 'menu-action insert-image-action', role: 'menuitem',
      onClick: function () {
        closeAllMenus();
        if (!state.user) { toast('请先连接 GitHub Token 后再插入图片', 'error'); return; }
        imageInput.click();
      }
    }, [icon('image'), el('span', { text: '上传图片' })]);
    var insertMenu = buildMenuButton('插入', [{ node: imgBtn }, 'sep', { emoji: true }]);

    var toolbar = el('div', { class: 'editor-menubar', role: 'menubar' }, [
      el('div', { class: 'editor-select-wrap' }, [fmtSelect()]),
      el('div', { class: 'editor-select-wrap' }, [paraSelect()]),
      insertMenu
    ]);
    return el('div', {}, [toolbar, el('div', { class: 'hint', text: '可粘贴或拖拽图片到正文框 · 选中文字后点菜单即可包裹格式 · Ctrl+Enter 或 Ctrl+S 保存' })]);
  }

  function attachEditorKeys(ta) {
    ta.addEventListener('keydown', function (e) {
      var mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'b') { e.preventDefault(); wrapSelection(ta, '**', '**', '加粗文字'); }
      else if (mod && e.key === 'i') { e.preventDefault(); wrapSelection(ta, '*', '*', '斜体文字'); }
      else if (mod && e.key === 'k') { e.preventDefault(); wrapSelection(ta, '[', '](https://example.com)', '链接文字'); }
      else if (mod && e.key === 'e' && !e.shiftKey) { e.preventDefault(); wrapSelection(ta, '`', '`', '代码'); }
      else if (mod && e.key === 'e' && e.shiftKey) { e.preventDefault(); wrapSelection(ta, '\n```\n', '\n```\n', '代码'); }
      else if (mod && e.key === 'Enter') { e.preventDefault(); savePost(editor.draft && editor.draft.checked); }
      else if (mod && e.key === 's') { e.preventDefault(); savePost(editor.draft && editor.draft.checked); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        wrapSelection(ta, '  ', '', '');
        ta.selectionStart = ta.selectionEnd;
      }
    });
  }

  function updatePreview() {
    if (!editor || !editor.preview) return;
    editor.dirty = true;
    scheduleAutoSave();
    var meta = {
      title: editor.title.value || '（无标题）',
      tags: editor.tags.value.split(/[,，\s]+/).filter(Boolean),
      date: editor.date.value ? fmtToIso(editor.date.value) : md.isoNow(),
      updated: state.editing.mode === 'edit' ? md.isoNow() : null,
      draft: editor.draft.checked,
      cover: editor.cover ? editor.cover.value.trim() : ''
    };
    var content = md.buildFrontmatter(meta) + '\n' + editor.body.value;
    editor.preview.innerHTML = '<div class="preview-head"></div><div class="preview-body">' + md.render(content) + '</div>';
    // 预览页位于 /admin/ 下，相对路径图片要相对站点根解析（../content/images/...），绝对路径不动
    Array.prototype.forEach.call(editor.preview.querySelectorAll('.preview-body img'), function (img) {
      var src = img.getAttribute('src');
      if (src && !/^(https?:|data:|blob:|\/)/i.test(src)) {
        img.setAttribute('src', '../' + src);
      }
    });
    var head = editor.preview.querySelector('.preview-head');
    head.appendChild(el('h3', { style: 'margin:0 0 8px', text: meta.title }));
    head.appendChild(el('div', { style: 'color:var(--text-faint);font-size:0.85em', text: md.formatDate(meta.date) + (meta.draft ? ' · 草稿' : '') }));
    var stats = document.getElementById('edStats');
    if (stats) {
      var raw = editor.body.value;
      var cjk = (raw.match(/[\u4e00-\u9fff]/g) || []).length;
      var latin = (raw.replace(/[\u4e00-\u9fff]/g, ' ').trim().match(/\S+/g) || []).length;
      stats.textContent = (cjk + latin) + ' 字 · ' + raw.length + ' 字符';
    }
  }

  var ALLOWED_IMAGE = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
  var MAX_IMAGE_BYTES = 5 * 1024 * 1024;

  function uploadImage(file, at) {
    if (!state.user) { toast('请先连接 GitHub Token 后再插入图片', 'error'); return; }
    var ext = ALLOWED_IMAGE[file.type];
    if (!ext) { toast('不支持的图片格式：' + (file.type || '未知'), 'error'); return; }
    if (file.size > MAX_IMAGE_BYTES) { toast('图片超过 5MB，请压缩后重试', 'error'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var dataUrl = String(reader.result);
      var base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      var now = new Date();
      var p = String(now.getFullYear()) + ('0' + (now.getMonth() + 1)).slice(-2) + ('0' + now.getDate()).slice(-2);
      var path = 'content/images/' + p + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      var markdown = '![' + (file.name || path.split('/').pop()).replace(/[[\]()]/g, '') + '](' + path + ')';
      setBusy(true);
      toast('正在上传图片…', 'ok');
      gh.commitFiles({
        message: '[图片] ' + path.split('/').pop(),
        files: [{ path: path, content: base64, binary: true }]
      }).then(function (commit) {
        setBusy(false);
        if (editor && editor.body) {
          var pos = (typeof at === 'number' ? at : editor.body.selectionStart);
          var v = editor.body.value;
          var before = v.slice(0, pos);
          var after = v.slice(pos);
          var prefix = before && !/\n$/.test(before) ? '\n' : '';
          var suffix = after && !/^\n/.test(after) ? '\n' : '';
          editor.body.value = before + prefix + markdown + '\n' + suffix + after;
          editor.body.focus();
          updatePreview();
        }
        toast('图片已上传并插入 ✓' + (commit.sha ? '（' + commit.sha.slice(0, 7) + '）' : ''), 'ok');
      }).catch(function (err) {
        setBusy(false);
        toast('图片上传失败：' + errMsg(err), 'error');
      });
    };
    reader.readAsDataURL(file);
  }

  function fmtToIso(dt) {
    var d = new Date(dt);
    if (isNaN(d.getTime())) return md.isoNow();
    return md.isoNow(d);
  }

  function randomPrivateSlug() {
    var hex = '';
    try {
      var bytes = crypto.getRandomValues(new Uint8Array(6));
      for (var i = 0; i < bytes.length; i++) hex += ('0' + bytes[i].toString(16)).slice(-2);
    } catch (e) {
      hex = Math.random().toString(16).slice(2, 14);
    }
    var taken = {};
    state.index.posts.forEach(function (p) { taken[p.path] = true; });
    var slug = hex, n = 2;
    while (taken['content/private/' + slug + '.md']) { slug = hex + '-' + n++; }
    return slug;
  }

  function savePost(draft) {
    if (!assertRepoTargets()) return;
    var ed = state.editing;
    var title = editor.title.value.trim();
    var category = editor.category.value;
    var body = editor.body.value;
    var tags = editor.tags.value.split(/[,，\s]+/).filter(Boolean);
    var isPrivate = !!(editor.private && editor.private.checked);

    if (!title) { toast('请填写标题', 'error'); editor.title.focus(); return; }
    if (state.emptyRepo) { toast('请先在「设置」中一键初始化仓库', 'error'); return; }
    if (!isPrivate) {
      if (!category) { toast('请选择分类', 'error'); return; }
      if (!Object.prototype.hasOwnProperty.call(state.cfg.categories, category)) {
        toast('分类不存在，请先在分类页添加', 'error'); return;
      }
    }

    var dateIso = editor.date.value ? fmtToIso(editor.date.value) : md.isoNow();
    var pinned = !!(editor.pinned && editor.pinned.checked);
    var cover = editor.cover ? editor.cover.value.trim() : '';
    var updatedIso = ed.mode === 'edit' ? md.isoNow() : null;
    var meta = {
      title: title,
      tags: tags,
      date: dateIso,
      updated: updatedIso,
      cover: cover,
      draft: draft,
      pinned: pinned
    };

    var action = ed.mode === 'new'
      ? (draft ? '保存草稿' : '发布')
      : (draft ? '转为草稿' : '更新');

    /* 私密：整篇（标题/标签/日期/封面/正文）加密后写入 content/private/<随机hex>.md */
    var ready = isPrivate
      ? ensurePrivateKey(true).then(function (key) {
        return window.rlnCrypto.encryptJson({
          title: title,
          tags: tags,
          date: dateIso,
          updated: updatedIso || '',
          cover: cover,
          body: body
        }, key);
      }).then(function (payload) {
        return md.buildPrivateDoc(payload);
      })
      : Promise.resolve(null);

    ready.then(function (privateDoc) {
      var slug, contentPath, content, entry;
      if (isPrivate) {
        slug = (ed.mode === 'edit' && ed.private && ed.path)
          ? String(ed.path).split('/').pop().replace(/\.md$/, '')
          : randomPrivateSlug();
        contentPath = 'content/private/' + slug + '.md';
        content = privateDoc;
        entry = { path: contentPath, private: true };
      } else {
        slug = computeSlug({ title: title, date: dateIso });
        contentPath = 'content/' + category + '/' + slug + '.md';
        content = md.buildFrontmatter(meta) + body;
        entry = {
          path: contentPath,
          slug: slug,
          title: title,
          category: category,
          tags: tags,
          date: dateIso,
          updated: updatedIso || null,
          excerpt: md.excerpt(content),
          draft: draft,
          pinned: pinned,
          cover: cover
        };
        if (!draft) entry.content = body;
      }

      var posts = state.index.posts.slice();
      var oldIndex = -1;
      if (ed.mode === 'edit') {
        oldIndex = posts.findIndex(function (p) { return p.path === ed.path; });
      }

      var deletes = [];
      if (ed.mode === 'edit' && ed.path !== contentPath) {
        if (oldIndex !== -1) posts.splice(oldIndex, 1);
        deletes.push(ed.path);
        posts.push(entry);
      } else if (oldIndex !== -1) {
        posts[oldIndex] = entry;
      } else {
        posts.push(entry);
      }
      posts.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      var newIndex = JSON.stringify({ schema: 1, posts: posts }, null, 2) + '\n';

      var files = [
        { path: contentPath, content: content },
        { path: 'content/index.json', content: newIndex },
        { path: 'content/rss.xml', content: buildRss(posts) },
        { path: 'content/sitemap.xml', content: buildSitemap(posts) },
        { path: 'content/robots.txt', content: buildRobots() }
      ];
      if (isPrivate && state.privateKeyDirty && state.privateKeyFile) {
        files.push({ path: PRIVATE_KEY_FILE, content: JSON.stringify(state.privateKeyFile, null, 2) + '\n' });
      }

      setBusy(true);
      return gh.commitFiles({
        message: '[' + action + '] ' + title,
        files: files,
        deletes: deletes
      }).then(function (commit) {
        setBusy(false);
        state.index = { schema: 1, posts: posts };
        if (ed.mode === 'edit' && ed.path && ed.path !== contentPath) delete state.privateMeta[ed.path];
        if (isPrivate) {
          state.privateMeta[contentPath] = {
            title: title, tags: tags, date: dateIso, updated: updatedIso || '', cover: cover, body: body
          };
          state.privateKeyDirty = false;
        } else {
          delete state.privateMeta[contentPath];
        }
        if (edDraftTimer) clearTimeout(edDraftTimer);
        clearEditorDraft();
        toast(action + '成功 ✓' + (commit.sha ? '（' + commit.sha.slice(0, 7) + '）' : ''), 'ok');
        state.view = 'posts';
        render();
      });
    }).catch(function (err) {
      setBusy(false);
      toast('保存失败：' + (err && err.message ? err.message : errMsg(err)), 'error');
    });
  }
  function deletePost(p) {
    if (!confirm('确定删除《' + p.title + '》吗？\n文件与索引都将被移除（Git 历史仍可找回）。')) return;
    deletePostByPath(p.path, p.title);
  }

  function deletePostByPath(path, title) {
    var posts = state.index.posts.filter(function (p) { return p.path !== path; });
    var newIndex = JSON.stringify({ schema: 1, posts: posts }, null, 2) + '\n';
    setBusy(true);
    gh.commitFiles({
      message: '[删除] ' + (title || path),
      files: [
        { path: 'content/index.json', content: newIndex },
        { path: 'content/rss.xml', content: buildRss(posts) },
        { path: 'content/sitemap.xml', content: buildSitemap(posts) },
        { path: 'content/robots.txt', content: buildRobots() }
      ],
      deletes: [path]
    }).then(function () {
      setBusy(false);
      state.index = { schema: 1, posts: posts };
      if (edDraftTimer) clearTimeout(edDraftTimer);
      clearEditorDraft();
      toast('已删除 ✓', 'ok');
      if (state.view === 'editor' || state.view === 'post-detail') {
        state.view = 'posts';
        state.detailPost = null;
      }
      render();
    }).catch(function (err) {
      setBusy(false);
      toast('删除失败：' + errMsg(err), 'error');
    });
  }

  function bulkAction(paths, action) {
    var picked = state.index.posts.filter(function (p) { return paths.indexOf(p.path) !== -1; });
    /* 私密条目没有可重建的明文元数据，批量转草稿/发布会破坏密文，一律跳过 */
    var selected = picked.filter(function (p) { return !p.private; });
    if (selected.length !== picked.length) {
      toast('私密文章不支持批量操作，已跳过 ' + (picked.length - selected.length) + ' 篇', 'error');
    }
    if (!selected.length) return;
    paths = selected.map(function (p) { return p.path; });
    var label = action === 'delete' ? '删除' : (action === 'draft' ? '转为草稿' : '批量发布');
    if (!confirm('确定' + label + '所选 ' + selected.length + ' 篇文章吗？')) return;

    var ensureBody = function (p) {
      if (typeof p.content === 'string') return Promise.resolve(p.content);
      return gh.getContent(p.path).then(function (text) {
        return md.parseFrontmatter(text).body;
      }).catch(function () { return ''; });
    };

    setBusy(true);
    Promise.all(selected.map(ensureBody)).then(function (bodies) {
      var posts = state.index.posts.map(function (p) {
        var i = paths.indexOf(p.path);
        if (i === -1) return p;
        if (action === 'delete') return null;
        var body = bodies[i] || '';
        var meta = {
          title: p.title, tags: p.tags || [], date: p.date, updated: p.updated,
          draft: action === 'draft', pinned: !!p.pinned, cover: p.cover || ''
        };
        var content = md.buildFrontmatter(meta) + body;
        var entry = Object.assign({}, p, {
          updated: action === 'draft' ? p.updated : md.isoNow(),
          excerpt: md.excerpt(content),
          draft: action === 'draft'
        });
        if (action === 'draft') delete entry.content;
        else entry.content = body;
        return entry;
      }).filter(Boolean);

      var newIndex = JSON.stringify({ schema: 1, posts: posts }, null, 2) + '\n';
      var files = [
        { path: 'content/index.json', content: newIndex },
        { path: 'content/rss.xml', content: buildRss(posts) },
        { path: 'content/sitemap.xml', content: buildSitemap(posts) },
        { path: 'content/robots.txt', content: buildRobots() }
      ];
      var deletes = action === 'delete' ? paths : [];
      return gh.commitFiles({
        message: '[' + label + '] 共 ' + selected.length + ' 篇',
        files: files,
        deletes: deletes
      }).then(function () {
        setBusy(false);
        state.index = { schema: 1, posts: posts };
        state.listSel = {};
        toast(label + '完成 ✓', 'ok');
        render();
      });
    }).catch(function (err) {
      setBusy(false);
      toast(label + '失败：' + errMsg(err), 'error');
    });
  }

  function bulkMoveCategory(paths, newCat) {
    var picked = state.index.posts.filter(function (p) { return paths.indexOf(p.path) !== -1; });
    var selected = picked.filter(function (p) { return !p.private; });
    if (selected.length !== picked.length) {
      toast('私密文章不使用分类，已跳过 ' + (picked.length - selected.length) + ' 篇', 'error');
    }
    if (!selected.length) return;
    paths = selected.map(function (p) { return p.path; });
    if (!Object.prototype.hasOwnProperty.call(state.cfg.categories, newCat)) {
      toast('目标分类不存在', 'error'); return;
    }
    var moves = selected.filter(function (p) { return p.category !== newCat; });
    if (!moves.length) { toast('所选文章已在此分类', 'ok'); state.listSel = {}; renderPosts(); return; }
    var label = (state.cfg.categories[newCat] || {}).label || newCat;
    if (!confirm('把所选 ' + moves.length + ' 篇文章移动到分类「' + label + '」吗？\n文件将移动到 content/' + newCat + '/ 目录。')) return;

    setBusy(true);
    Promise.all(moves.map(function (p) { return gh.getContent(p.path); })).then(function (raws) {
      var posts = state.index.posts.map(function (p) {
        var i = paths.indexOf(p.path);
        if (i === -1) return p;
        var oldPath = p.path;
        var slug = p.slug || oldPath.split('/').pop().replace(/\.md$/, '');
        var newPath = 'content/' + newCat + '/' + slug + '.md';
        p = Object.assign({}, p, { path: newPath, category: newCat });
        return p;
      });
      var newIndex = JSON.stringify({ schema: 1, posts: posts }, null, 2) + '\n';
      return gh.commitFiles({
        message: '[移动分类] ' + moves.length + ' 篇 → ' + label,
        files: moves.map(function (p, i) {
          var slug = p.slug || p.path.split('/').pop().replace(/\.md$/, '');
          return { path: 'content/' + newCat + '/' + slug + '.md', content: raws[i] };
        }).concat([
          { path: 'content/index.json', content: newIndex },
          { path: 'content/rss.xml', content: buildRss(posts) },
          { path: 'content/sitemap.xml', content: buildSitemap(posts) },
          { path: 'content/robots.txt', content: buildRobots() }
        ]),
        deletes: moves.map(function (p) { return p.path; })
      }).then(function () {
        setBusy(false);
        state.index = { schema: 1, posts: posts };
        state.listSel = {};
        toast('已移动 ' + moves.length + ' 篇到「' + label + '」✓', 'ok');
        render();
      });
    }).catch(function (err) {
      setBusy(false);
      toast('移动失败：' + errMsg(err), 'error');
    });
  }

  /* ---------- 分类管理 ---------- */
  function renderCategories() {
    els.mainContent.textContent = '';
    if (isDesktop()) {
      var panel = el('section', { class: 'panel' }, [
        el('h2', { class: 'panel-title', text: '分类管理' }),
        addCategoryForm()
      ]);

      var rows = Object.keys(state.cfg.categories).map(function (key) {
        var c = state.cfg.categories[key];
        var count = state.index.posts.filter(function (p) { return p.category === key; }).length;
        return categoryRow(key, c, count);
      });

      var listChildren = [
        el('h2', { class: 'panel-title', text: '分类列表' }),
        el('div', { class: 'cat-head' }, [
          el('div', { text: '图标名' }),
          el('div', { class: 'cat-label-s', text: 'ID / 名称' }),
          el('div', { text: '描述' }),
          el('div', { text: '文章数' }),
          el('div', {})
        ])
      ];
      if (rows.length) listChildren = listChildren.concat(rows);
      else listChildren.push(el('div', { class: 'notice notice-info', text: '还没有分类，先添加一个。' }));

      els.mainContent.appendChild(panel);
      els.mainContent.appendChild(el('section', { class: 'panel' }, listChildren));
      return;
    }
    renderCategoriesMobile();
  }

  /* 移动端：iOS 分组列表式分类管理（简洁行 + chevron，点击进详情页） */
  function renderCategoriesMobile() {
    var items = Object.keys(state.cfg.categories).map(function (key) {
      var c = state.cfg.categories[key];
      var count = state.index.posts.filter(function (p) { return p.category === key; }).length;
      return categoryMobileRow(key, c, count);
    });
    var listBody = items.length
      ? el('div', { class: 'cat-list' }, items)
      : el('div', { class: 'notice notice-info', text: '还没有分类，先添加一个。' });

    var addForm = addCategoryFormMobile();
    addForm.hidden = true;

    els.mainContent.appendChild(el('section', { class: 'ios-page' }, [
      el('div', { class: 'ios-titlebar' }, [
        el('h1', { class: 'ios-title', text: '分类' }),
        el('div', { class: 'ios-title-actions' }, [
          el('button', {
            class: 'ios-icon-btn ios-icon-btn-primary', type: 'button', 'aria-label': '新建分类', title: '新建分类',
            onClick: function () {
              addForm.hidden = !addForm.hidden;
              if (!addForm.hidden) {
                var first = addForm.querySelector('input');
                if (first) { first.focus(); first.scrollIntoView && first.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
              }
            }
          }, [icon('plus')])
        ])
      ]),
      addForm,
      listBody
    ]));
  }

  function addCategoryFormMobile() {
    var nameInput = el('input', { type: 'text', placeholder: '分类 id（小写字母/数字/-/_）', id: 'newCatName', 'aria-label': '分类 id' });
    var labelInput = el('input', { type: 'text', placeholder: '显示名称', id: 'newCatLabel', 'aria-label': '显示名称' });
    var iconInput = el('input', { type: 'text', placeholder: '图标名（可选）：doc/leaf/folder', id: 'newCatIcon', maxlength: 20, 'aria-label': '图标名称' });
    var descInput = el('input', { type: 'text', placeholder: '描述（可选）', id: 'newCatDesc', 'aria-label': '描述' });
    return el('div', { class: 'cat-add' }, [
      el('div', { class: 'cat-add-head', text: '新建分类' }),
      el('div', { class: 'cat-add-grid' }, [nameInput, labelInput, iconInput, descInput]),
      el('button', { class: 'btn-primary cat-add-btn', text: '添加', onClick: function () {
        addCategory(nameInput.value.trim(), labelInput.value.trim(), iconInput.value.trim(), descInput.value.trim());
      } })
    ]);
  }

  function categoryMobileRow(key, c, count) {
    return el('div', { class: 'cat-cell' }, [
      el('div', {
        class: 'cell-main', role: 'button', tabindex: '0', 'aria-label': '查看分类 ' + key + ' 详情',
        onClick: function () { openCategoryDetail(key, c, count); },
        onKeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCategoryDetail(key, c, count); } }
      }, [
        icon(catIconName(key, c), 'cat-icon'),
        el('div', { class: 'cell-main-text' }, [
          el('div', { class: 'cell-title', text: c.label || key }),
          el('div', { class: 'cell-sub' }, [
            el('code', { text: key }),
            el('span', { text: ' · ' + count + ' 篇' })
          ])
        ])
      ]),
      el('span', { class: 'cell-chevron', 'aria-hidden': 'true' }, [icon('chevron')])
    ]);
  }

  /* 分类详情/编辑页：列表行点击后进入，集中提供编辑与删除 */
  function openCategoryDetail(key, c, count) {
    state.detailCat = { key: key, count: count };
    state.view = 'cat-detail';
    render();
  }

  function renderCategoryDetail() {
    var d = state.detailCat;
    if (!d || !state.cfg.categories[d.key]) { state.view = 'categories'; render(); return; }
    var key = d.key;
    var c = state.cfg.categories[key];
    var count = d.count;
    var labelInput = el('input', { type: 'text', value: c.label || key, id: 'catDetailLabel', 'aria-label': '显示名称' });
    var iconInput = el('input', { type: 'text', value: c.icon || '', maxlength: 20, id: 'catDetailIcon', 'aria-label': '图标名称' });
    var descInput = el('input', { type: 'text', value: c.description || '', id: 'catDetailDesc', 'aria-label': '描述' });

    els.mainContent.appendChild(el('section', { class: 'ios-page settings-page' }, [
      el('div', { class: 'token-nav' }, [
        el('button', {
          class: 'ios-back', type: 'button', 'aria-label': '返回分类列表', title: '返回分类列表',
          onClick: function () { state.view = 'categories'; render(); }
        }, [icon('back'), el('span', { text: '分类' })])
      ]),
      el('div', { class: 'cat-detail-head' }, [
        icon(catIconName(key, c), 'cat-icon'),
        el('h1', { class: 'token-title', text: c.label || key })
      ]),
      el('div', { class: 'ios-stack' }, [
        iosGroup('分类信息', [
          el('div', { class: 'ios-cell' }, [
            el('span', { class: 'cell-label', text: '分类 id' }),
            el('code', { class: 'ios-value', text: key })
          ]),
          el('div', { class: 'ios-cell' }, [
            el('span', { class: 'cell-label', text: '文章数' }),
            el('span', { class: 'ios-value', text: count + ' 篇' })
          ])
        ]),
        iosGroup('编辑', [
          iosCell('显示名称', labelInput),
          iosCell('图标名（可选）', iconInput),
          iosCell('描述（可选）', descInput)
        ])
      ]),
      el('div', { class: 'detail-actions' }, [
        el('button', { class: 'btn-primary', text: '保存修改', onClick: function () {
          saveCategory(key, labelInput.value.trim(), iconInput.value.trim(), descInput.value.trim());
        } }),
        el('button', { class: 'btn-danger', text: '删除分类', onClick: function () { deleteCategory(key, count); } })
      ])
    ]));
  }

  function addCategoryForm() {
    var nameInput = el('input', { type: 'text', placeholder: '分类 id（小写字母/数字/-/_）', id: 'newCatName', 'aria-label': '分类 id' });
    var labelInput = el('input', { type: 'text', placeholder: '显示名称', id: 'newCatLabel', 'aria-label': '显示名称' });
    var iconInput = el('input', { type: 'text', placeholder: '图标名（可选）：doc/leaf/folder', id: 'newCatIcon', maxlength: 20, 'aria-label': '图标名称' });
    var descInput = el('input', { type: 'text', placeholder: '描述（可选）', id: 'newCatDesc', 'aria-label': '描述' });

    return el('div', { class: 'panel-toolbar' }, [
      nameInput, labelInput, iconInput, descInput,
      el('button', { class: 'btn-primary', text: '添加', onClick: function () {
        addCategory(nameInput.value.trim(), labelInput.value.trim(), iconInput.value.trim(), descInput.value.trim());
      } })
    ]);
  }

  function categoryRow(key, c, count) {
    var idText = el('span', { text: key, class: 'cat-id' });
    var labelInput = el('input', { type: 'text', value: c.label || key, 'aria-label': '显示名称' });
    var iconInput = el('input', { type: 'text', value: c.icon || '', maxlength: 20, 'aria-label': '图标名称' });
    var descInput = el('input', { type: 'text', value: c.description || '', 'aria-label': '描述' });

    return el('div', { class: 'cat-row' }, [
      el('div', { class: 'cat-icon' }, [icon(catIconName(key, c))]),
      el('div', { class: 'cat-label-c' }, [idText]),
      el('div', { class: 'cat-desc', style: 'min-width:0' }, [
        el('label', { for: 'catLabel-' + key, style: 'font-size:0.75em', text: '名称' }),
        labelInput,
        el('label', { for: 'catDesc-' + key, style: 'font-size:0.75em;margin-top:4px', text: '描述' }),
        descInput
      ]),
      el('div', { class: 'cat-count', text: String(count) }),
      el('div', { class: 'cat-actions' }, [
        el('button', { text: '保存', onClick: function () {
          saveCategory(key, labelInput.value.trim(), iconInput.value.trim(), descInput.value.trim());
        } }),
        el('button', { class: 'btn-danger', text: '删除', onClick: function () { deleteCategory(key, count); } })
      ])
    ]);
  }

  function addCategory(key, label, icon, desc) {
    if (!/^[a-z0-9_-]{2,32}$/.test(key)) { toast('分类 id 需为 2~32 位小写字母/数字/-/_', 'error'); return; }
    if (!label) label = key;
    if (state.cfg.categories[key]) { toast('分类 ' + key + ' 已存在', 'error'); return; }
    state.cfg.categories[key] = { label: label, icon: icon, description: desc };
    saveConfig('添加分类 ' + key, function () {
      render();
    });
  }

  function saveCategory(key, label, icon, desc) {
    if (!label) { toast('显示名称不能为空', 'error'); return; }
    state.cfg.categories[key] = { label: label, icon: icon, description: desc };
    saveConfig('更新分类 ' + key, function () {
      render();
    });
  }

  function deleteCategory(key, count) {
    if (count > 0) { toast('该分类下还有 ' + count + ' 篇文章，无法删除', 'error'); return; }
    if (!confirm('确定删除分类「' + state.cfg.categories[key].label + '」吗？')) return;
    delete state.cfg.categories[key];
    saveConfig('删除分类 ' + key, function () {
      render();
    });
  }

  function saveConfig(message, done) {
    var content = JSON.stringify(state.cfg, null, 2) + '\n';
    setBusy(true);
    gh.commitFiles({
      message: message,
      files: [
        { path: 'content/config.json', content: content },
        { path: 'content/rss.xml', content: buildRss() },
        { path: 'content/sitemap.xml', content: buildSitemap() },
        { path: 'content/robots.txt', content: buildRobots() }
      ]
    }).then(function () {
      setBusy(false);
      toast('已保存 ✓', 'ok');
      if (done) done();
    }).catch(function (err) {
      setBusy(false);
      toast('保存失败：' + errMsg(err), 'error');
    });
  }

  function regeneratePublishFiles() {
    setBusy(true);
    gh.commitFiles({
      message: '重新生成 RSS/站点地图/robots',
      files: [
        { path: 'content/rss.xml', content: buildRss() },
        { path: 'content/sitemap.xml', content: buildSitemap() },
        { path: 'content/robots.txt', content: buildRobots() }
      ]
    }).then(function () {
      setBusy(false);
      toast('已重新生成 ✓', 'ok');
    }).catch(function (err) {
      setBusy(false);
      toast('生成失败：' + errMsg(err), 'error');
    });
  }

  /* ---------- 空仓库初始化 ---------- */
  function fetchSourceFile(path) {
    var binary = /\.(woff2?|ttf|otf|eot|png|jpe?g|gif|webp|ico)$/i.test(path);
    return fetch('../' + path).then(function (res) {
      if (!res.ok) throw new Error('读取文件失败：' + path);
      if (binary) {
        return res.arrayBuffer().then(function (buf) {
          var bytes = new Uint8Array(buf);
          var bin = '';
          var chunk = 0x8000;
          for (var i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
          }
          return { path: path, content: btoa(bin), binary: true };
        });
      }
      return res.text().then(function (t) { return { path: path, content: t }; });
    });
  }

  function initRepo() {
    if (!state.sourceRepo) { toast('无法确定源仓库（本站 content/config.json 缺失）', 'error'); return; }
    if (state.emptyRepo === false) { toast('该仓库已有内容，不支持初始化', 'error'); return; }
    setBusy(true);
    toast('正在读取本站代码文件…', 'ok');
    gh.listTreePublic(state.sourceRepo.owner, state.sourceRepo.repo, state.sourceRepo.branch).then(function (tree) {
      var paths = tree
        .filter(function (t) { return t.type === 'blob'; })
        .map(function (t) { return t.path; })
        .filter(function (p) {
          if (p.indexOf('content/') === 0) return false;
          return true;
        });
      if (!paths.length) throw new Error('源仓库没有可复制的文件');
      return Promise.all(paths.map(fetchSourceFile)).then(function (files) {
        var snap = gh.snapshot();
        var cfg = DEFAULT_CONFIG();
        cfg.github = { owner: snap.owner, repo: snap.repo, branch: snap.branch || 'main' };
        files.push({ path: 'content/config.json', content: JSON.stringify(cfg, null, 2) + '\n' });
        files.push({ path: 'content/index.json', content: '{\n  "schema": 1,\n  "posts": []\n}\n' });
        return gh.commitInitial({
          message: '初始化：提交本站程序文件',
          files: files
        });
      });
    }).then(function () {
      setBusy(false);
      state.emptyRepo = false;
      state.view = 'posts';
      toast('初始化完成 ✓ 仓库已就绪，可开启 GitHub Pages', 'ok');
      return Promise.all([fetchRepoConfig(), fetchRepoIndex()]).then(function () { render(); });
    }).catch(function (err) {
      setBusy(false);
      toast('初始化失败：' + errMsg(err), 'error');
      render();
    });
  }

  function initPanel() {
    var g = state.cfg.github || {};
    var pagesUrl = 'https://github.com/' + encodeURIComponent(g.owner) + '/' + encodeURIComponent(g.repo) + '/settings/pages';
    return el('section', { class: 'panel' }, [
      el('h2', { class: 'panel-title', text: '初始化仓库' }),
      el('div', { class: 'hint', text: '检测到这是一个空仓库。可一键把本站程序文件（不含文章数据）提交到该仓库，之后即可正常发布内容。' }),
      el('div', { class: 'panel-toolbar', style: 'margin-top:8px' }, [
        el('button', { class: 'btn-primary', text: '一键初始化', onClick: initRepo })
      ]),
      el('div', { class: 'hint', style: 'margin-top:12px', text: '初始化完成后，去仓库设置开启 GitHub Pages（Build from branch）即可访问站点。' }),
      el('div', { style: 'margin-top:6px' }, [el('a', { href: pagesUrl, target: '_blank', rel: 'noopener', text: pagesUrl })])
    ]);
  }

  /* ---------- 设置 ---------- */
  /* iOS 设置页小组件 */
  function iosGroup(title, children) {
    return el('section', { class: 'ios-group' }, [
      el('h2', { class: 'ios-group-title', text: title }),
      el('div', { class: 'ios-group-box' }, children.filter(Boolean))
    ]);
  }
  function iosCell(labelText, control) {
    return el('div', { class: 'ios-cell' }, [
      el('span', { class: 'cell-label', text: labelText }),
      control
    ]);
  }
  function iosToggle(id, checked, onChange, label) {
    var input = el('input', { type: 'checkbox', id: id, role: 'switch', checked: checked ? '' : null, 'aria-label': label || '启用' });
    var labelEl = el('label', { class: 'switch' }, [input, el('span', { class: 'track' }, [el('span', { class: 'thumb' })])]);
    if (onChange) input.addEventListener('change', onChange);
    return labelEl;
  }

  function renderSettings() {
    els.mainContent.textContent = '';
    if (state.emptyRepo) {
      els.mainContent.appendChild(initPanel());
    }
    var site = state.cfg.site;
    var g = state.cfg.github;

    var titleInput = el('input', { type: 'text', value: site.title || '', id: 'setTitle', maxlength: 60, 'aria-label': '站点标题' });
    var subtitleInput = el('input', { type: 'text', value: site.subtitle || '', id: 'setSubtitle', maxlength: 200, 'aria-label': '副标题' });
    var authorInput = el('input', { type: 'text', value: site.author || '', id: 'setAuthor', maxlength: 60, 'aria-label': '作者' });
    var footerInput = el('input', { type: 'text', value: site.footer || '', id: 'setFooter', maxlength: 200, 'aria-label': '页脚文字' });
    var urlInput = el('input', {
      type: 'url', value: site.url || '', id: 'setUrl', maxlength: 200,
      placeholder: 'https://<用户名>.github.io/<仓库>/',
      'aria-label': '站点地址'
    });
    var wandBtn = el('button', {
      class: 'ios-wand', type: 'button', 'aria-label': '填入 GitHub Pages 地址', title: '填入 GitHub Pages 地址',
      onClick: function () {
        urlInput.value = 'https://' + state.cfg.github.owner + '.github.io/' + state.cfg.github.repo + '/';
        toast('已按当前仓库填入，保存后生效', 'ok');
      }
    }, [icon('wand')]);

    var comments = state.cfg.comments || {};
    var commentsToggle = iosToggle('setComments', !!comments.enabled, null, '启用评论');
    var commentsLabel = el('input', { type: 'text', id: 'setCommentsLabel', value: comments.label || '评论', maxlength: 30, 'aria-label': '评论标签' });

    var saveBtn = el('button', { class: 'btn-primary ios-save-btn', text: '保存设置', onClick: function () {
      if (!titleInput.value.trim()) { toast('站点标题不能为空', 'error'); return; }
      site.title = titleInput.value.trim();
      site.subtitle = subtitleInput.value.trim();
      site.author = authorInput.value.trim();
      site.footer = footerInput.value.trim();
      site.url = urlInput.value.trim();
      state.cfg.comments = { enabled: commentsToggle.querySelector('input').checked, label: commentsLabel.value.trim() || '评论' };
      saveConfig('更新站点设置', function () {
        updateRepoWarn();
        renderSettings();
      });
    } });

    var urlGroup = iosGroup('访问地址', [
      el('div', { class: 'ios-cell' }, [
        el('span', { class: 'cell-label', text: '站点地址' }),
        urlInput,
        wandBtn
      ]),
      el('div', { class: 'ios-cell-desc', text: '留空时预览链接按相对路径指向后台所在站点；点魔法棒可自动填入当前仓库的 GitHub Pages 地址。' })
    ]);

    var siteGroup = iosGroup('站点信息', [
      iosCell('站点标题', titleInput),
      iosCell('副标题', subtitleInput),
      iosCell('作者', authorInput),
      iosCell('页脚文字', footerInput)
    ]);

    var commentsGroup = iosGroup('评论', [
      el('div', { class: 'ios-cell' }, [
        el('span', { class: 'cell-label', text: '启用评论（GitHub Issues）' }),
        commentsToggle
      ]),
      iosCell('评论标签', commentsLabel),
      el('div', { class: 'ios-cell-desc', text: '评论基于 GitHub Issues：读者用 GitHub 账号在对应 Issue 下回复，公开仓库匿名可读，无需任何第三方服务。' })
    ]);

    var regenBtn = el('button', { class: 'btn btn-primary settings-regen-btn', type: 'button', text: '重新生成 RSS / 站点地图 / robots', onClick: regeneratePublishFiles });
    var toolsGroup = el('div', { class: 'settings-regen' }, [regenBtn]);

    var repoGroup = iosGroup('仓库信息', [
      el('div', { class: 'ios-cell' }, [
        el('span', { class: 'cell-label', text: '当前仓库' }),
        el('span', { class: 'repo-badge', text: g.owner + '/' + g.repo + ' @' + g.branch })
      ]),
      state.user ? el('div', { class: 'ios-cell' }, [
        el('span', { class: 'cell-label', text: '当前登录用户' }),
        el('span', { class: 'ios-value', text: state.user.login + '（' + state.user.name + '）' })
      ]) : null,
      el('div', { class: 'ios-cell-desc', text: '仓库信息来自已连接的仓库，如需修改请直接更新 content/config.json。' })
    ]);

    var tokRow = el('button', {
      class: 'ios-cell-btn', type: 'button', 'aria-label': '管理 Token 加密存储',
      onClick: function () {
        state.view = 'token';
        render();
      }
    }, [
      el('span', { class: 'cell-label', text: 'Token 加密存储' }),
      el('span', { class: 'chevron' }, [icon('chevron')])
    ]);
    var securityGroup = iosGroup('安全', [
      el('div', { class: 'ios-cell' }, [tokRow]),
      el('div', { class: 'ios-cell-desc', text: '把当前 Token 用密码加密后存入仓库，之后打开后台只需输入密码解锁，无需再粘贴长 Token。这个密码同时用于加密私密文章。' })
    ]);

    els.mainContent.appendChild(el('div', { class: 'settings-page' }, [
      siteGroup,
      urlGroup,
      commentsGroup,
      toolsGroup,
      repoGroup,
      securityGroup,
      el('div', { class: 'ios-save-row' }, [saveBtn])
    ]));
  }

  /* 更新仓库密码：先用旧密码解密已有密文（验证当前密码），通过后再用新密码重加密保存 */
  /* 用给定密码准备 private-key.json：已有则不动，没有则创建 */
  function ensureKeyFileWithPassword(password) {
    if (!privateCryptoReady()) return Promise.resolve(null);
    return loadPrivateKeyFile().then(function (file) {
      if (file) return null;
      return window.rlnCrypto.createKeyFile(password).then(function (res) {
        state.privateKeyFile = res.file;
        state.privateKeyLoaded = true;
        state.privateKey = res.key;
        state.privateKeyDirty = false;
        setPrivatePass(password);
        return res.file;
      });
    });
  }

  /* 改密码 = 换 Token 密文 + 重加密全部私密文章（任何一步失败都整体不提交） */
  function updateEncryptedToken(oldPass, newPass) {
    if (!state.encryptedToken) { toast('未找到已保存的加密 Token', 'error'); return; }
    if (!encSupported()) { toast('当前环境不支持加密（需 HTTPS）', 'error'); return; }
    setBusy(true);
    var tokenPayload = null;
    var newKeyFile = null;
    var newKey = null;
    var reencrypted = [];
    decryptToken(state.encryptedToken, oldPass)
      .then(function (token) { return encryptToken(token, newPass); })
      .then(function (payload) {
        tokenPayload = payload;
        return loadPrivateKeyFile();
      })
      .then(function (file) {
        if (!file) return null;
        if (!privateCryptoReady()) throw new Error('当前环境不支持加密（需 HTTPS）');
        return window.rlnCrypto.unlockKey(file, oldPass).then(function (oldKey) {
          var privates = state.index.posts.filter(function (p) { return p.private; });
          return window.rlnCrypto.createKeyFile(newPass).then(function (res) {
            newKeyFile = res.file;
            newKey = res.key;
            return Promise.all(privates.map(function (p) {
              return gh.getContent(p.path).then(function (text) {
                var parsed = md.parseFrontmatter(text);
                var payload = window.rlnCrypto.unfence(parsed.body);
                if (!payload) throw new Error('私密文件已损坏：' + p.path);
                return window.rlnCrypto.decryptJson(payload, oldKey).then(function (data) {
                  return window.rlnCrypto.encryptJson(data, newKey).then(function (np) {
                    reencrypted.push({ path: p.path, content: md.buildPrivateDoc(np) });
                  });
                });
              });
            }));
          });
        });
      })
      .then(function () {
        var files = [{ path: TOKEN_FILE, content: tokenPayload }];
        if (newKeyFile) {
          files.push({ path: PRIVATE_KEY_FILE, content: JSON.stringify(newKeyFile, null, 2) + '\n' });
          reencrypted.forEach(function (f) { files.push(f); });
        }
        return gh.commitFiles({
          message: newKeyFile ? '更新登录密码并重加密私密文章' : '更新加密的登录 Token',
          files: files
        });
      })
      .then(function () {
        setBusy(false);
        state.encTokenSaved = true;
        if (newKeyFile) {
          state.privateKeyFile = newKeyFile;
          state.privateKey = newKey;
          state.privateKeyDirty = false;
          setPrivatePass(newPass);
          toast('已用新密码更新 Token 并重加密 ' + reencrypted.length + ' 篇私密文章 ✓', 'ok');
        } else {
          toast('已用新密码更新加密 Token ✓', 'ok');
        }
        render();
      })
      .catch(function (err) {
        setBusy(false);
        var msg = (err && err.message) ? String(err.message) : String(err);
        if (msg.indexOf('加密数据') >= 0 || msg.indexOf('损坏') >= 0) toast('当前密码不正确', 'error');
        else toast('更新失败：' + msg, 'error');
      });
  }

  /* Token 加密存储子页面：独立页容纳密码输入 + 操作按钮，
     不占用设置页的「标签-值」单元格（密码框在单元格里太挤）。 */
  function renderTokenPage() {
    var g = state.cfg.github;
    var saved = state.encTokenSaved;

    var statusEl = saved
      ? el('div', { class: 'ios-cell-desc', text: '已保存：' + TOKEN_FILE + '（已加密）。修改密码需先验证当前密码，再用新密码重新加密，Token 本身不会改变。' })
      : el('div', { class: 'ios-cell-desc', text: '未保存。把当前 Token 用密码加密后存入仓库，之后打开后台只需输入密码解锁，无需再粘贴长 Token。' });

    var rows;
    if (saved) {
      rows = [
        iosCell('当前密码', el('input', { type: 'password', id: 'tokOld', autocomplete: 'current-password', maxlength: 128, placeholder: '验证当前密码', 'aria-label': '当前密码' })),
        iosCell('新密码', el('input', { type: 'password', id: 'tokPass', autocomplete: 'new-password', maxlength: 128, placeholder: '设置新解锁密码', 'aria-label': '新解锁密码' })),
        iosCell('确认新密码', el('input', { type: 'password', id: 'tokPass2', autocomplete: 'new-password', maxlength: 128, placeholder: '再输入一次确认', 'aria-label': '确认新解锁密码' })),
        statusEl
      ];
    } else {
      rows = [
        iosCell('解锁密码', el('input', { type: 'password', id: 'tokPass', autocomplete: 'new-password', maxlength: 128, placeholder: '设置解锁密码', 'aria-label': '解锁密码' })),
        iosCell('确认密码', el('input', { type: 'password', id: 'tokPass2', autocomplete: 'new-password', maxlength: 128, placeholder: '再输入一次确认', 'aria-label': '确认解锁密码' })),
        statusEl
      ];
    }
    var passGroup = iosGroup(saved ? '更新仓库密码' : '设置解锁密码', rows);

    var saveEncBtn = el('button', {
      class: 'btn-primary', type: 'button',
      text: saved ? '更新仓库密码' : '加密保存 Token 到仓库',
      onClick: function () {
        var oldV = document.getElementById('tokOld');
        var p1 = document.getElementById('tokPass');
        var p2 = document.getElementById('tokPass2');
        var oldPass = oldV ? oldV.value : '';
        var np1 = p1 ? p1.value : '';
        var np2 = p2 ? p2.value : '';
        if (saved && !oldPass) { toast('请输入当前密码', 'error'); return; }
        if (!np1) { toast('请设置新解锁密码', 'error'); return; }
        if (np1.length < 6) { toast('解锁密码至少 6 位', 'error'); return; }
        if (np1 !== np2) { toast('两次输入的密码不一致', 'error'); return; }
        if (saved) updateEncryptedToken(oldPass, np1);
        else saveEncryptedToken(np1);
      }
    });
    var clearEncBtn = el('button', {
      class: 'btn-danger', type: 'button', text: '清除已保存的加密 Token',
      onClick: clearEncryptedToken
    });
    if (!saved) clearEncBtn.disabled = true;

    els.mainContent.appendChild(el('section', { class: 'ios-page settings-page' }, [
      el('div', { class: 'token-nav' }, [
        el('button', {
          class: 'ios-back', type: 'button', 'aria-label': '返回设置', title: '返回设置',
          onClick: function () {
            state.view = 'settings';
            render();
          }
        }, [icon('back'), el('span', { text: '设置' })])
      ]),
      el('h1', { class: 'token-title', text: 'Token 加密存储' }),
      el('div', { class: 'ios-stack-desc', text: '当前仓库 ' + g.owner + '/' + g.repo + ' 的 Token 会用下面的密码加密后写入仓库。解密仅在浏览器内进行，密码不会上传，也永不写入磁盘。该密码同时是私密文章的加密密码——修改时会一并重加密所有私密文章。' }),
      el('div', { class: 'ios-stack' }, [passGroup]),
      el('div', { class: 'detail-actions' }, [saveEncBtn, clearEncBtn])
    ]));
  }

  /* ---------- 启动 ---------- */
  window.addEventListener('beforeunload', function (e) {
    if (editor && editor.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  function probeEncryptedToken() {
    // 后台通常与内容托管在同一仓库：先试本地静态读取，再退回公开 API 读取。
    fetch('../' + TOKEN_FILE).then(function (res) {
      if (!res.ok) throw new Error();
      return res.text();
    }).then(function (text) {
      if (text && text.trim()) {
        state.encryptedToken = text;
        state.encTokenSaved = true;
        showUnlockMode();
      }
    }).catch(function () {
      var src = state.sourceRepo;
      if (!src || !src.owner || !src.repo) return;
      gh.getContentPublic(src.owner, src.repo, TOKEN_FILE).then(function (text) {
        if (text && text.trim()) {
          state.encryptedToken = text;
          state.encTokenSaved = true;
          showUnlockMode();
        }
      }).catch(function () {});
    });
  }

  function boot() {
    document.addEventListener('click', closeAllMenus);
    /* 悬浮菜单是 fixed 定位，滚动/缩放时不会跟随页面，会跟触发按钮脱节；
       因此在滚动与缩放时直接收起（移动端常见做法） */
    window.addEventListener('scroll', function () { closeAllMenus(); }, true);
    window.addEventListener('resize', function () { closeAllMenus(); });
    fetch('../content/config.json').then(function (res) {
      if (!res.ok) throw new Error();
      return res.json();
    }).then(function (cfg) {
      if (cfg && cfg.github) {
        gh.config({ owner: cfg.github.owner, repo: cfg.github.repo, branch: cfg.github.branch || 'main' });
        state.sourceRepo = {
          owner: cfg.github.owner,
          repo: cfg.github.repo,
          branch: cfg.github.branch || 'main'
        };
      }
    }).catch(function () {}).then(function () {
      var t = gh.snapshot();
      if (t.owner && t.repo) {
        els.connectTargetText.textContent = t.owner + '/' + t.repo + ' @' + (t.branch || 'main');
        els.connectTarget.hidden = false;
      }
      var savedToken = readSession('adminToken');
      if (savedToken) {
        // 独立登录页已把 Token/仓库写入 sessionStorage：自动连接，成功后直接进入工作区
        els.connectView.hidden = false;
        els.workspace.hidden = true;
        els.connectError.hidden = true;
        els.connectMeta.hidden = false;
        els.connectMeta.textContent = '正在连接 GitHub…';
        connect(savedToken, readSession('adminRepo'));
      } else {
        showConnect();
        probeEncryptedToken();
      }
    });
  }

  boot();
})();
