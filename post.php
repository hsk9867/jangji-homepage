<?php
/* 2026-12-23 공지사항 글 한 편을 보여 주는 페이지 (주소: post-<글 id>.html → .htaccess 가 여기로 넘김)
   - 관리자 '공지사항' 탭의 편집기로 쓴 글(format: html)만 대상입니다. 글은 data/content.json 에 있습니다.
   - notice.html 을 틀로 써서 제목·설명·대표 주소·본문만 그 글의 것으로 바꿔 내보냅니다.
     (화면은 js/pages.js 가 그리고, 검색 로봇은 여기서 넣은 본문을 읽습니다)
   - 본문 HTML 은 저장할 때 admin/api.php 의 cleanHtml() 이 이미 걸러 둔 것입니다. */
declare(strict_types=1);

const SITE = 'https://baewoong.co.kr/';
const BRAND = '배웅';

function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function notFound(): void {
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    echo '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>글을 찾을 수 없습니다 | ' . BRAND . '</title></head>'
       . '<body style="font-family:sans-serif;padding:32px 20px;line-height:1.7"><h1 style="font-size:20px">글을 찾을 수 없습니다</h1><p>주소가 바뀌었거나 내려간 글입니다.</p><p><a href="notice.html">공지사항 목록으로</a></p></body></html>';
    exit;
}
function plainText(string $html): string {
    $t = (string)preg_replace('#</(p|h2|h3|li|blockquote)>|<br>#i', ' ', $html);
    $t = html_entity_decode(strip_tags($t), ENT_QUOTES, 'UTF-8');
    return trim((string)preg_replace('/\s+/u', ' ', str_replace("\xC2\xA0", ' ', $t)));
}

$id = (string)($_GET['id'] ?? '');
if (!preg_match('/^[A-Za-z0-9_-]{1,40}$/', $id)) notFound();

$file = __DIR__ . '/data/content.json';
$c = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
$post = null;
if (is_array($c) && isset($c['notices']) && is_array($c['notices'])) {
    foreach ($c['notices'] as $n) {
        if (is_array($n) && ($n['id'] ?? '') === $id && ($n['visible'] ?? true) !== false && trim((string)($n['title'] ?? '')) !== '') { $post = $n; break; }
    }
}
if ($post === null) notFound();
if (($post['format'] ?? '') !== 'html') {   /* 예전 방식 공지는 목록 페이지에서 보여 줌 */
    header('Location: ' . SITE . 'notice.html?id=' . rawurlencode($id), true, 302);
    exit;
}

$tpl = @file_get_contents(__DIR__ . '/notice.html');
if ($tpl === false || $tpl === '') notFound();

$title = trim((string)$post['title']);
$body  = (string)($post['body'] ?? '');
$date  = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($post['date'] ?? '')) ? (string)$post['date'] : '';
$desc  = trim((string)($post['desc'] ?? ''));
if ($desc === '') $desc = mb_substr(plainText($body), 0, 150);
if ($desc === '') $desc = $title;
$url   = SITE . 'post-' . $id . '.html';
$image = preg_match('#<img src="((?:uploads|img)/[^"]+)"#', $body, $im) ? SITE . $im[1] : '';
$full  = $title . ' | ' . BRAND;

/* 틀에서 한 군데씩 바꿔 끼움 (바꿀 자리가 없으면 그대로 둠) */
$swap = function (string $pattern, string $to) use (&$tpl): void {
    $r = preg_replace_callback($pattern, function () use ($to) { return $to; }, $tpl, 1);
    if (is_string($r)) $tpl = $r;
};
$swap('#<title>.*?</title>#s', '<title>' . h($full) . '</title>');
$swap('#<meta name="description" content="[^"]*">#', '<meta name="description" content="' . h($desc) . '">');
$swap('#<meta property="og:type" content="[^"]*">#', '<meta property="og:type" content="article">');
$swap('#<meta property="og:title" content="[^"]*">#', '<meta property="og:title" content="' . h($full) . '">');
$swap('#<meta property="og:description" content="[^"]*">#', '<meta property="og:description" content="' . h($desc) . '">');
$swap('#<link rel="canonical" href="[^"]*">#', '<link rel="canonical" href="' . h($url) . '">');
$swap('#<meta property="og:url" content="[^"]*">#', '<meta property="og:url" content="' . h($url) . '">');
if ($image !== '') {
    $swap('#<meta property="og:image" content="[^"]*">#', '<meta property="og:image" content="' . h($image) . '">');
    $swap('#\s*<meta property="og:image:width" content="[^"]*">#', '');
    $swap('#\s*<meta property="og:image:height" content="[^"]*">#', '');
}

/* 구조화 데이터: 글에 실제로 있는 정보만 넣음 */
$ld = ['@context' => 'https://schema.org', '@type' => 'Article', 'headline' => $title, 'description' => $desc,
       'mainEntityOfPage' => $url, 'inLanguage' => 'ko',
       'author' => ['@type' => 'Organization', 'name' => BRAND, 'url' => SITE],
       'publisher' => ['@type' => 'Organization', 'name' => BRAND, 'url' => SITE]];
if ($date !== '') $ld['datePublished'] = $date;
if ($image !== '') $ld['image'] = $image;
$ldJson = json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
$head = '<script>window.NOTICE_ID=' . json_encode($id) . ';</script>' . "\n"
      . ($ldJson !== false ? '<script type="application/ld+json">' . $ldJson . '</script>' . "\n" : '');
$swap('#</head>#', $head . '</head>');

/* 검색 로봇이 읽는 본문 (화면이 그려지면 이 자리는 바뀜) */
$article = '<article><p><a href="notice.html">공지사항</a></p><h1>' . h($title) . '</h1>' . ($date !== '' ? '<p><time datetime="' . $date . '">' . str_replace('-', '.', $date) . '</time></p>' : '') . $body . '</article>';
$before = $tpl;
$swap('#(?<=</nav>)<h1>.*?(?=<p>상담 전화)#s', $article);
if ($tpl === $before) $swap('#<main id="app">#', '<main id="app"><div class="seo-fallback">' . $article . '</div>');

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
echo $tpl;
