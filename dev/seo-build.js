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
const SITE = 'https://baewoong.co.kr/';   /* 2026-11-30 SSL 적용 */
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
const tprice = (p) => String(p || '').replace(/^\s*\d+\s*위\s*/, '');   /* 2026-12-18 SEO 점검: '가격 1위 300만원~' 이 순위처럼 읽혀 제목·설명에서는 안치 단위를 뺌 */
/* 2026-12-18 SEO 재점검: 설명이 '…' 로 끊기지 않게 문장 단위로 채움 */
const sentFit = (head, text, n, tail) => { let out = head; for (const sn of plain(text).split(/(?<=[.!?다요])\s+/)) { if ([...(out + ' ' + sn)].length > n) break; out += ' ' + sn; } if (out === head && tail && [...(out + ' ' + tail)].length <= n) out += ' ' + tail; return out.trim(); };
const cut = (s, n) => { s = plain(s); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; };

/* 페이지별 검색 제목·설명 (검색어: 수목장·납골당·봉안당·공원묘지·파묘·이장·화장장 예약·장례지원금 + 경기도) */
const META = {
  'index.html': ['배웅 | 수목장·봉안당·공원묘지 장지 상담, 무료 동행 답사', '수목장·봉안당·공원묘지 분양과 파묘·이장, 화장장 예약까지. 직접 답사한 경기도 장지를 주말에도 무료 동행 답사합니다. ' + site.phone],
  'sumokjang.html': ['수목장 가격·비용과 경기도 수목장 추천 | 배웅', '수목장 가격(개인목·부부목·가족목)과 장단점, 배웅이 직접 답사한 경기도 수목장 사진·가격·후기를 비교하세요. 무료 상담·동행 답사.'],
  'napgoldang.html': ['봉안당(납골당) 가격과 경기도 납골당 추천 | 배웅', '납골당·봉안당 평균 가격과 단 높이별 차이, 관리비, 배웅이 직접 답사한 경기도·부산 봉안당 사진과 가격을 비교하세요. 무료 상담·동행 답사.'],
  'maejang.html': ['공원묘지·매장묘 가격과 경기도 공원묘원 | 배웅', '공원묘지·매장묘·가족 봉안묘·평장묘 가격과 특징, 배웅이 직접 답사한 경기도 공원묘원 사진·후기. 묘역 위치와 경사까지 함께 확인해 드립니다.'],
  'ijang.html': ['파묘·이장 절차와 비용, 개장 신고 안내 | 배웅', '파묘·이장(개장)의 시기와 7단계 절차, 비용, 개장 신고부터 화장장 예약, 새 장지 봉안까지 배웅이 함께합니다. 현장 확인 무료.'],
  'crematorium.html': ['화장장 예약 안내, 전국 화장시설 ' + cremCount() + '곳 | 배웅', '전국 화장시설(화장장)을 시·도별로 찾고, 화장 예약 절차와 필요 서류를 안내합니다. 화장 이후 모실 장지까지 배웅이 이어서 상담합니다.'],
  'support.html': ['장례지원금 신청 안내 (장제급여·사망일시금·화장장려금) | 배웅', '장제급여·사망일시금·화장장려금 등 받을 수 있는 장례지원금을 배웅이 무료로 확인해 드립니다. 대상 확인부터 서류·신청 방법까지 안내합니다.'],
  'search.html': ['장지 찾기·비교 (수목장·봉안당·매장묘) | 배웅', '직접 답사한 수목장·봉안당·매장묘를 지역·특징·가격으로 찾고 최대 3곳까지 나란히 비교합니다.'],
  'facilities.html': ['배웅이 직접 답사한 장지 시설 ' + facilities.length + '곳 | 배웅', '배웅이 직접 다녀온 수도권·부산 수목장·봉안당·공원묘지 ' + facilities.length + '곳의 사진, 위치, 가격, 답사 메모.'],
  'facility.html': ['답사 시설 정보 | 배웅', '배웅이 직접 답사한 장지 시설의 사진, 위치, 가격, 답사 메모.'],
  'reviews.html': ['수목장·봉안당 상담·동행 답사 후기 | 배웅', '배웅과 함께 수목장·봉안당·공원묘지를 상담하고 동행 답사한 가족의 이야기.'],
  'review.html': ['상담·답사 후기 | 배웅', '배웅 상담·동행 답사 후기.'],
  'services.html': ['장지 상담 서비스 안내 (상담·동행 답사·이장) | 배웅', '수목장·봉안당·매장묘 상담, 파묘·이장, 화장장 예약, 장례지원금. 배웅이 어떤 일을 어떻게 도와드리는지 안내합니다.'],
  'contact.html': ['무료 장지 상담 신청 (수목장·봉안당·공원묘지) | 배웅', '수목장 분양·봉안당·매장묘·파묘 이장·화장장 예약·장례지원금 무료 상담 신청. 이름과 연락처만 남겨 주시면 연락드립니다.'],
  'notice.html': ['배웅 공지사항·새 소식 | 배웅', '배웅의 새로운 소식과 안내입니다.'],
  'privacy.html': ['개인정보 처리방침 | 배웅', '배웅 개인정보 처리방침.']
};
/* 검색 결과에 굳이 안 나와도 되는 페이지 (같은 html 에 ?id= 로 내용이 바뀌는 상세는 sitemap 의 개별 주소로) */
Object.keys(META).forEach((k) => { const n = [...META[k][1]].length; if (n > 80) throw new Error('description 80자 초과: ' + k + ' (' + n + '자)'); });
const NOINDEX = new Set(['privacy.html', 'review.html']);

/* 검색엔진용 기본 본문: 자바스크립트가 돌면 화면이 바로 덮어씀 */
const NAV = '<nav aria-label="주요 메뉴"><ul>' + [['./', '홈'], ['sumokjang.html', '수목장'], ['napgoldang.html', '봉안당(납골당)'], ['maejang.html', '공원묘지'], ['ijang.html', '파묘·이장'], ['crematorium.html', '화장장 예약'], ['support.html', '장례지원금'], ['facilities.html', '답사 시설'], ['search.html', '장지 찾기·비교'], ['reviews.html', '상담 후기'], ['services.html', '서비스 안내'], ['notice.html', '공지사항'], ['contact.html', '상담 신청']]
  .map(([h, t]) => '<li><a href="' + h + '">' + t + '</a></li>').join('') + '</ul></nav>';
const facPhotos = (list) => { const ps = list.filter((f) => (f.photos || [])[0]).slice(0, 12); return ps.length ? '<div class="seo-photos">' + ps.map((f) => '<a href="' + facPage(f) + '"><img src="' + esc(f.photos[0]) + '" alt="' + esc(f.name + ' ' + (SHORT[f.type] || '') + ' 사진') + '" loading="lazy" decoding="async"></a>').join('') + '</div>' : ''; };
const facLi = (f) => '<li><a href="' + facPage(f) + '">' + esc(f.name) + '</a> — ' + esc([SHORT[f.type], f.area, f.price ? '최저 ' + f.price : ''].filter(Boolean).join(' · ')) + '</li>';
const revPage = (r) => 'review-' + r.id + '.html';
const revLi = (r) => '<li><a href="' + revPage(r) + '">' + esc(r.title) + '</a></li>';
const CONTACT = '<p>상담 전화 <a href="tel:' + site.phone.replace(/[^0-9]/g, '') + '">' + esc(site.phone) + '</a> · ' + esc(site.hours) + '</p>' +
  '<p>' + esc(site.bizName || '주식회사 배웅') + ' · 대표 ' + esc(site.ceo || '') + (site.bizNo ? ' · 사업자등록번호 ' + esc(site.bizNo) : '') + ' · ' + esc(site.address || '') +
  (site.address ? ' (<a href="https://map.naver.com/p/search/' + encodeURIComponent(site.address.replace(/\s*\d+층.*$/, '')) + '" rel="noopener">네이버 지도</a>)' : '') + '</p>';
function typeBody(k) {
  const t = types[k];
  const facs = facilities.filter((f) => f.type === k || (f.types || []).indexOf(k) >= 0);
  return '<h1>' + esc(t.name || SHORT[k]) + '</h1><p>' + esc(plain(t.desc)) + '</p>' +
    (t.price ? '<p>' + esc((t.priceTag || '') + ' 평균 가격 ' + t.price + (t.priceNote ? ' — ' + t.priceNote : '')) + '</p>' : '') +
    ((t.pros || []).length ? '<h2>좋은 점</h2><ul>' + t.pros.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
    ((t.cons || []).length ? '<h2>미리 알아두실 점</h2><ul>' + t.cons.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
    (facs.length ? '<h2>배웅이 답사한 ' + esc(SHORT[k]) + '</h2>' + facPhotos(facs) + '<ul>' + facs.map(facLi).join('') + '</ul>' : '') +
    ((t.faqs || []).length ? '<h2>자주 묻는 질문</h2>' + t.faqs.map((f) => '<h3>' + esc(f.q) + '</h3><p>' + esc(plain(f.a)) + '</p>').join('') : '') +
    (guidesFor(k).length ? '<h2>함께 읽어 보세요</h2><ul>' + guidesFor(k).map(guideLi).join('') + '</ul>' : '');
}
const BODY = {
  'index.html': () => '<h1>배웅 — 수목장·봉안당·공원묘지 장지 안심 동행 서비스</h1><p>' + esc(META['index.html'][1]) + '</p>' +
    ['sumok', 'napgol', 'maejang'].map((k) => '<h2><a href="' + TYPE_PAGE[k] + '">' + esc(types[k].name) + '</a></h2><p>' + esc(cut(types[k].desc, 160)) + (types[k].price ? ' 평균 ' + esc(types[k].price) : '') + '</p>').join('') +
    '<h2>배웅이 직접 답사한 시설</h2><ul>' + facilities.map(facLi).join('') + '</ul>' +
    '<h2>상담·답사 후기</h2><ul>' + reviews.map(revLi).join('') + '</ul>' +
    '<h2>안내 글</h2><ul>' + GUIDES.map(guideLi).join('') + '</ul>' +
    ((S.faqs || D.faqs || []).length ? '<h2>자주 묻는 질문</h2>' + (S.faqs || D.faqs).map((f) => '<h3>' + esc(f.q) + '</h3><p>' + esc(plain(f.a)) + '</p>').join('') : ''),
  'sumokjang.html': () => typeBody('sumok'),
  'napgoldang.html': () => typeBody('napgol'),
  'maejang.html': () => typeBody('maejang'),
  'ijang.html': () => typeBody('ijang'),
  'facilities.html': () => '<h1>배웅이 직접 답사한 장지 시설</h1>' + facPhotos(facilities) + '<ul>' + facilities.map(facLi).join('') + '</ul>',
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
  'services.html': () => '<h1>서비스 안내</h1><p>' + esc(META['services.html'][1]) + '</p><h2>안내 글</h2><ul>' + GUIDES.map(guideLi).join('') + '</ul>',
  'contact.html': () => '<h1>무료 상담 신청</h1><p>' + esc(META['contact.html'][1]) + '</p>',
  /* 2026-12-18 SEO: ?id= 상세가 같은 제목으로 따로 수집되지 않게, 공지 본문을 목록 페이지에 바로 넣음 */
  'notice.html': () => '<h1>배웅 공지사항</h1>' + notices.map((n) => n.format === 'html'   /* 2026-12-23 편집기로 쓴 글은 글 주소로 연결만 (본문은 post-<id>.html 에) */
    ? '<h2><a href="post-' + n.id + '.html">' + esc(n.title) + '</a></h2><p>' + esc(n.date || '') + '</p>' + (n.desc ? '<p>' + esc(n.desc) + '</p>' : '')
    : '<h2>' + esc(n.title) + '</h2><p>' + esc(n.date || '') + '</p>' + String(n.body || n.content || '').split(/\n{2,}/).map((p) => plain(p)).filter(Boolean).map((p) => '<p>' + esc(p) + '</p>').join('')).join(''),
  'privacy.html': () => '<h1>개인정보 처리방침</h1>'
};

/* ---------- 2026-11-30 GEO·AEO: 구조화 데이터(JSON-LD)를 html 에 고정으로 넣음 (AI 검색 크롤러는 대부분 스크립트를 실행하지 않음) ---------- */
/* 2026-12-18 안내 글 */
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js/guides.js'), 'utf8'));
const GUIDES = window.GUIDES || [];
const guidePage = (g) => 'guide-' + g.id + '.html';
const guideLi = (g) => '<li><a href="' + guidePage(g) + '">' + esc(g.title) + '</a> — ' + esc(g.desc) + '</li>';
const guidesFor = (k) => GUIDES.filter((g) => !(g.types || []).length || (g.types || []).indexOf(k) >= 0);
const GUIDE_TAG = (h) => h.indexOf('js/guides.js') >= 0 ? h : h.replace(/<script src="js\/pages\.js(\?v=[0-9a-z]+)?"><\/script>/, (m, v) => '<script src="js/guides.js' + (v || '') + '"></script>\n' + m);
const EXTRA = (() => { const src = fs.readFileSync(path.join(ROOT, 'js/pages.js'), 'utf8'); const m = src.match(/var EXTRA = (\{[\s\S]*?\n  \});/); return m ? vm.runInNewContext('(' + m[1] + ')') : {}; })();
const ABS = (p) => (/^https?:/.test(p || '') ? p : SITE + String(p || '').replace(/^\.?\//, ''));
const facPage = (f) => 'facility-' + f.id + '.html';   /* 시설마다 따로 만든 정적 페이지 */
const priceNum = (s) => { const m = String(s || '').replace(/,/g, '').match(/(\d+)\s*만/); return m ? Number(m[1]) * 10000 : 0; };
const BIZ_ID = SITE + '#business';
const business = {
  '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': BIZ_ID, name: site.bizName || site.name, alternateName: [site.name, '배웅 장지 상담', '배웅 장지 안심 동행 서비스'],
  description: '수목장·봉안당(납골당)·공원묘지 분양 상담, 파묘·이장, 화장장 예약 안내, 장례지원금 안내를 하는 장지 상담 회사. 직접 답사한 시설만 안내하고 주말에도 무료로 동행 답사합니다.',
  url: SITE, telephone: site.phone, image: OG_IMAGE, logo: ABS('img/icon-512.png'), priceRange: '상담·동행 답사 무료',
  address: site.address ? { '@type': 'PostalAddress', streetAddress: site.address, addressLocality: '고양시', addressRegion: '경기도', addressCountry: 'KR' } : undefined,
  areaServed: ['서울특별시', '경기도', '인천광역시', '부산광역시'], openingHours: 'Mo-Su 00:00-23:59',
  knowsAbout: ['수목장', '봉안당', '납골당', '공원묘지', '매장묘', '파묘', '이장', '개장', '화장장 예약', '장례지원금', '장제급여'],
  founder: site.ceo ? { '@type': 'Person', name: site.ceo } : undefined, taxID: site.bizNo || undefined,
  sameAs: [site.blogUrl, site.kakao].filter(Boolean),
  hasOfferCatalog: { '@type': 'OfferCatalog', name: '배웅 서비스', itemListElement: ['sumok', 'napgol', 'maejang', 'ijang'].map((k) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: types[k].name, description: cut(types[k].desc, 140), url: ABS(TYPE_PAGE[k]) } })) }
};
const crumb = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: ABS(u) })) });
const faqLd = (faqs) => { faqs = (faqs || []).filter((f) => f.q && f.a); return faqs.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } })) } : null; };
const howTo = () => null;   /* 2026-12-18 HowTo 리치결과 종료 → 구조화 데이터에서 뺌(순서는 본문에 남김) */
const howToOld = (name, steps) => (steps && steps.length ? { '@context': 'https://schema.org', '@type': 'HowTo', name, step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.t, text: plain(s.d || s.t) })) } : null);
const facsOf = (k) => facilities.filter((f) => f.type === k || (f.types || []).indexOf(k) >= 0);
function serviceLd(k) {
  const t = types[k], facs = facsOf(k), prices = facs.map((f) => priceNum(f.price)).filter(Boolean);
  const o = { '@context': 'https://schema.org', '@type': 'Service', name: t.name, serviceType: t.name + ' 상담·분양 안내', description: plain(t.desc), url: ABS(TYPE_PAGE[k]), provider: { '@id': BIZ_ID }, areaServed: business.areaServed };
  if (prices.length) o.offers = { '@type': 'AggregateOffer', priceCurrency: 'KRW', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length };
  return o;
}
const itemList = (k) => ({ '@context': 'https://schema.org', '@type': 'ItemList', name: '배웅이 답사한 ' + SHORT[k], itemListElement: facsOf(k).map((f, i) => ({ '@type': 'ListItem', position: i + 1, name: f.name, url: ABS(facPage(f)) })) });
function cemeteryLd(f) {
  const o = { '@context': 'https://schema.org', '@type': 'Cemetery', '@id': ABS(facPage(f)) + '#place', name: f.name, url: ABS(facPage(f)), description: cut([f.price ? '사용료 ' + f.price : '', f.comment].filter(Boolean).join(' · '), 300), image: (f.photos || []).slice(0, 6).map(ABS) };
  if (f.address) o.address = { '@type': 'PostalAddress', streetAddress: f.address, addressCountry: 'KR' };
  if (f.lat && f.lng) o.geo = { '@type': 'GeoCoordinates', latitude: f.lat, longitude: f.lng };
  if ((f.priceItems || []).length || f.price) o.makesOffer = ((f.priceItems || []).length ? f.priceItems : [{ label: '사용료', price: f.price }]).map((p) => { const n = priceNum(p.price); const x = { '@type': 'Offer', name: p.label, description: p.label + ' ' + p.price, priceCurrency: 'KRW', seller: { '@id': ABS(facPage(f)) + '#place' } }; if (n) { if (/~/.test(p.price)) x.priceSpecification = { '@type': 'PriceSpecification', minPrice: n, priceCurrency: 'KRW' }; else x.price = n; } return x; });
  return o;
}
const LD = {
  'index.html': () => [business, { '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE + '#website', name: site.name, alternateName: '배웅 장지 상담', url: SITE, inLanguage: 'ko-KR', publisher: { '@id': BIZ_ID } }, faqLd(S.faqs || D.faqs)],
  'sumokjang.html': () => [crumb([['배웅', ''], [types.sumok.name, 'sumokjang.html']]), serviceLd('sumok'), itemList('sumok'), faqLd(types.sumok.faqs)],
  'napgoldang.html': () => [crumb([['배웅', ''], [types.napgol.name, 'napgoldang.html']]), serviceLd('napgol'), itemList('napgol'), faqLd(types.napgol.faqs)],
  'maejang.html': () => [crumb([['배웅', ''], [types.maejang.name, 'maejang.html']]), serviceLd('maejang'), itemList('maejang'), faqLd(types.maejang.faqs)],
  'ijang.html': () => [crumb([['배웅', ''], [types.ijang.name, 'ijang.html']]), serviceLd('ijang'), howTo('파묘·이장 진행 절차', types.ijang.steps), faqLd(types.ijang.faqs)],
  'crematorium.html': () => [crumb([['배웅', ''], ['화장장 예약 안내', 'crematorium.html']]), howTo('화장장 예약 진행 순서', (EXTRA.cremation || {}).steps), faqLd((EXTRA.cremation || {}).faqs)],
  'support.html': () => [crumb([['배웅', ''], ['장례지원금', 'support.html']]), howTo('장례지원금 신청 순서', (EXTRA.support || {}).steps), faqLd((EXTRA.support || {}).faqs)],
  'contact.html': () => [crumb([['배웅', ''], ['무료 상담 신청', 'contact.html']]), { '@context': 'https://schema.org', '@type': 'ContactPage', name: '배웅 무료 장지 상담 신청', url: ABS('contact.html'), inLanguage: 'ko-KR', about: { '@id': BIZ_ID }, mainEntity: { '@id': BIZ_ID } }],
  'reviews.html': () => [crumb([['배웅', ''], ['상담·답사 후기', 'reviews.html']]), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '배웅 상담·동행 답사 후기', url: ABS('reviews.html'), inLanguage: 'ko-KR', hasPart: reviews.map((r) => ({ '@type': 'Article', headline: r.title, url: ABS(revPage(r)) })) }],
  'services.html': () => [crumb([['배웅', ''], ['서비스 안내', 'services.html']]), business.hasOfferCatalog && { '@context': 'https://schema.org', '@type': 'WebPage', name: '배웅 서비스 안내', url: ABS('services.html'), inLanguage: 'ko-KR', about: { '@id': BIZ_ID } }],
  'facilities.html': () => [crumb([['배웅', ''], ['답사 시설', 'facilities.html']]), { '@context': 'https://schema.org', '@type': 'ItemList', name: '배웅이 답사한 장지 시설', itemListElement: facilities.map((f, i) => ({ '@type': 'ListItem', position: i + 1, name: f.name, url: ABS(facPage(f)) })) }]
};
const ldTags = (arr) => (arr || []).filter(Boolean).map((o) => '<script type="application/ld+json" data-static>' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>\n').join('');
/* 지원금·화장장 페이지 기본 본문에도 순서·질문을 넣음 (답변형 검색용) */
const stepsHtml = (steps) => (steps && steps.length ? '<ol>' + steps.map((s) => '<li><b>' + esc(s.t) + '</b> — ' + esc(plain(s.d)) + '</li>').join('') + '</ol>' : '');
const faqHtml = (faqs) => (faqs || []).map((f) => '<h3>' + esc(f.q) + '</h3><p>' + esc(plain(f.a)) + '</p>').join('');
BODY['support.html'] = () => { const x = EXTRA.support || {}; return '<h1>장례지원금</h1><p>' + esc(plain(x.desc || META['support.html'][1])) + '</p>' + (x.price ? '<p>' + esc(x.priceTag + ' ' + x.price + ' — ' + x.priceNote) + '</p>' : '') + '<h2>신청 순서</h2>' + stepsHtml(x.steps) + '<h2>자주 묻는 질문</h2>' + faqHtml(x.faqs); };
const cremBody = BODY['crematorium.html'];
BODY['crematorium.html'] = () => { const x = EXTRA.cremation || {}; return cremBody().replace('</p><ul>', '</p><p>' + esc(plain(x.desc || '')) + '</p><h2>진행 순서</h2>' + stepsHtml(x.steps) + '<h2>자주 묻는 질문</h2>' + faqHtml(x.faqs) + '<h2>전국 화장시설</h2><ul>'); };
BODY['ijang.html'] = ((orig) => () => orig() + ((types.ijang.steps || []).length ? '<h2>진행 절차</h2>' + stepsHtml(types.ijang.steps) : ''))(BODY['ijang.html']);
/* 시설·후기 링크는 정적 시설 페이지로 */
const facLi2 = (f) => '<li><a href="' + facPage(f) + '">' + esc(f.name) + '</a> — ' + esc([SHORT[f.type], f.area, f.price ? '최저 ' + f.price : ''].filter(Boolean).join(' · ')) + '</li>';
const SEO_FACS = '<script>window.SEO_FACS=' + JSON.stringify(facilities.map((f) => f.id)) + ';window.SEO_REVS=' + JSON.stringify(reviews.map((r) => r.id)) + ';</script>\n';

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
  const extra = (file === 'facility.html' || file === 'review.html') ? '' :   /* 2026-12-18 notice.html 은 목록에 본문이 다 있어 ?id= 도 목록으로 canonical */   /* ?id= 로 바뀌는 상세는 canonical 을 스크립트가 넣음 */
    '<link rel="canonical" href="' + url + '">\n<meta property="og:url" content="' + url + '">\n';
  h = h.replace('<meta name="theme-color"', '<!-- seo -->\n<script>document.documentElement.className += \' js\';</script>\n' + extra + '<meta property="og:locale" content="ko_KR">\n<meta name="twitter:card" content="summary_large_image">\n' +
    (NOINDEX.has(file) ? '<meta name="robots" content="noindex, follow">\n' : '') + SEO_FACS + ldTags(LD[file] ? LD[file]() : []) + '<!-- /seo -->\n<meta name="theme-color"');
  /* 본문 */
  h = h.replace(/<main id="app">[\s\S]*?<\/main>/, '<main id="app"><div class="seo-fallback">' + NAV + (BODY[file] ? BODY[file]() : '') + CONTACT + '</div></main>');
  if (/^(sumokjang|napgoldang|maejang|index|services)\.html$/.test(file)) h = GUIDE_TAG(h);
  fs.writeFileSync(p, h); changed++;
}

/* ---------- 시설별 정적 페이지 facility-<id>.html (facility.html 을 본뜨고 내용·제목·구조화 데이터를 미리 넣음) ---------- */
for (const old of fs.readdirSync(ROOT).filter((n) => /^facility-[a-zA-Z0-9_-]+\.html$/.test(n))) fs.unlinkSync(path.join(ROOT, old));   /* 숨긴·지운 시설 정리 */
const tpl = fs.readFileSync(path.join(ROOT, 'facility.html'), 'utf8');
const revsOf = (f) => { const linked = (String(f.blogUrl || '').match(/review[.]html[?]id=([A-Za-z0-9_-]+)/) || [])[1]; return reviews.filter((r) => r.facilityId === f.id || (linked && r.id === linked)); };
for (const f of facilities) {
  const t = types[f.type] || {}, url = ABS(facPage(f));
  const area = [f.area, SHORT[f.type]].filter(Boolean).join(' ');
  const title = f.name + ' — ' + area + (f.price ? ' 가격 ' + tprice(f.price) : '') + ' | 배웅';
  const desc = sentFit(f.name + '(' + area + ')' + (f.price ? ' 사용료 ' + tprice(f.price) + '.' : '.'), f.comment, 80, '배웅 무료 동행 답사.');   /* 2026-12-09 SEO 진단: 설명은 한글 80자 이내 */
  let h = tpl.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">')
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(f.name + ' | 배웅') + '">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">')
    .replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + ABS((f.photos || [])[0] || 'img/og-a2.jpg') + '">')
    .replace(/<!-- seo -->\n/, '<!-- seo -->\n<script>window.FAC_ID=' + JSON.stringify(f.id) + ';</script>\n<link rel="canonical" href="' + url + '">\n<meta property="og:url" content="' + url + '">\n' +
      ldTags([cemeteryLd(f), crumb([['배웅', ''], [t.name || SHORT[f.type], TYPE_PAGE[f.type]], [f.name, facPage(f)]])]));
  const rows = [['유형', SHORT[f.type]], ['지역', f.area], ['주소', f.address], ['사용료', f.price]].filter((r) => r[1]);
  const photos = (f.photos || []).slice(0, 4);
  const pl = (f.priceItems || []).filter((p) => p.label && p.price);
  const qa = (f.price || pl.length ? '<h2>' + esc(f.name) + ' 가격은 얼마인가요?</h2><p>' + esc(f.name) + '의 사용료는 ' + esc(pl.length ? pl.map((p) => p.label + ' ' + p.price).join(', ') : '최저 ' + f.price) + '입니다. 관리비·석물·각인 같은 추가 비용은 시설과 구역에 따라 달라질 수 있어, 배웅이 상담 때 총비용을 함께 확인해 드립니다.</p>' : '') +
    (f.address ? '<h2>' + esc(f.name) + ' 위치는 어디인가요?</h2><p>' + esc(f.address) + ' (' + esc(area) + ')</p>' : '') +
    '<h2>' + esc(f.name) + ' 답사는 어떻게 하나요?</h2><p>배웅에 전화(' + esc(site.phone) + ')나 <a href="contact.html">상담 신청</a>을 남기시면 원하시는 날짜에 배웅 상담사가 ' + esc(f.name) + '까지 무료로 동행해 함께 둘러봅니다. 주말 답사도 가능합니다.</p>';
  const body = '<h1>' + esc(f.name) + '</h1><p>' + esc(area) + (f.price ? ' · 최저 ' + esc(f.price) : '') + '</p>' +
    (photos.length ? '<div class="seo-photos">' + photos.map((p, i) => '<img src="' + esc(p) + '" alt="' + esc(f.name + ' ' + (SHORT[f.type] || '') + ' 사진 ' + (i + 1)) + '" loading="lazy" decoding="async">').join('') + '</div>' : '') +
    '<dl>' + rows.map((r) => '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl>' +
    ((f.priceItems || []).length ? '<h2>가격 정보</h2><table><tbody>' + f.priceItems.map((p) => '<tr><th>' + esc(p.label) + '</th><td>' + esc(p.price) + '</td></tr>').join('') + '</tbody></table>' : '') +
    (f.comment ? '<h2>' + (f.featured ? '배웅 답사 메모' : '시설 안내') + '</h2><p>' + esc(plain(f.comment)) + '</p>' : '') +
    ((f.tags || []).length ? '<p>' + f.tags.map((x) => '#' + esc(x)).join(' ') + '</p>' : '') +
    (() => {   /* 2026-12-12 장점·주의할 점 (관리자 값 → 없으면 기본값) */
      const p = Array.isArray(f.pros) || Array.isArray(f.cons) ? [f.pros || [], f.cons || []] : (window.FAC_POINTS_DEFAULT || {})[f.id] || [[], []];
      return (p[0].length ? '<h2>장점</h2><ul>' + p[0].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
        (p[1].length ? '<h2>주의할 점</h2><ul>' + p[1].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '');
    })() +
    qa +
    (revsOf(f).length ? '<h2>이 시설 상담·답사 이야기</h2><ul>' + revsOf(f).map(revLi).join('') + '</ul>' : '') +
    '<h2>같은 유형의 다른 시설</h2><ul>' + facsOf(f.type).filter((x) => x.id !== f.id).map(facLi).join('') + '</ul>';
  h = h.replace(/<main id="app">[\s\S]*?<\/main>/, '<main id="app"><div class="seo-fallback">' + NAV + body + CONTACT + '</div></main>');
  fs.writeFileSync(path.join(ROOT, facPage(f)), h);
}

/* ---------- 2026-12-18 후기별 정적 페이지 review-<id>.html (SEO 점검: review.html?id= 14개가 제목·설명이 같았음) ---------- */
for (const old of fs.readdirSync(ROOT).filter((n) => /^review-[a-zA-Z0-9_-]+\.html$/.test(n))) fs.unlinkSync(path.join(ROOT, old));
const rtpl = fs.readFileSync(path.join(ROOT, 'review.html'), 'utf8');
for (const r of reviews) {
  const url = ABS(revPage(r)), f = facilities.filter((x) => x.id === r.facilityId)[0];
  const title = r.title + ' | 배웅', desc = cut(plain(r.body), 80), img = ABS((r.photos || [])[0] || (f && (f.photos || [])[0]) || 'img/og-a2.jpg');
  let h = rtpl.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">')
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(title) + '">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">')
    .replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + img + '">')
    .replace(/<meta name="robots"[^>]*>\n/, '')
    .replace(/<!-- seo -->\n/, '<!-- seo -->\n<script>window.REV_ID=' + JSON.stringify(r.id) + ';</script>\n<link rel="canonical" href="' + url + '">\n<meta property="og:url" content="' + url + '">\n' +
      ldTags([{ '@context': 'https://schema.org', '@type': 'Article', headline: r.title, datePublished: r.date || undefined, author: { '@type': 'Organization', name: r.author || '배웅 상담팀' }, publisher: { '@id': BIZ_ID }, mainEntityOfPage: url, image: img, inLanguage: 'ko-KR', about: f ? { '@id': ABS(facPage(f)) + '#place' } : undefined },
        crumb([['배웅', ''], ['상담·답사 후기', 'reviews.html'], [r.title, revPage(r)]])]));
  const body = '<h1>' + esc(r.title) + '</h1><p>' + esc((r.author || '배웅 상담팀') + ' · ' + (r.date || '')) + '</p>' +
    String(r.body || '').split(/\n{2,}/).map((p) => plain(p)).filter(Boolean).map((p) => '<p>' + esc(p) + '</p>').join('') +
    (f ? '<p>진행 시설: <a href="' + facPage(f) + '">' + esc(f.name) + '</a> (' + esc([f.area, SHORT[f.type]].filter(Boolean).join(' ')) + ')</p>' : '') +
    '<h2>다른 상담·답사 후기</h2><ul>' + reviews.filter((x) => x.id !== r.id).slice(0, 6).map(revLi).join('') + '</ul>';
  h = h.replace(/<main id="app">[\s\S]*?<\/main>/, '<main id="app"><div class="seo-fallback">' + NAV + body + CONTACT + '</div></main>');
  fs.writeFileSync(path.join(ROOT, revPage(r)), h);
}

/* ---------- 2026-12-18 안내 글 페이지 guide-<id>.html ---------- */
for (const old of fs.readdirSync(ROOT).filter((n) => /^guide-[a-z0-9-]+\.html$/.test(n))) fs.unlinkSync(path.join(ROOT, old));
const gtpl = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
for (const g of GUIDES) {
  const url = ABS(guidePage(g));
  let h = gtpl.replace(/<title>[^<]*<\/title>/, '<title>' + esc(g.seoTitle) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(g.desc) + '">')
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(g.seoTitle) + '">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(g.desc) + '">')
    .replace(/<meta name="robots"[^>]*>\n/, '')
    .replace(/\n?<!-- seo -->[\s\S]*?<!-- \/seo -->/, '')
    .replace('<meta name="theme-color"', '<!-- seo -->\n<script>document.documentElement.className += \' js\';window.GUIDE_ID=' + JSON.stringify(g.id) + ';</script>\n<link rel="canonical" href="' + url + '">\n<meta property="og:url" content="' + url + '">\n<meta property="og:locale" content="ko_KR">\n<meta name="twitter:card" content="summary_large_image">\n' + SEO_FACS +
      ldTags([{ '@context': 'https://schema.org', '@type': 'Article', headline: g.title, description: g.desc, inLanguage: 'ko-KR', author: { '@id': BIZ_ID }, publisher: { '@id': BIZ_ID }, mainEntityOfPage: url, datePublished: '2026-12-18', dateModified: '2026-12-18', image: OG_IMAGE },
        crumb([['배웅', ''], [g.title, guidePage(g)]])]) + '<!-- /seo -->\n<meta name="theme-color"')
    .replace(/<body data-page="[^"]*"/, '<body data-page="guide"');
  h = GUIDE_TAG(h);
  const body = '<h1>' + esc(g.title) + '</h1><p>' + esc(g.desc) + '</p>' + g.body + '<h2>다른 안내 글</h2><ul>' + GUIDES.filter((x) => x.id !== g.id).map(guideLi).join('') + '</ul>';
  h = h.replace(/<main id="app">[\s\S]*?<\/main>/, '<main id="app"><div class="seo-fallback">' + NAV + body + CONTACT + '</div></main>');
  fs.writeFileSync(path.join(ROOT, guidePage(g)), h);
}

/* ---------- llms.txt: AI 검색(챗GPT·퍼플렉시티·클로드 등)이 읽기 쉬운 사이트 요약 ---------- */
const crems = Array.isArray(S.crematoriums) && S.crematoriums.length ? S.crematoriums : JSON.parse(fs.readFileSync(path.join(ROOT, 'data/crematoriums.json'), 'utf8')).items;
const L = [];
L.push('# ' + (site.bizName || site.name) + ' (배웅)', '', '> ' + business.description, '');
L.push('- 대표 전화: ' + site.phone + ' (' + site.hours + ')', '- 주소: ' + (site.address || ''), '- 대표: ' + (site.ceo || '') + ' / 사업자등록번호: ' + (site.bizNo || ''), '- 블로그: ' + (site.blogUrl || ''), '- 상담·동행 답사 비용: 무료', '');
L.push('## 장지 유형별 안내와 평균 가격');
for (const k of ['sumok', 'napgol', 'maejang', 'ijang']) { const t = types[k]; L.push('- [' + t.name + '](' + ABS(TYPE_PAGE[k]) + '): ' + cut(t.desc, 160) + (t.price ? ' 평균 ' + t.price + (t.priceNote ? ' (' + plain(t.priceNote) + ')' : '') : '')); }
L.push('- [화장장 예약 안내](' + ABS('crematorium.html') + '): 전국 화장시설 ' + crems.length + '곳 목록과 예약 절차', '- [장례지원금](' + ABS('support.html') + '): ' + cut((EXTRA.support || {}).desc, 150), '');
L.push('## 배웅이 직접 답사한 시설 (' + facilities.length + '곳)');
for (const f of facilities) L.push('- [' + f.name + '](' + ABS(facPage(f)) + '): ' + [SHORT[f.type], f.area, f.address, f.price ? '최저 ' + f.price : ''].filter(Boolean).join(' · ') + (f.comment ? ' — ' + cut(f.comment, 120) : ''));
L.push('', '## 안내 글');
for (const g of GUIDES) L.push('- [' + g.title + '](' + ABS(guidePage(g)) + '): ' + g.desc);
L.push('', '## 자주 묻는 질문');
for (const f of [].concat(S.faqs || D.faqs || [], types.sumok.faqs || [], types.napgol.faqs || [], types.maejang.faqs || [], types.ijang.faqs || [])) if (f.q && f.a) L.push('- Q. ' + f.q + '  A. ' + plain(f.a));
L.push('', '## 주요 페이지', '- [상담 신청](' + ABS('contact.html') + ')', '- [장지 찾기·비교](' + ABS('search.html') + ')', '- [상담·답사 후기](' + ABS('reviews.html') + ')', '- [사이트맵](' + ABS('sitemap.xml') + ')', '');
fs.writeFileSync(path.join(ROOT, 'llms.txt'), L.join('\n'));

/* sitemap.xml */
const today = new Date().toISOString().slice(0, 10);
const urls = [['', '1.0', 'weekly'], ['sumokjang.html', '0.9', 'weekly'], ['napgoldang.html', '0.9', 'weekly'], ['maejang.html', '0.9', 'weekly'], ['ijang.html', '0.8', 'monthly'],
  ['crematorium.html', '0.8', 'monthly'], ['support.html', '0.8', 'monthly'], ['facilities.html', '0.8', 'weekly'], ['search.html', '0.7', 'weekly'], ['reviews.html', '0.7', 'weekly'],
  ['services.html', '0.6', 'monthly'], ['contact.html', '0.6', 'monthly'], ['notice.html', '0.4', 'weekly']]
  .concat(GUIDES.map((g) => [guidePage(g), '0.7', 'monthly']))
  .concat(facilities.map((f) => [facPage(f), '0.8', 'monthly']))
  .concat(reviews.map((r) => [revPage(r), '0.5', 'monthly']));
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(([u, pr, cf]) => '  <url><loc>' + esc(SITE + u).replace(/&amp;/g, '&amp;') + '</loc><lastmod>' + today + '</lastmod><changefreq>' + cf + '</changefreq><priority>' + pr + '</priority></url>').join('\n') + '\n</urlset>\n');

/* robots.txt */
/* 검색·AI 크롤러 허용 (네이버 Yeti, 다음, 구글·빙, 챗GPT·클로드·퍼플렉시티 등) — 관리자만 막음 */
fs.writeFileSync(path.join(ROOT, 'robots.txt'), 'User-agent: *\nDisallow: /admin\nDisallow: /admin.html\n\n' +
  ['Yeti', 'Daum', 'Googlebot', 'Google-Extended', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User']
    .map((b) => 'User-agent: ' + b + '\nAllow: /\nDisallow: /admin\nDisallow: /admin.html\n').join('\n') + '\nSitemap: ' + SITE + 'sitemap.xml\nSitemap: ' + SITE + 'sitemap-posts.xml\n');   /* sitemap-posts.xml: 관리자 편집기로 쓴 글 (sitemap-posts.php) */
console.log('html ' + changed + '개, 시설 페이지 ' + facilities.length + '개, sitemap 주소 ' + urls.length + '개, llms.txt ' + L.length + '줄');
