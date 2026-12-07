/* 北杜ランチマップ Service Worker（scope: /hokuto-lunch-map/ に限定）
 *
 * - index.html（ナビゲーション）: ネットワーク優先、失敗・遅延したらキャッシュ
 * - assets/*, icons/*, manifest: キャッシュ優先（版番号付きで事前キャッシュ）
 * - Algolia（POST）・地図タイル・Google Fonts など他オリジン: SW では扱わない（キャッシュしない）
 *
 * ★ assets/ や icons/ の中身を変えたら、必ず VERSION を上げること。
 *   上げないと、キャッシュ優先の静的ファイルが古いまま残る。
 */
var VERSION = "v4";
var CACHE_PREFIX = "hokuto-lunch-map-";
var CACHE = CACHE_PREFIX + VERSION;
var NETWORK_TIMEOUT_MS = 4000; // 電波が弱いとき、HTML の取得を待ちすぎない

// このSWの置き場所（/hokuto-lunch-map/）を基準にした相対パス
var PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/map-bundle.js",
  "assets/map-helpers.js",
  "assets/app.js",
  "assets/webmcp.js",
  "assets/pwa.js",
  "assets/map.css",
  "assets/map-fallback.png",
  "icons/favicon.svg",
  "icons/favicon-32.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon-180.png"
];

self.addEventListener("install", function (event) {
  // skipWaiting はここでは呼ばない。ページの「更新」ボタンから SKIP_WAITING を受けたときだけ切り替える
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE.map(function (p) { return new Request(p, { cache: "reload" }); }));
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function networkFirst(request) {
  return new Promise(function (resolve) {
    var settled = false;
    function fromCache() {
      return caches.open(CACHE).then(function (c) {
        return c.match("index.html", { ignoreSearch: true });
      });
    }
    var timer = setTimeout(function () {
      fromCache().then(function (hit) { if (hit && !settled) { settled = true; resolve(hit); } });
    }, NETWORK_TIMEOUT_MS);
    fetch(request).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("index.html", copy); });
        if (!settled) { settled = true; resolve(res); }
        return;
      }
      // 503 などの HTTP エラーは、保存済みの HTML があればそちらでアプリを開く（なければエラー応答をそのまま返す）
      return fromCache().then(function (hit) {
        if (settled) return;
        settled = true;
        resolve(hit || res);
      });
    }).catch(function () {
      clearTimeout(timer);
      fromCache().then(function (hit) {
        if (settled) return;
        settled = true;
        resolve(hit || Response.error());
      });
    });
  });
}

function cacheFirst(request) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(request).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (res) {
        if (res && res.ok) cache.put(request, res.clone());
        return res;
      });
    });
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var scopePath = new URL(self.registration.scope).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;
  var rel = url.pathname.slice(scopePath.length);
  // HTML のキャッシュ対象はアプリの入口（/hokuto-lunch-map/ と index.html、クエリ付きを含む）だけ。
  // アイコンや静止画を直接開いたナビゲーションで、起動用の HTML キャッシュを上書きしない
  if (rel === "" || rel === "index.html") {
    event.respondWith(networkFirst(req));
  } else if (rel.indexOf("assets/") === 0 || rel.indexOf("icons/") === 0 || rel === "manifest.webmanifest") {
    event.respondWith(cacheFirst(req));
  }
});
