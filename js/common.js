/* 공통: 콘텐츠 합치기, 헤더·메뉴·하단 탭바·플로팅 버튼·푸터, 카드 도우미, 문의 전송
   2026-11-03 시안 4(v4)에서 확정된 내용을 시안 1에 반영: 문구 인트로, 메뉴·탭바·플로팅·푸터 구성, 시설 키워드·가격, 공유·지도·리뷰 도우미 */
(function () {
  var D = window.CONTENT_DEFAULT || {};
  var S = window.SITE_CONTENT || {};
  var C = {};
  C.site = Object.assign({}, D.site, S.site || {});
  C.types = {};
  Object.keys(D.types).forEach(function (k) { C.types[k] = Object.assign({}, D.types[k], (S.types || {})[k] || {}); });
  ['facilities', 'reviews', 'articles', 'faqs', 'notices'].forEach(function (k) { C[k] = Array.isArray(S[k]) ? S[k] : (D[k] || []); });
  window.C = C;

  var TYPE_KEYS = ['sumok', 'napgol', 'maejang', 'ijang'];
  var SHORT = { sumok: '수목장', napgol: '봉안당', maejang: '공원묘지', ijang: '파묘·이장' };
  /* 유형 페이지 설명 위 꼬리표 — 관리자 '장지 안내 > 설명 제목'(introLabel)이 있으면 그 글, 없으면 받침에 맞춰 '○○이란?'/'○○란?' (2026-12-09 고객 요청) */
  function introLabel(key, t) {
    if (t && t.introLabel && String(t.introLabel).trim()) return String(t.introLabel).trim();
    var w = SHORT[key] || '', last = w.charCodeAt(w.length - 1), jong = last >= 0xAC00 && last <= 0xD7A3 && (last - 0xAC00) % 28 !== 0;
    return w + (jong ? '이란?' : '란?');
  }
  var EHANEUL = 'https://www.15774129.go.kr/';
  /* 고객 리뷰 키워드 (worker.js REVIEW_KEYWORDS 와 같게 유지) */
  var REVIEW_KEYWORDS = ['경치가 좋아요', '조용해요', '주차가 편해요', '관리가 잘 돼요', '시설이 깨끗해요', '찾아가기 쉬워요', '실내가 밝아요', '직원이 친절해요', '산책하기 좋아요', '비용이 합리적이에요', '쉴 공간이 있어요', '자주 찾아뵙기 좋아요', '상담이 꼼꼼했어요', '답사 동행이 든든했어요'];

  var ICON = {
    won: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l3.5 12L12 8l4.5 10L20 6"/><path d="M3 11h18M3 14h18"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
    form: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    kakao: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.4.3.7.6.5l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="11" height="11" rx="2"/><rect x="9.5" y="9.5" width="11" height="11" rx="2"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    tree: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 6 10h3l-4 6h6v6h2v-6h6l-4-6h3z"/></svg>',
    house: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 9v2h20V9zM4 12v7H3v2h18v-2h-1v-7h-2v7h-3v-7h-2v7H9v-7H7v7H6v-7z"/></svg>',
    hill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 20c3-6 6-9 9-9 2 0 3 1 4 2 1-1 2-1.5 3-1.5 2 0 3.5 3 4 8.5z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8a3 3 0 1 0-3-3c0 .2 0 .5.1.7L8 9.8A3 3 0 1 0 8 14.2l7.1 4.2c-.1.2-.1.4-.1.6a2.9 2.9 0 1 0 3-2.9z"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2s.6 3.3-1.4 5.7C10.3 9.8 8 11 8 14.4A5.5 5.5 0 0 0 13.5 20c3.2 0 5.5-2.3 5.5-5.6 0-2.4-1.3-4-2.3-5.2-.3 1.2-1 2.2-2 2.7.6-2.7-.3-7.3-1.2-9.9zM6.3 9.3C5.1 10.6 4 12.4 4 14.6A8 8 0 0 0 12 22c-2.5-.8-4.5-3.2-4.5-6.2 0-1.5.4-2.6 1-3.6-.9-.6-1.7-1.6-2.2-2.9z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 9h-3a15 15 0 0 0-1.3-5.4A8 8 0 0 1 18.9 11zM12 4c.9 1.3 1.6 3.4 1.9 7h-3.8c.3-3.6 1-5.7 1.9-7zM5.1 13h3a15 15 0 0 0 1.3 5.4A8 8 0 0 1 5.1 13zm3-2h-3a8 8 0 0 1 4.3-5.4A15 15 0 0 0 8.1 11zM12 20c-.9-1.3-1.6-3.4-1.9-7h3.8c-.3 3.6-1 5.7-1.9 7zm2.6-1.6a15 15 0 0 0 1.3-5.4h3a8 8 0 0 1-4.3 5.4z"/></svg>',
    nblog: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 17V7h3.2l4.3 6V7H17v10h-3.2l-4.3-6v6z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
    scale: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a1 1 0 0 1 1 1v1h5l3 7a3.5 3.5 0 0 1-7 0l2.3-5H13v12h4v2H7v-2h4V7H8.7L11 12a3.5 3.5 0 0 1-7 0l3-7h5V4a1 1 0 0 1 1-1zM6 9.2 4.3 13h3.4L6 9.2zm12 0L16.3 13h3.4L18 9.2z"/></svg>'
  };
  /* 로고 톤 투톤 일러스트 아이콘 (48x48) — 바로가기·서비스 안내·이용안내 */
  var LI = {
    tree: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="36" cy="11" r="5" fill="#B19769"/><ellipse cx="24" cy="41" rx="15" ry="3.5" fill="#C9D8CB"/><rect x="21.5" y="28" width="5" height="12" rx="2" fill="#2B3D2D"/><circle cx="24" cy="17" r="9" fill="#4A6B52"/><circle cx="16.5" cy="23" r="6.5" fill="#2B3D2D"/><circle cx="31.5" cy="23" r="6.5" fill="#2B3D2D"/><circle cx="24" cy="24" r="7" fill="#4A6B52"/></svg>',
    hall: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="42" rx="17" ry="3" fill="#C9D8CB"/><path d="M8 19 24 8l16 11z" fill="#2B3D2D"/><rect x="9" y="19" width="30" height="4" rx="1" fill="#4A6B52"/><rect x="10" y="23" width="28" height="16" fill="#F5F1E8"/><rect x="12.5" y="25" width="4" height="14" rx="1.2" fill="#4A6B52"/><rect x="31.5" y="25" width="4" height="14" rx="1.2" fill="#4A6B52"/><path d="M19.5 39v-8.5a4.5 4.5 0 0 1 9 0V39z" fill="#B19769"/><rect x="8" y="38" width="32" height="3" rx="1" fill="#2B3D2D"/></svg>',
    tomb: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="39" rx="17" ry="5" fill="#C9D8CB"/><path d="M15 36V18a9 9 0 0 1 18 0v18z" fill="#4A6B52"/><path d="M18 36V18.5a6 6 0 0 1 12 0V36z" fill="#2B3D2D"/><rect x="21" y="22" width="6" height="1.8" rx=".9" fill="#F5F1E8"/><rect x="21" y="26" width="6" height="1.8" rx=".9" fill="#F5F1E8"/><circle cx="37" cy="31" r="3" fill="#B19769"/><rect x="36.2" y="33" width="1.6" height="6" rx=".8" fill="#4A6B52"/><circle cx="10.5" cy="33" r="2.4" fill="#B19769"/><rect x="9.8" y="34.5" width="1.4" height="4.5" rx=".7" fill="#4A6B52"/></svg>',
    calendar: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="11" width="32" height="30" rx="4" fill="#F5F1E8"/><path d="M8 15a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v6H8z" fill="#2B3D2D"/><rect x="14" y="7" width="3.5" height="8" rx="1.75" fill="#4A6B52"/><rect x="30.5" y="7" width="3.5" height="8" rx="1.75" fill="#4A6B52"/><rect x="12" y="25" width="5" height="4" rx="1" fill="#C9D8CB"/><rect x="21.5" y="25" width="5" height="4" rx="1" fill="#C9D8CB"/><rect x="12" y="32" width="5" height="4" rx="1" fill="#C9D8CB"/><path d="M22 34l4.5 4.5L35 29" fill="none" stroke="#B19769" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    support: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="13" width="30" height="21" rx="4" fill="#2B3D2D"/><rect x="6" y="18" width="30" height="4" fill="#4A6B52"/><rect x="10" y="26" width="9" height="3" rx="1.5" fill="#F5F1E8"/><circle cx="36" cy="32" r="8.5" fill="#B19769"/><circle cx="36" cy="32" r="5.5" fill="none" stroke="#F5F1E8" stroke-width="1.6"/><path d="M33.5 29.5h5M33.5 32h5" stroke="#F5F1E8" stroke-width="1.4" stroke-linecap="round"/></svg>',
    ijang: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="41" rx="17" ry="3" fill="#C9D8CB"/><path d="M11 36c8-2 6-12 14-14s8-8 14-10" fill="none" stroke="#B19769" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 4"/><path d="M11 30s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z" fill="#4A6B52"/><circle cx="11" cy="20" r="2.3" fill="#F5F1E8"/><path d="M37 24s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z" fill="#2B3D2D"/><circle cx="37" cy="14" r="2.3" fill="#B19769"/></svg>',
    phone: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#C9D8CB"/><g transform="translate(0.5,-1.5)"><path d="M18.3 15.5l3.2 5.2a2 2 0 0 1-.4 2.6l-1.6 1.4a14 14 0 0 0 6.2 6.2l1.4-1.6a2 2 0 0 1 2.6-.4l5.2 3.2a2 2 0 0 1 .6 2.8l-1.4 2.1a4 4 0 0 1-4.3 1.6C22 36.8 14.2 29 12.4 21.2a4 4 0 0 1 1.6-4.3l2.1-1.4a2 2 0 0 1 2.2 0z" fill="#2B3D2D"/></g><circle cx="32.5" cy="15.5" r="2.8" fill="#B19769"/></svg>',
    compare: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#C9D8CB"/><rect x="23" y="12" width="2" height="22" rx="1" fill="#2B3D2D"/><rect x="17" y="34" width="14" height="2.5" rx="1.25" fill="#2B3D2D"/><rect x="12" y="15" width="24" height="2" rx="1" fill="#2B3D2D"/><path d="M9 24l4.5-8 4.5 8a4.5 4.5 0 0 1-9 0z" fill="#4A6B52"/><path d="M30 24l4.5-8 4.5 8a4.5 4.5 0 0 1-9 0z" fill="#B19769"/><circle cx="24" cy="12" r="2.2" fill="#B19769"/></svg>',
    walk: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#C9D8CB"/><path d="M12 36c6-4 9-4 13-8s7-5 11-5" fill="none" stroke="#B19769" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 3.5"/><circle cx="19" cy="14.5" r="3.2" fill="#2B3D2D"/><path d="M15 29v-7a4 4 0 0 1 8 0v7z" fill="#2B3D2D"/><circle cx="29" cy="16" r="2.7" fill="#4A6B52"/><path d="M25.5 29v-6a3.5 3.5 0 0 1 7 0v6z" fill="#4A6B52"/></svg>',
    contract: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#C9D8CB"/><path d="M16 11h11l6 6v20H16z" fill="#F5F1E8"/><path d="M27 11v6h6z" fill="#4A6B52"/><rect x="19" y="21" width="11" height="2" rx="1" fill="#4A6B52"/><rect x="19" y="25.5" width="11" height="2" rx="1" fill="#4A6B52"/><rect x="19" y="30" width="6" height="2" rx="1" fill="#4A6B52"/><circle cx="30" cy="32" r="4.2" fill="#B19769"/><circle cx="30" cy="32" r="1.8" fill="none" stroke="#F5F1E8" stroke-width="1.2"/></svg>'
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* 2026-11-26 관리자 글 꾸미기: **굵게** · __밑줄__ · ==진하게(검정 글씨)== (관리자 입력칸 위 버튼이 이 표시를 넣음) */
  function rich(s) {
    return esc(s).replace(/\*\*([\s\S]+?)\*\*/g, '<b class="rt-b">$1</b>').replace(/__([\s\S]+?)__/g, '<u class="rt-u">$1</u>')
      .replace(/==([\s\S]+?)==/g, '<span class="rt-dk">$1</span>')
      .replace(/\^\^([\s\S]+?)\^\^/g, '<small class="rt-sm">$1</small>').replace(/\n/g, '<br>');   /* ^^작은 글씨^^ (2026-12-05) */
  }
  function plain(s) { return String(s == null ? '' : s).replace(/\*\*|__|==|\^\^/g, ''); }   /* 카드 미리보기·요약용: 꾸미기 표시만 뺌 */
  function nl(s) { return rich(s); }
  function telHref(p) { return 'tel:' + String(p || '').replace(/[^0-9+]/g, ''); }
  function qs(name) { return new URLSearchParams(location.search).get(name) || ''; }
  function typeOf(k) { return C.types[k] || { name: '' }; }
  function typeImg(k) { return typeOf(k).image || 'img/hero.svg'; }
  function bg(url) { return "background-image:url('" + String(url).replace(/'/g, '%27') + "')"; }
  function img(src, alt, eager) { return '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '"' + (eager ? '' : ' loading="lazy"') + ' decoding="async">'; }
  function facility(id) { return id ? C.facilities.filter(function (f) { return f.id === id; })[0] : null; }
  function facPhoto(f) { return (f.photos && f.photos[0]) || typeImg(f.type); }
  /* 2026-11-19 고객 수정 55: 블로그 이미지(img/rev/)는 쓰지 않고, 관리자가 올린 사진 → 시설 사진 → 유형 기본 사진 순 */
  function realPhotos(r) { return (r.photos || []).filter(function (p) { return !/^img\/rev\//.test(p); }); }
  function revPhoto(r) {
    var own = realPhotos(r); if (own[0]) return own[0];
    var f = facility(r.facilityId); return f ? facPhoto(f) : typeImg(r.type);
  }
  /* 복수 유형(types) 시설도 각 유형 목록에 함께 나옵니다 */
  function hasType(f, type) { return !type || f.type === type || (f.types || []).indexOf(type) >= 0; }
  /* 2026-12-17: 유형별 순서 = 관리자 ▲▼ 로 정한 f.ord[유형] (없으면 저장 순서) */
  function ordOf(f, type) { return f.ord && typeof f.ord[type] === 'number' ? f.ord[type] : 1e6; }
  function byTypeOrder(list, type) { return !type ? list : list.map(function (f, i) { return [f, i]; }).sort(function (a, b) { return ordOf(a[0], type) - ordOf(b[0], type) || a[1] - b[1]; }).map(function (x) { return x[0]; }); }
  function visibleFacilities(type) { return byTypeOrder(C.facilities.filter(function (f) { return f.visible !== false && hasType(f, type); }), type); }
  function visibleReviews(type) {
    return C.reviews.filter(function (r) { return r.visible !== false && (!type || r.type === type); })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  }
  function fmtDate(d) { return d ? String(d).slice(0, 10).replace(/-/g, '.') : ''; }
  function sampleTag(x) { return x.sample ? ' <span class="lab" style="background:#eee;color:#666">예시</span>' : ''; }
  /* 시설 키워드 (“경치가 좋아요” 등) — 없으면 특징 태그 */
  function kwOf(f) { return (f.keywords && f.keywords.length) ? f.keywords : (f.tags || []); }
  function kwChips(list, n) { list = list || []; return list.length ? '<div class="kw">' + list.slice(0, n || 3).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' : ''; }
  function typeNames(f) { return (f.types && f.types.length ? f.types : [f.type]).map(function (k) { return SHORT[k] || ''; }).filter(Boolean).join(' · '); }

  /* 시설 사진 위 배지 (2026-11-17 고객 요청: 전부 '배웅 추천'이면 기계적이니 문구·색을 섞기).
     시설 자료에 맞는 배지 후보만 고른 뒤, 시설 id 로 그중 하나를 정한다(새로고침해도 같은 배지).
     실속 시설 = 같은 유형에서 최저가가 낮은 편, 교통 편의 = 키워드에 가까움·주차·접근성, 인기 시설 = 상담 후기가 있는 곳 */
  var BADGES = { rec: '배웅 추천', ok: '배웅 검증', hot: '인기 시설', save: '실속 시설', go: '교통 편의', 'new': '신축' };
  function priceNum(f) { var m = String(f.price || '').replace(/,/g, '').match(/\d+/); return m ? +m[0] : 0; }
  function badgeOf(f) {
    var c = ['rec', 'ok'], kw = (f.keywords || []).concat(f.tags || []).join(' '), p = priceNum(f);
    if (p > 1 && (f.type === 'maejang' ? p <= 200 : p <= 140)) c.push('save', 'save');
    if (/가까워|오가기 편|주차|접근성|IC|생활권/.test(kw)) c.push('go');
    if ((C.reviews || []).some(function (r) { return r.facilityId === f.id && r.visible !== false; })) c.push('hot', 'hot');
    var h = 0; String(f.id).split('').forEach(function (ch) { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
    return c[h % c.length];
  }
  /* 2026-11-30 SEO: 시설별 정적 페이지(facility-<id>.html, dev/seo-build.js 가 만듦)가 있으면 그 주소로, 없으면 facility.html?id= */
  /* 2026-12-18 후기도 정적 페이지(review-<id>.html)가 있으면 그 주소로 */
  function revUrl(id) { return (window.SEO_REVS || []).indexOf(id) >= 0 ? 'review-' + id + '.html' : 'review.html?id=' + encodeURIComponent(id); }
  function facUrl(id) { return (window.SEO_FACS || []).indexOf(id) >= 0 ? 'facility-' + id + '.html' : 'facility.html?id=' + encodeURIComponent(id); }
  function facCard(f) {
    var n = (f.photos || []).length, b = (f.tags || []).indexOf('신축') >= 0 ? 'new' : f.featured ? badgeOf(f) : '';  /* 2026-11-26: 태그에 '신축'이 있으면 신축 배지 */
    return '<a class="fac" href="' + facUrl(f.id) + '"><div class="ph">' + img(facPhoto(f), f.name) + (n > 1 ? '<span class="n">사진 ' + n + '</span>' : '') + (b ? '<span class="rec b-' + b + '">' + BADGES[b] + '</span>' : '') + '</div>' +
      '<div class="t"><h3>' + esc(f.name) + '</h3><span class="ty">' + esc(SHORT[f.type] || '') + '</span></div><div class="loc">' + esc(f.area || f.address || '') + (f.price ? ' · <b>최저 ' + esc(f.price) + '</b>' : '') + '</div>' + kwChips(kwOf(f), 2) + '</a>';
  }
  function revCard(r) {
    var f = facility(r.facilityId);
    return '<a class="rev card-h" href="' + revUrl(r.id) + '"><div class="ph">' + img(revPhoto(r), r.title) + '</div>' +
      '<div class="bd"><span class="lab">' + esc(SHORT[r.type] || '') + ' 상담</span>' + sampleTag(r) +
      '<div class="who">' + esc(r.author || '고객') + (f ? ' · ' + esc(f.name) : '') + ' · ' + fmtDate(r.date) + '</div>' +
      '<h3>' + esc(r.title) + '</h3><p class="ex">' + esc(plain(r.body)) + '</p></div></a>';
  }
  /* 2026-12-02 고객 요청: 장지정보 카드 라벨을 글 주제별로 (제목 낱말로 자동 분류) */
  function artCat(t) {
    t = String(t || '');
    if (/수목장|자연장|잔디장/.test(t)) return '수목장';
    if (/납골|봉안/.test(t)) return '봉안당';
    if (/파묘|이장|개장/.test(t)) return '파묘·이장';
    if (/지원금|장제급여|사망일시금|화장장려금/.test(t)) return '장례지원금';
    if (/화장장|화장시설|화장 예약/.test(t)) return '화장장';
    if (/공원묘|묘지|매장|평장|가족묘/.test(t)) return '공원묘지';
    return '장지정보';
  }
  function artCard(a) {
    var im = a.image ? (/^https:/.test(a.image) ? '<img src="' + esc(a.image) + '" alt="' + esc(a.title) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : img(a.image, a.title)) : '';
    return '<a class="art" href="' + esc(a.url) + '" target="_blank" rel="noopener"><div class="ph">' + im + '</div>' +
      '<span class="lab">' + artCat(a.title) + '</span><h3>' + esc(a.title) + '</h3><small>' + fmtDate(a.date) + '</small></a>';
  }
  function rail(items, cls) {
    return '<div class="rail-wrap"><button class="rail-btn prev" aria-label="이전">‹</button><div class="rail ' + (cls || '') + '">' + items + '</div><button class="rail-btn next" aria-label="다음">›</button></div>';
  }
  function bindRails(root) {
    (root || document).querySelectorAll('.rail-wrap').forEach(function (w) {
      var r = w.querySelector('.rail');
      w.querySelector('.prev').onclick = function () { r.scrollBy({ left: -r.clientWidth * 0.8, behavior: 'smooth' }); };
      w.querySelector('.next').onclick = function () { r.scrollBy({ left: r.clientWidth * 0.8, behavior: 'smooth' }); };
      dragScroll(r);
    });
  }
  /* 가로 목록 자동 흐름 (2026-11-17 고객 요청: 손으로 직접 밀어 넘길 수 있고, 안 만질 때는 천천히 흐르기).
     실제 가로 스크롤(scrollLeft)을 조금씩 옮기는 방식이라 손가락·마우스로 그대로 밀 수 있다.
     카드를 한 벌 복제해 이어 붙여, 원본 한 벌 길이만큼 가면 처음 위치로 되돌려 끝없이 이어진다.
     누르거나 밀면 멈추고, 손을 뗀 뒤 2.5초 지나면 다시 흐른다. '동작 줄이기' 설정이면 흐르지 않는다. */
  function autoRail(r, speed) {
    if (!r || r.dataset.auto) return; r.dataset.auto = '1';
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var items = [].slice.call(r.children);
    if (items.length < 2) return;
    speed = speed || 20;   // 초당 px — 천천히
    items.forEach(function (it) {
      var c = it.cloneNode(true);
      c.setAttribute('aria-hidden', 'true'); c.setAttribute('tabindex', '-1');
      r.appendChild(c);
    });
    r.classList.add('auto-flow');
    var pos = r.scrollLeft, last = 0, until = 0, held = false, prevSet = -1;
    var half = function () { return r.children[items.length].offsetLeft - items[0].offsetLeft; };
    var rest = function (ms) { until = performance.now() + ms; };
    /* 2026-11-19 고객 수정 55: 화면을 내리다 카드를 살짝 건드리면 멈춘 채로 다시 안 흐르던 문제.
       ① 터치로 생긴 포커스(focusin)는 멈춤 사유에서 뺌(키보드 탭 이동일 때만 멈춤)
       ② 손을 뗀 이벤트를 목록 밖에서 받거나 못 받아도 풀리도록 window 에서도 받고, 6초 넘게 눌린 상태면 자동 해제 */
    var heldAt = 0;
    var press = function () { held = true; heldAt = performance.now(); rest(2500); };
    var release = function () { if (!held) return; held = false; rest(2500); };
    ['touchstart', 'pointerdown'].forEach(function (ev) { r.addEventListener(ev, press, { passive: true }); });
    ['touchend', 'touchcancel', 'pointerup', 'pointercancel'].forEach(function (ev) { window.addEventListener(ev, release, { passive: true }); });
    r.addEventListener('wheel', function () { rest(2500); }, { passive: true });
    r.addEventListener('focusin', function (e) { var fv = false; try { fv = e.target.matches(':focus-visible'); } catch (x) {} if (fv) { held = true; heldAt = performance.now(); } });
    r.addEventListener('focusout', function () { held = false; rest(1500); });
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      r.addEventListener('mouseenter', function () { held = true; });
      r.addEventListener('mouseleave', function () { held = false; rest(800); });
    }
    var wrap = r.closest('.rail-wrap');
    if (wrap) [].forEach.call(wrap.querySelectorAll('.rail-btn'), function (b) { b.addEventListener('click', function () { rest(3000); }); });
    (function tick(t) {
      var dt = last ? Math.min(64, t - last) : 16; last = t;
      if (held && t - heldAt > 6000) held = false;   // 손 뗀 이벤트를 놓쳤을 때 안전장치
      if (prevSet >= 0 && Math.abs(r.scrollLeft - prevSet) > 2) pos = r.scrollLeft;   // 사람이 밀었음 → 그 자리부터
      if (!held && t > until && !document.hidden) pos += speed * dt / 1000;
      var h = half();
      if (h > 0) { if (pos >= h) pos -= h; else if (pos < 0) pos += h; }
      if (Math.abs(pos - r.scrollLeft) >= 0.5) r.scrollLeft = pos;
      prevSet = r.scrollLeft;
      requestAnimationFrame(tick);
    })(performance.now());
  }
  function faqHtml(list) {
    if (!list || !list.length) return '';
    return '<div class="faq">' + list.map(function (f) { return '<details><summary>' + esc(f.q) + '</summary><div class="a">' + rich(f.a) + '</div></details>'; }).join('') + '</div>';
  }
  /* 마우스로 가로 목록을 끌어서 넘기기 (터치 기기는 기본 스크롤) */
  function dragScroll(wrap) {
    if (!wrap || wrap.dataset.drag) return; wrap.dataset.drag = '1';
    var down = false, sx = 0, sl = 0, moved = false;
    wrap.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') return; down = true; moved = false; sx = e.clientX; sl = wrap.scrollLeft; wrap.classList.add('drag'); });
    window.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 4) moved = true; wrap.scrollLeft = sl - dx; });
    window.addEventListener('pointerup', function () { if (!down) return; down = false; wrap.classList.remove('drag'); });
    wrap.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function modal(html) {
    var m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="box"><button type="button" class="x" aria-label="닫기">×</button>' + html + '</div>';
    document.body.appendChild(m); document.body.style.overflow = 'hidden';
    var close = function () { m.remove(); if (!document.querySelector('.modal')) document.body.style.overflow = ''; if (m.onclose) m.onclose(); };   /* 다른 창이 떠 있으면 스크롤 잠금 유지 */
    m.querySelector('.x').onclick = close; m.onclick = function (e) { if (e.target === m) close(); };
    return { el: m, close: close };
  }
  /* 상담신청서를 페이지 이동 없이 창으로 띄운다 (2026-12-22 고객 요청). contact.html 로 가는 모든 링크에 적용.
     contact.html 자체는 그대로 둔다(검색·직접 접속·스크립트가 안 될 때). 뒤로 가기를 누르면 창만 닫힌다. */
  function openContact(query) {
    if (!window.PAGES || !window.PAGES.contact || document.querySelector('.modal.cf-modal')) return false;
    var m = modal('<div class="cf-in"></div>'); m.el.classList.add('cf-modal');
    var pushed = false;
    try { history.pushState({ cf: 1 }, ''); pushed = true; } catch (e) {}
    var onPop = function () { pushed = false; m.close(); };
    window.addEventListener('popstate', onPop);
    m.el.onclose = function () { window.removeEventListener('popstate', onPop); if (pushed) { pushed = false; history.back(); } };
    window.PAGES.contact(m.el.querySelector('.cf-in'), '', { q: new URLSearchParams(query || ''), close: m.close, box: m.el.querySelector('.box') });
    return true;
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
    var href = a.getAttribute('href') || '', mm = /^(?:\.\/)?contact\.html(\?[^#]*)?$/.exec(href);
    if (!mm || document.body.dataset.page === 'contact') return;
    if (openContact(mm[1] || '')) e.preventDefault();
  });
  function loadScript(src, ok, fail) {
    var s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = fail || function () {}; document.head.appendChild(s);
  }
  function getJson(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }); }

  /* 하단 상담 신청 (간단 폼) */
  var QF_TYPES = [['sumok', '수목장', 'tree'], ['napgol', '봉안당', 'hall'], ['maejang', '매장묘', 'tomb'], ['ijang', '파묘/이장', 'ijang']];
  function applySection(title, presetType, headHtml, facilityId) {   /* facilityId: 있으면 카톡 버튼 대신 '이 시설로 문의하기' (2026-11-29) */   /* headHtml: 왼쪽(위) 안내 대신 넣을 내용 — 메인은 연락 박스 */
    var s = C.site;
    return '<section class="sec apply" id="apply"><div class="wrap apply-box">' + (headHtml || ('<div class="sec-head" style="margin:0"><div class="tx"><span class="pill">상담 신청</span><h2>' + esc(title || s.finalTitle) + '</h2>' +
      '<a class="tel" href="' + telHref(s.phone) + '">' + ICON.phone + esc(s.phone) + '</a>' +   /* 2026-12-01 고객 요청: 번호 아래 운영 문구 삭제 */
      (facilityId ? '<a class="btn btn-fac btn-block mt16" href="contact.html?type=' + encodeURIComponent(presetType || '') + '&facility=' + encodeURIComponent(facilityId) + '">' + ICON.form + '이 시설로 문의하기</a>' :
        s.kakao ? '<a class="btn btn-kakao btn-block mt16" href="' + esc(s.kakao) + '" target="_blank" rel="noopener">' + ICON.kakao + '카카오톡 상담</a>' : '') + '</div></div>')) +
      '<form class="quick-form" id="quick-form" novalidate><div class="f-row">' +
      '<div class="field"><label for="qf-name">이름 <em>*</em></label><input id="qf-name" autocomplete="name" placeholder="이름을 입력해 주세요"></div>' +
      '<div class="field"><label for="qf-phone">연락처 <em>*</em></label><input id="qf-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000"></div></div>' +
      /* 2026-11-26 고객 요청: 상담 분야를 선택 상자 대신 2×2 타일로, 여러 개 선택 가능 */
      '<div class="field"><span class="lbl">상담 분야 <small>(여러 개 선택 가능)</small> <em>*</em></span><div class="qf-types" role="group" aria-label="상담 분야">' + QF_TYPES.map(function (t) {
        return '<label class="qf-type"><input type="checkbox" name="qf-type" value="' + t[0] + '"' + (t[0] === (presetType || 'sumok') ? ' checked' : '') + '><span class="ic">' + LI[t[2]] + '</span><b>' + esc(t[1]) + '</b><i class="ck" aria-hidden="true"></i></label>';
      }).join('') + '</div></div>' +
      '<div class="field"><label for="qf-memo">추가 문의 (선택)</label><textarea id="qf-memo" placeholder="모실 인원, 희망 지역, 예산 등을 적어 주세요"></textarea></div>' +
      '<label class="agree"><input type="checkbox" id="qf-agree"><span>상담을 위한 개인정보(이름, 연락처, 문의 내용) 수집·이용에 동의합니다. <a href="privacy.html" target="_blank">자세히</a></span></label>' +
      '<button class="btn btn-main btn-block" type="submit">무료 상담 신청하기</button><div class="err" id="qf-err"></div></form></div></section>';
  }
  function inquiryTypeName(tk) { return tk === 'unsure' ? '아직 정하지 못했습니다' : tk === 'support' ? '장례지원금 문의' : tk === 'cremation' ? '화장장 예약 안내' : typeOf(tk).name; }
  function bindApply() {
    var f = document.getElementById('quick-form'); if (!f) return;
    f.onsubmit = function (e) {
      e.preventDefault();
      var name = f.querySelector('#qf-name').value.trim(), phone = f.querySelector('#qf-phone').value.trim(), err = f.querySelector('#qf-err');
      var picked = [].filter.call(f.querySelectorAll('input[name="qf-type"]'), function (c) { return c.checked; }).map(function (c) {
        return QF_TYPES.filter(function (t) { return t[0] === c.value; })[0][1];
      });
      if (!name) { err.textContent = '이름을 입력해 주세요.'; return; }
      if (phone.replace(/[^0-9]/g, '').length < 9) { err.textContent = '연락 가능한 번호를 정확히 입력해 주세요.'; return; }
      if (!picked.length) { err.textContent = '상담 분야를 하나 이상 골라 주세요.'; return; }
      if (!f.querySelector('#qf-agree').checked) { err.textContent = '개인정보 수집·이용에 동의해 주세요.'; return; }
      var btn = f.querySelector('button'); btn.disabled = true; btn.textContent = '보내는 중…'; err.textContent = '';
      var rec = { type: picked.join(', '), region: '', when: '', name: name, phone: phone, memo: f.querySelector('#qf-memo').value.trim(), facility: '', page: location.pathname };
      sendInquiry(rec).then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.message) || '접수 실패');
        if (!res.demo) naverConv('lead');
        f.innerHTML = '<div class="ok-msg"><b>상담 신청이 접수되었습니다.</b><br>' + esc(name) + '님, 상담팀이 확인 후 ' + esc(phone) + ' 으로 연락드리겠습니다.' +
          (res.demo ? '<br><small style="color:#8a5a00">미리보기 사이트라 실제로 접수되지는 않습니다.</small>' : '') + '</div>';
      }).catch(function (e2) {
        btn.disabled = false; btn.textContent = '무료 상담 신청하기';
        err.innerHTML = '접수 중 문제가 생겼습니다. <a href="' + telHref(C.site.phone) + '"><b>' + esc(C.site.phone) + '</b></a> 로 전화 주세요.';
      });
    };
  }

  /* ---------- 레이아웃 ---------- */
  var MENU = [['sumokjang.html', '수목장'], ['napgoldang.html', '봉안당'], ['maejang.html', '공원묘지'], ['ijang.html', '파묘·이장'], ['search.html', '장지 찾기·비교'], ['facilities.html', '답사 시설'], ['crematorium.html', '화장장 예약'], ['support.html', '장례지원금'], ['reviews.html', '상담 후기'], ['services.html', '서비스 안내'], ['notice.html', '공지사항']];
  /* 첫 화면 인트로: 문구 두 줄만 차례로 떠오른 뒤 사라짐(약 3.3초). 세션당 1회, ?intro=1 다시 보기, ?intro=0 생략, ?introhold 멈춤 */
  document.addEventListener('DOMContentLoaded', function () { if (document.body.dataset.page === 'home') {
    var seen = false; try { seen = !!sessionStorage.getItem('bw_intro'); } catch (e) {}
    if ((!seen && !/intro=0/.test(location.search)) || /intro=1/.test(location.search)) {
      document.body.insertAdjacentHTML('afterbegin', '<div class="intro" aria-hidden="true"><p class="intro-t"><span class="l1">모실 곳을 정하는 일,</span><span class="l2">배웅이 함께 걷습니다.</span></p></div>');
      try { sessionStorage.setItem('bw_intro', '1'); } catch (e) {}
      if (/introhold/.test(location.search)) document.querySelector('.intro').classList.add('hold'); else setTimeout(function () { var el = document.querySelector('.intro'); if (el) el.remove(); }, 3300);
    }
  } });
  function logoHtml() {
    var s = C.site;
    return '<a class="logo" href="./"><img src="img/logo-h.png" alt="' + esc(s.name) + '">' + (s.slogan ? '<small>' + esc(s.slogan) + '</small>' : '') + '</a>';
  }
  function layout() {
    var s = C.site;
    var here = location.pathname.split('/').pop() || 'index.html';
    /* 2026-11-06 고객 요청: PC 상단 메뉴·햄버거 메뉴 구성을 B안과 동일하게 */
    var DR = [['sumokjang.html', '수목장'], ['napgoldang.html', '봉안당'], ['maejang.html', '공원묘지'], ['ijang.html', '파묘·이장'], ['crematorium.html', '화장장 예약'], ['support.html', '장례지원금'], ['reviews.html', '상담 후기'], ['notice.html', '공지사항']];
    var drLink = function (m) { return '<a href="' + m[0] + '"' + (here === m[0].split('?')[0] && (m[0].indexOf('?') < 0 || location.search === '?' + m[0].split('?')[1]) ? ' class="on"' : '') + '>' + m[1] + '</a>'; };
    var topNav = DR.slice(0, 4).map(drLink).join('');
    var nav = MENU.map(function (m) { return '<a href="' + m[0] + '"' + (here === m[0].split('?')[0] && (m[0].indexOf('?') < 0 || location.search === '?' + m[0].split('?')[1]) ? ' class="on"' : '') + '>' + m[1] + '</a>'; }).join('');

    /* 앱 화면 틀: 가운데 480px 안에 상단 바 + 본문 + 푸터 */
    var shell = document.createElement('div');
    shell.className = 'shell';
    var app = document.getElementById('app');
    document.body.insertBefore(shell, app);
    if (window.PREVIEW_MODE) {
      var nb = document.createElement('div'); nb.className = 'notice-bar'; nb.textContent = '관리자 미리보기 화면입니다. 저장 전 내용이 보입니다.';
      shell.appendChild(nb);
    }

    var hd = document.createElement('header');
    hd.className = 'hd';
    hd.innerHTML = '<div class="wrap">' + logoHtml() + '<nav class="nav" aria-label="주요 메뉴">' + topNav + '</nav><div class="hd-right">' +
      /* 2026-11-06 고객 요청: 상단 바의 전화 버튼·상담 신청 버튼 삭제 */
      '<button class="menu-btn" aria-label="메뉴 열기">' + ICON.menu + '</button></div></div>';
    shell.appendChild(hd);
    shell.appendChild(app);

    var dr = document.createElement('div');
    dr.className = 'drawer';
    dr.innerHTML = '<div class="drawer-in" role="dialog" aria-label="메뉴"><div class="dr-top"><img src="img/logo-h.png" alt="' + esc(s.name) + '"><button class="drawer-close" aria-label="메뉴 닫기">×</button></div>' + DR.map(drLink).join('') +
      '<div class="dr-call"><a class="btn btn-main btn-block" href="' + telHref(s.phone) + '">' + ICON.phone + '<span>전화 상담 <b>' + esc(s.phone) + '</b></span></a>' +
      (s.kakao ? '<a class="btn btn-kakao btn-block" href="' + esc(s.kakao) + '" target="_blank" rel="noopener">' + ICON.kakao + '<span>카카오톡 상담 <b>채널로 문의하기</b></span></a>' : '') + '</div></div>';
    document.body.appendChild(dr);
    var openDrawer = function () { dr.classList.add('open'); };
    hd.querySelector('.menu-btn').onclick = openDrawer;
    dr.onclick = function (e) { if (e.target === dr || e.target.classList.contains('drawer-close')) dr.classList.remove('open'); };

    /* 푸터 (v4 구성): 이용약관|개인정보처리방침, 회사 정보, 저작권, 고객문의 박스, 로고 + 채널 아이콘 */
    var ft = document.createElement('footer');
    ft.className = 'ft';
    var info = [['통신판매업 신고', s.mailOrderNo], ['주소', s.address]]   /* 2026-12-05 고객 요청: 메일 주소는 홈페이지에 표시 안 함 */.filter(function (x) { return x[1]; });
    ft.innerHTML = '<div class="wrap">' +
      '<div class="flinks"><a href="privacy.html">이용약관</a><span>|</span><a href="privacy.html"><b>개인정보처리방침</b></a></div>' +
      '<div class="finfo"><div class="co"><b>' + esc(s.bizName || s.name) + '</b>' + (s.ceo ? ' <span>대표 : ' + esc(s.ceo) + '</span>' : '') + (s.bizNo ? ' <span>사업자등록번호 : ' + esc(s.bizNo) + '</span>' : '') + '</div>' +
      info.map(function (x) { return '<div>' + x[0] + ' : ' + esc(x[1]) + '</div>'; }).join('') +
      (s.bizDesc ? '<div>' + esc(s.bizDesc) + '</div>' : '') + '<div>상담 ' + esc(s.hours) + '</div></div>' +
      '<div class="fcopy">© ' + new Date().getFullYear() + '. ' + esc(s.bizName || s.name) + ' All rights reserved.</div>' +
      '<a class="fcall" href="' + telHref(s.phone) + '"><small>고객문의 (' + esc(String(s.hours || '').split(' · ')[0]) + ')</small><b>' + esc(s.phone) + '</b></a>' +
      '<div class="fbottom"><img src="img/logo-h.png" alt="' + esc(s.name) + '"><div class="fsns">' +
      (s.kakao ? '<a href="' + esc(s.kakao) + '" target="_blank" rel="noopener" aria-label="카카오톡 채널">' + ICON.kakao + '</a>' : '') +
      (s.blogUrl ? '<a href="' + esc(s.blogUrl) + '" target="_blank" rel="noopener" aria-label="네이버 블로그">' + ICON.nblog + '</a>' : '') +
      '<a href="facilities.html" aria-label="답사 시설">' + ICON.pin + '</a>' +
      '<a href="https://baewoong.co.kr" target="_blank" rel="noopener" aria-label="기존 홈페이지">' + ICON.globe + '</a></div></div></div>';
    shell.appendChild(ft);

    /* 하단 탭바 (앱 메뉴): 홈 · 장지 비교 · 장례지원금(가운데) · 상담 신청 · 메뉴 — 2026-11-12 전화 상담과 자리 바꿈(전화는 플로팅으로) */
    /* 탭 아이콘: 시안 2(v4)와 같은 모양 — 평소엔 외곽선, 누르거나 현재 페이지면 진하게 채움(.sh 면, .ln 안쪽 선) */
    var TI = {
      home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sh" fill-rule="evenodd" d="M12 3.2 2.8 11.3h2.6v9.2h13.2v-9.2h2.6zM10 20.5v-5.4h4v5.4z"/></svg>',
      grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="sh" x="7.5" y="2.8" width="12" height="13.5" rx="2"/><rect class="gap" x="3.8" y="7.6" width="12" height="13.5" rx="2"/><rect class="sh" x="3.8" y="7.6" width="12" height="13.5" rx="2"/><path class="ln" d="M6.8 12.2h6M6.8 15.6h6"/></svg>',
      form: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sh" d="M4.5 3.5h15a2.5 2.5 0 0 1 2.5 2.5v8.5a2.5 2.5 0 0 1-2.5 2.5H10l-4.3 3.6V17h-1.2A2.5 2.5 0 0 1 2 14.5V6a2.5 2.5 0 0 1 2.5-2.5z"/><path class="ln" d="M7.2 8.2h9.6M7.2 11.8h6"/></svg>',
      menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ln" d="M3.5 6.5h17M3.5 12h17M3.5 17.5h17"/></svg>'
    };
    var tb = document.createElement('nav');
    tb.className = 'tabbar';
    tb.setAttribute('aria-label', '빠른 메뉴');
    tb.innerHTML = '<a href="./"' + (here === 'index.html' || here === '' ? ' class="on"' : '') + '>' + TI.home + '홈</a>' +
      '<a href="search.html"' + (here === 'search.html' ? ' class="on"' : '') + '>' + TI.grid + '장지 비교</a>' +
      '<a class="call' + (here === 'support.html' ? ' on' : '') + '" href="support.html" aria-label="장례지원금 안내·신청"><span class="c txt">장례<br>지원금</span></a>' +
      '<button type="button" class="tab-menu tab-consult' + (here === 'contact.html' ? ' on' : '') + '">' + TI.form + '상담 신청</button>' +
      '<button type="button" class="tab-menu">' + TI.menu + '메뉴</button>';
    document.body.appendChild(tb);
    tb.querySelector('.tab-menu:not(.tab-consult)').onclick = openDrawer;
    /* 2026-11-19 고객 수정 55: 상담 신청을 누르면 바로 신청서로 가지 않고 방법을 고르게 */
    tb.querySelector('.tab-consult').onclick = function () {
      var m = modal('<h3 class="cs-title">상담 신청</h3><p class="cs-sub">편하신 방법을 골라 주세요.</p><div class="cs-list">' +
        '<a class="cs-btn cs-tel" href="' + telHref(s.phone) + '">' + ICON.phone + '전화 상담</a>' +
        '<a class="cs-btn cs-form" href="contact.html' + (window.CONTACT_QUERY || '') + '">' + TI.form + '상담신청서 작성</a>' +
        (s.kakao ? '<a class="cs-btn cs-kakao" href="' + esc(s.kakao) + '" target="_blank" rel="noopener">' + ICON.kakao + '카카오톡 상담</a>' : '') + '</div>');
      m.el.classList.add('cs-sheet');
      [].forEach.call(m.el.querySelectorAll('.cs-btn'), function (a) { a.addEventListener('click', function () { setTimeout(m.close, 50); }); });
    };

    /* 플로팅 버튼: 카톡 · 전화 상담 · 화장장 예약 (첫 화면에서는 숨기고 스크롤 내리면 나타남) */
    var fab = document.createElement('div');
    fab.className = 'fabs';
    /* 2026-11-17 고객 요청: 순서 전화 → 카톡 → 화장장 예약, 전화는 짙은 초록 + 전화기 아이콘 */
    fab.innerHTML = '<a class="fab tel" href="' + telHref(s.phone) + '" aria-label="전화 상담 ' + esc(s.phone) + '">' + ICON.phone + '</a>' +
      (s.kakao ? '<a class="fab kakao" href="' + esc(s.kakao) + '" target="_blank" rel="noopener" aria-label="카카오톡 상담"><span class="kb">카톡</span></a>' : '') +
      '<a class="fab crem" href="crematorium.html" aria-label="화장장 예약 안내">' + ICON.flame + '<span>화장장<br>예약</span></a>';
    document.body.appendChild(fab);
    if (document.body.dataset.page === 'home') {
      var fabHide = function () { var m = document.querySelector('#quick'); var lim = m ? m.getBoundingClientRect().bottom + scrollY - innerHeight + 40 : 200; document.body.classList.toggle('fab-hide', scrollY < Math.max(lim, 80)); };
      fabHide(); addEventListener('scroll', fabHide, { passive: true }); addEventListener('resize', fabHide);
    }
  }

  /* 문의 전송: 서버(PHP·Worker)에 저장 */
  function sendInquiry(rec) {
    if (/\.github\.io$/.test(location.hostname)) return Promise.resolve({ ok: true, demo: true });
    return fetch('admin/api.php?action=inquiry', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'JANGJI' },
      body: JSON.stringify({ inquiry: rec })
    }).then(function (r) { return r.json(); });
  }

  window.U = {
    ICON: ICON, LI: LI, TYPE_KEYS: TYPE_KEYS, SHORT: SHORT, introLabel: introLabel, EHANEUL: EHANEUL, REVIEW_KEYWORDS: REVIEW_KEYWORDS, esc: esc, nl: nl, rich: rich, plain: plain, facUrl: facUrl, revUrl: revUrl, telHref: telHref, qs: qs, typeOf: typeOf, typeImg: typeImg, bg: bg, img: img,
    facPhoto: facPhoto, revPhoto: revPhoto, realPhotos: realPhotos, facility: facility, hasType: hasType, visibleFacilities: visibleFacilities, visibleReviews: visibleReviews,
    fmtDate: fmtDate, sampleTag: sampleTag, kwOf: kwOf, kwChips: kwChips, typeNames: typeNames, naverConv: naverConv, facCard: facCard, revCard: revCard, artCard: artCard, rail: rail, bindRails: bindRails, autoRail: autoRail,
    faqHtml: faqHtml, applySection: applySection, bindApply: bindApply, sendInquiry: sendInquiry, inquiryTypeName: inquiryTypeName,
    dragScroll: dragScroll, toast: toast, modal: modal, loadScript: loadScript, getJson: getJson
  };

  document.addEventListener('DOMContentLoaded', function () {
    var page = document.body.dataset.page;
    if (window.PAGES && window.PAGES[page]) window.PAGES[page](document.getElementById('app'));
    /* 주소에 ?consult=1 이 있으면 상담신청 창을 띄운 채로 연다 (2026-12-24 고객 요청, 광고·문자 링크용).
       예) /?consult=1  ·  /?consult=1&type=sumok  — consult 만 주소에서 지워, 창을 닫고 새로 고치면 다시 뜨지 않게 한다 */
    try {
      var cq = new URLSearchParams(location.search);
      if (cq.get('consult') && page !== 'contact') {
        cq.delete('consult'); var rest = cq.toString();
        history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
        setTimeout(function () { openContact(rest ? '?' + rest : ''); }, 0);
      }
    } catch (e) {}
    layout();
    bindRails();
    bindApply();
    if (!document.title || document.title === '-') document.title = C.site.name;
    track();
  });

  /* 방문 통계 (2026-12-07): admin/stats.php 로 하루 합계만 보냄. IP·개인정보 저장 안 함.
     관리자 페이지에 로그인한 브라우저(bw_notrack)는 세지 않음 */
  /* 네이버 광고 전환(검수 양식의 새 유형): lead = 신청 완료(상담 신청서 접수), custom001 = 사용자정의1(전화·카카오톡 버튼 누름). 공통 스크립트는 각 html 끝에 있음 */
  function naverConv(t) { try { if (window.wcs && window.wcs.trans) window.wcs.trans({ type: String(t) }); } catch (e) {} }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var u = a.getAttribute('href'); if (/^tel:/.test(u) || /kakao/.test(u)) naverConv('custom001');
  }, true);
  function track() {
    var h = location.hostname;
    if (!/(^|\.)baewoong\.co\.kr$|^localhost$|^127\.0\.0\.1$/.test(h)) return;
    var ls = {}; try { ls = window.localStorage; if (ls.getItem('bw_notrack')) return; } catch (e) { ls = null; }
    var send = function (o) {
      var s = JSON.stringify(o);
      try { if (navigator.sendBeacon && navigator.sendBeacon('admin/stats.php?action=hit', new Blob([s], { type: 'text/plain' }))) return; } catch (e) {}
      try { fetch('admin/stats.php?action=hit', { method: 'POST', body: s, keepalive: true, credentials: 'same-origin' }); } catch (e) {}
    };
    var path = location.pathname.replace(/^.*\/(?=[^/]*$)/, '/');
    var id = /[?&]id=([^&#]+)/.exec(location.search);
    if (id && /^\/(facility|review)\.html$/.test(path)) path += '?id=' + id[1];
    var today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), last = null;
    try { last = ls && ls.getItem('bw_vd'); if (ls) ls.setItem('bw_vd', today); } catch (e) {}
    var ref = document.referrer, rh = '';
    try { rh = ref ? new URL(ref).hostname : ''; } catch (e) {}
    var utm = /[?&]utm_source=([^&#]+)/.exec(location.search);
    send({ k: 'pv', p: path, t: document.title.slice(0, 80), u: last !== today ? 1 : 0, n: last ? 0 : 1, m: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 1 : 0,
      r: rh && rh.replace(/^www\./, '') !== h.replace(/^www\./, '') ? ref : '', s: utm ? decodeURIComponent(utm[1]) : '' });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var u = a.getAttribute('href'), ev = /^tel:/.test(u) ? 'call' : /kakao/.test(u) ? 'kakao' : /blog\.naver\.com/.test(u) ? 'blog' : '';
      if (ev) send({ k: 'ev', e: ev, p: path });
    }, true);
  }
})();
