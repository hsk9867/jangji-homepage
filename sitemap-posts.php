<?php
/* 2026-12-23 공지사항 글 주소 목록 (주소: sitemap-posts.xml → .htaccess 가 여기로 넘김)
   관리자에서 글을 올리면 바로 여기에 들어갑니다. robots.txt 에 적어 두어 검색 로봇이 찾아옵니다. */
declare(strict_types=1);

const SITE = 'https://baewoong.co.kr/';

$file = __DIR__ . '/data/content.json';
$c = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
$rows = [];
if (is_array($c) && isset($c['notices']) && is_array($c['notices'])) {
    foreach ($c['notices'] as $n) {
        if (!is_array($n) || ($n['format'] ?? '') !== 'html' || ($n['visible'] ?? true) === false) continue;
        $id = (string)($n['id'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{1,40}$/', $id) || trim((string)($n['title'] ?? '')) === '') continue;
        $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($n['date'] ?? '')) ? (string)$n['date'] : '';
        $rows[] = '  <url><loc>' . SITE . 'post-' . $id . '.html</loc>' . ($date !== '' ? '<lastmod>' . $date . '</lastmod>' : '') . '</url>';
    }
}
header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: no-cache');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n" . implode("\n", $rows) . ($rows ? "\n" : '') . '</urlset>' . "\n";
