<?php
/* 배웅 방문 통계 (2026-12-07)
   - 홈페이지 각 화면이 ?action=hit 로 방문·클릭을 알림 (로그인 불필요, 개인정보·IP 저장 안 함)
   - 관리자 '방문 통계' 탭이 ?action=summary 로 기간별 집계를 받음 (로그인 필요)
   - 저장: admin/store/stats/연-월.json (하루 단위 합계만), admin/store 는 .htaccess 로 외부 차단
   - api.php 와 분리해 둠: 이 파일에 문제가 생겨도 문의 접수·관리자 저장은 영향 없음 */
declare(strict_types=1);
date_default_timezone_set('Asia/Seoul');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$storeDir = __DIR__ . '/store';
$statDir  = $storeDir . '/stats';

function sOut(array $a): void { echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function sStr($v, int $max): string { return mb_substr(trim((string)preg_replace('/[\x00-\x1F\x7F]/u', '', (string)$v)), 0, $max); }
function sRead(string $f): array { if (!is_file($f)) return []; $d = json_decode((string)file_get_contents($f), true); return is_array($d) ? $d : []; }
function sInc(array &$map, string $key, int $cap): void {
    if ($key === '') return;
    if (isset($map[$key])) { $map[$key]++; return; }
    if (count($map) >= $cap) { $map['(기타)'] = ($map['(기타)'] ?? 0) + 1; return; }
    $map[$key] = 1;
}

/* 유입 경로 이름과 검색어 */
function source(string $ref, string $utm): array {
    if ($utm !== '') return ['광고·링크: ' . sStr($utm, 30), ''];
    if ($ref === '') return ['직접 방문 (주소 입력·즐겨찾기·앱)', ''];
    $u = parse_url($ref);
    $h = strtolower((string)($u['host'] ?? ''));
    if ($h === '') return ['직접 방문 (주소 입력·즐겨찾기·앱)', ''];
    parse_str((string)($u['query'] ?? ''), $q);
    $kw = '';
    foreach (['query', 'q', 'oquery'] as $k) if (!empty($q[$k]) && is_string($q[$k])) { $kw = sStr($q[$k], 40); break; }
    $is = function (string $d) use ($h): bool { return $h === $d || substr($h, -strlen($d) - 1) === '.' . $d; };
    if (strpos($h, 'search.naver.com') !== false) return ['네이버 검색', $kw];
    if ($is('blog.naver.com')) return ['네이버 블로그', ''];
    if (strpos($h, 'map.naver') !== false || strpos($h, 'place.naver') !== false || strpos($h, 'm.place') !== false) return ['네이버 지도·플레이스', ''];
    if ($is('cafe.naver.com')) return ['네이버 카페', ''];
    if ($is('naver.com')) return ['네이버 (기타)', $kw];
    if (preg_match('/(^|\.)google\./', $h)) return ['구글', $kw];
    if ($is('daum.net')) return ['다음', $kw];
    if ($is('kakao.com') || $is('kakaocdn.net') || $is('kakao.co.kr')) return ['카카오톡', ''];
    if ($is('instagram.com')) return ['인스타그램', ''];
    if ($is('facebook.com')) return ['페이스북', ''];
    if ($is('youtube.com') || $is('youtu.be')) return ['유튜브', ''];
    if ($is('chatgpt.com') || $is('openai.com')) return ['ChatGPT', ''];
    if ($is('perplexity.ai')) return ['퍼플렉시티', ''];
    if ($is('bing.com')) return ['빙', $kw];
    if ($is('zum.com')) return ['줌', $kw];
    return [preg_replace('/^(www|m)\./', '', $h), ''];
}

$action = (string)($_GET['action'] ?? '');

if ($action === 'hit') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') sOut(['ok' => false]);
    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|yeti|daumoa|preview|facebookexternalhit|lighthouse|python|curl|wget|java\/|httpclient/i', $ua)) sOut(['ok' => true, 'skip' => 1]);
    /* 다른 사이트에서 보낸 요청은 무시 */
    $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
    $orig = (string)($_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? ''));
    if ($orig !== '' && strtolower((string)parse_url($orig, PHP_URL_HOST)) !== $host) sOut(['ok' => false]);
    $raw = (string)file_get_contents('php://input', false, null, 0, 4096);
    $b = json_decode($raw, true);
    if (!is_array($b)) sOut(['ok' => false]);

    $path = sStr($b['p'] ?? '', 160);
    if ($path === '' || $path[0] !== '/' || preg_match('#^/admin#', $path)) sOut(['ok' => false]);
    $path = preg_replace('#/$#', '/index.html', $path);
    $day = date('Y-m-d');
    $file = $statDir . '/' . date('Y-m') . '.json';
    if (!is_dir($statDir) && !@mkdir($statDir, 0755, true)) sOut(['ok' => false]);
    $fp = fopen($file . '.lock', 'c');
    if (!$fp) sOut(['ok' => false]);
    flock($fp, LOCK_EX);
    $all = sRead($file);
    $d = $all['d'][$day] ?? [];
    $d += ['pv' => 0, 'uv' => 0, 'nv' => 0, 'mob' => 0, 'h' => array_fill(0, 24, 0), 'pg' => [], 'src' => [], 'kw' => [], 'ev' => [], 'evp' => []];
    if (($b['k'] ?? '') === 'ev') {
        $e = (string)($b['e'] ?? '');
        if (in_array($e, ['call', 'kakao', 'blog'], true)) { $d['ev'][$e] = ($d['ev'][$e] ?? 0) + 1; sInc($d['evp'], $e . ' ' . $path, 300); }
    } else {
        $d['pv']++;
        $d['h'][(int)date('G')]++;
        sInc($d['pg'], $path, 300);
        $t = sStr($b['t'] ?? '', 80);
        if ($t !== '') $all['t'][$path] = $t;
        if (!empty($b['u'])) {   /* 오늘 첫 방문 (브라우저 기준) */
            $d['uv']++;
            if (!empty($b['n'])) $d['nv']++;
            if (!empty($b['m'])) $d['mob']++;
            [$src, $kw] = source(sStr($b['r'] ?? '', 500), sStr($b['s'] ?? '', 40));
            sInc($d['src'], $src, 60);
            if ($kw !== '') sInc($d['kw'], $kw, 200);
        }
    }
    $all['d'][$day] = $d;
    $tmp = $file . '.tmp' . bin2hex(random_bytes(3));
    if (@file_put_contents($tmp, json_encode($all, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) !== false) @rename($tmp, $file); else @unlink($tmp);
    flock($fp, LOCK_UN); fclose($fp);
    sOut(['ok' => true]);
}

if ($action === 'summary') {
    session_name('JANGJIADMIN');
    session_start();
    if (empty($_SESSION['jangji_admin'])) sOut(['ok' => false, 'error' => 'auth']);
    session_write_close();
    $n = max(1, min(400, (int)($_GET['days'] ?? 30)));
    $from = date('Y-m-d', strtotime('-' . ($n - 1) . ' days'));
    $days = []; $titles = []; $months = [];
    for ($i = $n - 1; $i >= 0; $i--) $months[date('Y-m', strtotime('-' . $i . ' days'))] = true;
    foreach (array_keys($months) as $m) {
        $all = sRead($statDir . '/' . $m . '.json');
        foreach (($all['d'] ?? []) as $k => $v) if ($k >= $from) $days[$k] = $v;
        $titles += ($all['t'] ?? []);
    }
    /* 상담 신청 수는 실제 접수 파일에서 셈 */
    $inq = [];
    foreach (sRead($storeDir . '/inquiries.json') as $r) {
        $ts = strtotime((string)($r['receivedAt'] ?? ''));
        if (!$ts) continue;
        $k = date('Y-m-d', $ts);
        if ($k >= $from) $inq[$k] = ($inq[$k] ?? 0) + 1;
    }
    ksort($days);
    sOut(['ok' => true, 'today' => date('Y-m-d'), 'hour' => (int)date('G'), 'from' => $from, 'days' => (object)$days, 'inquiries' => (object)$inq, 'titles' => (object)$titles]);
}

sOut(['ok' => false, 'error' => 'unknown_action']);
