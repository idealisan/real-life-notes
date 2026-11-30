# 需求与工作记录

本文件集中记录**工作需求**：已规划/待办、已知问题（Bug 跟踪）、已完成的功能决策。工作准则与纪律见 `AGENTS.md`。

> **需求来源**：功能缺口、待补能力的完整清单与优先级见 **`docs/requirements-analysis.md`**（需求分析文档，后续迭代需求唯一来源）。本文档只记录已被采纳、进入执行的具体条目。

## 已规划/待办

- **R33 列表区域白底 ✅ 已完成（2026-11-30）**：列表页（含首页/分类/归档/标签）的 `#view` 区域使用卡片色（浅色模式为白色）背景，页面整体背景（`body` / `--bg-page`）与详情页保持不变。仅加 CSS（`#view:has(.list-head)`），不改 DOM 与交互。深色模式下跟随 `--bg-card` 为深色卡片，不刺眼。
- **R32 列表页分页扩容 ✅ 已完成（2026-11-30）**：列表页每页条数由 8 提升到 20（`assets/js/site.js` 与 `tools/prerender.js` 的 `PAGE_SIZE`），减少翻页次数；预渲染静态页按 20 条/页重新生成，前端动态分页与静态快照保持一致。全站 293 篇公开文章由 37 页降为 15 页。
- **R31 阅读区去卡片化**：文章正文去掉边框/圆角/背景/阴影，纯文本展示；列表页去掉每篇文章的圆角矩形卡片外观，列表区域保持页面背景且不留外边距，条目之间只用浅色横线分隔。只改 CSS。✅ 已完成（2026-11-28）
- **R30 归档列表两行布局 ✅ 已完成（2026-11-28）**：归档页每条改为「第一行标题（含置顶徽标），第二行日期 + 摘要」；摘要允许换行，不再与标题横排或被 `nowrap` 截断，提升窄屏/手机适配。只改渲染与 CSS，不改数据与交互。
- **R29 图标视觉统一（去装饰性 Emoji → 内联 SVG）✅ 已完成（2026-11-28）**：favicon 与页内 Logo 改用独立 SVG 文件（`assets/icon.svg` / `assets/admin-icon.svg`，带 `?v=2` 破浏览器 favicon 缓存）；主题按钮占位、空状态、私密锁、代码复制按钮、后台搜索图标换成统一描边的内联 SVG。**分类标签页（笔记/生活/工作）不显示任何图标**：彻底移除 Emoji、SVG 与 `icon` 字段/输入框；编辑器 Emoji 插入面板与 `← → ✓ ✕ ↺` 等单色符号保留。**约束：只改视觉，不改交互。**
- **R14 管理后台 PWA（仅后台）**：`admin/manifest.webmanifest` + `admin/sw.js` + `admin/pwa-register.js`，后台可安装、离线可开；公共站点（首页/阅读页/404）保持普通 HTML，不注册 SW。详见 `docs/requirements-analysis.md`。**布局约束：不得改动前后台样式，PC 浏览器后台外观须与普通 HTML 一致。**
- **决策（2026-08-09）**：原 R01–R13、R15–R28 等其余待规划需求**全部删除、不再实现**，后续迭代仅聚焦 R14。

## 已知问题（待修 Bug）

1. ~~**详情页 TOC sticky 悬浮与正文重叠**~~（已修复 `04b8aba`）：正文阅读时展开目录（`<details class="toc">`）后往下滚动，目录 sticky 悬浮在页面上方、不随滚动消失，与正文排版重叠。桌面端 `≥980px` 的 `.detail-body .toc { position: sticky; … }` 效果不正确。**已移除该 sticky 规则**（`.toc` 恢复普通文档流）。
2. ~~**详情页顶部标签点击无效果**~~（已修复 `08acaee`）：正文阅读（`post.html?p=…`）时点击详情头部的标签/分类导航，页面无变化。**根因**：`catLink()` 的 `onClick` 无条件 `preventDefault()` + `render()`，而 `render()` 在 `MODE==='post'` 只会重渲染当前详情页。**已修复**：`catLink()` 与 `tagLink()` 在 `MODE==='post'` 分支改为 `window.location.href` 显式跳转；列表页仍原地渲染。测试：`test-post.js`。
3. **首页顶部分类导航激活态样式不刷新**：在首页（`index.html`）点击顶部「分类」标签后，筛选功能正常，但激活项高亮样式不跟随实际选中的分类刷新（停留在页面初次加载时 URL 对应的分类）。正文阅读页（`post.html`）无此问题（导航点击为整页跳转，每次加载重建导航）。**根因**：`catLink()` 的 `onClick` 只调用 `render()`，而 `render()` 从未重新渲染分类导航（`renderCats()` 只在 boot 与 popstate 时执行），`.cat-nav a.active` 停留在初次渲染值。**修复**：在 `render()` 开头调用 `renderCats()`，使任何 `state.cat` 变化都同步到导航激活态。测试：`test-site2.js` 断言点击「生活」分类后 `#catNav a.active` 为该分类。

## 已完成功能决策（历史，勿回退）

### 私密文章（R15，整篇端侧加密）
- **加密范围**：`{title,tags,date,updated,cover,body}` 整体 JSON → AES-256-GCM；仓库里没有任何明文元数据。文件固定为 `content/private/<12位hex>.md`，frontmatter 只有 `private: true`，正文是一个 ````rln-enc``` 密文块。
- **索引**：`content/index.json` 条目只允许 `{"path": "...", "private": true}`，不得带 title/date/tags/category/excerpt/content（索引是公开文件）。
- **密钥**：由**后台解锁密码**经 PBKDF2-SHA256(120000) 派生一次，得到全站唯一内容密钥；salt 与 verifier 存在 `content/private-key.json`（无前导点，前台要能 fetch）。**不新增第二个密码、也不弹"设置私密密码"**：登录解锁后台时静默派生，密钥文件在首次发布私密文章的同一次提交里自动创建；用 Token 直接登录（未输入密码）时私密条目显示为锁定并提示改用密码登录。密码只存内存与 `sessionStorage['rln-private']`。
- **前台**：`isListed(p)=!p.draft&&!p.private` 统一过滤列表/归档/标签/搜索/随机/上下篇/相关/双链/反链；私密页 `robots=noindex`，不输出 description/og/JSON-LD/评论/分享/上下篇/相关；标题固定显示「私密文章」。直链需输入密码，在本机解密后渲染。
- **后台**：编辑器「私密」开关；编辑前须解锁；私密模式禁用 localStorage 自动保存；列表显示锁徽标与「已加密 · 需解锁查看」；`bulkAction`/`bulkMoveCategory` 跳过私密条目；RSS/sitemap 排除私密。
- **改密码**：`updateEncryptedToken` 在换 Token 密码时原子重加密全部私密文章并重写 `private-key.json`（一次 commit，失败则整体不提交）。
- **顺带修复**：`post.html?p=./content/x.md` 曾可绕过索引直接读取任意同源文本；现在 `p` 必须是 `content/<目录>/*.md` 且精确命中 index，raw 回退分支复核 `draft`/`private`。
- **复用**：新增 `assets/js/crypto.js`（`window.rlnCrypto`），后台 Token 加密改为薄封装，payload 结构不变、旧 `.admin-token` 无需迁移。
- **测试**：`test-private-crypto`、`test-private-site`、`test-private-admin`、`test-private-admin2`、`test-public-smoke`。

### MPA 重构（公开站点 SPA/hash 路由 → 传统多页面 + query 参数路由）
- 列表：`index.html`；分类/搜索/翻页/归档：`index.html?cat=…&q=…&page=2&view=archive`（全部查询参数，不用 hash）。
- 详情：`post.html?p=content/notes/slug.md`（读 `content/index.json`，索引内嵌 `content` 正文，旧索引回退 fetch raw）；无 `p` 参数/未知路径/草稿 → 404 提示；`404.html` 兜底。
- 页内锚点原生可用：`post.html?p=…&#heading`；TOC 用 `href="#id"` 原生跳转。
- `site.js` 按页面路径自动检测模式（`MODE = location.pathname…==='post.html'`）；列表页筛选变化用 `history.replaceState(null,'',buildListUrl())` 同步 URL、监听 `popstate` 重渲染；详情页内标签链接 `index.html?q=…`、列表页标签点击 `preventDefault` + 原地渲染。
- 全部内部链接（卡片、上一篇/下一篇、相关文章、标签、归档、TOC）与 RSS/sitemap 链接均为 `post.html?p=` / `index.html?…` 形式。
- 测试：`test-post.js`（详情/404/草稿/无参）、`test-site2.js`（列表/搜索/IME/归档/popstate）、`test-index-content.js`（索引内嵌/raw 回退）等。

### 评论系统（基于 GitHub Issues，路线 B）
- 实现方式：原生 GitHub Issues 评论，**零第三方服务、零外部脚本**。`post.html` 详情页底部渲染评论区：`GET api.github.com/repos/{owner}/{repo}/issues?labels=评论&state=all` → 按 `title === 文章路径` 匹配 Issue → 展示 Issue 正文 + 全部回复；未建 Issue 时显示「写第一条评论」链接（预填标题+标签跳转 GitHub 创建）。
- 门控：`config.comments = { enabled, label }`，**默认关闭**；后台站点设置可开关并配置标签。
- CSP：公共站点 `connect-src` 放行 `https://api.github.com`（仅为评论读取，仍无第三方脚本）。
- 测试：`test-comments.js`。

### 搜索框手动提交（替代自动搜索）
- 自动搜索（input 防抖 + IME 组合事件处理）在真实浏览器中表现不佳、且每次整页重渲染开销大。**改为普通 `<input type="search">` + 「搜索」按钮的手动提交**（`.search-form` 表单 `onsubmit`）。
- 输入框**不绑定任何 `input`/`keydown`/`composition*` 监听**，天然 IME 安全。
- 仅表单提交（点按钮或输入框内回车）时执行 `render()`，并重置 `page/view/cat`、同步 `q=` 到 URL。
- 标签/分类点击仍是独立链接（`index.html?q=`/`?cat=`），`preventDefault` + 原地渲染不变。
- 后台编辑器列表的过滤框仍保留防抖（内存过滤、开销小）。
- 测试：`test-site2.js` 搜索断言全部改为「输入不触发 + 提交才过滤 + IME 不干扰」。

### 相对路径支持
- **`site.url` 为空时全部使用相对路径**，不再按 `github.owner/repo` 推导 `https://<owner>.github.io/<repo>/`——适配 GitHub Pages 多仓库/子路径部署。
- `admin.js`：`siteBaseUrl()` 无 `site.url` 时返回 `''`；`absUrl(path)`（base 为空 → 直接 `path`）与 `homeUrl()`（base 为空 → `index.html`）；RSS、sitemap、robots.txt 均经这两个函数生成，无前导 `/`。
- 公开站点内部链接本就是相对路径，canonical/og:url 用 `location.href` 天然正确。
- 后台站点设置「站点地址」占位提示改为「留空则用相对路径」。

### 社交分享与 SEO 元数据
- og:image 自动取正文首图（相对路径解析为绝对 URL），无图/非详情页清空；og:site_name 动态取自配置。
- twitter:title/description/image/card 随内容更新（有图时 `summary_large_image`）。
- 详情页设置 `article:published_time`/`article:modified_time`；JSON-LD `BlogPosting` 含 `image` 与 `author`（`site.author`）。
- RSS 全文输出绝对化图片/链接（`site.url` 已配置时）；`index.html`/`post.html` 增加 RSS 自动发现 link。
- sitemap 增加归档/标签页 URL。

### 其他已完成的细节
- 列表卡片显示阅读时长（`index.json` 内嵌正文时按字数估算）；搜索命中正文时显示命中上下文片段并高亮。
- 归档视图支持分类过滤（`?view=archive&cat=…`），分类列表页有「该分类归档」链接。
- 分页链接保留 `q`/`cat` 过滤参数（`buildListUrl(pageOverride)`）；搜索态副标题有「清除 ✕」链接。
- `externalizeLinks` 移除硬编码的 `idealisan.github.io` 域名判断（消除多租户耦合）。
- 后台设置新增「作者」字段与「重新生成 RSS/站点地图/robots」按钮；文章列表新增「查看」按钮。
- 主题切换（亮/暗/跟随系统，`assets/js/theme.js`）已在全部页面启用。
- 键盘快捷键：列表页 `/` 聚焦搜索；详情页 `←`/`→` 上一篇/下一篇（输入态或有选区时不触发）。
- 404 页（详情/草稿/无参）内嵌搜索框，可直接搜索而非死胡同。
- 搜索匹配范围含分类标签（按分类中文名可搜到该分类文章）；`index.html`/`post.html` 增加 RSS 自动发现 link。

### 后台文章管理增强
- 文章列表新增「字数」列（索引内嵌正文时按 CJK+拉丁词统计）。
- 文章列表支持**复选框多选** + 批量操作条：批量发布 / 批量存草稿 / 批量删除（一次 commit 原子完成；索引未内嵌正文的旧文章自动先读取 raw 再重写 frontmatter）。
- 详情页新增「复制原文」按钮：一键复制含 frontmatter 的 Markdown 源文。
- RSS item 增加 `<author>` 标签（取 `site.author`，未配置则省略）。
- 无障碍：`focus-visible` 焦点环、`prefers-reduced-motion` 减少动效（含详情页 smooth scroll）。

### 后台连接页支持多种仓库地址格式
- 目标仓库输入框可直接粘贴 **浏览器地址栏 URL**、**HTTPS 克隆 URL**、**SSH 克隆 URL**（含 `ssh://git@…`）、裸 `owner/repo`、`/tree/branch` 指定分支、尾斜杠。
- 输入时 200ms 防抖**实时识别提示**（「已识别：owner / repo @branch」或「无法识别为 GitHub 仓库地址」）。
- 解析器 `parseRepoAddress`：依次处理 `scheme://host/` 前缀、`git@host:…` scp 风格前缀，去 `.git` 后缀与尾斜杠，识别 `/tree/<branch>`；`https://github.com` 等无仓库路径输入视为无效。
- 测试：`test-repourl.js`（三种格式 + ssh:// + 裸地址 + /tree/dev + 尾斜杠 + 无效输入）。

### 置顶文章（pinned）
- frontmatter / 索引新增可选 `pinned: true`；后台编辑器新增「置顶」复选框，保存时写入 frontmatter 与 `index.json`。
- 列表（含分页前）排序：置顶优先（置顶内部仍按日期倒序），搜索态仍按相关性排序；归档按日期不变，但带「置顶」标记。
- 列表卡片与后台文章表显示「置顶」徽标；批量发布/转草稿保留 pinned 字段。
- 测试：`test-pinned.js`（排序 + 徽标）、`test-admin.js`（index/frontmatter/徽标断言）。

### 空仓库（409/404）连接流程修复
- **Bug**：全新空仓库（无初始提交）`GET /git/refs/heads/<branch>` 返回 **409 Conflict**（Git Repository is empty），旧代码只把 404 当作空仓库，导致连接直接报错中断。
- **修复**：`gh.getBranchRef` 将 404 与 409 都视为「无分支」返回 `null` → `state.emptyRepo=true`，不再报错。
- **体验**：连接空仓库后**自动跳转「设置」页并直接展示「初始化仓库」面板**（此前落在文章列表、初始化入口藏在设置里）；文章列表页的空仓库横幅附带「去初始化 →」按钮；初始化成功后自动回到文章列表。
- 测试：`test-empty409.js`（409 连接自动进初始化视图 + 一键初始化全流程 + 成功后回到文章列表）、`test-init.js`（同步改为自动跳转断言）。

### 代码块行号（详情页）
- 详情页多行代码块按行包裹 `.cline`，CSS `counter` 生成行号，覆盖 highlight.js 高亮（保留 hljs span）。
- 单行代码不加行号；复制按钮仍取 `textContent`（每行末补 `\n`，最后一行不加，原有去尾换行逻辑兼容）。
- **Bug 修复**：初版遍历 `code.childNodes`（live NodeList）时因 `appendChild` 移动元素节点导致迭代跳过文本节点，行号与文本内容损坏；改为先 `slice` 快照再分组，且未满两行时不改动原 DOM。
- 测试：`test-welcome.js`（多行代码 clines≥3 + hljs 高亮并存）、`test-post.js`（单行代码无行号）。

### 首页标签点击改为真实导航（与内容页一致）
- **问题**：首页（index.html 列表态）点击标签（卡片标签 / 标签云）此前用 `e.preventDefault()` + 就地 `render()` 过滤，未真正刷新页面；内容页（post.html）点击标签是 `window.location.href` 真实跳转。
- **修复**：`tagLink` 与 `renderTags` 标签云统一改为 `e.preventDefault(); window.location.href = href`（跳转 `index.html?q=<tag>`），与内容页行为一致；列表/详情共用同一 `tagLink`，删除 MODE 分支。
- 测试：`test-site2.js` 卡片标签点击改为断言「触发 MPA 导航 + 不就地过滤」，并过滤 jsdom 的 `Not implemented: navigation` 提示。

### 顶部分类导航改为真实 URL 跳转
- **问题**：首页（index.html）顶部标题栏的分类导航（如 笔记/生活/工作）点击时用 `e.preventDefault()` + 就地 `render()` 切换，不触发任何网络请求；正文阅读页（post.html）点击同类链接是 `window.location.href` 真实跳转。
- **修复**：`catLink` 统一改为 `e.preventDefault(); window.location.href = href`（`index.html?cat=<分类>` / `index.html`），与内容页一致，点击即发起新的页面加载；删除 MODE 分支。
- 测试：`test-site2.js` 分类导航点击改为断言「触发 MPA 导航 + 不就地过滤」，分类筛选效果改由 `replaceState('index.html?cat=life') + popstate`（模拟导航到达）验证。

### 代码资源版本化目录（解决 CDN 缓存旧版本）
- **问题**：站点经 Cloudflare 代理访问（`prevoclxd.809030.xyz` → 本机 8080）时，`assets/js/*.js`、`assets/css/*.css` 被 Cloudflare 按默认策略缓存（`max-age=14400`，约 4 小时），代码改动后浏览器仍拿到旧 JS/CSS；`index.html` 是 `DYNAMIC` 不缓存。
- **方案（架构变更，取代 `?v=` 手动版本号）**：所有会被 CDN 缓存的**代码资源**（js / css；vendor 第三方库固定版本不变、不版本化；用户内容如图片、markdown 及每次发布都会重写的用户数据 `config.json`/`content/index.json` 一律**不**进版本目录）统一复制到 **`assets/v<改代码的unix时间戳>/`** 目录；`index.html`/`post.html`/`404.html`/`admin/index.html` 统一引用该目录下的资源。
- **版本目录名** = 各代码资源源文件 mtime 的最大值（unix 秒），同一批改动共用一个版本目录；换版本时删除旧版本目录，仓库只保留当前版本（旧 CDN 缓存按 TTL 自然过期）。浏览器/CDN 请求新 URL → 必然 MISS → 立即拿到新代码，无需手工递增版本号。
- **工具**：`tools/version-bump.js`。改完代码后运行 `node tools/version-bump.js`（幂等：时间戳与内容指纹都一致才跳过；同时比对版本目录内文件内容防"同秒改动"失效），再 `git add -A && git commit && git push` —— 保证 HTML 与版本目录在**同一个提交**里上线。`--dry-run` 只预览不写入。
- 验证：`curl -I https://prevoclxd.809030.xyz/assets/v<ts>/site.js` 返回新内容；旧 URL 不再被引用。

### 图片上传二进制通道修复
- **Bug**：后台 `uploadImage` 用 FileReader 把图片转成 base64 字符串后，经 `gh.commitFiles` 直接写入 tree 的 `content` 字段，而该字段按 **UTF-8 文本**写入 → 仓库里的 `.png` 文件实际存的是 base64 文本，浏览器拿到 `content-type: image/png` 却无法解码显示。
- **修复**：`gh.commitFiles` 支持 `{ binary: true }`（与 `commitInitial` 一致），二进制文件改走 `POST /git/blobs`（`content` + `encoding: "base64"`）拿到 blob sha，tree 条目引用该 sha；`uploadImage` 传 `binary: true`。已损坏的图片（当时位于 `assets/images/`，现已随结构迁移到 `content/images/`）解码还原为真实 PNG。
- 测试：`test-binary.js`（mock fetch，断言调用序列 refs→commit→blobs→trees(引用 blob sha)→commits→PATCH refs）。

### 空仓库初始化失败修复（Git Repository is empty 409）
- **Bug**：全新空仓库（无任何提交）点「一键初始化」报 `初始化失败：Git Repository is empty.（HTTP 409）`。GitHub 的 Git Data API（blobs/trees/commits/refs）在零提交仓库上直接返回 409，无法创建首个提交；官方文档要求先用 Contents API（`PUT /contents/{path}`）引导出一个首个提交。
- **修复**：`gh.commitInitial` 改为先探测分支 ref —— 若不存在（404/409），先用 Contents API 写 `README.md` 创建首个提交拿到基线 sha；然后走 blobs/trees（空仓库不带 `base_tree`，全量替换）→ commits（`parents=[基线]`）→ `PATCH refs`（改为更新而非创建 ref，兼容已存在分支）。仓库已有内容时保留 `base_tree` 增量写入。
- 测试：`test-init-commit.js`（空仓库：409→README 引导→无 base_tree→parents=[引导提交]；非空：带 base_tree→parents=[HEAD]）。

### 仓库匹配校验（当前仓库 ≠ 预览目标仓库时拦截）
- **问题**：站点不一定部署在 GitHub Pages（也可能经 Cloudflare/自定义域名指向后台所在站点），后台无法只靠 URL 判断「当前管理仓库」；若用户在 A 仓库部署的后台里连接了 B 仓库发布内容，「查看」链接会生成指向 B 的 URL，而 B 并没有站点，预览必然失败。
- **方案**：**当前管理仓库以数据记录** —— `content/config.json` 的 `github{owner,repo,branch}`，连接时从 `gh.snapshot()` 强制同步为该仓库（连接即覆盖），一键初始化新仓库时同样正确写入。
- **匹配判定** `repoMismatch`：后台启动时把本地 `../content/config.json` 读到的宿主仓库记为 `state.sourceRepo`（后台部署位置）；若 `site.url` 为空 → 用 `sourceRepo` 与当前仓库比对；若 `site.url` 是 `https://<owner>.github.io/<repo>` → 解析比对；自定义域名无法自动判定 → 信任用户在设置中填写的 `site.url`。
- **拦截**：不匹配时页面顶部显示警示横幅（可关闭，改连接/改 `site.url` 后自动恢复），并阻止「查看」与发布/保存操作（`assertRepoTargets`）。
- **便捷**：设置页新增「填入 GitHub Pages 地址」按钮，按当前仓库一键填 `https://<owner>.github.io/<repo>/`。
- 测试：`test-repo-mismatch.js`（同仓库可查看、异仓库横幅+拦截、填地址保存后恢复）。

### 用户内容与代码/项目资源分离（目录结构调整）
- **问题**：用户内容（markdown、上传图片、站点配置、派生的 RSS/sitemap/robots）与代码/项目资源混放在仓库根与 `assets/` 下：`assets/images/`（图片在代码资源目录里）、根目录 `config.json`/`rss.xml`/`sitemap.xml`/`robots.txt` 与页面 HTML 平级。
- **方案**：全部**用户内容**统一收进顶层 `content/` 目录，与代码完全分离：
  - `config.json` → `content/config.json`（站点启动/后台 boot 改读该路径）
  - `assets/images/` → `content/images/`（上传与历史内容引用同步迁移）
  - `rss.xml`/`sitemap.xml`/`robots.txt` → `content/`（后台随发布重建时写入 `content/`；HTML 的 RSS 链接改为 `content/rss.xml`）
  - `content/index.json` 与 `content/<分类>/<slug>.md` 位置不变（`posts[].path` 语义不变）
- `assets/` 现在只放代码（`js/`、`css/`、`vendor/`、版本目录 `v<ts>/`）；页面 HTML、`admin/`、`tools/`、`docs/` 为项目资源。
- **影响**：RSS/站点地图/robots 从根路径移到 `content/`；爬虫默认抓取根 `/robots.txt` 会 404（视为不限制，可接受）；`initRepo` 复制源仓库时 `content/` 整体跳过（本来就是用户内容）。
- 验证：jsdom 集成测试全绿；代理线上 `content/config.json`、`content/images/`、版本化资源均 200，旧根路径 404。

### 管理后台 iOS 原生化改版（Tab 栏 / 列表管理 / 设置分组）
- **问题**：后台在手机上仍是"桌面页面缩水"——文章/分类为原生 select 过滤 + 横向表格、设置页字段排版乱（站点地址 `input[type=url]` 未纳入 base.css 样式导致输入框极小、GitHub Pages 填入按钮过大、评论是原生 checkbox、保存/重新生成按钮堆一起），设置页宽度不适配视口（左右留白/漂移）。
- **方案**：
  - **底部 Tab 栏**：`.side-nav` 改 iOS 图标+文字的 tab（🏠主页 / 📄文章 / 🗂️分类 / ⚙️设置）；最左「主页」点击跳回站点前台 `../`（编辑器 dirty 时先确认）；桌面端（≥761px）恢复为顶栏内横向文字导航。
  - **文章页**：iOS 大标题「文章」+ 计数；右上角「＋」圆形新建按钮与「🎚️」筛选按钮；iOS 圆角搜索栏；分类过滤改为可左右横滚的标签行（「全部」最左，`.chip` 激活态高亮）；列表为 iOS 分组卡片（`.post-list`/`.post-cell`：勾选 + 点击行进入编辑 + 分类·日期·字数副行 + 状态/编辑/查看/删除）；筛选按钮弹出**底部 Sheet**（`.bottom-sheet`：状态分段「全部/已发布/草稿/置顶」+ 完整性检查/重置筛选）。桌面端保留原表格 + 工具栏（select 过滤、批量操作）。
  - **分类页**：移动端 iOS 分组列表（`.cat-cell`：图标+名称+id·文章数 + 内联编辑字段 + 保存/删除）；「＋」新建分类聚焦 `.cat-add` 表单。桌面端保留 `.cat-head`/`.cat-row` 网格。
  - **设置页**：改为 iOS 分组表单（`.settings-page` max-width 680px 居中自适应）——「站点信息 / 访问地址 / 评论 / 维护 / 仓库信息 / Token 加密存储」分组卡片，单元格 label 左、输入右对齐；**评论开关改 iOS Toggle**（`.switch`，UISwitch 风格，`role="switch"`）；**GitHub Pages 地址按钮改魔法棒 ✨ 图标**（`.ios-wand`，`aria-label="填入 GitHub Pages 地址"`）并配说明文字；保存设置为全宽主按钮置底。
  - **宽度修复**：`input[type="url"]` 补入 base.css 样式清单（修复 URL 输入框过小）；`.admin-page --maxw` 1280→980px，`body.admin-page { overflow-x: hidden }` 防横向漂移；设置页 680px 居中。
- **后续修复（iPhone 实测）**：
  - **底部 Tab 栏钉在页面顶部**：根因 `.side-nav` 内嵌在带 `backdrop-filter` 的 `.admin-topbar` 里，`backdrop-filter` 会让该元素成为 `position:fixed` 后代的**包含块**，于是 `bottom:0` 相对的是 topbar 而不是视口。对策：把 `.side-nav` 移出 `.admin-topbar`，成为 `#workspace` 直接子元素；桌面 media 改为独立居中导航行。
  - **iPhone 上仍可左右滑动**：`html { overflow-y: scroll }` 会让 `overflow-x` 计算为 `auto`（等于可横向滚动），而 body 上的 `overflow-x: hidden` 在 iOS Safari 无法阻止 html 视口横向拖拽。对策：`html { overflow-y: scroll; overflow-x: hidden }`，并在 `@supports (overflow-x: clip)` 下改用 `overflow-x: clip`（不产生滚动容器，最彻底）。
  - **emoji 图标换内联 SVG**：Tab 栏（主页/文章/分类/设置）、「＋」新建、筛选 🎚️、魔法棒 ✨ 全部改为 `icon()/ICONS` 内联 SVG（`stroke=currentColor` 跟随文字颜色，尺寸由 `.icon svg` 控制），消除 emoji 各平台字体差异与潜在溢出。
  - **Token 加密存储改为独立子页**：设置页不再直接放密码输入（单元格里太挤），改在「安全」分组留「Token 加密存储」入口行（chevron），点击进入 token 视图（`.ios-back` 返回 + 大标题 + 密码/确认/保存/清除 + 状态说明）；保存/清除后 `render()` 停留在该页刷新状态与按钮文案（`更新加密 Token`）。
- 测试：`test-admin-layout.js` 重写为 65 项（Tab 4 个、iOS 大标题/搜索栏/标签行、`post-cell` 列表、筛选 Sheet 打开/分段/完整性检查、分类 `cat-cell`、设置分组/魔法棒/Toggle/保存按钮、Token 入口行与独立子页往返）；`dbg-admin-desktop.js` 8 项；`test-enc-token.js` 17 项；`test-login-flow`/`test-repo-mismatch` 同步更新后全绿。
- **第二批（iOS 交互规范）**：
  - **编辑器菜单下拉超屏**：`.menu-dropdown` 原来是 `absolute; left:0`，触发按钮靠右时下拉会超出屏幕右/下边缘。改为展开时按触发器位置用 `fixed` 定位并钳制到视口内（`positionMenuDropdown`，右缘 ≥6px、下缘 ≥8px）。
  - **编辑器输入框不统一**：标题/分类/日期/文件名等圆角矩形宽度高度不一（`select`/`datetime-local` 原生外观差异）。统一为 `height:46px`、同一内边距、`width:100%` 铺满；`select` 用 `appearance:none` + 自定义 SVG 下拉箭头，`datetime-local` 保持原生但高度统一。
  - **编辑器复选框改 iOS Switch**：草稿/置顶两个 checkbox 改为 `.switch` Toggle（`iosToggle`，`role="switch"`），行内 label 左、开关右（`.ios-check-row`）。
  - **文章列表行去掉操作按钮**：`.post-cell` 不再直接放 编辑/查看/删除，右侧改为 chevron（`>`），点击整行进入**详情页**（`post-detail` 视图：返回 + 大标题 + 文章信息分组（分类/状态/日期/字数/标签/文件）+ 查看页面链接 / 进入编辑主按钮 / 底部红色「删除文章」）；草稿详情不提供预览、显示「仅自己可见」提示。桌面端表格保留原操作按钮。
  - **文章列表全选/多选**：`.bulk-bar` 顶部常驻「全选」复选框 + 已选计数，勾选后出现批量发布/存草稿/移动/删除/取消选择。
  - **分类页改简洁列表**：`.cat-cell` 不再内联展开编辑字段，改为「图标 + 名称 + id·文章数 + chevron」的紧凑行（同一卡片分组、行间分隔线），点击进入**分类详情/编辑页**（`cat-detail` 视图：分类信息 + 编辑字段（名称/图标/描述）+ 保存修改主按钮 + 红色「删除分类」）。
  - **Token 子页操作按钮移出卡片**：`加密保存 Token 到仓库` 与 `清除已保存的加密 Token` 不再放进白色圆角分组卡片，改为页面底部 `.detail-actions` 全宽大按钮（左右保持正常边距），清除按钮红色（`.btn-danger`），未保存时置灰。
  - 测试：`test-admin-layout.js` 扩至 84 项（菜单 fixed 定位、编辑器 Switch、行 chevron + 详情页往返、全选、分类详情页、Token 按钮在卡片外）。

- **第三批（底部 Tab 悬浮化 + 全选入口 + 分类新建收折 + 子页空白修复）**：
  - **底部 Tab 栏改 iOS 26 悬浮胶囊**：原 `.side-nav` 通栏浅灰（`--bg-page`）贴在页面底部、与页面背景几乎同色难分辨。改为左右全圆角的独立气泡长条：`left:50%; transform:translateX(-50%)` 居中、`width:min(calc(100% - 24px), 440px)`、`border-radius:999px`、`bottom:calc(6px + var(--safe-bottom))` 与浏览器工具条留 6px 间隙、背景用 `--bg-card`（与页面 `--bg-page` 区分开）、加 `0.5px` 边框与投影，视觉上"悬浮、独立"；桌面端媒体查询重置回顶栏内居中原状。
  - **全选/反选移入文章页标题栏**：列表区批量条里的「全选」复选框移除（移动端），改为标题栏「筛选」按钮左侧新增一个全选图标按钮（`icon('checklist')`）：未选→全选当前列表；已全选→全部取消（title 栏按钮高亮 `.ios-icon-btn-on`）。批量操作条只保留「已选 N 篇 + 批量发布/存草稿/移动/删除/取消选择」，未选择时不显示。桌面端批量条保留原「全选」复选框。
  - **分类页新建表单默认隐藏**：`新建分类` 表单不再一进来就摊在列表上方，默认 `hidden`，点右上角「＋」展开（再点收起），展开后自动聚焦第一个输入框。
  - **进入子页先回到顶部（修复"空白需滚动"）**：从长页面底部（如设置页滚到底再点 Token 加密存储）切到短子页时，iOS Safari 保留滚动位置导致新页面上方空白、必须滚动才出现。修复：`render()` 里记录 `lastRenderedView`，视图切换时 `window.scrollTo(0,0)`（加一帧保险），同视图重渲染不跳顶。
  - 测试：`test-admin-layout.js` 扩至 94 项（胶囊 Tab 样式断言、title 栏全选按钮位置/全选反选往返/批量条、分类表单默认隐藏与＋展开收起、进入 Token 子页 scrollTo 被调用）；`dbg-admin-desktop.js` 恢复 8 项全绿。

- **小屏视口自适应（iPhone SE 320px 无横向滚动）**：
  - **查证**：iPhone SE（1 代）竖屏 CSS 视口宽 = **320px**（iPhone 5s 同尺寸，DPR 2），SE（2/3 代）= **375px**（[firt.dev/viewports](https://firt.dev/notes/viewports/)）。`<meta viewport width=device-width,initial-scale=1>` 已在，故页面必须在不缩放、不左右滚动的前提下塞进 320px。
  - **系统性做法（不再用 overflow-x 掩盖）**：`overflow-x: hidden/clip` 只能把溢出裁掉、看不到根因，且不能算"适配"。改为让布局真正塞进视口：
    - `base.css` 系统级块：`html { width:100% }`；`body { width:100%; max-width:100%; word-break:break-word }`（word-break 是**继承属性**，一条规则覆盖全部后代文本，长 URL/长路径自然断行）；`img, video, iframe, canvas, svg { max-width:100%; height:auto }`（媒体永不撑破容器）。
    - 栅格/弹性统一收紧：`.field-row`/`.cat-add-grid` 用 `minmax(0,1fr)`；`.ios-titlebar` 等 flex 容器子项 `min-width:0`；`.editor-menubar` `width:100%`；`.container` 显式 `width:100%`。
    - 具体组件仍保留 `overflow-wrap:anywhere`（其能影响 min-content 收缩，与 word-break 互补）。
  - **根因修复（真实溢出点）**：实测（WebKitGTK 320px 逐视图扫 `scrollWidth`）唯一把 body 撑到 335px 的元素是连接表单里给密码管理器用的隐藏用户名输入框 `#adminUser.visually-hidden`：base.css 的 `input[type="text"] { width:100% }` 特异性高于 `.visually-hidden`，把 1px 隐藏框撑成 320px，绝对定位后探出右缘 15px。修复：`.visually-hidden` 改为带 `!important` 的标准 a11y 写法（保底 1px），并把 `.connect-form input` 全宽规则收窄为 `:not(.visually-hidden)`。
  - **代码块防误伤**：`body { word-break: break-word }` 是继承属性，会继承进 `pre`/`code`，把长代码行的最小内容宽度压成容器宽（长行可能被裁且无法横向滚动）。修复：`pre, pre code { white-space: pre; word-break: normal; overflow-wrap: normal; }` 复位，长代码行保持原样溢出，交给 hljs 的 `pre code.hljs { overflow-x: auto }` 横向滚动查看（实测 code.scrollLeft 可滚）。
  - **实测验证**（本机 WebKitGTK 渲染引擎，320×800）：admin 的 posts / categories / settings / token / post-detail / editor 六视图 + 站点 index/post/404 三页，`docScrollWidth == clientWidth == 320`，零溢出。筛选 chips 行内横向滚动属预期（`overflow-x:auto` 轮播），不产生页面级横滚。
  - 测试：`test-admin-layout.js` 扩至 104 项（320px 防线断言改为：系统级块存在、**断言不再依赖 overflow-x 掩盖**、`.visually-hidden` !important、`:not(.visually-hidden)` 根因修复、minmax(0,1fr)、anywhere、titlebar wrap），全绿。
- **iOS 表单聚焦自动放大（输入框字号 ≥16px）**：iOS Safari 对**计算字号（Computed）<16px** 的 `input/textarea/select`，点击聚焦唤起软键盘时会把整页放大（iOS 10+ 已无视 `user-scalable=no`/`maximum-scale=1`，唯一根治是字号 ≥16px，[css-tricks.com/16px-or-larger-text-prevents-ios-form-zoom](https://css-tricks.com/16px-or-larger-text-prevents-ios-form-zoom/)）。
  - 实测（真实 WebKitGTK 320px 驱动后台九视图逐个取计算字号）发现几乎全部表单控件超标：连接/解锁输入 **15px**（`.ios-cell` 容器 `font-size:0.95em` 把继承自 `body{font-size:16px}` 的值压到 15px/14.25px）、搜索框 15px、checkbox 13px、编辑器正文 textarea 13.8px 等。
  - **修复**：`base.css` 加系统级规则 `input, select, textarea { font-size: 16px !important; font-size: max(16px, 1em) !important; }`。16px 保底、`max(16px,1em)` 保留设计上更大的字号，`!important` 压过 `.ios-cell input{font-size:.95em}` 等局部规则（**不含 `button`**——按钮不触发软键盘放大，无需改字号）。效果：全部可编辑控件计算字号 ≥16px，小屏也不再出现聚焦放大。
  - 验证：`drive.js` 九视图 `smallFontInputs` 全部清零；`test-admin-layout.js` 扩至 113 项（断言系统级规则存在、选择器不含 button、`.theme-toggle` 定义于 base.css、断开锁链符号、Token 页按钮新文案）。
- **后台细节打磨**：
  - **主题切换按钮与站点一致**：`.theme-toggle` 圆形样式（`border-radius:999px; min-width/min-height:44px` 等）从 `site.css` 移入 `base.css` 两处共用——后台只加载 base.css+admin.css（不加载 site.css），原来因此走普通圆角矩形按钮。
  - **断开连接按钮**：去掉文字「断开」，改用断开的锁链符号 `⛓️‍💥`（U+26D3 FE0F 200D 1F4A5）圆形图标按钮（`.ios-disconnect`，38px，与主题切换观感一致），保留 `title`/`aria-label="断开连接"`。
  - **更新加密 Token 按钮文案**：原「更新加密 Token」误导——该按钮实际不更新 Token，而是用新密码重新加密**当前已保存**的 Token（换解锁密码）。已保存时改为「更新解锁密码（重新加密保存）」，状态说明补充「Token 本身不会改变」。
  - **登录页主题切换**：登录页也加载 theme.js 但缺按钮，补 `<button id="themeToggle" class="theme-toggle">`（base.css 圆形样式），`.admin-page > .theme-toggle` 定位为右上角固定悬浮（避让安全区）；后台 index 顶栏内那个不受影响（非 body 直接子级）。
  - **代码块 word-break 复位**：见上文"小屏视口自适应"一节。
- **SEO 修复：sitemap/rss/robots 必须用绝对 URL**：sitemaps.org 协议要求 `<loc>` 为绝对地址（Google 拒绝相对 `index.html` 这类 `<loc>`）。此前 `config.json` 未设 `site.url`，admin 的 `absUrl()` 退化为返回相对路径，提交的 `content/sitemap.xml`/`rss.xml`/`robots.txt` 全是相对地址。修复：`config.json` 补 `site.url`（本站 `https://idealisan.github.io/real-life-notes`），并用 admin 同款逻辑（`md.render` + `absolutizeRss`）重新生成三个文件；之后每次发布 admin 都会按绝对地址重建。
- **编辑器草稿自动保存**：写正文中途意外退出/刷新/崩溃会丢稿。现在输入（标题/分类/日期/标签/正文/草稿/置顶）触发 **800ms 防抖**自动保存到 `localStorage['rln-editor-draft']`，状态栏显示「已自动保存 HH:mm:ss」；再次进入编辑器（新建或编辑**同一篇**文章）检测到未保存草稿时，顶部出现恢复横幅（恢复 / 丢弃）。发布/存草稿/删除成功即清除草稿与挂起定时器（避免残留旧草稿被下次误恢复）。草稿按 `mode`+`path` 匹配（新建匹配任意 new、编辑只匹配同 path），不会把 A 文章的草稿错给 B 文章。测试 `test-editor-autosave.js` 15 项全绿。

### 前台阅读体验增强（R10 / R02 / R21 / R16）
- **R10 面包屑导航**：详情页顶部加「首页 → 分类名 → 当前标题」面包屑（`.breadcrumb`，分类为 `index.html?cat=` 链接，当前标题 `aria-current="page"`）；同时写入独立 `application/ld+json#jsonld-breadcrumb` 的 `BreadcrumbList`（含绝对 `item` URL），增强 SEO。纯前端。
- **R02/R21 评论增强**：评论正文已走 `md.render`（消毒管线渲染 Markdown）；新增 **@提及链路**：`linkifyMentions()` 在渲染后把正文里 `@用户名`（非 code/pre/a 内部）转成 `https://github.com/<用户>` 链接（`rel=noopener`），GitHub 侧仍负责通知。评论区新增 **排序切换**（最新/最早，客户端按 `created_at` 重排，话题主帖始终置顶）与 **「加载更多」分页**（每页 `per_page=100`，满页才出现按钮，第 2 页起累加）。
- **R16 多平台分享**：详情页分享区在「复制链接/复制原文」之上新增 `.share-platforms` 一行（微博 / QQ / Telegram / X / 邮件），纯 URL 拼接新窗口打开（`mailto:` 当前页打开），链接含编码后的文章地址。
- 测试：`test-comments-ui.js`（面包屑 + BreadcrumbList + 5 个分享平台链接 + @提及链接化 + 排序切换 + 满页「加载更多」）31 项全绿。

### 文章封面（R03）
- **问题**：列表卡片无图、详情页顶部无头图；`og:image` 只能取正文首图。
- **方案**：frontmatter / 索引新增可选 `cover` 字段（图片 URL 或仓库内路径 `content/images/...`）；后台编辑器新增「封面图（可选）」输入框，保存时写入 frontmatter 与 `index.json` 条目。`md.buildFrontmatter` / `parseFrontmatter` 同步支持 `cover`。
- **展示**：列表卡片 `有封面` 时加 `.has-cover`，封面图全宽出血（`aspect-ratio:16/9`、`object-fit:cover`、`loading=lazy`）；详情页正文顶部渲染 `.detail-cover` 头图（位于 TOC 之上）。留空则维持原「取正文首图」行为。
- 测试：`test-cover.js`（列表有/无封面、封面 src 与 lazy、详情头图）9 项；`test-cover-admin.js`（md 前后一致 + 后台 `#edCover` 输入框）6 项。

### 管理后台 PWA（R14，仅后台）
- **范围**：**仅 `admin/` 后台**做成可安装 PWA；公共站点（首页 `index.html`、阅读页 `post.html`、404 页）保持普通 HTML，不注册 Service Worker、不加 manifest（已通过 `test-admin-pwa.js` 断言公共页无 manifest / 无 pwa-register）。
- **实现**：`admin/manifest.webmanifest`（name/short_name/start_url:./ / scope:./ / display:standalone / theme_color #007AFF / 图标 `admin/icon.svg`）；`admin/sw.js` App Shell 缓存（admin HTML/CSS/JS/vendor + 运行时缓存版本化 `assets/v<ts>/`，离线可开后台），跨域 GitHub API 走网络不缓存，JSON（config/index）network-first 失败回退；`admin/pwa-register.js` 在后台页面加载后注册 `./sw.js`（需安全上下文、失败静默、独立文件遵守 `script-src 'self'` CSP，无内联脚本）。
- **布局约束**：PWA 仅引入 manifest + 后台 SW，**不改任何前后台样式**；PC 浏览器后台外观与普通 HTML 一致（SW/缓存不影响渲染，manifest 仅安装时生效）。`test-admin-layout` 128 项回归仍全绿。
- 测试：`test-admin-pwa.js`（PWA 文件存在且合法 JS/JSON、后台引用 manifest + pwa-register、公共页不引用、无内联 SW 注册）14 项全绿。


- **问题**：后台正文编辑区右侧固定 1:1 分栏，编辑框与预览都太窄（页面显得窄小）；左侧 170px 固定菜单占据一行空间；顶部工具条按钮一字排开混乱、Emoji 面板悬浮。
- **方案**：
  - **导航上移**：`.admin-side` 左侧栏删除，`.side-nav` 移入顶部 `.admin-topbar`（品牌 / 导航居中 / 操作按钮右置），顶栏保持 sticky。
  - **容器加宽**：后台页面 `body.admin-page` 覆盖 `--maxw` 为 1280px（仅后台生效），编辑区与预览都更宽。
  - **预览下移**：编辑区在上、预览在下（`.preview-pane` 带"预览"标签，往下滚动即可看到，不做分割视图）；正文 textarea **高度随输入自动增高**（`autoGrowTextarea`：input 时 `style.height=scrollHeight`，初始 min-height 320px），宽度为容器全宽。
  - **工具栏 Typora 化**：`.editor-toolbar` 改 `.editor-menubar`，三个层叠展开菜单「格式 / 段落 / 插入」：格式=加粗/斜体/删除线/行内代码/链接/图片；段落=引用/无序/有序/任务列表/分隔线/表格/代码块；插入=上传图片 + Emoji 网格（28 个）。点击外部自动收起（document 级监听，boot 时挂一次）。
- 测试：`test-admin-layout.js`（旧类不再出现、导航位于顶栏、预览在编辑框下、正文自动增高、三个菜单展开/插入/收起、emoji 网格、顶栏导航切换）。
- 验证：代理线上 admin/ 与新版本资源 200、旧版本目录 404；jsdom 全绿已推送（`f0fb6d3`）。

### 三处小修复（预览图片 / 草稿查看 / 完整性检查补字数）
- **预览图片不显示**：预览渲染在 `/admin/` 下，正文里相对路径图片 `content/images/xx.png` 解析成了 `/admin/content/...` 而 404。修复：`updatePreview` 渲染后把非绝对路径（非 http/data/blob/开头斜杠）的 `img src` 前缀 `../`，绝对地址不动（幂等，重复渲染不会二次加前缀）。
- **草稿行显示「查看」按钮**：草稿在公开站点被过滤，查看必然 404。修复：列表行 `p.draft` 时不渲染「查看」按钮（仍保留编辑/删除）。
- **完整性检查不补字数**：列表字数列依赖索引内嵌的 `content`，草稿/旧索引没有时显示空白。修复：`checkIntegrity` 本就逐个拉取文件，现顺带 `parseFrontmatter` 后写回 `p.content`，检查后列表即时补全字数。
- 测试：`test-admin-layout.js`（预览 `../` 前缀、草稿无查看、检查前后字数对比），33 项全绿。

### 连接表单支持浏览器保存 Token
> **已放弃自动保存**（2026-08-07）：见 `docs/experiment-login-save-password.md`。`navigator.credentials.store` 因 `PasswordCredential` 被 Web 标准移除而不可靠；改为引导用户手动在浏览器密码管理器添加 Token。
- **问题**：点「连接」后浏览器不弹「保存密码」。纯 SPA 里 `preventDefault` + fetch 登录时，Chrome/Firefox 的原生启发式**根本不会**弹出保存框——它需要真实导航/页面跳转，`action` + `autocomplete` 属性只是必要条件而非充分条件。
- **曾用方案**（保留为老浏览器最佳努力，不作主方案）：
  - 表单属性：`<form action="./" method="get">` + token `autocomplete="current-password"` + `visually-hidden` 的 `autocomplete="username"` 隐藏字段（提交时 JS 填仓库 owner）。供不支持 API 的浏览器做原生兜底。
  - **程序化触发（主力）**：连接成功后显式调用 Credential Management API —— `navigator.credentials.store(new PasswordCredential({ id: state.user.login, password: token }))`。该 API 已跨浏览器稳定（MDN：2020-01 起全支持；caniuse Chrome 57–152 ✅），仅限 HTTPS 与顶层上下文，成功后浏览器弹出「保存密码」。失败/不支持时静默忽略（store() 里 catch）。
- 验证：jsdom 全绿；浏览器实测 HTTPS 下连接成功即弹保存提示（已推送 `86b3f9f`）。

### 独立登录页（已放弃「自动保存 Token」，保留登录入口）
> **已放弃**（2026-08-07）：目标改为引导用户**手动**在浏览器密码管理器添加 Token。完整尝试记录与根因见 `docs/experiment-login-save-password.md`，**勿再重复尝试**。
- **问题**：后台登录若用 `method="post"`，静态托管（GitHub Pages / 任意静态服务器）没有后端接收 POST，不可行。
- **已做的实验**：新增 `admin/login.html` 独立登录页，`method="get"` + `action="./index.html"` 真实表单提交跳转，Token/仓库输入不带 `name`（不进 URL），隐藏 `adminUser` 字段保留 `name="adminUser"` + `autocomplete="username"`；提交处理器写 `sessionStorage`（`adminToken`/`adminRepo`）后不 preventDefault，后台 `boot()` 读 sessionStorage 自动连接。jsdom `test-login-flow.js` 16 项全绿。
- **结论**：GET 跳转在静态托管可完成、连接流程正常，但浏览器**不会**为无后端应答的 GET 提交弹「保存密码」；`navigator.credentials.store` 等程序化方案也随 Web 标准移除而不可靠。故放弃自动保存。
- **保留**：`admin/login.html` 作为登录入口（连接流程正常），文案引导手动保存。

### Token 加密存储到仓库（密码解锁，替代长 Token 粘贴）
- **问题**：Token 很长，每次打开后台都要粘贴一次；浏览器密码管理器自动保存不可靠（见前节）。
- **方案**：设置页新增「Token 加密存储」面板——用户自定义一个解锁密码，把当前 Token 用 **AES-256-GCM**（密钥由 **PBKDF2-SHA256** 12 万次迭代从密码派生）加密后写入仓库 `content/.admin-token`（密文结构 `{v,kdf,iter,algo,salt,iv,ct}`，Web Crypto `crypto.subtle`）。
  - **保存**：`encryptToken(token, password)` → `gh.commitFiles` 提交 `content/.admin-token`；已保存时按钮变「更新加密 Token」，另提供「清除已保存的加密 Token」。
  - **解锁**：`boot()` 先本地 `fetch('../content/.admin-token')`（后台与内容同仓库部署），失败则 `gh.getContentPublic` 读公开仓库；探测到密文即显示「输入密码解锁」模式（隐藏手动 Token 表单），`decryptToken(payload, password)` 成功即 `connect(token, addr)` 自动连接；可切换回手动 Token 登录。
  - **安全**：密码只在内存、不落盘；密文可放心放仓库（公开也需暴力破解 PBKDF2+AES）。仅 HTTPS 可用（`crypto.subtle` 需安全上下文）。
- 测试：`test-enc-token.js` 14 项（解锁模式显示、错误密码失败、正确密码自动连接、设置页保存提交密文、无密文走手动模式、模式切换往返）。
- 验证：jsdom 全绿；版本目录更新，代理线上 `/admin/` 正常。

### 全站 iOS 风格响应式 UI 重构（前台 + 后台）
- **问题**：前台与后台 UI 偏"网页卡片"风格，移动端触控目标偏小、无原生应用质感；后台文章表在窄屏不可读。
- **方案（纯样式 + 结构微调，API 与交互全部保持不变）**：
  - **设计系统（base.css）**：改为 iOS 系统蓝 `--accent: #007AFF`（暗色 `#0A84FF`）、分组灰背景 `--bg-page`（亮 `#F2F2F7` / 暗 `#000`）、卡片白 `--bg-card`（亮 `#fff` / 暗 `#1C1C1E`）、更大圆角（卡片 ~16px）、`env(safe-area-inset-*)` 安全区变量、≥44px 触控目标、`-webkit-tap-highlight-color: transparent`。
  - **前台（site.css）**：分组列表卡片（灰底白卡）、毛玻璃 sticky 导航栏（含安全区）、移动端底部固定 tab-bar（首页/归档/标签/管理，桌面隐藏）、iOS 大标题、分段式分类胶囊、文章正文白卡阅读区、iOS 样式分页与按钮。
  - **后台（admin.css）**：iOS 顶部导航栏；移动端 `.side-nav` 转底部固定 tab（文章/分类/设置，桌面仍居中在顶栏）；面板/表单 iOS 分组样式、主按钮全宽大触控；文章表窄屏横向滚动（`.table-scroll` 包裹）。
  - **HTML**：各页 `viewport-fit=cover`、`apple-mobile-web-app-*` meta、`theme-color`、公共页新增静态 `<nav class="tab-bar">`；`site.js` 增加 tab-bar 激活态高亮（纯 UI，不改 API）。
- 测试：`test-admin-layout.js` 适配（新增 `.table-scroll`、tab-bar、安全区 class 断言）。
- 验证：jsdom 全绿；`node tools/version-bump.js` 更新版本目录；代理线上前台/后台移动视口与桌面视口均正常。

### 分类页空白 + 设置页左右偏移- **分类页空白**：`renderCategories` 把 `rows`（元素数组）当作单个 child 传给 `el()`，内部 `appendChild(数组)` 抛 TypeError → 整页空白（有分类才触发）。修复：列表 children 用 `concat(rows)` 摊平。
- **设置页偏移**：文章/分类页内容高、出现垂直滚动条；设置页内容矮、无滚动条 → 切换时滚动条出现/消失，页面左右轻微晃动。修复：admin.css 加 `html { overflow-y: scroll; }`（admin 专属），始终保留滚动条，各页布局稳定一致。
- 测试：`test-admin-layout.js` 新增分类/设置页渲染断言（分类 2 行、设置两面板+保存按钮）。


