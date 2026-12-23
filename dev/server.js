/* 로컬 확인용 개발 서버. PHP가 없는 PC에서 admin/api.php 와 같은 동작을 흉내 냅니다.
   실행: node dev/server.js  →  http://localhost:8080  (관리자: http://localhost:8080/admin.html)
   실제 서비스는 카페24 PHP 서버의 admin/api.php 가 처리합니다. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8080;
const AUTH = path.join(ROOT, 'admin', 'auth-dev.json');
const INQ = path.join(ROOT, 'admin', 'store', 'inquiries.json');
const CJSON = path.join(ROOT, 'data', 'content.json');
const CJS = path.join(ROOT, 'data', 'content.js');
const sessions = new Set();
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };

/* 본문 정리 규칙은 사이트와 같은 것(js/defaults.js 의 RICH)을 그대로 씀 */
const RICH = (() => { const w = {}; require('vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'defaults.js'), 'utf8'), { window: w }); return w.RICH; })();
const SITE = 'https://baewoong.co.kr/';
const h = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
/* post.php 흉내: notice.html 을 틀로 써서 글 한 편의 제목·설명·주소·본문을 끼워 넣음 */
function postPage(id) {
  const c = readJson(CJSON, {}), n = (c.notices || []).find((x) => x && x.id === id && x.visible !== false && String(x.title || '').trim());
  if (!n) return { code: 404, body: '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>글을 찾을 수 없습니다 | 배웅</title><p>글을 찾을 수 없습니다. <a href="notice.html">공지사항 목록으로</a></p>' };
  if (n.format !== 'html') return { code: 302, location: 'notice.html?id=' + encodeURIComponent(id) };
  let t = fs.readFileSync(path.join(ROOT, 'notice.html'), 'utf8');
  const title = n.title.trim(), body = n.body || '', date = /^\d{4}-\d{2}-\d{2}$/.test(n.date || '') ? n.date : '';
  const desc = (n.desc || '').trim() || RICH.text(body).slice(0, 150) || title, url = SITE + 'post-' + id + '.html', im = RICH.firstImage(body), image = im ? SITE + im : '', full = title + ' | 배웅';
  const swap = (re, to) => { t = t.replace(re, () => to); };
  swap(/<title>[\s\S]*?<\/title>/, '<title>' + h(full) + '</title>');
  swap(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + h(desc) + '">');
  swap(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">');
  swap(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + h(full) + '">');
  swap(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + h(desc) + '">');
  swap(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + h(url) + '">');
  swap(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + h(url) + '">');
  if (image) { swap(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + h(image) + '">'); swap(/\s*<meta property="og:image:width" content="[^"]*">/, ''); swap(/\s*<meta property="og:image:height" content="[^"]*">/, ''); }
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: title, description: desc, mainEntityOfPage: url, inLanguage: 'ko', author: { '@type': 'Organization', name: '배웅', url: SITE }, publisher: { '@type': 'Organization', name: '배웅', url: SITE } };
  if (date) ld.datePublished = date; if (image) ld.image = image;
  swap(/<\/head>/, '<script>window.NOTICE_ID=' + JSON.stringify(id) + ';</script>\n<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003C').replace(/>/g, '\\u003E').replace(/&/g, '\\u0026') + '</script>\n</head>');
  const art = '<article><p><a href="notice.html">공지사항</a></p><h1>' + h(title) + '</h1>' + (date ? '<p><time datetime="' + date + '">' + date.replace(/-/g, '.') + '</time></p>' : '') + body + '</article>';
  const before = t; swap(/(?<=<\/nav>)<h1>[\s\S]*?(?=<p>상담 전화)/, art);
  if (t === before) swap(/<main id="app">/, '<main id="app"><div class="seo-fallback">' + art + '</div>');
  return { code: 200, body: t };
}
function postSitemap() {
  const rows = (readJson(CJSON, {}).notices || []).filter((n) => n && n.format === 'html' && n.visible !== false && /^[A-Za-z0-9_-]{1,40}$/.test(n.id || '') && String(n.title || '').trim())
    .map((n) => '  <url><loc>' + SITE + 'post-' + n.id + '.html</loc>' + (/^\d{4}-\d{2}-\d{2}$/.test(n.date || '') ? '<lastmod>' + n.date + '</lastmod>' : '') + '</url>');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows.join('\n') + (rows.length ? '\n' : '') + '</urlset>\n';
}

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const hash = (pw, salt) => crypto.createHash('sha256').update(salt + pw).digest('hex');

function body(req) {
  return new Promise((ok) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { try { const m = /name="json"\r\n\r\n([\s\S]*?)\r\n--/.exec(b); ok(JSON.parse(m ? m[1] : (b || '{}'))); } catch (e) { ok({}); } }); });   /* admin.js 는 multipart 'json' 필드로 보냄 */
}
function cookie(req) { const m = /JANGJIDEV=([a-f0-9]+)/.exec(req.headers.cookie || ''); return m ? m[1] : ''; }

async function api(req, res, action) {
  const send = (o, extra) => { res.writeHead(200, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {})); res.end(JSON.stringify(o)); };
  const fail = (e, m) => send({ ok: false, error: e, message: m || '' });
  if (req.method === 'POST' && req.headers['x-requested-with'] !== 'JANGJI') return fail('bad_request');
  const logged = sessions.has(cookie(req)) || !!process.env.DEV_AUTOLOGIN;   /* DEV_AUTOLOGIN=1: 화면 확인용 자동 로그인 */
  const login = () => { const id = crypto.randomBytes(16).toString('hex'); sessions.add(id); return { 'Set-Cookie': 'JANGJIDEV=' + id + '; Path=/; HttpOnly; SameSite=Lax' }; };
  const auth = readJson(AUTH, null);
  /* 사진은 admin.js 가 파일(multipart 'file' 필드)로 보냄 → 본문을 글자로 바꾸지 않고 그대로 읽음 (2026-12-23) */
  let upFile = null;
  if (action === 'upload' && req.method === 'POST') {
    const buf = await new Promise((ok) => { const a = []; req.on('data', (c) => a.push(c)); req.on('end', () => ok(Buffer.concat(a))); });
    const head = buf.indexOf('\r\n\r\n'), bd = /boundary=(.+)$/.exec(req.headers['content-type'] || '');
    if (head > 0 && bd) { const end = buf.lastIndexOf('\r\n--' + bd[1]); const ct = /Content-Type: image\/(jpeg|png|webp)/i.exec(buf.slice(0, head).toString('latin1')); if (ct && end > head) upFile = { type: ct[1].toLowerCase(), data: buf.slice(head + 4, end) }; }
  }
  const b = req.method === 'POST' && action !== 'upload' ? await body(req) : {};
  switch (action) {
    case 'blog': {   /* admin/api.php 의 블로그 RSS 최신 글 흉내 (캐시 없음) */
      const xml = await fetch('https://rss.blog.naver.com/baewoong0816.xml').then((r) => r.text()).catch(() => '');
      const cd = (s) => s.replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1').trim();
      const tag = (it, t) => { const m = it.match(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>')); return m ? cd(m[1]) : ''; };
      const posts = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 12).map((m) => {
        const it = m[1], im = tag(it, 'description').match(/<img[^>]+src="(https:\/\/[^"]+)"/);
        return { title: tag(it, 'title'), url: (tag(it, 'guid') || tag(it, 'link')).replace(/\?.*$/, ''), image: im ? im[1].replace(/\?type=[^&"]*/, '?type=w3') : '', date: new Date(tag(it, 'pubDate')).toISOString().slice(0, 10), category: tag(it, 'category') };
      });
      return send({ ok: !!posts.length, posts });
    }
    case 'status': return send({ ok: true, server: true, dev: true, hasPassword: !!auth, loggedIn: logged, writable: true, uploadsWritable: true });
    case 'setup':
      if (auth) return fail('already_set');
      if (String(b.password || '').length < 8) return fail('short', '8자 이상이어야 합니다.');
      { const salt = crypto.randomBytes(8).toString('hex'); writeJson(AUTH, { salt, hash: hash(b.password, salt) }); }
      return send({ ok: true }, login());
    case 'login':
      if (!auth) return fail('no_password');
      if (hash(String(b.password || ''), auth.salt) !== auth.hash) return fail('wrong', '비밀번호가 맞지 않습니다.');
      return send({ ok: true }, login());
    case 'logout': sessions.delete(cookie(req)); return send({ ok: true });
    case 'password':
      if (!logged) return fail('auth');
      if (hash(String(b.current || ''), auth.salt) !== auth.hash) return fail('wrong', '현재 비밀번호가 맞지 않습니다.');
      if (String(b.password || '').length < 8) return fail('short', '8자 이상이어야 합니다.');
      { const salt = crypto.randomBytes(8).toString('hex'); writeJson(AUTH, { salt, hash: hash(b.password, salt) }); }
      return send({ ok: true });
    case 'inquiry': {
      const r = b.inquiry || {};
      if (!r.name || String(r.phone || '').replace(/\D/g, '').length < 9) return fail('bad_record', '이름과 연락처를 확인해 주세요.');
      const list = readJson(INQ, []);
      const rec = { type: r.type || '', region: r.region || '', when: r.when || '', name: r.name, phone: r.phone, facility: r.facility || '', page: r.page || '', memo: r.memo || '', id: 'Q' + Date.now().toString(36).toUpperCase(), receivedAt: new Date().toISOString(), status: '신규' };
      list.unshift(rec); writeJson(INQ, list);
      console.log('[문의 접수]', rec.name, rec.phone, rec.type);
      return send({ ok: true, id: rec.id });
    }
    case 'inbox': if (!logged) return fail('auth'); return send({ ok: true, inquiries: readJson(INQ, []), now: new Date().toISOString() });
    case 'inbox_update': {
      if (!logged) return fail('auth');
      let list = readJson(INQ, []); const i = list.findIndex((x) => x.id === b.id);
      if (i < 0) return fail('not_found');
      if (b.delete) list.splice(i, 1); else { if (b.status != null) list[i].status = b.status; if (b.note != null) list[i].adminNote = b.note; list[i].updatedAt = new Date().toISOString(); }
      writeJson(INQ, list); return send({ ok: true });
    }
    case 'upload': {
      if (!logged) return fail('auth');
      const m = upFile ? [0, upFile.type, upFile.data.toString('base64')] : null;
      if (!m) return fail('bad_image', 'JPG, PNG, WebP 사진만 올릴 수 있습니다.');
      const ext = { jpeg: 'jpg', png: 'png', webp: 'webp' }[m[1]];
      const sub = new Date().toISOString().slice(0, 7).replace('-', '');
      const name = crypto.randomBytes(10).toString('hex') + '.' + ext;
      const dir = path.join(ROOT, 'uploads', sub); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, name), Buffer.from(m[2], 'base64'));
      return send({ ok: true, path: 'uploads/' + sub + '/' + name });
    }
    case 'load': if (!logged) return fail('auth'); return send({ ok: true, content: readJson(CJSON, {}) });
    case 'save': {
      if (!logged) return fail('auth');
      const c = b.content; if (!c || typeof c !== 'object') return fail('bad_config');
      const keep = {}; ['site', 'types', 'facilities', 'reviews', 'faqs', 'articles'].forEach((k) => { if (c[k] !== undefined) keep[k] = c[k]; });
      /* 2026-12-23 공지사항 (admin/api.php 의 sanitizeContent 흉내: 편집기 글은 허용한 꾸밈만 남김) */
      if (Array.isArray(c.notices)) keep.notices = c.notices.filter((n) => n && String(n.title || '').trim()).map((n) => {
        const html = n.format === 'html', o = { id: String(n.id), label: n.label === '공지' ? '공지' : '안내', title: String(n.title).trim(), date: String(n.date || ''), body: html ? RICH.clean(n.body) : String(n.body || ''), pinned: n.pinned === true, visible: n.visible !== false };
        if (html) { o.format = 'html'; o.desc = String(n.desc || '').replace(/\s+/g, ' ').trim().slice(0, 160); }
        return o;
      });
      keep.savedAt = new Date().toISOString();
      const json = JSON.stringify(keep, null, 2).replace(/</g, '\\u003C').replace(/>/g, '\\u003E').replace(/&/g, '\\u0026');
      fs.writeFileSync(CJSON, json + '\n'); fs.writeFileSync(CJS, 'window.SITE_CONTENT = ' + json + ';\n');
      return send({ ok: true, savedAt: keep.savedAt, content: keep });
    }
    default: return fail('unknown_action');
  }
}

/* admin/stats.php 흉내: hit 은 받기만 하고, summary 는 화면 확인용 가짜 수치 */
function stats(req, res, u) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  if (u.searchParams.get('action') !== 'summary') return res.end('{"ok":true}');
  const n = Math.min(400, Number(u.searchParams.get('days')) || 30), days = {}, inq = {}, kst = (o) => new Date(Date.now() + 9 * 3600e3 - o * 864e5).toISOString().slice(0, 10);
  const pages = { '/index.html': 9, '/sumokjang.html': 4, '/facility-haneulsopung.html': 3, '/facilities.html': 3, '/contact.html': 2, '/reviews.html': 2, '/napgoldang.html': 1 };
  for (let o = 0; o < n; o++) {
    const uv = 20 + Math.round(15 * Math.sin(o / 3) + (o % 7 === 5 ? 18 : 0) + (n - o) / 4), pv = Math.round(uv * 2.6), pg = {};
    Object.keys(pages).forEach((p) => { pg[p] = Math.round(pv * pages[p] / 24); });
    days[kst(o)] = { pv, uv, nv: Math.round(uv * 0.7), mob: Math.round(uv * 0.82), h: Array.from({ length: 24 }, (_, i) => Math.max(0, Math.round(pv / 14 * Math.sin(Math.PI * (i - 6) / 17)))), pg,
      src: { '네이버 검색': Math.round(uv * 0.45), '직접 방문 (주소 입력·즐겨찾기·앱)': Math.round(uv * 0.2), '네이버 블로그': Math.round(uv * 0.15), '구글': Math.round(uv * 0.1), '카카오톡': Math.round(uv * 0.06) },
      kw: { '수목장 비용': 3 + (o % 3), '양주 하늘소풍': 2, '배웅 장지': 1 + (o % 2), '납골당 추천 경기': 1 }, ev: { call: o % 3, kakao: o % 2, blog: 1 } };
    if (o % 4 === 0) inq[kst(o)] = 1;
  }
  const t = { '/index.html': '배웅 | 장지 안심 동행', '/sumokjang.html': '수목장 안내 | 배웅', '/facility-haneulsopung.html': '양주 하늘소풍 수목장 | 배웅', '/facilities.html': '답사 시설 | 배웅', '/contact.html': '상담 신청 | 배웅', '/reviews.html': '고객 후기 | 배웅', '/napgoldang.html': '납골당 안내 | 배웅' };
  res.end(JSON.stringify({ ok: true, today: kst(0), hour: new Date(Date.now() + 9 * 3600e3).getUTCHours(), days, inquiries: inq, titles: t }));
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/admin/stats.php') return stats(req, res, u);
  if (u.pathname === '/admin/api.php') return api(req, res, u.searchParams.get('action') || '');
  { /* .htaccess 의 주소 연결 흉내 (2026-12-23) */
    const pm = /^\/post-([A-Za-z0-9_-]+)\.html$/.exec(u.pathname);
    if (pm) { const o = postPage(pm[1]); if (o.code === 302) { res.writeHead(302, { Location: o.location }); return res.end(); } res.writeHead(o.code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(o.body); }
    if (u.pathname === '/sitemap-posts.xml') { res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' }); return res.end(postSitemap()); }
    if (/\.php$/.test(u.pathname)) { res.writeHead(404); return res.end('PHP 파일은 개발 서버에서 실행되지 않습니다'); }
  }
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (p === '/dev/mobile.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(__dirname, 'mobile.html'))); }
  if (!file.startsWith(ROOT) || /[\\/](admin[\\/]store|admin[\\/]auth|dev[\\/]|deploy[\\/]|\.git)/.test(file.slice(ROOT.length))) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('없는 페이지입니다'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, () => console.log('개발 서버: http://localhost:' + PORT + '  (관리자: /admin.html)'));
