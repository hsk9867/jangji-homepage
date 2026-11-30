/* SEO 빌드 (2026-11-30)
   실행: node dev/seo-build.js [서버 content.js 경로]
   - 페이지마다 title·description·canonical·og:url·og:image(절대 주소) 정리
   - <main id="app"> 안에 검색엔진용 기본 본문(제목·소개·링크)을 미리 넣음 → 자바스크립트가 실행되면 화면이 이것을 덮어씀
     (네이버·다음처럼 스크립트를 잘 실행하지 않는 검색엔진도 내용을 읽도록)
   - sitemap.xml 생성(시설·후기·공지 주소 포함), robots.txt 에 Sitemap 줄
   관리자에서 시설·후기를 많이 바꿨으면 서버 data/content.js 를 받아 다시 실행하고 html·sitemap.xml 을 올리면 됩니다. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'http://baewoong.co.kr/';   /* https 가 열리면 https:// 로 바꾸고 다시 실행 */
const OG_IMAGE = SITE + 'img/og-a2.jpg';

global.window = {};
for (const f of ['js/blog-content.js', 'js/defaults.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const liveFile = process.argv[2] || path.join(ROOT, 'data/content.js');
vm.runInThisContext(fs.readFileSync(liveFile, 'utf8'));
const D = window.CONTENT_DEFAULT, S = window.SITE_CONTENT || {};
const site = Object.assign({}, D.site, S.site || {});
const types = {}; Object.keys(D.types).forEach((k) => { types[k] = Object.assign({}, D.types[k], (S.types || {})[k] || {}); });
const pick = (k) => (Array.isArray(S[k]) ? S[k] : D[k] || []);
const facilities = pick('facilities').filter((f) => f.visible !== false);
const reviews = pick('reviews').filter((r) => r.visible !== false);
const notices = pick('notices').filter((n) => n.visible !== false);
const SHORT = { sumok: '수목장', napgol: '봉안당', maejang: '공원묘지', ijang: '파묘·이장' };
const TYPE_PAGE = { sumok: 'sumokjang.html', napgol: 'napgoldang.html', maejang: 'maejang.html', ijang: 'ijang.html' };

function cremCount() { return (Array.isArray(S.crematoriums) && S.crematoriums.length ? S.crematoriums : JSON.parse(fs.readFileSync(path.join(ROOT, 'data/crematoriums.json'), 'utf8')).items).length; }
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (s) => String(s || '').replace(/\*\*|__|==/g, '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => { s = plain(s); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; };

/* 페이지별 검색 제목·설명 (검색어: 수목장·납골당·봉안당·공원묘지·파묘·이장·화장장 예약·장례지원금 + 경기도) */
const META = {
  'index.html': ['배웅 | 수목장·봉안당·공원묘지 장지 상담, 무료 동행 답사', '수목장·봉안당(납골당)·공원묘지 분양 상담부터 파묘·이장, 화장장 예약, 장례지원금까지. 배웅이 직접 답사한 경기도 장지만 안내하고 주말에도 무료로 동행 답사합니다. ' + site.phone],
  'sumokjang.html': ['수목장 가격·비용과 경기도 수목장 추천 | 배웅', '수목장 평균 가격(개인목·부부목·가족목)과 장단점, 배웅이 직접 답사한 경기도 수목장 사진·가격·후기를 한곳에서 비교하세요. 무료 상담·동행 답사.'],
  'napgoldang.html': ['봉안당(납골당) 가격과 경기도 납골당 추천 | 배웅', '납골당·봉안당 평균 가격과 단 높이별 차이, 관리비, 배웅이 직접 답사한 경기도·부산 봉안당 사진과 가격을 비교하세요. 무료 상담·동행 답사.'],
  'maejang.html': ['공원묘지·매장묘 가격과 경기도 공원묘원 | 배웅', '공원묘지·매장묘·가족 봉안묘·평장묘 가격과 특징, 배웅이 직접 답사한 경기도 공원묘원 사진·후기. 묘역 위치와 경사까지 함께 확인해 드립니다.'],
  'ijang.html': ['파묘·이장 절차와 비용, 개장 신고 안내 | 배웅', '파묘·이장(개장)의 시기와 7단계 절차, 비용, 개장 신고부터 화장장 예약, 새 장지 봉안까지 배웅이 함께합니다. 현장 확인 무료.'],
  'crematorium.html': ['화장장 예약 안내, 전국 화장시설 ' + cremCount() + '곳 | 배웅', '전국 화장시설(화장장)을 시·도별로 찾고, 화장 예약 절차와 필요 서류를 안내합니다. 화장 이후 모실 장지까지 배웅이 이어서 상담합니다.'],
  'support.html': ['장례지원금 신청 안내 (장제급여·사망일시금·화장장려금) | 배웅', '장제급여·사망일시금·화장장려금 등 받을 수 있는 장례지원금을 배웅이 무료로 확인해 드립니다. 대상 확인부터 서류·신청 방법까지 안내합니다.'],
  'search.html': ['장지 찾기·비교 (수목장·봉안당·매장묘) | 배웅', '직접 답사한 수목장·봉안당·매장묘를 지역·특징·가격으로 찾고 최대 3곳까지 나란히 비교합니다.'],
  'facilities.html': ['배웅이 직접 답사한 장지 시설 ' + facilities.length + '곳 | 배웅', '배웅이 직접 다녀온 경기도·부산 수목장·봉안당·공원묘지 ' + facilities.length + '곳의 사진, 위치, 가격, 답사 메모.'],
  'facility.html': ['답사 시설 정보 | 배웅', '배웅이 직접 답사한 장지 시설의 사진, 위치, 가격, 답사 메모.'],
  'reviews.html': ['상담·답사 후기 | 배웅', '배웅과 함께 수목장·봉안당·공원묘지를 상담하고 동행 답사한 가족의 이야기.'],
  'review.html': ['상담·답사 후기 | 배웅', '배웅 상담·동행 답사 후기.'],
  'services.html': ['서비스 안내 | 배웅', '수목장·봉안당·매장묘 상담, 파묘·이장, 화장장 예약, 장례지원금. 배웅이 어떤 일을 어떻게 도와드리는지 안내합니다.'],
  'contact.html': ['무료 상담 신청 | 배웅', '수목장 분양·봉안당·매장묘·파묘 이장·화장장 예약·장례지원금 무료 상담 신청. 이름과 연락처만 남겨 주시면 연락드립니다.'],
  'notice.html': ['공지사항 | 배웅', '배웅의 새로운 소식과 안내입니다.'],
  'privacy.html': ['개인정보 처리방침 | 배웅', '배웅 개인정보 처리방침.']
};
/* 검색 결과에 굳이 안 나와도 되는 페이지 (같은 html 에 ?id= 로 내용이 바뀌는 상세는 sitemap 의 개별 주소로) */
const NOINDEX = new Set(['privacy.html']);

/* 검색엔진용 기본 본문: 자바스크립트가 돌면 화면이 바로 덮어씀 */
const NAV = '<nav aria-label="주요 메뉴"><ul>' + [['./', '홈'], ['sumokjang.html', '수목장'], ['napgoldang.html', '봉안당(납골당)'], ['maejang.html', '공원묘지'], ['ijang.html', '파묘·이장'], ['crematorium.html', '화장장 예약'], ['support.html', '장례지원금'], ['facilities.html', '답사 시설'], ['search.html', '장지 찾기·비교'], ['reviews.html', '상담 후기'], ['contact.html', '상담 신청']]
  .map(([h, t]) => '<li><a href="' + h + '">' + t + '</a></li>').join('') + '</ul></nav>';
const facLi = (f) => '<li><a href="facility.html?id=' + encodeURIComponent(f.id) + '">' + esc(f.name) + '</a> — ' + esc([SHORT[f.type], f.area, f.price ? '최저 ' + f.price : ''].filter(Boolean).join(' · ')) + '</li>';
const revLi = (r) => '<li><a href="review.html?id=' + encodeURIComponent(r.id) + '">' + esc(r.title) + '</a></li>';
const CONTACT = '<p>상담 전화 <a href="tel:' + site.phone.replace(/[^0-9]/g, '') + '">' + esc(site.phone) + '</a> · ' + esc(site.hours) + '</p>' +
  '<p>' + esc(site.bizName || '주식회사 배웅') + ' · 대표 ' + esc(site.ceo || '') + ' · ' + esc(site.address || '') + '</p>';
function typeBody(k) {
  const t = types[k];
  const facs = facilities.filter((f) => f.type === k || (f.types || []).indexOf(k) >= 0);
  return '<h1>' + esc(t.name || SHORT[k]) + '</h1><p>' + esc(plain(t.desc)) + '</p>' +
    (t.price ? '<p>' + esc((t.priceTag || '') + ' 평균 가격 ' + t.price + (t.priceNote ? ' — ' + t.priceNote : '')) + '</p>' : '') +
    ((t.pros || []).length ? '<h2>좋은 점</h2><ul>' + t.pros.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
    ((t.cons || []).length ? '<h2>미리 알아두실 점</h2><ul>' + t.cons.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
    (facs.length ? '<h2>배웅이 답사한 ' + esc(SHORT[k]) + '</h2><ul>' + facs.map(facLi).join('') + '</ul>' : '') +
    ((t.faqs || []).length ? '<h2>자주 묻는 질문</h2>' + t.faqs.map((f) => '<h3>' + esc(f.q) + '</h3><p>' + esc(plain(f.a)) + '</p>').join('') : '');
}
const BODY = {
  'index.html': () => '<h1>배웅 — 수목장·봉안당·공원묘지 장지 안심 동행 서비스</h1><p>' + esc(META['index.html'][1]) + '</p>' +
    ['sumok', 'napgol', 'maejang'].map((k) => '<h2><a href="' + TYPE_PAGE[k] + '">' + esc(types[k].name) + '</a></h2><p>' + esc(cut(types[k].desc, 160)) + (types[k].price ? ' 평균 ' + esc(types[k].price) : '') + '</p>').join('') +
    '<h2>배웅이 직접 답사한 시설</h2><ul>' + facilities.map(facLi).join('') + '</ul>' +
    '<h2>상담·답사 후기</h2><ul>' + reviews.map(revLi).join('') + '</ul>' +
    ((S.faqs || D.faqs || []).length ? '<h2>자주 묻는 질문</h2>' + (S.faqs || D.faqs).map((f) => '<h3>' + esc(f.q) + '</h3><p>' + esc(plain(f.a)) + '</p>').join('') : ''),
  'sumokjang.html': () => typeBody('sumok'),
  'napgoldang.html': () => typeBody('napgol'),
  'maejang.html': () => typeBody('maejang'),
  'ijang.html': () => typeBody('ijang'),
  'facilities.html': () => '<h1>배웅이 직접 답사한 장지 시설</h1><ul>' + facilities.map(facLi).join('') + '</ul>',
  'search.html': () => '<h1>장지 찾기·비교</h1><p>' + esc(META['search.html'][1]) + '</p><ul>' + facilities.map(facLi).join('') + '</ul>',
  'facility.html': () => '<h1>배웅이 답사한 장지 시설</h1><ul>' + facilities.map(facLi).join('') + '</ul>',
  'reviews.html': () => '<h1>상담·답사 후기</h1><ul>' + reviews.map(revLi).join('') + '</ul>',
  'review.html': () => '<h1>상담·답사 후기</h1><ul>' + reviews.map(revLi).join('') + '</ul>',
  'crematorium.html': () => {
    let items = Array.isArray(S.crematoriums) && S.crematoriums.length ? S.crematoriums : JSON.parse(fs.readFileSync(path.join(ROOT, 'data/crematoriums.json'), 'utf8')).items;
    return '<h1>화장장 예약 안내 — 전국 화장시설 ' + items.length + '곳</h1><p>' + esc(META['crematorium.html'][1]) + '</p><ul>' +
      items.map((x) => '<li>' + esc(x.name) + ' — ' + esc([x.sido, x.sigungu].join(' ')) + ' · ' + esc(x.addr || '') + '</li>').join('') + '</ul>';
  },
  'support.html': () => '<h1>장례지원금</h1><p>' + esc(META['support.html'][1]) + '</p>',
  'services.html': () => '<h1>서비스 안내</h1><p>' + esc(META['services.html'][1]) + '</p>',
  'contact.html': () => '<h1>무료 상담 신청</h1><p>' + esc(META['contact.html'][1]) + '</p>',
  'notice.html': () => '<h1>공지사항</h1><ul>' + notices.map((n) => '<li><a href="notice.html?id=' + encodeURIComponent(n.id) + '">' + esc(n.title) + '</a> ' + esc(n.date || '') + '</li>').join('') + '</ul>',
  'privacy.html': () => '<h1>개인정보 처리방침</h1>'
};

let changed = 0;
for (const file of Object.keys(META)) {
  const p = path.join(ROOT, file);
  let h = fs.readFileSync(p, 'utf8');
  const [title, desc] = META[file];
  const url = SITE + (file === 'index.html' ? '' : file);
  h = h.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>');
  h = h.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">');
  h = h.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(title) + '">');
  h = h.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">');
  h = h.replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + OG_IMAGE + '">');
  /* canonical·og:url·robots·twitter: 이전 빌드 결과를 지우고 다시 넣음 */
  h = h.replace(/\n?<!-- seo -->[\s\S]*?<!-- \/seo -->/, '');
  const extra = (file === 'facility.html' || file === 'review.html' || file === 'notice.html') ? '' :   /* ?id= 로 바뀌는 상세는 canonical 을 스크립트가 넣음 */
    '<link rel="canonical" href="' + url + '">\n<meta property="og:url" content="' + url + '">\n';
  h = h.replace('<meta name="theme-color"', '<!-- seo -->\n<script>document.documentElement.className += \' js\';</script>\n' + extra + '<meta property="og:locale" content="ko_KR">\n<meta name="twitter:card" content="summary_large_image">\n' +
    (NOINDEX.has(file) ? '<meta name="robots" content="noindex, follow">\n' : '') + '<!-- /seo -->\n<meta name="theme-color"');
  /* 본문 */
  h = h.replace(/<main id="app">[\s\S]*?<\/main>/, '<main id="app"><div class="seo-fallback">' + NAV + (BODY[file] ? BODY[file]() : '') + CONTACT + '</div></main>');
  fs.writeFileSync(p, h); changed++;
}

/* sitemap.xml */
const today = new Date().toISOString().slice(0, 10);
const urls = [['', '1.0', 'weekly'], ['sumokjang.html', '0.9', 'weekly'], ['napgoldang.html', '0.9', 'weekly'], ['maejang.html', '0.9', 'weekly'], ['ijang.html', '0.8', 'monthly'],
  ['crematorium.html', '0.8', 'monthly'], ['support.html', '0.8', 'monthly'], ['facilities.html', '0.8', 'weekly'], ['search.html', '0.7', 'weekly'], ['reviews.html', '0.7', 'weekly'],
  ['services.html', '0.6', 'monthly'], ['contact.html', '0.6', 'monthly'], ['notice.html', '0.4', 'weekly']]
  .concat(facilities.map((f) => ['facility.html?id=' + encodeURIComponent(f.id), '0.7', 'monthly']))
  .concat(reviews.map((r) => ['review.html?id=' + encodeURIComponent(r.id), '0.5', 'monthly']));
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(([u, pr, cf]) => '  <url><loc>' + esc(SITE + u).replace(/&amp;/g, '&amp;') + '</loc><lastmod>' + today + '</lastmod><changefreq>' + cf + '</changefreq><priority>' + pr + '</priority></url>').join('\n') + '\n</urlset>\n');

/* robots.txt */
fs.writeFileSync(path.join(ROOT, 'robots.txt'), 'User-agent: *\nDisallow: /admin\nDisallow: /admin.html\n\nSitemap: ' + SITE + 'sitemap.xml\n');
console.log('html ' + changed + '개, sitemap 주소 ' + urls.length + '개');
