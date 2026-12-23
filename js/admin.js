/* 관리자 페이지: 로그인, 문의 접수함, 시설·후기 등록(사진 업로드), 장지 안내·기본 정보 수정, 저장 */
(function () {
  var D = window.CONTENT_DEFAULT;
  var TYPE_KEYS = ['sumok', 'napgol', 'maejang', 'ijang'];
  var STATUSES = ['신규', '연락 완료', '답사 예약', '계약', '보류', '종료'];
  var state = { content: null, dirty: false, tab: 'inbox', inbox: [], typeTab: 'sumok', facFilter: '', revFilter: '', inqFilter: '' };
  var $ = function (id) { return document.getElementById(id); };
  var view = $('view');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function bg(u) { return "background-image:url('" + String(u).replace(/'/g, '%27') + "')"; }
  function typeName(k) { return (D.types[k] || {}).name || k; }
  function uid(p) { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function toast(msg, err) {
    var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, err ? 4500 : 2200);
  }
  function lines(s) { return String(s || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function pairsFromLines(s) { return lines(s).map(function (l) { var i = l.indexOf('|'); return i < 0 ? { t: l, d: '' } : { t: l.slice(0, i).trim(), d: l.slice(i + 1).trim() }; }); }
  function pairsToLines(a) { return (a || []).map(function (p) { return p.d ? p.t + ' | ' + p.d : p.t; }).join('\n'); }

  function api(action, data) {
    /* POST 는 multipart('json' 필드)로 보냄 — 카페24 가 128KB 넘는 JSON 본문을 502 로 막기 때문 (콘텐츠 저장이 커지면 걸림) */
    var fd; if (data !== undefined) { fd = new FormData(); fd.append('json', JSON.stringify(data)); }
    var opt = data === undefined ? { credentials: 'same-origin' } :
      { method: 'POST', credentials: 'same-origin', headers: { 'X-Requested-With': 'JANGJI' }, body: fd };
    return fetch('admin/api.php?action=' + action, opt).then(function (r) {
      return r.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { throw new Error('서버 응답 오류 (PHP가 동작하지 않는 곳일 수 있습니다)'); }
      });
    });
  }

  /* 기본값 위에 저장된 콘텐츠를 합칩니다 */
  function merge(saved) {
    saved = saved || {};
    var c = clone(D);
    c.site = Object.assign(c.site, saved.site || {});
    TYPE_KEYS.forEach(function (k) { c.types[k] = Object.assign(c.types[k], (saved.types || {})[k] || {}); });
    ['facilities', 'reviews', 'faqs', 'articles', 'notices'].forEach(function (k) { if (Array.isArray(saved[k])) c[k] = saved[k]; if (!Array.isArray(c[k])) c[k] = []; });
    if (Array.isArray(saved.crematoriums) && saved.crematoriums.length) c.crematoriums = saved.crematoriums;   /* 없으면 화장장 탭을 열 때 data/crematoriums.json 에서 불러옴 */
    return c;
  }
  function payload() {
    var c = state.content, types = {};
    TYPE_KEYS.forEach(function (k) { var t = clone(c.types[k]); delete t.name; delete t.path; types[k] = t; });
    var out = { site: c.site, types: types, facilities: c.facilities, reviews: c.reviews, faqs: c.faqs, articles: c.articles, notices: c.notices };
    if (Array.isArray(c.crematoriums)) out.crematoriums = c.crematoriums;
    return out;
  }
  function setDirty(v) {
    state.dirty = v;
    var m = $('save-msg');
    m.textContent = v ? '저장하지 않은 변경 사항이 있습니다.' : '모든 변경 사항이 저장되었습니다.';
    m.className = 'msg' + (v ? ' dirty' : '');
  }
  function save() {
    var btn = $('save'); btn.disabled = true;
    return api('save', { content: payload() }).then(function (r) {
      btn.disabled = false;
      if (!r.ok) throw new Error(r.message || r.error);
      setDirty(false); toast('저장했습니다. 사이트에 바로 반영됩니다.');
      return true;
    }).catch(function (e) { btn.disabled = false; toast('저장 실패: ' + e.message, true); return false; });
  }
  window.addEventListener('beforeunload', function (e) { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- 사진: 브라우저에서 줄여서 업로드 ---------- */
  function resize(file, max, keepPng) {
    return new Promise(function (ok, no) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas'); cv.width = Math.round(w * r); cv.height = Math.round(h * r);
        var cx = cv.getContext('2d');
        var png = keepPng && file.type === 'image/png';
        if (!png) { cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); }
        cx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        ok(png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error(file.name + ': 사진을 읽을 수 없습니다 (HEIC는 JPG로 바꿔 올려 주세요)')); };
      img.src = url;
    });
  }
  function uploadFiles(files, opts) {
    opts = opts || {};
    var list = [].slice.call(files), done = [], i = 0;
    function next() {
      if (i >= list.length) return Promise.resolve(done);
      var f = list[i++];
      if (opts.onProgress) opts.onProgress(i, list.length);
      /* 카페24 가 128KB 넘는 JSON 요청을 막아서 사진은 파일(FormData)로 보냄 */
      return resize(f, opts.max || 1600, opts.keepPng).then(function (data) {
        var mt = data.match(/^data:([^;]+);base64,(.*)$/), bs = atob(mt[2]), u8 = new Uint8Array(bs.length);
        for (var k = 0; k < bs.length; k++) u8[k] = bs.charCodeAt(k);
        var fd = new FormData(); fd.append('file', new Blob([u8], { type: mt[1] }), 'photo.' + (mt[1] === 'image/png' ? 'png' : 'jpg'));
        return fetch('admin/api.php?action=upload', { method: 'POST', credentials: 'same-origin', headers: { 'X-Requested-With': 'JANGJI' }, body: fd })
          .then(function (r) { return r.text(); })
          .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('사진 업로드 실패: 서버 응답 오류'); } });
      })
        .then(function (r) { if (!r.ok) throw new Error(r.message || r.error); done.push(r.path); return next(); });
    }
    return next();
  }

  /* 사진 묶음 편집기 (배열을 직접 수정) */
  function photoEditor(host, arr, onChange, single) {
    function draw() {
      host.innerHTML = '<div class="photos">' + arr.map(function (p, i) {
        return '<div class="p" style="' + bg(p) + '">' + (i === 0 && !single ? '<span class="first">대표</span>' : '') +
          '<div class="ctl">' + (single ? '<span></span>' : '<button type="button" data-l="' + i + '" aria-label="앞으로">◀</button>') +
          '<button type="button" data-x="' + i + '" aria-label="삭제">삭제</button>' + (single ? '' : '<button type="button" data-r="' + i + '" aria-label="뒤로">▶</button>') + '</div></div>';
      }).join('') + ((single && arr.length)
        /* 1장짜리 칸에 이미 사진이 있으면 '삭제' 를 먼저 누르지 않아도 바로 바꿀 수 있게 */
        ? '<label class="add swap">↻ 사진 바꾸기<input type="file" accept="image/*"></label>'
        : '<label class="add">＋ 사진 추가<span style="font-size:12px;font-weight:400">' + (single ? '1장' : '여러 장 선택 가능') + '</span><input type="file" accept="image/*"' + (single ? '' : ' multiple') + '></label>') + '</div><div class="prog"></div>';
      var inp = host.querySelector('input[type=file]');
      if (inp) inp.onchange = function () {
        if (!inp.files.length) return;
        var prog = host.querySelector('.prog');
        uploadFiles(inp.files, { onProgress: function (n, t) { prog.textContent = '사진 올리는 중… (' + n + '/' + t + ')'; }, keepPng: single === 'logo', max: single === 'logo' ? 600 : 1600 })
          .then(function (paths) { if (single) arr.length = 0; paths.forEach(function (p) { arr.push(p); }); onChange(); draw(); toast(single ? '사진을 바꿨습니다. 아래 저장을 눌러야 반영됩니다.' : '사진을 올렸습니다. 저장을 눌러야 반영됩니다.'); })
          .catch(function (e) { prog.textContent = ''; toast(e.message, true); onChange(); draw(); });
      };
      host.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = function () { arr.splice(+b.dataset.x, 1); onChange(); draw(); }; });
      host.querySelectorAll('[data-l]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.l; if (i > 0) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); onChange(); draw(); } }; });
      host.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.r; if (i < arr.length - 1) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); onChange(); draw(); } }; });
    }
    draw();
  }

  /* 두 번 눌러야 실행되는 삭제 버튼 (확인 창 없이) */
  function armButton(btn, fn) {
    var t;
    btn.onclick = function () {
      if (btn.classList.contains('arm')) { clearTimeout(t); fn(); return; }
      var old = btn.textContent; btn.classList.add('arm'); btn.textContent = '한 번 더 누르면 삭제';
      t = setTimeout(function () { btn.classList.remove('arm'); btn.textContent = old; }, 3000);
    };
  }

  /* ---------- 오른쪽 편집 패널 ---------- */
  function openPanel(title, bodyHtml, onMount, actions) {
    var p = document.createElement('div'); p.className = 'panel';
    p.innerHTML = '<div class="in" role="dialog" aria-label="' + esc(title) + '"><div class="ph"><b>' + esc(title) + '</b><button class="btn sm" data-close>닫기</button></div><div class="bd">' + bodyHtml + '</div>' +
      '<div class="ft">' + (actions.del ? '<button class="btn del" data-del>삭제</button>' : '') + '<button class="btn pri" data-ok>' + (actions.okLabel || '저장') + '</button></div></div>';
    document.body.appendChild(p); document.body.style.overflow = 'hidden';
    function close() { p.remove(); document.body.style.overflow = ''; }
    p.querySelector('[data-close]').onclick = close;
    p.onclick = function (e) { if (e.target === p) close(); };
    p.querySelector('[data-ok]').onclick = function () { actions.ok(close); };
    if (actions.del) armButton(p.querySelector('[data-del]'), function () { actions.del(close); });
    if (onMount) onMount(p);
    return p;
  }
  function val(p, name) { var el = p.querySelector('[name="' + name + '"]'); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; }
  function typeSelect(cur) { return '<select name="type">' + TYPE_KEYS.map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + typeName(k) + '</option>'; }).join('') + '</select>'; }

  /* ---------- 탭: 문의 접수 ---------- */
  function loadInbox(silent) {
    return api('inbox').then(function (r) {
      if (!r.ok) { if (r.error === 'auth') return showLogin(); throw new Error(r.message || r.error); }
      var before = state.inbox.filter(function (x) { return x.status === '신규'; }).length;
      state.inbox = r.inquiries || [];
      var n = state.inbox.filter(function (x) { return x.status === '신규'; }).length;
      var b = $('new-count'); b.textContent = n; b.classList.toggle('hidden', !n);
      if (silent && n > before) toast('새 문의가 들어왔습니다.');
      if (state.tab === 'inbox') renderInbox();
    }).catch(function (e) { if (!silent) toast(e.message, true); });
  }
  function renderInbox() {
    var list = state.inbox.filter(function (x) { return !state.inqFilter || x.status === state.inqFilter; });
    view.innerHTML = '<h2>문의 접수</h2><p class="help">홈페이지 상담 신청이 여기에 쌓입니다. 30초마다 새로 고칩니다. 상태와 메모는 바꾸면 바로 저장됩니다.</p>' +
      '<div class="bar"><div class="chips" id="inq-chips"><button class="chip' + (!state.inqFilter ? ' on' : '') + '" data-s="">전체 ' + state.inbox.length + '</button>' +
      STATUSES.map(function (s) { var n = state.inbox.filter(function (x) { return x.status === s; }).length; return '<button class="chip' + (state.inqFilter === s ? ' on' : '') + '" data-s="' + s + '">' + s + ' ' + n + '</button>'; }).join('') +
      '</div><span style="flex:1"></span><button class="btn sm" id="inq-reload">새로 고침</button><button class="btn sm" id="inq-csv">엑셀(CSV) 받기</button></div>' +
      '<div class="list">' + (list.length ? list.map(function (q) {
        var d = new Date(q.receivedAt);
        return '<div class="inq' + (q.status === '신규' ? ' new' : '') + '" data-id="' + esc(q.id) + '"><div class="hd"><b>' + esc(q.name) + '</b><a href="tel:' + esc(String(q.phone).replace(/[^0-9+]/g, '')) + '">' + esc(q.phone) + '</a>' +
          '<time>' + (isNaN(d) ? '' : d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</time></div>' +
          '<div class="meta">' + [q.type, q.region, q.when, q.facility ? '시설: ' + q.facility : ''].filter(Boolean).map(esc).join(' · ') + '</div>' +
          (q.memo ? '<div class="memo">' + esc(q.memo) + '</div>' : '') +
          '<div class="ctl"><select data-status>' + STATUSES.map(function (s) { return '<option' + (s === q.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
          '<input data-note placeholder="상담 메모 (예: 10/16 답사 예약)" value="' + esc(q.adminNote || '') + '"><button class="btn sm del" data-del>삭제</button></div></div>';
      }).join('') : '<div class="empty">' + (state.inqFilter ? '이 상태의 문의가 없습니다.' : '아직 접수된 문의가 없습니다.') + '</div>') + '</div>';

    $('inq-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.inqFilter = b.dataset.s; renderInbox(); } };
    $('inq-reload').onclick = function () { loadInbox(); };
    $('inq-csv').onclick = function () {
      var cols = [['receivedAt', '접수 시각'], ['name', '이름'], ['phone', '연락처'], ['type', '유형'], ['region', '지역'], ['when', '시기'], ['facility', '시설'], ['memo', '문의 내용'], ['status', '상태'], ['adminNote', '메모']];
      var csv = '﻿' + cols.map(function (c) { return c[1]; }).join(',') + '\n' + state.inbox.map(function (q) {
        return cols.map(function (c) { var v = c[0] === 'receivedAt' ? new Date(q[c[0]]).toLocaleString('ko-KR') : (q[c[0]] || ''); return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
      }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '상담문의_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    };
    view.querySelectorAll('.inq').forEach(function (box) {
      var id = box.dataset.id;
      var item = state.inbox.filter(function (x) { return x.id === id; })[0];
      box.querySelector('[data-status]').onchange = function () {
        var s = this.value;
        api('inbox_update', { id: id, status: s }).then(function (r) { if (!r.ok) throw new Error(r.message || r.error); item.status = s; toast('상태를 바꿨습니다.'); loadInbox(); }).catch(function (e) { toast(e.message, true); });
      };
      box.querySelector('[data-note]').onchange = function () {
        var n = this.value;
        api('inbox_update', { id: id, note: n }).then(function (r) { if (!r.ok) throw new Error(r.message || r.error); item.adminNote = n; toast('메모를 저장했습니다.'); }).catch(function (e) { toast(e.message, true); });
      };
      armButton(box.querySelector('[data-del]'), function () {
        api('inbox_update', { id: id, delete: true }).then(function (r) { if (!r.ok) throw new Error(r.message || r.error); toast('삭제했습니다.'); loadInbox(); }).catch(function (e) { toast(e.message, true); });
      });
    });
  }

  /* ---------- 탭: 답사 시설 ---------- */
  function renderFacilities() {
    var c = state.content;
    var ft = state.facFilter;
    var hasT = function (f, k) { return f.type === k || (f.types || []).indexOf(k) >= 0; };
    /* 2026-12-17: 유형을 고르면 사이트와 똑같이 여러 유형 시설도 포함하고, 그 유형의 순서(f.ord[유형])대로 보여 줌 */
    var list = !ft ? c.facilities.slice() : c.facilities.filter(function (f) { return hasT(f, ft); }).map(function (f, i) { return [f, i]; })
      .sort(function (a, b) { var x = a[0].ord && typeof a[0].ord[ft] === 'number' ? a[0].ord[ft] : 1e6, y = b[0].ord && typeof b[0].ord[ft] === 'number' ? b[0].ord[ft] : 1e6; return x - y || a[1] - b[1]; }).map(function (x) { return x[0]; });
    view.innerHTML = '<h2>답사 시설</h2><p class="help">답사한 수목장·납골당·매장묘를 사진과 함께 올립니다. 첫 번째 사진이 대표 사진이 됩니다. "메인 추천"을 켜면 첫 화면에 나옵니다.<br><b>순서 바꾸기: 위에서 수목장·봉안당·공원묘지 중 하나를 누른 뒤 ▲▼ 를 누르세요. 그 유형 목록(사이트 목록·장지 찾기·첫 화면)이 이 순서대로 나오고 바로 저장됩니다.</b> 여러 유형에 함께 들어간 시설은 유형마다 따로 순서를 정할 수 있습니다.</p>' +
      '<div class="bar"><div class="chips" id="fac-chips"><button class="chip' + (!state.facFilter ? ' on' : '') + '" data-t="">전체 ' + c.facilities.length + '</button>' +
      TYPE_KEYS.map(function (k) { return '<button class="chip' + (state.facFilter === k ? ' on' : '') + '" data-t="' + k + '">' + typeName(k) + ' ' + c.facilities.filter(function (f) { return hasT(f, k); }).length + '</button>'; }).join('') +
      '</div><span style="flex:1"></span><button class="btn pri" id="fac-add">＋ 시설 추가</button></div>' +
      '<div class="list">' + (list.length ? list.map(function (f, i) {
        return '<div class="item"><div class="th" style="' + bg((f.photos && f.photos[0]) || (D.types[f.type] || {}).image || 'img/hero.jpg') + '"></div><div class="tx"><b>' + esc(f.name || '(이름 없음)') + '</b><small>' +
          '<span class="lb">' + typeName(f.type) + '</span>' + (f.featured ? '<span class="lb star">메인 추천</span>' : '') + (f.visible === false ? '<span class="lb hide">숨김</span>' : '') + (f.sample ? '<span class="lb sample">예시</span>' : '') +
          esc(f.area || '') + ' · 사진 ' + (f.photos || []).length + '장</small></div><span class="ord"><button class="btn sm" data-mv="-1" data-id="' + esc(f.id) + '" aria-label="위로"' + (i ? '' : ' disabled') + '>▲</button><button class="btn sm" data-mv="1" data-id="' + esc(f.id) + '" aria-label="아래로"' + (i < list.length - 1 ? '' : ' disabled') + '>▼</button></span><button class="btn sm" data-edit="' + esc(f.id) + '">수정</button></div>';
      }).join('') : '<div class="empty">등록된 시설이 없습니다. "＋ 시설 추가"를 눌러 주세요.</div>') + '</div>';
    $('fac-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.facFilter = b.dataset.t; renderFacilities(); } };
    $('fac-add').onclick = function () { editFacility(null); };
    view.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { editFacility(b.dataset.edit); }; });
    /* 2026-12-16: 순서 바꾸기 — 지금 보이는 목록(유형 필터)에서 바로 위·아래 시설과 자리를 바꿈. 사이트 목록은 이 배열 순서를 따름 */
    view.querySelectorAll('[data-mv]').forEach(function (b) { b.onclick = function () {
      var all = c.facilities, me = all.filter(function (f) { return f.id === b.dataset.id; })[0], other = list[list.indexOf(me) + Number(b.dataset.mv)];
      if (!me || !other) return;
      if (ft) { var a2 = list.slice(), i1 = a2.indexOf(me), i2 = a2.indexOf(other); a2[i1] = other; a2[i2] = me; a2.forEach(function (f, n) { f.ord = Object.assign({}, f.ord || {}); f.ord[ft] = n; }); }
      else { var p1 = all.indexOf(me), p2 = all.indexOf(other); all[p1] = other; all[p2] = me; }
      renderFacilities(); setDirty(true);
      clearTimeout(state.ordTimer); state.ordTimer = setTimeout(function () { save(); }, 800);
    }; });
  }
  function editFacility(id) {
    var c = state.content;
    var orig = id ? c.facilities.filter(function (f) { return f.id === id; })[0] : null;
    var f = orig ? clone(orig) : { id: uid('f'), type: state.facFilter || 'sumok', name: '', area: '', address: '', operator: '', price: '', tags: [], comment: '', photos: [], featured: false, visible: true };
    var regions = (c.site.regions || []).map(function (r) { return '<option value="' + esc(r) + '">'; }).join('');
    var html =
      '<div class="f"><label>사진</label><div id="ph-host"></div><small>휴대폰 사진을 그대로 올리면 자동으로 줄여서 저장합니다.</small></div>' +
      '<div class="row2"><div class="f"><label>장지 유형</label>' + typeSelect(f.type) + '</div>' +
      '<div class="f"><label>시설 이름 *</label><input type="text" name="name" value="' + esc(f.name) + '" placeholder="예: OO 추모공원"></div></div>' +
      '<div class="row2"><div class="f"><label>지역 (필터에 쓰임)</label><input type="text" name="area" list="regions" value="' + esc(f.area) + '" placeholder="예: 경기"><datalist id="regions">' + regions + '</datalist></div>' +
      '<div class="f"><label>운영 형태</label><input type="text" name="operator" list="ops" value="' + esc(f.operator) + '" placeholder="공설 / 사설 / 종교 / 재단"><datalist id="ops"><option value="공설"><option value="사설"><option value="종교"><option value="재단"></datalist></div></div>' +
      '<div class="f"><label>주소</label><input type="text" name="address" value="' + esc(f.address) + '" placeholder="지도 연결에 쓰입니다"></div>' +
      '<div class="row2"><div class="f"><label>위도</label><input type="text" name="lat" inputmode="decimal" value="' + esc(f.lat || '') + '" placeholder="37.7154048"></div>' +
      '<div class="f"><label>경도</label><input type="text" name="lng" inputmode="decimal" value="' + esc(f.lng || '') + '" placeholder="127.3242272"></div></div>' +
      '<small style="display:block;margin:-6px 0 10px;color:#777">구글 지도에서 시설 위치를 마우스 오른쪽 클릭하면 맨 위에 숫자 두 개(위도, 경도)가 나옵니다. 그 값을 넣으면 시설 페이지에 지도가 나오고, 비우면 지도가 숨겨집니다.</small>' +
      '<div class="f"><label>가격 안내</label><input type="text" name="price" value="' + esc(f.price) + '" placeholder="예: 1위 300만원~ / 상담 시 안내"></div>' +
      '<div class="f"><label>블로그 답사기 주소</label><input type="text" name="blogUrl" inputmode="url" value="' + esc(f.blogUrl || '') + '" placeholder="https://blog.naver.com/baewoong0816/..."><a href="#" class="blog-open" style="display:inline-block;margin:6px 0 2px;font-size:13px;font-weight:600">이 주소 새 창에서 열어 보기 ›</a><small>시설 페이지 「답사 후기」 버튼이 이 주소로 연결됩니다. 비워 두면 이 시설 상담 후기, 없으면 배웅 블로그에서 시설 이름으로 검색한 결과로 연결됩니다.</small></div>' +
      '<div class="f"><label>특징 태그</label><input type="text" name="tags" value="' + esc((f.tags || []).join(', ')) + '" placeholder="쉼표로 구분: 주차 편리, 가족목 가능"></div>' +
      '<div class="f"><label>가격표 (한 줄에 하나: 상품 | 가격)</label><textarea name="priceItems" rows="5" placeholder="봉안당 일반실 | 190만원~">' + esc((f.priceItems || []).map(function (x) { return x.label + ' | ' + x.price; }).join('\n')) + '</textarea></div>' +
      '<div class="f"><label>키워드 (카드에 보이는 말, 3개 정도)</label><input type="text" name="keywords" value="' + esc((f.keywords || []).join(', ')) + '" placeholder="쉼표로 구분: 경치가 좋아요, 조용해요, 주차가 편해요"></div>' +
      '<div class="f"><label>답사 메모</label><textarea name="comment" placeholder="직접 가 보고 느낀 점, 진입로, 주차, 분위기 등">' + esc(f.comment) + '</textarea></div>' +
      /* 2026-12-12 장점·주의할 점: 저장한 적 없는 시설은 기본 문구(js/defaults.js FAC_POINTS_DEFAULT)를 채워 보여 준다 */
      (function () { var dp = (window.FAC_POINTS_DEFAULT || {})[f.id] || [[], []], saved = Array.isArray(f.pros) || Array.isArray(f.cons);
        var pr = saved ? f.pros || [] : dp[0], co = saved ? f.cons || [] : dp[1];
        return '<div class="f"><label>장점 (한 줄에 하나씩)</label><textarea name="pros" rows="5" data-no-rich="1" placeholder="예: 주차장이 넓습니다">' + esc(pr.join('\n')) + '</textarea></div>' +
          '<div class="f"><label>주의할 점 (한 줄에 하나씩)</label><textarea name="cons" rows="5" data-no-rich="1" placeholder="예: 관리비가 따로 있습니다">' + esc(co.join('\n')) + '</textarea><small>시설 페이지 「장점과 주의할 점」에 나옵니다. 두 칸을 모두 비우면 숨겨집니다.</small></div>'; })() +
      '<label class="chk"><input type="checkbox" name="featured"' + (f.featured ? ' checked' : '') + '>첫 화면에 추천 시설로 보이기</label>' +
      '<label class="chk"><input type="checkbox" name="visible"' + (f.visible !== false ? ' checked' : '') + '>홈페이지에 공개</label>' +
      (f.sample ? '<div class="warn">예시로 넣어 둔 시설입니다. 내용을 고쳐 저장하면 예시 표시가 사라집니다.</div>' : '');
    openPanel(orig ? '시설 수정' : '시설 추가', html, function (p) {
      photoEditor(p.querySelector('#ph-host'), f.photos, function () {});
      var bo = p.querySelector('.blog-open');
      if (bo) bo.onclick = function (e) { e.preventDefault(); var u = fixUrl(val(p, 'blogUrl')); if (!u) { alert('주소를 먼저 넣어 주세요.'); return; } window.open(u, '_blank', 'noopener'); };
    }, {
      okLabel: '저장하고 사이트에 반영',
      ok: function (close) {
        var p = document.querySelector('.panel');
        f.type = val(p, 'type'); f.name = val(p, 'name'); f.area = val(p, 'area'); f.operator = val(p, 'operator'); f.address = val(p, 'address');
        f.price = val(p, 'price'); f.blogUrl = fixUrl(val(p, 'blogUrl'));
        f.pros = String(val(p, 'pros') || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        f.cons = String(val(p, 'cons') || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); f.comment = val(p, 'comment'); f.featured = val(p, 'featured'); f.visible = val(p, 'visible');
        var la = parseFloat(val(p, 'lat')), ln = parseFloat(val(p, 'lng'));
        if (la >= 33 && la <= 39 && ln >= 124 && ln <= 132) { f.lat = la; f.lng = ln; } else { delete f.lat; delete f.lng; }
        f.tags = val(p, 'tags').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        f.priceItems = pairsFromLines(val(p, 'priceItems')).filter(function (x) { return x.t && x.d; }).map(function (x) { return { label: x.t, price: x.d }; });
        /* 가격 안내: 직접 고쳤으면 그대로 둔다. 안 고쳤을 때만 가격표의 최저가로 채우되, 관리비(연 ○만원)는 빼고 '○만원' 금액으로 비교 (2026-12-03: 양주 하늘소풍 '관리비 | 1위 연 5만원~' 의 '1위'+'5' 가 15 로 읽혀 늘 최저가로 덮어쓰던 문제) */
        var manwon = function (t) { var m = String(t).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*만/); return m ? parseFloat(m[1]) : NaN; };
        var priceEdited = orig && f.price !== (orig.price || '');
        if (f.priceItems.length && (!f.price || !priceEdited)) {
          var cand = f.priceItems.filter(function (x) { return !/관리비|연\s*\d|년\s*\d|매년/.test(x.label + ' ' + x.price) && !isNaN(manwon(x.price)); });
          if (cand.length) f.price = cand.sort(function (a, b) { return manwon(a.price) - manwon(b.price); })[0].price;
        }
        f.keywords = val(p, 'keywords').split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
        if (!f.name) { toast('시설 이름을 입력해 주세요.', true); return; }
        delete f.sample;
        var prev = clone(c.facilities);
        if (orig) c.facilities[c.facilities.indexOf(orig)] = f; else c.facilities.unshift(f);
        save().then(function (ok) { if (ok) { close(); renderFacilities(); } else c.facilities = prev; });
      },
      del: orig ? function (close) {
        var prev = clone(c.facilities);
        c.facilities.splice(c.facilities.indexOf(orig), 1);
        c.reviews.forEach(function (r) { if (r.facilityId === orig.id) r.facilityId = ''; });
        save().then(function (ok) { if (ok) { close(); renderFacilities(); } else c.facilities = prev; });
      } : null
    });
  }

  /* ---------- 탭: 고객 후기 ---------- */
  function renderReviews() {
    var c = state.content;
    var list = c.reviews.filter(function (r) { return !state.revFilter || r.type === state.revFilter; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    view.innerHTML = '<h2>고객 후기</h2><p class="help">진행한 상담·분양·이장 후기를 올립니다. 고객 이름은 "김OO"처럼 가려서 적어 주세요. "메인 노출"을 켜면 첫 화면에 나옵니다.</p>' +
      '<div class="bar"><div class="chips" id="rev-chips"><button class="chip' + (!state.revFilter ? ' on' : '') + '" data-t="">전체 ' + c.reviews.length + '</button>' +
      TYPE_KEYS.map(function (k) { return '<button class="chip' + (state.revFilter === k ? ' on' : '') + '" data-t="' + k + '">' + typeName(k) + ' ' + c.reviews.filter(function (r) { return r.type === k; }).length + '</button>'; }).join('') +
      '</div><span style="flex:1"></span><button class="btn pri" id="rev-add">＋ 후기 작성</button></div>' +
      '<div class="list">' + (list.length ? list.map(function (r) {
        return '<div class="item"><div class="th" style="' + bg((r.photos && r.photos[0]) || (D.types[r.type] || {}).image || 'img/hero.jpg') + '"></div><div class="tx"><b>' + esc(r.title || '(제목 없음)') + '</b><small>' +
          '<span class="lb">' + typeName(r.type) + '</span>' + (r.featured ? '<span class="lb star">메인 노출</span>' : '') + (r.visible === false ? '<span class="lb hide">숨김</span>' : '') + (r.sample ? '<span class="lb sample">예시</span>' : '') +
          esc(r.author || '') + ' · ' + esc(r.date || '') + '</small></div><button class="btn sm" data-edit="' + esc(r.id) + '">수정</button></div>';
      }).join('') : '<div class="empty">등록된 후기가 없습니다. "＋ 후기 작성"을 눌러 주세요.</div>') + '</div>';
    $('rev-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.revFilter = b.dataset.t; renderReviews(); } };
    $('rev-add').onclick = function () { editReview(null); };
    view.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { editReview(b.dataset.edit); }; });
  }
  function editReview(id) {
    var c = state.content;
    var orig = id ? c.reviews.filter(function (r) { return r.id === id; })[0] : null;
    var today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    var r = orig ? clone(orig) : { id: uid('r'), type: state.revFilter || 'sumok', title: '', author: '', date: today, facilityId: '', body: '', photos: [], featured: true, visible: true };
    var facOpts = '<option value="">선택 안 함</option>' + c.facilities.map(function (f) { return '<option value="' + esc(f.id) + '"' + (f.id === r.facilityId ? ' selected' : '') + '>[' + typeName(f.type) + '] ' + esc(f.name) + '</option>'; }).join('');
    var html =
      '<div class="row2"><div class="f"><label>장지 유형</label>' + typeSelect(r.type) + '</div>' +
      '<div class="f"><label>진행 시설</label><select name="facilityId">' + facOpts + '</select><small>고르면 시설 페이지에 이 후기가 함께 나옵니다.</small></div></div>' +
      '<div class="f"><label>제목 *</label><input type="text" name="title" value="' + esc(r.title) + '" placeholder="예: 어머니를 편안한 숲에 모셨습니다"></div>' +
      '<div class="row2"><div class="f"><label>고객 이름 (가려서)</label><input type="text" name="author" value="' + esc(r.author) + '" placeholder="김OO"></div>' +
      '<div class="f"><label>날짜</label><input type="date" name="date" value="' + esc(r.date) + '"></div></div>' +
      '<div class="f"><label>후기 내용 *</label><textarea name="body" style="min-height:180px" placeholder="고객이 남긴 말씀이나 진행 내용을 적어 주세요">' + esc(r.body) + '</textarea></div>' +
      '<div class="f"><label>해시태그 (쉼표로 구분, 최대 5개)</label><input type="text" name="tags" value="' + esc((Array.isArray(r.tags) ? r.tags : ((window.REV_TAGS_DEFAULT || {})[r.id] || [])).join(', ')) + '" placeholder="예: 주차가 편해요, 관리가 잘 돼요"><small>후기 본문 아래 #해시태그로 보입니다. 비우면 시설 키워드가 대신 나옵니다.</small></div>' +
      '<div class="f"><label>카드 요약 (첫 화면 후기 카드에 보이는 글)</label><textarea name="summary" style="min-height:90px" placeholder="2~3문장. 강조할 부분은 **이렇게** 감싸면 굵게 + 형광펜으로 보입니다.">' + esc(r.summary || '') + '</textarea><small>비우면 기본 요약(또는 후기 내용 앞부분)이 보입니다. 답사의 핵심 포인트를 **별표 두 개**로 감싸 주세요.</small></div>' +
      '<div class="f"><label>블로그 원문 주소 (선택)</label><input type="url" name="blogUrl" value="' + esc(r.blogUrl || '') + '" placeholder="https://blog.naver.com/baewoong0816/..."></div>' +
      '<div class="f"><label>사진</label><div id="ph-host"></div><small>사진이 없으면 진행 시설의 대표 사진이 쓰입니다.</small></div>' +
      '<label class="chk"><input type="checkbox" name="featured"' + (r.featured ? ' checked' : '') + '>첫 화면에 보이기</label>' +
      '<label class="chk"><input type="checkbox" name="visible"' + (r.visible !== false ? ' checked' : '') + '>홈페이지에 공개</label>' +
      '<div class="warn">고객 사진이나 실명을 쓰려면 반드시 고객 동의를 받아 주세요.' + (r.sample ? ' 이 후기는 예시입니다. 실제 후기로 고쳐 저장하면 예시 표시가 사라집니다.' : '') + '</div>';
    openPanel(orig ? '후기 수정' : '후기 작성', html, function (p) {
      photoEditor(p.querySelector('#ph-host'), r.photos, function () {});
    }, {
      okLabel: '저장하고 사이트에 반영',
      ok: function (close) {
        var p = document.querySelector('.panel');
        r.type = val(p, 'type'); r.facilityId = val(p, 'facilityId'); r.title = val(p, 'title'); r.author = val(p, 'author');
        r.date = val(p, 'date'); r.body = val(p, 'body'); r.summary = val(p, 'summary'); r.blogUrl = val(p, 'blogUrl'); r.featured = val(p, 'featured'); r.visible = val(p, 'visible');
        r.tags = String(val(p, 'tags') || '').split(/[#,，]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5);
        if (!r.title || !r.body) { toast('제목과 내용을 입력해 주세요.', true); return; }
        delete r.sample;
        var prev = clone(c.reviews);
        if (orig) c.reviews[c.reviews.indexOf(orig)] = r; else c.reviews.unshift(r);
        save().then(function (ok) { if (ok) { close(); renderReviews(); } else c.reviews = prev; });
      },
      del: orig ? function (close) {
        var prev = clone(c.reviews);
        c.reviews.splice(c.reviews.indexOf(orig), 1);
        save().then(function (ok) { if (ok) { close(); renderReviews(); } else c.reviews = prev; });
      } : null
    });
  }

  /* ---------- 탭: 공지사항 (2026-11-17) ---------- */
  /* ---------- 탭: 화장장 (2026-11-30) — 화장장 예약 안내 페이지의 전국 화장시설 목록 ---------- */
  var CREM_SIDO = ['경기', '서울', '인천', '강원', '충북', '충남', '세종', '대전', '부산', '전북', '경북', '대구', '전남광주', '경남', '울산', '제주'];
  function renderCrem() {
    var c = state.content;
    if (!Array.isArray(c.crematoriums)) {
      view.innerHTML = '<h2>화장장</h2><div class="empty">목록을 불러오는 중입니다…</div>';
      fetch('data/crematoriums.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
        c.crematoriums = (d.items || []).map(function (x) { x = clone(x); x.id = x.id || uid('c'); return x; });
        renderCrem();
      }).catch(function () { c.crematoriums = []; renderCrem(); });
      return;
    }
    var all = c.crematoriums, sv = state.cremSido || '', kw = (state.cremQ || '').trim();
    var list = all.filter(function (x) { return (!sv || x.sido === sv) && (!kw || (x.name + ' ' + x.sigungu + ' ' + x.addr).indexOf(kw) >= 0); });
    var sidos = CREM_SIDO.filter(function (s) { return all.some(function (x) { return x.sido === s; }); });
    all.forEach(function (x) { if (x.sido && sidos.indexOf(x.sido) < 0) sidos.push(x.sido); });
    view.innerHTML = '<h2>화장장</h2><p class="help">"화장장 예약 안내" 페이지의 전국 화장시설 목록입니다. 추가·수정·삭제하면 바로 사이트에 반영됩니다. (처음 목록은 e하늘 장사정보시스템 기준 ' + all.length + '곳)</p>' +
      '<div class="bar"><div class="chips" id="cr-chips"><button class="chip' + (!sv ? ' on' : '') + '" data-s="">전체 ' + all.length + '</button>' +
      sidos.map(function (s) { return '<button class="chip' + (sv === s ? ' on' : '') + '" data-s="' + esc(s) + '">' + esc(s) + ' ' + all.filter(function (x) { return x.sido === s; }).length + '</button>'; }).join('') +
      '</div><span style="flex:1"></span><button class="btn pri" id="cr-add">＋ 화장장 추가</button></div>' +
      '<div class="bar"><input type="search" id="cr-q" placeholder="시설명·시군구·주소로 찾기" value="' + esc(kw) + '" style="flex:1"></div>' +
      '<div class="list">' + (list.length ? list.map(function (x) {
        return '<div class="item"><div class="tx"><b>' + esc(x.name || '(이름 없음)') + '</b><small>' + esc([x.sido, x.sigungu].filter(Boolean).join(' ')) + (x.pub ? ' · ' + esc(x.pub) : '') + (x.tel ? ' · ' + esc(x.tel) : '') + '<br>' + esc(x.addr || '') + '</small></div>' +
          '<button class="btn sm" data-edit="' + esc(x.id) + '">수정</button></div>';
      }).join('') : '<div class="empty">조건에 맞는 화장장이 없습니다.</div>') + '</div>';
    $('cr-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.cremSido = b.dataset.s; renderCrem(); } };
    var q = $('cr-q'); q.oninput = function () { state.cremQ = q.value; var pos = q.selectionStart; renderCrem(); var q2 = $('cr-q'); q2.focus(); q2.setSelectionRange(pos, pos); };
    $('cr-add').onclick = function () { editCrem(null); };
    view.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { editCrem(b.dataset.edit); }; });
  }
  function editCrem(id) {
    var c = state.content;
    var orig = id ? c.crematoriums.filter(function (x) { return x.id === id; })[0] : null;
    var x = orig ? clone(orig) : { id: uid('c'), sido: state.cremSido || '', sigungu: '', name: '', addr: '', tel: '', pub: '공설' };
    var sidoOpts = CREM_SIDO.slice(); if (x.sido && sidoOpts.indexOf(x.sido) < 0) sidoOpts.push(x.sido);
    var html =
      '<div class="f"><label>시설명 *</label><input type="text" name="name" maxlength="60" value="' + esc(x.name) + '" placeholder="예: 서울추모공원"></div>' +
      '<div class="row2"><div class="f"><label>시·도 *</label><select name="sido"><option value="">선택해 주세요</option>' + sidoOpts.map(function (s) { return '<option' + (s === x.sido ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label>시·군·구</label><input type="text" name="sigungu" maxlength="30" value="' + esc(x.sigungu) + '" placeholder="예: 서초구 / 고양시 덕양구"></div></div>' +
      '<div class="f"><label>주소</label><input type="text" name="addr" maxlength="150" value="' + esc(x.addr) + '" placeholder="도로명 주소"></div>' +
      '<div class="row2"><div class="f"><label>전화번호</label><input type="text" name="tel" maxlength="20" value="' + esc(x.tel) + '" placeholder="02-000-0000"></div>' +
      '<div class="f"><label>운영</label><select name="pub">' + ['공설', '사설'].map(function (s) { return '<option' + (s === x.pub ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div>' +
      '<p class="help">홈페이지 카드에는 시설명·시도·시군구·주소와 "상담하기" 버튼이 나옵니다.</p>';
    openPanel(orig ? '화장장 수정' : '화장장 추가', html, function () {}, {
      okLabel: '저장하고 사이트에 반영',
      ok: function (close) {
        var p = document.querySelector('.panel');
        ['name', 'sido', 'sigungu', 'addr', 'tel', 'pub'].forEach(function (k) { x[k] = val(p, k); });
        if (!x.name) { toast('시설명을 입력해 주세요.', true); return; }
        if (!x.sido) { toast('시·도를 골라 주세요.', true); return; }
        var prev = clone(c.crematoriums);
        if (orig) c.crematoriums[c.crematoriums.indexOf(orig)] = x;
        else {   /* 같은 시·도 마지막 다음에 넣음 */
          var at = -1; c.crematoriums.forEach(function (y, i) { if (y.sido === x.sido) at = i; });
          if (at < 0) c.crematoriums.push(x); else c.crematoriums.splice(at + 1, 0, x);
        }
        save().then(function (ok) { if (ok) { close(); renderCrem(); } else c.crematoriums = prev; });
      },
      del: orig ? function (close) {
        var prev = clone(c.crematoriums);
        c.crematoriums.splice(c.crematoriums.indexOf(orig), 1);
        save().then(function (ok) { if (ok) { close(); renderCrem(); } else c.crematoriums = prev; });
      } : null
    });
  }

  function renderNotices() {
    var c = state.content;
    var list = c.notices.slice().sort(function (a, b) { return (!!b.pinned - !!a.pinned) || String(b.date).localeCompare(String(a.date)); });
    view.innerHTML = '<h2>공지사항</h2><p class="help">공지와 안내·정보 글을 씁니다. 홈페이지 맨 아래와 공지사항 페이지에 보이고, 글마다 주소가 따로 생겨 검색에도 잡힙니다. "맨 위 고정"을 켜면 날짜와 관계없이 맨 위에 나옵니다. 메인에는 최근 3개까지 보입니다.</p>' +
      '<div class="bar"><span style="flex:1"></span><button class="btn pri" id="nt-add">＋ 글 작성</button></div>' +
      '<div class="list">' + (list.length ? list.map(function (n) {
        return '<div class="item"><div class="tx"><b>' + esc(n.title || '(제목 없음)') + '</b><small><span class="lb">' + esc(n.label || '안내') + '</span>' + (n.pinned ? '<span class="lb star">맨 위 고정</span>' : '') + (n.visible === false ? '<span class="lb hide">숨김</span>' : '') +
          esc(n.date || '') + '</small></div>' + (n.format === 'html' && n.visible !== false ? '<a class="btn sm" href="post-' + esc(n.id) + '.html" target="_blank" rel="noopener">보기</a>' : '') + '<button class="btn sm" data-edit="' + esc(n.id) + '">수정</button></div>';
      }).join('') : '<div class="empty">등록된 글이 없습니다. "＋ 글 작성"을 눌러 주세요.</div>') + '</div>';
    $('nt-add').onclick = function () { editNotice(null); };
    view.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { editNotice(b.dataset.edit); }; });
  }
  /* 2026-12-23 공지사항 글 편집기 (블로그처럼 소제목·굵게·목록·링크·사진을 넣어 씀)
     - 저장 형식: n.format = 'html', n.body = 허용한 꾸밈만 남긴 HTML (window.RICH.clean — js/defaults.js)
     - 예전 공지(줄글)는 열 때 문단으로 바꿔서 보여 주고, 저장하면 새 형식이 됨 */
  function plainToHtml(s) {
    return String(s || '').split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) {
      return '<p>' + esc(p).replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/__([\s\S]+?)__/g, '<u>$1</u>').replace(/==|\^\^/g, '').replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }
  function richEditor(host, html) {
    var R = window.RICH;
    host.innerHTML =
      '<div class="ed-bar">' +
      [['h2', '소제목'], ['h3', '작은 제목'], ['p', '본문'], ['bold', '<b>굵게</b>'], ['ul', '• 목록'], ['ol', '1. 목록'], ['quote', '인용'], ['link', '링크'], ['img', '사진'], ['hr', '구분선'], ['clear', '꾸밈 지우기']]
        .map(function (b) { return '<button type="button" data-cmd="' + b[0] + '">' + b[1] + '</button>'; }).join('') +
      '</div><div class="ed-sub hidden"></div><div class="ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="내용"></div>' +
      '<input type="file" accept="image/*" multiple hidden><div class="prog"></div>';
    var ed = host.querySelector('.ed'), sub = host.querySelector('.ed-sub'), file = host.querySelector('input[type=file]'), prog = host.querySelector('.prog'), saved = null;
    ed.innerHTML = R.clean(html) || '<p><br></p>';
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* 지원하지 않는 브라우저는 그대로 */ }

    /* 버튼이나 입력 칸을 눌러도 글에서 고른 자리를 잃지 않게 기억해 둠 */
    function onSel() {
      if (!document.body.contains(ed)) { document.removeEventListener('selectionchange', onSel); return; }
      var s = window.getSelection();
      if (s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange();
    }
    document.addEventListener('selectionchange', onSel);
    function back() {
      ed.focus();
      var s = window.getSelection(); s.removeAllRanges();
      if (saved) s.addRange(saved); else { var r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); s.addRange(r); }
    }
    function cmd(name, arg) { document.execCommand(name, false, arg == null ? null : arg); }
    function block() {   /* 지금 커서가 있는 문단의 종류 */
      var s = window.getSelection(), n = s.rangeCount ? s.anchorNode : null;
      while (n && n !== ed) { if (n.nodeType === 1 && /^(H2|H3|P|BLOCKQUOTE|LI)$/.test(n.nodeName)) return n.nodeName; n = n.parentNode; }
      return '';
    }
    function closeSub() { sub.classList.add('hidden'); sub.innerHTML = ''; ed.querySelectorAll('img.sel').forEach(function (i) { i.classList.remove('sel'); }); }
    function linkBox() {
      var s = window.getSelection(), a = s.rangeCount ? s.anchorNode : null;
      while (a && a !== ed && a.nodeName !== 'A') a = a.parentNode;
      var cur = a && a !== ed ? a.getAttribute('href') || '' : '';
      sub.innerHTML = '<input type="url" placeholder="https:// 로 시작하는 주소 또는 facilities.html 같은 사이트 안 페이지" value="' + esc(cur) + '">' +
        '<button type="button" class="btn sm pri" data-ok>링크 넣기</button>' + (cur ? '<button type="button" class="btn sm" data-un>링크 지우기</button>' : '') + '<button type="button" class="btn sm" data-x>닫기</button>';
      sub.classList.remove('hidden');
      var inp = sub.querySelector('input'); inp.focus();
      function apply() {
        var u = inp.value.trim();
        if (/^http:\/\//i.test(u)) u = 'https://' + u.slice(7);
        else if (u && !/^(https:\/\/|tel:|mailto:)/i.test(u) && !/^[a-z0-9-]+\.html/i.test(u) && /^[\w-]+(\.[\w-]+)+/.test(u)) u = 'https://' + u;
        if (!u || R.clean('<a href="' + u.replace(/"/g, '') + '">x</a>').indexOf('href=') < 0) { toast('주소를 확인해 주세요. https:// 로 시작해야 합니다.', true); return; }
        back();
        if (window.getSelection().isCollapsed) cmd('insertHTML', '<a href="' + esc(u) + '">' + esc(u) + '</a>'); else cmd('createLink', u);
        closeSub();
      }
      sub.querySelector('[data-ok]').onclick = apply;
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); apply(); } };
      var un = sub.querySelector('[data-un]'); if (un) un.onclick = function () { back(); if (a && a !== ed) { var r = document.createRange(); r.selectNodeContents(a); var s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(r); } cmd('unlink'); closeSub(); };
      sub.querySelector('[data-x]').onclick = function () { closeSub(); back(); };
    }
    function imgBox(img) {
      closeSub(); img.classList.add('sel');
      sub.innerHTML = '<input type="text" maxlength="150" placeholder="사진 설명 (예: 양주 하늘소풍 수목장 전경) — 검색에 쓰입니다" value="' + esc(img.getAttribute('alt') || '') + '">' +
        '<button type="button" class="btn sm del" data-rm>사진 삭제</button><button type="button" class="btn sm" data-x>닫기</button>';
      sub.classList.remove('hidden');
      var inp = sub.querySelector('input');
      inp.oninput = function () { img.setAttribute('alt', inp.value); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); closeSub(); } };
      sub.querySelector('[data-rm]').onclick = function () { var p = img.parentNode; img.remove(); if (p && p !== ed && !p.textContent.trim() && !p.querySelector('img')) p.remove(); closeSub(); };
      sub.querySelector('[data-x]').onclick = closeSub;
    }
    function addImages(files) {
      if (!files || !files.length) return;
      uploadFiles(files, { max: 1600, onProgress: function (n, t) { prog.textContent = '사진 올리는 중… (' + n + '/' + t + ')'; } })
        .then(function (paths) {
          prog.textContent = ''; back();
          cmd('insertHTML', paths.map(function (p) { return '<p><img src="' + esc(p) + '" alt=""></p>'; }).join('') + '<p><br></p>');
          toast('사진을 넣었습니다. 사진을 누르면 설명을 적을 수 있습니다.');
        })
        .catch(function (e) { prog.textContent = ''; toast(e.message, true); });
    }
    host.querySelector('.ed-bar').addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    host.querySelector('.ed-bar').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var c = b.dataset.cmd;
      if (c === 'link') { if (!sub.classList.contains('hidden') && sub.querySelector('input[type=url]')) { closeSub(); back(); } else { closeSub(); linkBox(); } return; }
      if (c === 'img') { file.value = ''; file.click(); return; }
      closeSub(); back();
      if (c === 'h2' || c === 'h3') cmd('formatBlock', block() === c.toUpperCase() ? 'p' : c);
      else if (c === 'p') cmd('formatBlock', 'p');
      else if (c === 'quote') cmd('formatBlock', block() === 'BLOCKQUOTE' ? 'p' : 'blockquote');
      else if (c === 'bold') cmd('bold');
      else if (c === 'ul') cmd('insertUnorderedList');
      else if (c === 'ol') cmd('insertOrderedList');
      else if (c === 'hr') cmd('insertHTML', '<hr><p><br></p>');
      else if (c === 'clear') { cmd('removeFormat'); cmd('unlink'); cmd('formatBlock', 'p'); }
    });
    file.onchange = function () { addImages(file.files); };
    ed.addEventListener('click', function (e) { if (e.target.nodeName === 'IMG') imgBox(e.target); else if (sub.querySelector('[data-rm]')) closeSub(); });
    /* 붙여넣기: 다른 곳의 글꼴·색·바깥 사진은 빼고 글과 기본 꾸밈만 넣음 */
    ed.addEventListener('paste', function (e) {
      var cd = e.clipboardData; if (!cd) return;
      var imgs = [].filter.call(cd.files || [], function (f) { return /^image\//.test(f.type); });
      var h = cd.getData('text/html'), t = cd.getData('text/plain');
      e.preventDefault();
      if (imgs.length && !h && !t) { addImages(imgs); return; }
      if (h) {
        var c = R.clean(h.replace(/<\/?(html|body|meta|link)[^>]*>/gi, ''));
        if (/<img/i.test(h) && !/<img/.test(c)) toast('다른 곳의 사진은 함께 붙지 않습니다. "사진" 버튼으로 올려 주세요.');
        cmd('insertHTML', c);
      } else if (t) {
        cmd('insertHTML', t.split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return (/\n/.test(t) ? '<p>' : '') + esc(p).replace(/\n/g, '<br>') + (/\n/.test(t) ? '</p>' : ''); }).join(''));
      }
    });
    return {
      html: function () {
        /* 문단 안에 목록이 들어가는 식의 어긋난 구조는 브라우저가 한 번 바로잡게 함 */
        var fix = document.createElement('div'); fix.innerHTML = R.clean(ed.innerHTML);
        var c = R.clean(fix.innerHTML).replace(/<p>(\s|&nbsp;|<br>)*<\/p>/g, '').replace(/<(h2|h3|li|blockquote|b|strong|u|i|em|a)>(\s|&nbsp;|<br>)*<\/\1>/g, '');
        return R.text(c) || /<img/.test(c) ? c : '';
      }
    };
  }
  function editNotice(id) {
    var c = state.content, R = window.RICH;
    var orig = id ? c.notices.filter(function (n) { return n.id === id; })[0] : null;
    var today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    var n = orig ? clone(orig) : { id: uid('n'), label: '안내', title: '', date: today, body: '', format: 'html', desc: '', pinned: false, visible: true };
    var startHtml = n.format === 'html' ? n.body : plainToHtml(n.body), editor;
    var html =
      '<div class="row2"><div class="f"><label>구분</label><select name="label">' + ['공지', '안내'].map(function (x) { return '<option' + (x === n.label ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div class="f"><label>날짜</label><input type="date" name="date" value="' + esc(n.date) + '"></div></div>' +
      '<div class="f"><label>제목 *</label><input type="text" name="title" maxlength="80" value="' + esc(n.title) + '" placeholder="예: 수목장 비용, 무엇이 포함되어 있나요?"><small>검색 결과에 이 제목이 그대로 보입니다. 찾는 분이 검색할 만한 말을 넣어 주세요.</small></div>' +
      '<div class="f"><label>내용</label><div class="ed-wrap" id="nt-ed"></div><small>글을 고른 뒤 위 버튼을 누르면 꾸며집니다. 사진을 누르면 사진 설명을 적을 수 있습니다.</small></div>' +
      '<div class="f"><label>검색 결과에 보일 설명</label><textarea name="desc" maxlength="160" style="min-height:70px" placeholder="비워 두면 글의 첫 부분이 자동으로 들어갑니다. (160자까지)">' + esc(n.desc || '') + '</textarea></div>' +
      '<label class="chk"><input type="checkbox" name="pinned"' + (n.pinned ? ' checked' : '') + '>맨 위 고정</label>' +
      '<label class="chk"><input type="checkbox" name="visible"' + (n.visible !== false ? ' checked' : '') + '>홈페이지에 공개</label>' +
      '<p class="help" style="margin-top:6px">"홈페이지에 공개"를 끄고 저장하면 임시 저장이 되어 관리자에게만 보입니다.</p>' +
      '<button type="button" class="btn" id="nt-prev">미리보기</button>';
    function read(p) {
      n.label = val(p, 'label'); n.date = val(p, 'date'); n.title = val(p, 'title'); n.pinned = val(p, 'pinned'); n.visible = val(p, 'visible');
      n.format = 'html'; n.body = editor.html(); n.desc = val(p, 'desc').replace(/\s+/g, ' ');
      if (!n.title) { toast('제목을 입력해 주세요.', true); return false; }
      if (n.body.length > 40000) { toast('글이 너무 깁니다. 두 개로 나눠 주세요.', true); return false; }
      return true;
    }
    openPanel(orig ? '글 수정' : '글 작성', html, function (p) {
      p.classList.add('wide');
      editor = richEditor(p.querySelector('#nt-ed'), startHtml);
      p.querySelector('#nt-prev').onclick = function () {
        if (!read(p)) return;
        var d = payload(); d.notices = c.notices.filter(function (x) { return x.id !== n.id; }); d.notices.unshift(Object.assign({}, n, { visible: true }));
        try { localStorage.setItem('jangji_preview', JSON.stringify(d)); } catch (e) { toast('미리보기를 열 수 없습니다.', true); return; }
        window.open('notice.html?id=' + encodeURIComponent(n.id) + '&preview=1', '_blank');
      };
    }, {
      okLabel: '저장하고 사이트에 반영',
      ok: function (close) {
        var p = document.querySelector('.panel');
        if (!read(p)) return;
        var prev = clone(c.notices);
        if (orig) c.notices[c.notices.indexOf(orig)] = n; else c.notices.unshift(n);
        save().then(function (ok) { if (ok) { close(); renderNotices(); } else c.notices = prev; });
      },
      del: orig ? function (close) {
        var prev = clone(c.notices);
        c.notices.splice(c.notices.indexOf(orig), 1);
        save().then(function (ok) { if (ok) { close(); renderNotices(); } else c.notices = prev; });
      } : null
    });
  }

  /* ---------- 공용: 폼 필드 → 객체 바인딩 ---------- */
  function bindFields(root, obj, map) {
    root.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.dataset.k, kind = el.dataset.kind || 'text';
      el.addEventListener('input', function () {
        var v = el.value;
        if (kind === 'lines') obj[k] = lines(v);
        else if (kind === 'pairs') obj[k] = pairsFromLines(v);
        else obj[k] = v;
        setDirty(true);
        if (map && map[k]) map[k](v);
      });
    });
  }
  function fText(label, obj, k, ph, help) { return '<div class="f"><label>' + label + '</label><input type="text" data-k="' + k + '" value="' + esc(obj[k] || '') + '" placeholder="' + esc(ph || '') + '">' + (help ? '<small>' + help + '</small>' : '') + '</div>'; }
  /* 2026-12-12: 'blog.naver.com/…' 처럼 https:// 없이 넣은 주소는 앞에 붙여 저장 (없으면 사이트 안 주소로 읽혀 열리지 않음) */
  function fixUrl(u) {
    u = String(u || '').trim();
    if (u && !/^(https?:)?\/\//i.test(u) && !/^(review|facility)[\w-]*\.html/i.test(u) && /^[\w-]+(\.[\w-]+)+(\/|$|\?)/.test(u)) u = 'https://' + u;
    return u;
  }
  function fArea(label, obj, k, help, kind, h) {
    var v = kind === 'lines' ? (obj[k] || []).join('\n') : kind === 'pairs' ? pairsToLines(obj[k]) : (obj[k] || '');
    return '<div class="f"><label>' + label + '</label><textarea data-k="' + k + '"' + (kind ? ' data-kind="' + kind + '"' : '') + (h ? ' style="min-height:' + h + 'px"' : '') + '>' + esc(v) + '</textarea>' + (help ? '<small>' + help + '</small>' : '') + '</div>';
  }

  /* ---------- 탭: 장지 안내 ---------- */
  function renderTypes() {
    var k = state.typeTab, t = state.content.types[k];
    t.faqs = t.faqs || [];
    if (!t.image) t.image = '';
    var imgArr = t.image ? [t.image] : [];
    view.innerHTML = '<h2>장지 안내</h2><p class="help">유형별 페이지의 설명, 가격, 자주 묻는 질문을 고칩니다. 고친 뒤 아래 "저장하기"를 눌러야 반영됩니다.</p>' +
      '<div class="bar"><div class="chips" id="type-chips">' + TYPE_KEYS.map(function (x) { return '<button class="chip' + (x === k ? ' on' : '') + '" data-t="' + x + '">' + typeName(x) + '</button>'; }).join('') + '</div><a class="btn sm" href="' + D.types[k].path + '" target="_blank">페이지 보기</a></div>' +
      '<div class="card"><h3>' + typeName(k) + ' 기본 안내</h3>' +
        '<div class="f"><label>대표 사진</label><div id="type-img"></div><small>첫 화면 유형 카드와 페이지 상단 배경에 쓰입니다. 없으면 기본 그림이 나옵니다.</small></div>' +
        fText('한 줄 소개', t, 'short') + fText('설명 제목 (설명 위 작은 꼬리표)', t, 'introLabel', { sumok: '수목장이란?', napgol: '봉안당이란?', maejang: '공원묘지란?', ijang: '파묘·이장이란?' }[k], '비워 두면 기본 글자 "' + ({ sumok: '수목장이란?', napgol: '봉안당이란?', maejang: '공원묘지란?', ijang: '파묘·이장이란?' }[k]) + '" 그대로 나옵니다.') + fArea('설명', t, 'desc', '', '', 120) + fText('가격 꼬리표', t, 'priceTag', '1인 기준 / 가족 단위', '첫 화면 가격 카드 위의 검은 꼬리표') +
        '<div class="row2">' + fText(k === 'ijang' ? '비용 안내 (크게 표시)' : '평균 가격 (크게 표시)', t, 'price', '예: 300~800만원') + fText('가격 설명', t, 'priceNote', '예: 위치·1인/가족에 따라 달라집니다') + '</div></div>' +
      (k === 'ijang' ?
        '<div class="card"><h3>이장·파묘 내용</h3>' + fArea('이런 경우 상담받으세요', t, 'reasons', '한 줄에 하나씩', 'lines') + fArea('진행 절차', t, 'steps', '한 줄에 하나씩, "제목 | 설명" 형식', 'pairs', 150) + '</div>' :
        '<div class="card"><h3>특징</h3>' + fArea('좋은 점', t, 'pros', '한 줄에 하나씩', 'lines') + fArea('미리 알아두실 점', t, 'cons', '한 줄에 하나씩', 'lines') + fArea('이런 분께 추천', t, 'recommend', '한 줄에 하나씩', 'lines') + '</div>') +
      '<div class="card"><h3>자주 묻는 질문</h3><div class="pairs" id="faqs"></div><button class="btn sm" id="faq-add">＋ 질문 추가</button></div>';
    $('type-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.typeTab = b.dataset.t; renderTypes(); } };
    bindFields(view, t);
    photoEditor($('type-img'), imgArr, function () { t.image = imgArr[0] || ''; setDirty(true); }, true);
    function drawFaqs() {
      var host = $('faqs');
      host.innerHTML = t.faqs.map(function (f, i) { return '<div class="pair"><input data-i="' + i + '" data-f="q" value="' + esc(f.q) + '" placeholder="질문"><textarea data-i="' + i + '" data-f="a" placeholder="답변">' + esc(f.a) + '</textarea><button class="btn sm del x" data-rm="' + i + '">삭제</button></div>'; }).join('') || '<p class="help">질문이 없습니다.</p>';
      host.querySelectorAll('[data-f]').forEach(function (el) { el.oninput = function () { t.faqs[+el.dataset.i][el.dataset.f] = el.value; setDirty(true); }; });
      host.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { t.faqs.splice(+b.dataset.rm, 1); setDirty(true); drawFaqs(); }; });
    }
    drawFaqs();
    $('faq-add').onclick = function () { t.faqs.push({ q: '', a: '' }); setDirty(true); drawFaqs(); };
  }

  /* ---------- 탭: 기본 정보 ---------- */
  function renderSite() {
    var c = state.content, s = c.site;
    var hero = s.heroImage ? [s.heroImage] : [], logo = s.logo ? [s.logo] : [];
    view.innerHTML = '<h2>기본 정보</h2><p class="help">상호, 전화번호, 첫 화면 문구 등 사이트 전체에 쓰이는 정보입니다. 고친 뒤 아래 "저장하기"를 눌러야 반영됩니다.</p>' +
      '<div class="card"><h3>연락처</h3><div class="row2">' + fText('상호 (사이트 이름)', s, 'name') + fText('대표 상담 전화', s, 'phone', '070-0000-0000', '모든 전화 버튼이 이 번호로 연결됩니다.') + '</div>' +
        '<div class="row2">' + fText('한 줄 소개 (로고 옆)', s, 'slogan', '장지 안심 동행 서비스') + fText('상담 시간', s, 'hours', '연중무휴 상담') + '</div>' +
        '<div class="row2">' + fText('카카오톡 채널 주소', s, 'kakao', 'https://pf.kakao.com/...', '비워 두면 카톡 버튼이 숨겨집니다.') + fText('블로그 주소', s, 'blogUrl', 'https://blog.naver.com/...') + '</div>' +
        fText('장례지원금 신청서 주소', s, 'supportFormUrl', 'https://naver.me/...', '첫 화면 "장례지원금" 띠의 버튼이 이 주소로 연결됩니다. 비우면 띠가 숨겨집니다.') +
        fText('카카오 JavaScript 키', s, 'kakaoJsKey', '', '카카오 디벨로퍼스 앱의 JavaScript 키입니다. 넣으면 시설 페이지 "가족에게 공유하기"가 카카오톡 친구 선택 창으로 바로 열립니다. 비우면 휴대폰 기본 공유 창이 나옵니다.') +
        fText('네이버 지도 키 (NCP Maps Client ID)', s, 'naverMapKey', '', '네이버 클라우드 플랫폼 Maps 에서 발급한 Client ID 입니다. 넣으면 시설 페이지 지도가 네이버 지도로 나오고, 비우면 OpenStreetMap 지도로 나옵니다.') +
        fText('문의 알림 받을 이메일', s, 'notifyEmail', 'example@naver.com', '홈페이지 문의가 들어오면 이 주소로 알림 메일을 보냅니다 (카페24 서버에서 동작).') + '</div>' +
      '<div class="card"><h3>로고</h3><div id="logo-host"></div><p class="help" style="margin-top:8px">정사각형 또는 육각형 마크(PNG, 배경 투명) 권장. 상호 글자 옆에 작게 나옵니다.</p></div>' +
      '<div class="card"><h3>첫 화면</h3><div class="f"><label>카드 뉴스 첫 장 사진</label><div id="hero-host"></div><small>세로가 긴 사진 권장. 2장째부터는 수목장·봉안당·공원묘지 대표 사진이 자동으로 쓰입니다.</small></div>' +
        fArea('카드 뉴스 (슬라이드)', s, 'cards', '한 줄에 한 장씩, "제목 | 설명" 형식. 최대 6장. 버튼·연결 페이지·사진은 기본 카드 순서(소개 → 수목장 → 봉안당 → 공원묘지 → 동행 답사 → 이장)를 따릅니다.', 'pairs', 150) +
        fArea('서비스 이용 안내 (4단계)', s, 'steps', '한 줄에 하나씩, "제목 | 설명" 형식', 'pairs', 120) +
        fArea('배웅의 약속', s, 'why', '한 줄에 하나씩, "제목 | 설명" 형식', 'pairs', 110) +
        fArea('맨 아래 상담 문구', s, 'finalTitle', '', '', 60) + '</div>' +
      '<div class="card"><h3>배웅 주요 현황</h3><p class="help">첫 화면 "배웅 주요 현황"의 사진·문구·숫자입니다. 숫자는 화면에 보일 때 0부터 올라갑니다. 항목 이름을 비우면 그 칸은 숨겨집니다.</p><div id="stats"></div></div>' +
      '<div class="card"><h3>첫 화면 자주 묻는 질문</h3><div class="pairs" id="gfaqs"></div><button class="btn sm" id="gfaq-add">＋ 질문 추가</button></div>' +
      '<div class="card"><h3>장례정보 · 직접 추가한 글</h3><p class="help">첫 화면 "배웅이 알려드리는 장지정보"에는 여기 등록한 글만 이 순서대로 나옵니다. 글마다 제목·블로그 주소·날짜를 넣고 썸네일 사진을 첨부하세요(가로 4:3 권장). 글이 하나도 없으면 첫 화면에서 장례정보 칸이 숨겨집니다.</p><div class="pairs" id="arts"></div><button class="btn sm" id="art-add">＋ 글 추가</button></div>' +
      '<div class="card"><h3>상담 지역</h3>' + fArea('지역 목록', s, 'regions', '한 줄에 하나씩. 상담 신청서의 지역 선택지에 쓰입니다.', 'lines', 120) + '</div>' +
      '<div class="card"><h3>사업자 정보 (맨 아래 표시)</h3><div class="row2">' + fText('사업자명', s, 'bizName') + fText('업종 소개', s, 'bizDesc') + '</div><div class="row2">' + fText('대표자', s, 'ceo') + fText('사업자등록번호', s, 'bizNo') + '</div><div class="row2">' + fText('통신판매업 신고번호', s, 'mailOrderNo', '예: 2026-고양덕양구-0000') + fText('주소', s, 'address') + '</div><div class="row2">' + fText('이메일', s, 'email') + '</div></div>';
    bindFields(view, s, { name: function (v) { $('top-name').textContent = v + ' 관리자'; } });
    photoEditor($('hero-host'), hero, function () { s.heroImage = hero[0] || ''; setDirty(true); }, true);
    photoEditor($('logo-host'), logo, function () { s.logo = logo[0] || ''; setDirty(true); }, 'logo');
    s.stats = clone(Array.isArray(s.stats) && s.stats.length ? s.stats : (D.site.stats || []));
    (function drawStats() {
      var host = $('stats');
      host.innerHTML = s.stats.map(function (x, i) {
        return '<div class="stat-ed"><div class="st-ph" data-ph="' + i + '"></div><div class="st-f">' +
          '<div class="f"><label>항목 이름</label><input data-i="' + i + '" data-f="label" value="' + esc(x.label || '') + '" placeholder="예: 누적 상담 신청"></div>' +
          '<div class="row3"><div class="f"><label>숫자</label><input data-i="' + i + '" data-f="n" inputmode="numeric" value="' + esc(x.n == null ? '' : x.n) + '" placeholder="1870"></div>' +
          '<div class="f"><label>숫자 뒤 기호</label><input data-i="' + i + '" data-f="suffix" value="' + esc(x.suffix || '') + '" placeholder="예: +"></div>' +
          '<div class="f"><label>단위</label><input data-i="' + i + '" data-f="unit" value="' + esc(x.unit || '') + '" placeholder="건 / 곳 / %"></div></div></div></div>';
      }).join('');
      host.querySelectorAll('[data-f]').forEach(function (el) { el.oninput = function () { var x = s.stats[+el.dataset.i]; x[el.dataset.f] = el.dataset.f === 'n' ? el.value.replace(/[^0-9]/g, '') : el.value; setDirty(true); }; });
      host.querySelectorAll('[data-ph]').forEach(function (h) {
        var x = s.stats[+h.dataset.ph], arr = x.img ? [x.img] : [];
        photoEditor(h, arr, function () { x.img = arr[0] || ''; setDirty(true); }, true);
      });
    })();
    function drawFaqs() {
      var host = $('gfaqs');
      host.innerHTML = c.faqs.map(function (f, i) { return '<div class="pair"><input data-i="' + i + '" data-f="q" value="' + esc(f.q) + '" placeholder="질문"><textarea data-i="' + i + '" data-f="a" placeholder="답변">' + esc(f.a) + '</textarea><button class="btn sm del x" data-rm="' + i + '">삭제</button></div>'; }).join('') || '<p class="help">질문이 없습니다.</p>';
      host.querySelectorAll('[data-f]').forEach(function (el) { el.oninput = function () { c.faqs[+el.dataset.i][el.dataset.f] = el.value; setDirty(true); }; });
      host.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { c.faqs.splice(+b.dataset.rm, 1); setDirty(true); drawFaqs(); }; });
    }
    function drawArts() {
      var host = $('arts');
      host.innerHTML = c.articles.map(function (a, i) { return '<div class="pair"><div class="art-th" data-th="' + i + '"></div><input data-i="' + i + '" data-f="title" value="' + esc(a.title) + '" placeholder="글 제목"><input data-i="' + i + '" data-f="url" value="' + esc(a.url) + '" placeholder="https://blog.naver.com/..."><input data-i="' + i + '" data-f="date" type="date" value="' + esc(a.date || '') + '"><button class="btn sm del x" data-rm="' + i + '">삭제</button></div>'; }).join('') || '<p class="help">등록된 글이 없습니다.</p>';
      host.querySelectorAll('[data-f]').forEach(function (el) { el.oninput = function () { c.articles[+el.dataset.i][el.dataset.f] = el.value; setDirty(true); }; });
      host.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { c.articles.splice(+b.dataset.rm, 1); setDirty(true); drawArts(); }; });
      host.querySelectorAll('[data-th]').forEach(function (h) {
        var a = c.articles[+h.dataset.th], arr = a.image ? [a.image] : [];
        photoEditor(h, arr, function () { a.image = arr[0] || ''; setDirty(true); }, true);
      });
    }
    drawFaqs(); drawArts();
    $('gfaq-add').onclick = function () { c.faqs.push({ q: '', a: '' }); setDirty(true); drawFaqs(); };
    $('art-add').onclick = function () { c.articles.unshift({ title: '', url: '', image: '', date: '' }); setDirty(true); drawArts(); };
  }

  /* ---------- 탭: 설정 ---------- */
  function renderSettings() {
    var c = state.content;
    var samples = c.facilities.filter(function (f) { return f.sample; }).length + c.reviews.filter(function (r) { return r.sample; }).length;
    view.innerHTML = '<h2>설정</h2>' +
      '<div class="card"><h3>예시 자료 정리</h3><p class="help">처음 만들 때 넣어 둔 예시 시설·후기가 ' + samples + '개 남아 있습니다. 실제 자료를 올린 뒤 한꺼번에 지울 수 있습니다.</p><button class="btn del" id="rm-samples"' + (samples ? '' : ' disabled') + '>예시 자료 모두 지우기</button></div>' +
      '<div class="card"><h3>관리자 비밀번호 변경</h3><div class="f"><label>현재 비밀번호</label><input type="password" id="pw-cur" autocomplete="current-password"></div>' +
      '<div class="f"><label>새 비밀번호 (8자 이상)</label><input type="password" id="pw-new" autocomplete="new-password"></div><button class="btn pri" id="pw-btn">비밀번호 바꾸기</button></div>' +
      '<div class="card"><h3>도움말</h3><p class="help" style="margin:0">· 사진은 휴대폰에서 바로 올릴 수 있습니다. 아이폰 HEIC 사진이 안 올라가면 설정 › 카메라 › 포맷 › "높은 호환성"으로 바꿔 주세요.<br>· 저장하면 홈페이지에 바로 반영됩니다. 안 보이면 새로 고침해 주세요.<br>· 비밀번호를 잊으면 제작사에 요청해 서버의 admin/auth.php 파일을 지우면 다시 설정할 수 있습니다.</p></div>';
    armButton($('rm-samples'), function () {
      var pf = clone(c.facilities), pr = clone(c.reviews);
      c.facilities = c.facilities.filter(function (f) { return !f.sample; });
      c.reviews = c.reviews.filter(function (r) { return !r.sample; });
      save().then(function (ok) { if (!ok) { c.facilities = pf; c.reviews = pr; } renderSettings(); });
    });
    $('pw-btn').onclick = function () {
      api('password', { current: $('pw-cur').value, password: $('pw-new').value }).then(function (r) {
        if (!r.ok) throw new Error(r.message || r.error); toast('비밀번호를 바꿨습니다.'); $('pw-cur').value = $('pw-new').value = '';
      }).catch(function (e) { toast(e.message, true); });
    };
  }

  /* ---------- 탭: 시설 리뷰 (고객 작성 → 승인 후 게시) ---------- */
  var RV_STATUS = ['대기', '게시', '숨김'];
  function facName(id) { var f = (state.content.facilities || []).filter(function (x) { return x.id === id; })[0]; return f ? f.name : id; }
  function renderFacReviews() {
    view.innerHTML = '<h2>시설 리뷰</h2><p class="help">고객이 시설 상세 페이지에서 남긴 리뷰입니다. <b>게시</b>로 바꾼 리뷰만 홈페이지에 보입니다.</p><div class="list"><div class="empty">불러오는 중…</div></div>';
    api('review_admin').then(function (r) {
      if (!r.ok) { if (r.error === 'auth') return showLogin(); throw new Error(r.message || r.error); }
      state.frev = r.reviews || [];
      var b = $('rev-new'); var n = state.frev.filter(function (x) { return x.status === '대기'; }).length; b.textContent = n; b.classList.toggle('hidden', !n);
      drawFacReviews();
    }).catch(function (e) { view.querySelector('.list').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function drawFacReviews() {
    var f = state.frevFilter || '';
    var list = state.frev.filter(function (x) { return !f || x.status === f; });
    view.innerHTML = '<h2>시설 리뷰</h2><p class="help">고객이 시설 상세 페이지에서 남긴 리뷰입니다. <b>게시</b>로 바꾼 리뷰만 홈페이지에 보입니다.</p>' +
      '<div class="bar"><div class="chips" id="frv-chips"><button class="chip' + (!f ? ' on' : '') + '" data-s="">전체 ' + state.frev.length + '</button>' +
      RV_STATUS.map(function (st) { var n = state.frev.filter(function (x) { return x.status === st; }).length; return '<button class="chip' + (f === st ? ' on' : '') + '" data-s="' + st + '">' + st + ' ' + n + '</button>'; }).join('') + '</div></div>' +
      '<div class="list">' + (list.length ? list.map(function (x) {
        var d = new Date(x.createdAt);
        return '<div class="inq' + (x.status === '대기' ? ' new' : '') + '" data-id="' + esc(x.id) + '"><div class="hd"><b>' + esc(facName(x.facility)) + '</b><span>' + esc(x.name) + '</span><time>' + (isNaN(d) ? '' : d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</time></div>' +
          '<div class="meta">' + (x.keywords || []).map(function (k) { return '“' + esc(k) + '”'; }).join(' ') + '</div>' +
          '<div class="memo">' + esc(x.text) + '</div>' +
          ((x.photos || []).length ? '<div style="display:flex;gap:6px;margin:6px 0">' + x.photos.map(function (ph) { return '<a href="' + esc(ph) + '" target="_blank"><img src="' + esc(ph) + '" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px"></a>'; }).join('') + '</div>' : '') +
          '<div class="ctl"><select data-status>' + RV_STATUS.map(function (st) { return '<option' + (st === x.status ? ' selected' : '') + '>' + st + '</option>'; }).join('') + '</select><button class="btn sm del" data-del>삭제</button></div></div>';
      }).join('') : '<div class="empty">' + (f ? '이 상태의 리뷰가 없습니다.' : '아직 들어온 리뷰가 없습니다.') + '</div>') + '</div>';
    $('frv-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.frevFilter = b.dataset.s; drawFacReviews(); } };
    view.querySelectorAll('.inq').forEach(function (box) {
      var id = box.dataset.id;
      box.querySelector('[data-status]').onchange = function () {
        var st = this.value;
        api('review_update', { id: id, status: st }).then(function (r) { if (!r.ok) throw new Error(r.message || r.error); toast(st === '게시' ? '홈페이지에 게시했습니다.' : '상태를 바꿨습니다.'); renderFacReviews(); }).catch(function (e) { toast(e.message, true); });
      };
      armButton(box.querySelector('[data-del]'), function () {
        api('review_update', { id: id, delete: true }).then(function (r) { if (!r.ok) throw new Error(r.message || r.error); toast('삭제했습니다.'); renderFacReviews(); }).catch(function (e) { toast(e.message, true); });
      });
    });
  }

  /* ---------- 화면 전환 ---------- */
  /* ---------- 탭: 방문 통계 (2026-12-07, admin/stats.php) ---------- */
  var ST_RANGE = [['today', '오늘', 1], ['yday', '어제', 2], ['7', '최근 7일', 7], ['30', '최근 30일', 30], ['90', '최근 90일', 90]];
  var EV_NAME = { call: '전화', kakao: '카톡', blog: '블로그' };
  function num(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function renderStats() {
    var cur = state.statRange || '7';
    view.innerHTML = '<h2>방문 통계</h2><p class="help">홈페이지 방문자를 하루 단위로 셉니다. 방문자는 같은 휴대폰·PC를 하루 한 번만 셉니다. 이 관리자 페이지에 로그인한 기기는 세지 않습니다. (2026년 12월 7일부터 집계)</p>' +
      '<div class="bar"><div class="chips" id="st-chips">' + ST_RANGE.map(function (r) { return '<button class="chip' + (r[0] === cur ? ' on' : '') + '" data-r="' + r[0] + '">' + r[1] + '</button>'; }).join('') +
      '</div><span style="flex:1"></span><button class="btn sm" id="st-reload">새로 고침</button></div><div id="st-body"><div class="empty">불러오는 중…</div></div>';
    $('st-chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { state.statRange = b.dataset.r; renderStats(); } };
    $('st-reload').onclick = renderStats;
    var rg = ST_RANGE.filter(function (r) { return r[0] === cur; })[0];
    fetch('admin/stats.php?action=summary&days=' + (rg[2] * 2), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok) { if (r.error === 'auth') return showLogin(); throw new Error(r.error || '통계를 불러오지 못했습니다.'); }
      if (state.tab === 'stats') drawStats(r, rg);
    }).catch(function (e) { var b = $('st-body'); if (b) b.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function drawStats(r, rg) {
    var dayKey = function (off) { var d = new Date(r.today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - off); return d.toISOString().slice(0, 10); };
    var span = rg[0] === 'today' ? [0] : rg[0] === 'yday' ? [1] : Array.from({ length: rg[2] }, function (_, i) { return rg[2] - 1 - i; });
    var prevSpan = span.map(function (o) { return o + (rg[0] === 'yday' ? 1 : span.length); });
    function sum(offs) {
      var t = { pv: 0, uv: 0, nv: 0, mob: 0, call: 0, kakao: 0, blog: 0, inq: 0, h: new Array(24).fill(0), pg: {}, src: {}, kw: {} };
      offs.forEach(function (o) {
        var k = dayKey(o), d = r.days[k] || {};
        ['pv', 'uv', 'nv', 'mob'].forEach(function (f) { t[f] += d[f] || 0; });
        Object.keys(d.ev || {}).forEach(function (f) { t[f] = (t[f] || 0) + d.ev[f]; });
        t.inq += r.inquiries[k] || 0;
        (d.h || []).forEach(function (v, i) { t.h[i] += v; });
        ['pg', 'src', 'kw'].forEach(function (f) { Object.keys(d[f] || {}).forEach(function (x) { t[f][x] = (t[f][x] || 0) + d[f][x]; }); });
      });
      return t;
    }
    var T = sum(span), P = sum(prevSpan);
    function delta(a, b) {
      if (!b) return a ? '<small class="dl">이전 기간 기록 없음</small>' : '';
      var p = Math.round((a - b) / b * 100);
      return '<small class="dl ' + (p > 0 ? 'up' : p < 0 ? 'dn' : '') + '">' + (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(p) + '% <span>이전 기간 대비</span></small>';
    }
    function tile(label, v, pv, sub) { return '<div class="kpi"><span>' + label + '</span><b>' + num(v) + '</b>' + (sub || delta(v, pv)) + '</div>'; }
    var contacts = T.call + T.kakao + T.inq, pContacts = P.call + P.kakao + P.inq;
    var html = '<div class="kpis">' +
      tile('방문자', T.uv, P.uv) + tile('페이지 조회', T.pv, P.pv) +
      tile('상담 연결', contacts, pContacts) +
      tile('전화 버튼', T.call, P.call) + tile('카톡 버튼', T.kakao, P.kakao) + tile('상담 신청서', T.inq, P.inq) +
      '</div><p class="help" style="margin-top:-4px">상담 연결 = 전화 버튼 + 카톡 버튼 + 상담 신청서. 방문자 ' + num(T.uv) + '명 중 처음 온 사람 ' + (T.uv ? Math.round(T.nv / T.uv * 100) : 0) + '%, 휴대폰 ' + (T.uv ? Math.round(T.mob / T.uv * 100) : 0) + '%.</p>';
    /* 추이 막대: 하루짜리는 시간대별, 여러 날은 날짜별 방문자 */
    var bars = span.length === 1 ? T.h.map(function (v, i) { return { l: i + '시', s: i % 3 === 0 ? String(i) : '', v: v, tip: i + '시 페이지 조회 ' + num(v) }; }) :
      span.map(function (o) { var k = dayKey(o), d = r.days[k] || {}, dt = new Date(k + 'T00:00:00Z'); var md = (dt.getUTCMonth() + 1) + '/' + dt.getUTCDate();
        var step = span.length > 31 ? 7 : span.length > 10 ? 3 : 1;
        return { l: md, s: (span.length - 1 - o) % step === 0 || o === 0 ? md : '', v: d.uv || 0, tip: md + ' 방문자 ' + num(d.uv) + ' · 조회 ' + num(d.pv) + ((d.ev || {}).call ? ' · 전화 ' + d.ev.call : '') + (r.inquiries[k] ? ' · 신청 ' + r.inquiries[k] : '') }; });
    var max = Math.max.apply(null, bars.map(function (b) { return b.v; }).concat([1]));
    var nice = Math.pow(10, Math.floor(Math.log10(max))); nice = Math.ceil(max / nice) * nice;
    html += '<div class="card"><h3>' + (span.length === 1 ? '시간대별 페이지 조회' : '날짜별 방문자') + '</h3><div class="chart"><div class="yax"><span>' + num(nice) + '</span><span>' + num(nice / 2) + '</span><span>0</span></div><div class="plot">' +
      bars.map(function (b) { return '<div class="col" data-tip="' + esc(b.tip) + '"><i style="height:' + (b.v / nice * 100) + '%"></i><em>' + esc(b.s) + '</em></div>'; }).join('') +
      '</div></div><div class="tipline" id="st-tip">막대에 마우스를 올리거나 누르면 숫자가 보입니다.</div></div>';
    function rank(title, map, opt) {
      opt = opt || {};
      var rows = Object.keys(map).map(function (k) { return [k, map[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, opt.limit || 10);
      var tot = Object.keys(map).reduce(function (s, k) { return s + map[k]; }, 0) || 1, top = rows.length ? rows[0][1] : 1;
      return '<div class="card"><h3>' + title + '</h3>' + (rows.length ? '<div class="rank">' + rows.map(function (x) {
        var label = opt.label ? opt.label(x[0]) : esc(x[0]);
        return '<div class="rk"><div class="nm">' + label + '</div><div class="bt"><i style="width:' + (x[1] / top * 100) + '%"></i></div><b>' + num(x[1]) + '</b><small>' + Math.round(x[1] / tot * 100) + '%</small></div>';
      }).join('') + '</div>' : '<div class="empty" style="padding:16px">' + (opt.empty || '아직 기록이 없습니다.') + '</div>') + '</div>';
    }
    var ways = {}; [['전화 버튼', T.call], ['카톡 버튼', T.kakao], ['상담 신청서', T.inq], ['블로그로 이동', T.blog]].forEach(function (x) { if (x[1]) ways[x[0]] = x[1]; });
    var pageLabel = function (p) {
      var t = (r.titles[p] || '').replace(/\s*[|·-]\s*배웅.*$/, '').trim();
      return '<a href="' + esc(p.replace(/^\//, '')) + '" target="_blank" rel="noopener">' + esc(t || p) + '</a>' + (t ? ' <small>' + esc(p) + '</small>' : '');
    };
    html += '<div class="st2">' + rank('많이 본 페이지', T.pg, { label: pageLabel }) + rank('어디서 왔나 (유입 경로)', T.src) + '</div>' +
      '<div class="st2">' + rank('네이버·다음 검색어', T.kw, { empty: '검색어가 넘어온 방문이 아직 없습니다. (구글은 검색어를 알려 주지 않습니다)' }) +
      rank('버튼 클릭', ways, { empty: '아직 전화·카톡·신청 기록이 없습니다.' }) + '</div>';
    $('st-body').innerHTML = html;
    var tip = $('st-tip');
    $('st-body').querySelector('.plot').addEventListener('pointerover', function (e) { var c = e.target.closest('.col'); if (c) tip.textContent = c.dataset.tip; });
    $('st-body').querySelector('.plot').addEventListener('click', function (e) { var c = e.target.closest('.col'); if (c) tip.textContent = c.dataset.tip; });
  }

  var RENDER = { inbox: renderInbox, stats: renderStats, facilities: renderFacilities, facreviews: renderFacReviews, reviews: renderReviews, notices: renderNotices, crem: renderCrem, types: renderTypes, site: renderSite, settings: renderSettings };
  function go(tab) {
    state.tab = tab;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    $('savebar').classList.toggle('hidden', !(tab === 'types' || tab === 'site'));
    RENDER[tab]();
    try { sessionStorage.setItem('jangji_admin_tab', tab); } catch (e) {}
    window.scrollTo(0, 0);
  }
  $('tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.tab); };
  $('save').onclick = save;
  $('preview').onclick = function () {
    try { localStorage.setItem('jangji_preview', JSON.stringify(payload())); } catch (e) { toast('미리보기를 열 수 없습니다.', true); return; }
    window.open('./?preview=1', '_blank');
  };
  $('logout').onclick = function () { api('logout').then(function () { location.reload(); }); };

  function startApp() {
    try { localStorage.setItem('bw_notrack', '1'); } catch (e) {}   /* 관리자 기기는 방문 통계에서 제외 */
    $('login').classList.add('hidden'); $('app').classList.remove('hidden');
    api('load').then(function (r) {
      state.content = merge(r.ok ? r.content : window.SITE_CONTENT);
      $('top-name').textContent = state.content.site.name + ' 관리자';
      setDirty(false);
      var t = 'inbox'; try { t = location.hash.slice(1) || sessionStorage.getItem('jangji_admin_tab') || 'inbox'; } catch (e) {}   /* admin.html#stats 로 바로 열기 */
      go(RENDER[t] ? t : 'inbox');
      loadInbox();
      setInterval(function () { loadInbox(true); }, 30000);
    });
  }

  /* ---------- 로그인 ---------- */
  function showLogin(st) {
    $('app').classList.add('hidden'); $('login').classList.remove('hidden');
    var setup = st && !st.hasPassword;
    $('lg-title').textContent = setup ? '관리자 비밀번호 만들기' : '관리자 로그인';
    $('lg-help').textContent = setup ? '처음 한 번만 설정합니다. 8자 이상으로 정해 주세요.' : '비밀번호를 입력하세요.';
    $('lg-pw2-wrap').classList.toggle('hidden', !setup);
    $('lg-btn').textContent = setup ? '설정하고 시작하기' : '로그인';
    function submit() {
      var pw = $('lg-pw').value, err = $('lg-err'); err.textContent = '';
      if (setup && pw !== $('lg-pw2').value) { err.textContent = '두 비밀번호가 다릅니다.'; return; }
      api(setup ? 'setup' : 'login', { password: pw }).then(function (r) {
        if (!r.ok) { err.textContent = r.message || (r.error === 'short' ? '8자 이상이어야 합니다.' : '로그인하지 못했습니다.'); return; }
        startApp();
      }).catch(function (e) { err.textContent = e.message; });
    }
    $('lg-btn').onclick = submit;
    $('lg-pw').onkeydown = $('lg-pw2').onkeydown = function (e) { if (e.key === 'Enter') submit(); };
    $('lg-pw').focus();
  }

  api('status').then(function (st) {
    if (st.loggedIn) startApp(); else showLogin(st);
  }).catch(function (e) {
    $('login').classList.remove('hidden');
    $('lg-title').textContent = '서버에 연결할 수 없습니다';
    $('lg-help').innerHTML = esc(e.message) + '<br>관리자 기능은 PHP가 되는 카페24 서버나, 로컬 개발 서버(node dev/server.js)에서 동작합니다.';
    $('lg-btn').classList.add('hidden'); $('lg-pw').parentNode.classList.add('hidden');
  });

  /* 2026-11-26 글 꾸미기 버튼: 글자를 드래그로 고른 뒤 누르면 **굵게** · __밑줄__ · ==진하게== 표시로 감쌈 (홈페이지에서는 표시 없이 꾸며져 보임) */
  (function () {
    var MARK = { b: '**', u: '__', d: '==', s: '^^' };
    function bar(ta) {
      if (ta.dataset.rt || ta.name === 'priceItems' || ta.dataset.noRich || ta.dataset.kind === 'lines' || ta.dataset.kind === 'pairs') return;   /* 목록·"제목 | 설명" 칸은 꾸미기 제외 */
      ta.dataset.rt = '1';
      var d = document.createElement('div');
      d.className = 'rt-bar';
      d.innerHTML = '<button type="button" data-m="b" title="굵게"><b>B</b> 굵게</button><button type="button" data-m="u" title="형광펜 밑줄"><span class="hlu">가</span> 형광펜 밑줄</button>' +
        '<button type="button" data-m="d" title="진한 글씨"><span class="dk">가</span> 진하게</button><button type="button" data-m="s" title="작은 글씨 (안내 문구 등)"><small>가</small> 작은 글씨</button><button type="button" data-m="x" title="고른 부분의 꾸미기 지우기">지우기</button>' +
        '<span class="rt-tip">글자를 드래그로 고른 뒤 누르세요</span>';
      ta.parentNode.insertBefore(d, ta);
      d.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
      d.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var st = ta.selectionStart, en = ta.selectionEnd, v = ta.value, sel = v.slice(st, en), out;
        if (b.dataset.m === 'x') { out = sel.replace(/\*\*|__|==|\^\^/g, ''); }
        else {
          if (st === en) { toast('꾸밀 글자를 먼저 드래그로 골라 주세요.'); return; }
          var m = MARK[b.dataset.m], lead = sel.match(/^\s*/)[0], trail = sel.match(/\s*$/)[0], core = sel.slice(lead.length, sel.length - trail.length);
          out = (core.slice(0, m.length) === m && core.slice(-m.length) === m && core.length > m.length * 2) ? lead + core.slice(m.length, -m.length) + trail : lead + m + core + m + trail;
        }
        ta.focus();
        ta.setRangeText(out, st, en, 'select');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    function scan() { document.querySelectorAll('textarea').forEach(bar); }
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    scan();
  })();
})();
