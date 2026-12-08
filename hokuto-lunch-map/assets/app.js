
      var SHOPS = [];
      var DAY_LABELS = ["月", "火", "水", "木", "金", "土", "日"];
      var GENRE_GROUPS = ["カフェ", "定食・和食", "洋食", "麺", "パン・軽食", "その他"];
      // スマホ幅の1店ピンに出すジャンルアイコン（番号の代わり）。PCでは番号を表示する
      function pinIconSvg(inner) {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
      }
      var GENRE_PIN_ICONS = {
        "カフェ": pinIconSvg('<path d="M17 9h1a3.5 3.5 0 0 1 0 7h-1"/><path d="M4 9h13v6a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5Z"/><path d="M7 6.2c0-1 .8-1.3.8-2.4M11 6.2c0-1 .8-1.3.8-2.4"/>'),
        "定食・和食": pinIconSvg('<path d="M3 12.5h18"/><path d="M4.8 12.5a7.2 7.2 0 0 0 14.4 0"/><path d="M8.2 9.4a3.9 3.1 0 0 1 7.6 0"/><path d="M9 19.5h6"/>'),
        "洋食": pinIconSvg('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'),
        "麺": pinIconSvg('<path d="M3 13.5h18"/><path d="M4.8 13.5a7.2 7.2 0 0 0 14.4 0"/><path d="M10 10 16.5 3"/><path d="M13.5 10.8 20 4.5"/>'),
        "パン・軽食": pinIconSvg('<path d="M5.2 9.6A5.8 4.6 0 0 1 18.8 9.6c.7.4 1.2 1.1 1.2 2V15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3.4c0-.9.5-1.6 1.2-2Z"/><path d="M9.2 8.6 8 11M13.2 8.2 12 10.7M17.2 8.6 16 11"/>'),
        "その他": pinIconSvg('<circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none"/>')
      };
      var IG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.6" cy="6.4" r="0.6" fill="currentColor" stroke="none"/></svg>';
      var ROUTE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/></svg>';
      var ROUTE_LABEL = ROUTE_SVG + '<span>経路案内</span>';
      var LINK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/></svg>';
      // 臨時休業をInstagramで追跡している店の総数
      var TRACKED_COUNT = 0; // 店舗データを読み込んだ後に loadShops() で設定する

      function esc(s) {
        return String(s == null ? "" : s)
          .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      }
      function safeUrl(u) { try { var x = new URL(u, location.href); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : null; } catch (e) { return null; } }
      // 店名の照合用正規化: 空白と全角・半角の違い、括弧内の読み仮名を無視する
      function normShopName(s) {
        return String(s == null ? "" : s)
          .normalize("NFKC")
          .replace(/\([^)]*\)/g, "")
          .replace(/\s+/g, "");
      }
      function pad2(n) { return (n < 10 ? "0" : "") + n; }
      function isoOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
      function monthOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1); }
      function dowNum(d) { var g = d.getDay(); return g === 0 ? 7 : g; } // 1=Mon..7=Sun
      function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
      function directionsUrl(shop) {
        return "https://www.google.com/maps/dir/?api=1&destination=" + shop.lat + "," + shop.lng;
      }

      // ---- Dates & selection state ----
      var nowInit = new Date();
      var todayDate = new Date(nowInit.getFullYear(), nowInit.getMonth(), nowInit.getDate());
      var todayISO = isoOf(todayDate);
      var todayNum = dowNum(todayDate);
      // Initial view: 今日, but 明日 when opened at/after 15:00.
      var sel = { kind: nowInit.getHours() >= 15 ? "tomorrow" : "today", dow: todayNum };
      var genreSel = "all";
      var searchQuery = "";
      var sortSel = "recommended";
      var userPos = null;
      var geoRequested = false;
      var mapCenter = null; // 現在地ボタンで指定された地図の中心（{lat, lng}）

      function selKey() { return sel.kind === "dow" ? "d" + sel.dow : sel.kind; }
      function targetInfo(of) {
        var sel0 = of || sel; // 省略時は選択中の曜日
        if (sel0.kind === "today") return { mode: "date", date: todayDate, iso: todayISO, label: "今日" };
        if (sel0.kind === "tomorrow") { var d = addDays(todayDate, 1); return { mode: "date", date: d, iso: isoOf(d), label: "明日" }; }
        if (sel0.kind === "dow") return { mode: "dow", dow: sel0.dow };
        return { mode: "all" };
      }
      // 曜日ボタンのキー（today / tomorrow / all / d1〜d7）を選択の形にする
      function selOfKey(key) {
        if (key === "today" || key === "tomorrow" || key === "all") return { kind: key, dow: todayNum };
        return { kind: "dow", dow: parseInt(key.slice(1), 10) };
      }
      // 臨時休業の反映は「今日」表示で、レコードの日付が今日のときだけ
      function tempSetFor(kind) {
        return (kind === "today" && statusRecord && statusRecord.date === todayISO) ? tempClosedIds : {};
      }
      // ジャンルと検索語に一致するか（曜日は見ない）
      function matchesFilter(shop) {
        if (genreSel !== "all" && shop.genre_group !== genreSel) return false;
        if (!searchQuery) return true;
        var hay = (shop.name + " " + shop.town + " " + shop.genre + " " + (shop.genre_group || "")).toLowerCase();
        return hay.indexOf(searchQuery) !== -1;
      }
      // 「営業中」判定が意味を持つのは、表示対象が今日のときだけ
      function openNowActive(t) {
        return (t.mode === "date" && t.iso === todayISO) || (t.mode === "dow" && t.dow === todayNum);
      }
      // 保守的な営業中判定: hours が「HH:MM〜HH:MM」で始まる店だけを対象にする
      function openNow(shop) {
        if (!shop.hours) return false;
        var m = /^(\d{1,2}):(\d{2})[〜～](\d{1,2}):(\d{2})/.exec(shop.hours);
        if (!m) return false;
        var start = (+m[1]) * 60 + (+m[2]);
        var end = (+m[3]) * 60 + (+m[4]);
        if (end <= start) return false;
        var n = new Date();
        var cur = n.getHours() * 60 + n.getMinutes();
        return cur >= start && cur < end;
      }
      // "HH:MM" を分に変換する（変換できなければ null）
      function hmToMin(s) {
        if (!s) return null;
        var m = /^(\d{1,2}):(\d{2})$/.exec(s);
        return m ? (+m[1]) * 60 + (+m[2]) : null;
      }
      // 正規化済みの lunch_start / lunch_end による営業中判定（判定できなければ null）
      function openNowNorm(shop) {
        var s = hmToMin(shop.lunch_start), e = hmToMin(shop.lunch_end);
        if (s == null || e == null || e <= s) return null;
        var n = new Date();
        var cur = n.getHours() * 60 + n.getMinutes();
        return cur >= s && cur < e;
      }
      // 残り時間表示用の営業中判定: 正規化時刻を優先し、無ければ従来の保守的な判定に寄せる
      function isOpenNow(shop) {
        var v = openNowNorm(shop);
        return v != null ? v : openNow(shop);
      }
      function fmtDur(mins) { return Math.floor(mins / 60) + ":" + pad2(mins % 60); }
      // 現在営業中の店の残り時間: LO があれば「LOまで」、無ければ「閉店まで」。対象外は null
      function remainInfo(shop, t) {
        if (!openNowActive(t) || !isOpenNow(shop)) return null;
        var n = new Date();
        var cur = n.getHours() * 60 + n.getMinutes();
        var lo = hmToMin(shop.lo);
        if (lo != null && cur < lo) return { label: "LOまで", mins: lo - cur };
        var end = hmToMin(shop.lunch_end);
        if (end != null && cur < end) return { label: "閉店まで", mins: end - cur };
        return null;
      }
      function distKm(a, b) {
        var R = 6371, rad = Math.PI / 180;
        var dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
        var s = Math.sin(dLat / 2) * Math.sin(dLat / 2)
          + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * R * Math.asin(Math.sqrt(s));
      }
      // 現在地からの距離表示（1km未満は10m単位の m、以上は小数1桁の km）。位置情報が無ければ空文字
      function fmtDist(km) {
        if (km < 1) return "約" + Math.max(10, Math.round(km * 100) * 10) + "m";
        return "約" + (Math.round(km * 10) / 10).toFixed(1) + "km";
      }
      function distLabel(shop) {
        if (!userPos || typeof shop.lat !== "number" || typeof shop.lng !== "number") return "";
        return fmtDist(distKm(userPos, shop));
      }

      // ---- 臨時休業情報: Algolia の hokuto_lunch_status インデックスを開くたびに読み込む（このページには埋め込まない） ----
      var ALGOLIA_STATUS_URL = "https://RSD0T4TUIS-dsn.algolia.net/1/indexes/hokuto_lunch_status/query";
      var ALGOLIA_SHOPS_URL = "https://RSD0T4TUIS-dsn.algolia.net/1/indexes/hokuto_lunch_shops/query";
      var ALGOLIA_APP_ID = "RSD0T4TUIS";
      var ALGOLIA_SEARCH_KEY = "54058979f73420688527b00232720672";
      var statusRecord = null;

      // ---- オフライン対応（#17）: 取得に成功した店舗一覧と休業情報を localStorage に保存し、取得に失敗したら前回分を使う ----
      var CACHE_SHOPS_KEY = "hlm:cache:shops:v1";
      var CACHE_STATUS_KEY = "hlm:cache:status:v1";
      function cacheSave(key, payload) {
        try { window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), payload: payload })); } catch (e) { /* 容量超過・無効化は無視 */ }
      }
      function cacheLoad(key) {
        try {
          var o = JSON.parse(window.localStorage.getItem(key) || "null");
          return (o && typeof o.savedAt === "number" && o.payload) ? o : null;
        } catch (e) { return null; }
      }
      var offlineBarEl = document.getElementById("offline-bar");
      var offlineMode = false; // 取得に失敗して前回分を表示している間 true
      function isOffline() { return offlineMode || (typeof navigator !== "undefined" && navigator.onLine === false); }
      function updateOfflineBar() {
        if (offlineBarEl) offlineBarEl.hidden = !isOffline();
        document.body.classList.toggle("is-offline", isOffline());
      }
      window.addEventListener("offline", function () {
        updateOfflineBar();
        if (shopsInitialized) render(); // 地図を静止画に切り替える
      });
      window.addEventListener("online", function () {
        // 回線が戻ったら、前回分の表示から最新の取得に切り替える
        // 取得済みのページを開いたまま回線が切れて戻った場合も、店舗と休業情報を取り直す（切断中の臨時休業の更新を取り込む）
        offlineMode = false;
        updateOfflineBar();
        loadShops();
      });
      function fmtSavedAt(ms) {
        var d = new Date(ms);
        return (d.getMonth() + 1) + "/" + d.getDate() + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
      }
      function setTodayOfflineNote(savedAt) {
        var el = document.getElementById("today-offline");
        if (!el) return;
        if (savedAt) { el.textContent = fmtSavedAt(savedAt) + "時点（オフライン）の情報です"; el.hidden = false; }
        else { el.hidden = true; el.textContent = ""; }
      }
      var tempClosedIds = {}; // shop id -> true（レコードの date が今日のときだけ有効）

      function renderTodayError() {
        var loading = document.getElementById("today-loading");
        if (loading) loading.hidden = true;
        document.getElementById("today-body").innerHTML =
          '<p class="load-error">臨時休業情報を取得できませんでした</p>';
      }

      function renderTodayStatus(data) {
        statusRecord = data;
        // id と name の両方がある要素は、id の店のマスタ店名と name が一致するか先に照合する。
        // 食い違う要素は店舗を特定できないものとして休業反映から外し、一覧には注記を付ける（#22）
        var unidentifiedClosed = {}; // closed の index -> true
        if (Array.isArray(data.closed)) {
          data.closed.forEach(function (it, i) {
            if (!it || !it.id || !it.name) return;
            var byId = SHOPS.filter(function (s) { return s.id === it.id; })[0] || null;
            if (byId && normShopName(byId.name) !== normShopName(it.name)) {
              unidentifiedClosed[i] = true;
              console.warn("[臨時休業] id と店名が一致しないため店舗を特定できませんでした: id=" + it.id
                + " / データ上の店名=" + it.name + " / マスタ上の店名=" + byId.name);
            }
          });
        }
        // closed の各要素を店舗に照合する（id 優先、無ければ name）
        tempClosedIds = {};
        if (data.date && data.date === todayISO && Array.isArray(data.closed)) {
          data.closed.forEach(function (it, i) {
            if (unidentifiedClosed[i]) return;
            var shop = null;
            if (it.id) shop = SHOPS.filter(function (s) { return s.id === it.id; })[0] || null;
            if (!shop && it.name) shop = SHOPS.filter(function (s) { return s.name === it.name; })[0] || null;
            if (shop) tempClosedIds[shop.id] = true;
          });
        }
        var loading = document.getElementById("today-loading");
        if (loading) loading.hidden = true;
        var head = document.querySelector("#today-status h2");
        var meta = [];
        if (data.date_label) meta.push(esc(data.date_label));
        if (data.checked_at) meta.push(esc(data.checked_at));
        var closed = Array.isArray(data.closed) ? data.closed : [];
        var isStale = !!(data.date && data.date !== todayISO);
        if (!closed.length && !isStale) {
          // 告知が無いときは見出し行だけの1行に縮める（追跡対象の店数を明示）
          var when = "";
          if (data.date_label) when = esc(data.date_label);
          if (data.checked_at) when += (when ? " " : "") + esc(data.checked_at) + "時点";
          head.innerHTML = '臨時休業情報'
            + (when ? ' <span class="checked">' + when + '</span>' : '')
            + ' — 追跡対象' + TRACKED_COUNT + '店のうち、本日臨時休業の告知はありません';
          document.getElementById("today-body").innerHTML =
            data.note ? '<p class="api-note">' + esc(data.note) + '</p>' : '';
          render();
          return;
        }
        if (meta.length) {
          head.innerHTML = '臨時休業情報 <span class="checked">' + meta.join(" ") + '</span>';
        }
        var html = "";
        if (isStale) {
          html += '<p class="stale">この情報は' + esc(data.date_label || data.date)
            + 'のものです。当日の状況は各店のInstagramなどで確認してください。</p>';
        }
        if (!closed.length) {
          html += '<p class="none">本日、臨時休業の告知はありません。</p>';
        } else {
          html += '<ul class="closed-list">';
          closed.forEach(function (it, i) {
            var postUrl = it.post_url ? safeUrl(it.post_url) : null;
            html += '<li><span class="status-tag">臨時休業</span>'
              + '<span class="tname">' + esc(it.name) + '</span>'
              + (it.reason ? '<span class="treason">' + esc(it.reason) + '</span>' : '')
              + (unidentifiedClosed[i] ? '<span class="unidentified">（店舗の特定に失敗）</span>' : '')
              + (postUrl ? '<a class="post-link" href="' + esc(postUrl) + '" target="_blank" rel="noopener noreferrer">元の投稿</a>' : '')
              + '</li>';
          });
          html += '</ul>';
        }
        if (data.note) html += '<p class="api-note">' + esc(data.note) + '</p>';
        html += '<p class="today-source">対象: Instagramで追跡中の' + TRACKED_COUNT + '店</p>';
        document.getElementById("today-body").innerHTML = html;
        render();
      }

      // ---- 店舗データ: Algolia の hokuto_lunch_shops インデックスから全店を取得する（このページには埋め込まない） ----
      var shopsInitialized = false;
      var shopsReady = false; // 直近の取得が終わって店舗データがある間だけ true（再取得中と取得エラーでは false）

      // Algolia のレコードを、従来の埋め込みデータと同じ形に変換する
      function shopFromHit(hit) {
        var geo = hit._geoloc || {};
        return {
          id: hit.objectID,
          name: hit.name,
          town: hit.town,
          genre: hit.genre,
          genre_group: hit.genre_group,
          days: hit.days != null ? hit.days : null,
          hours: hit.hours,
          lunch_start: hit.lunch_start,
          lunch_end: hit.lunch_end,
          lo: hit.lo,
          ig: hit.ig,
          lat: typeof geo.lat === "number" ? geo.lat : null,
          lng: typeof geo.lng === "number" ? geo.lng : null,
          note: hit.note,
          snack_only: hit.snack_only,
          status_tracked: hit.status_tracked,
          source_url: hit.source_url,
          closed_dates: Array.isArray(hit.closed_dates) ? hit.closed_dates : [],
          open_dates: Array.isArray(hit.open_dates) ? hit.open_dates : [],
          calendar_month: hit.calendar_month != null ? hit.calendar_month : null,
          has_calendar: hit.calendar_month != null
        };
      }

      function renderShopsError() {
        setShopsUnready();
        var loadingEl = document.getElementById("shops-loading");
        if (loadingEl) loadingEl.hidden = true;
        var errorEl = document.getElementById("shops-error");
        if (errorEl) errorEl.hidden = false;
        var statusBox = document.getElementById("shops-status");
        if (statusBox) statusBox.hidden = false;
      }

      // 再取得中と取得エラーでは、前のデータで数えた検索件数を残さない
      function setShopsUnready() {
        shopsReady = false;
        searchCountEl.textContent = "";
        syncSearchExtra();
        updateDayAvailability();
      }

      var shopsLoadSource = "none"; // 使っている店舗一覧の取得元: "none" | "live" | "cached"（webmcp.js が使う）
      var shopsRequest = 0; // 取得が重なったときは、最後に開始した取得の結果だけを使う
      function loadShops() {
        var request = ++shopsRequest;
        setShopsUnready();
        var statusBox = document.getElementById("shops-status");
        var loadingEl = document.getElementById("shops-loading");
        var errorEl = document.getElementById("shops-error");
        if (statusBox) statusBox.hidden = false;
        if (loadingEl) loadingEl.hidden = false;
        if (errorEl) errorEl.hidden = true;
        fetch(ALGOLIA_SHOPS_URL, {
          method: "POST",
          headers: {
            "X-Algolia-Application-Id": ALGOLIA_APP_ID,
            "X-Algolia-API-Key": ALGOLIA_SEARCH_KEY,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ query: "", hitsPerPage: 200 })
        })
          .then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.json();
          })
          .then(function (data) {
            if (request !== shopsRequest) return;
            if (!data || typeof data !== "object" || !Array.isArray(data.hits) || !data.hits.length) {
              throw new Error("bad payload");
            }
            cacheSave(CACHE_SHOPS_KEY, data.hits);
            shopsLoadSource = "live";
            offlineMode = false;
            updateOfflineBar();
            applyShops(data.hits);
          })
          .catch(function () {
            if (request !== shopsRequest) return;
            var cached = cacheLoad(CACHE_SHOPS_KEY);
            if (cached && Array.isArray(cached.payload) && cached.payload.length) {
              shopsLoadSource = "cached";
              offlineMode = true;
              updateOfflineBar();
              applyShops(cached.payload);
            } else {
              renderShopsError();
            }
          });
      }

      function applyShops(hits) {
        var statusBox = document.getElementById("shops-status");
        try {
            SHOPS = hits.map(shopFromHit);
            // 従来の埋め込み順と同じ並びにするため、id の昇順に並べ替える
            SHOPS.sort(function (a, b) { return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0); });
            TRACKED_COUNT = SHOPS.filter(function (s) { return s.status_tracked; }).length;
            document.getElementById("total-count").textContent = SHOPS.length;
            if (statusBox) statusBox.hidden = true;
            // 地図とリストの初期化は店舗データの取得完了後に行う
            // 回線が戻って取得し直したときも、同じ流れで最新の店舗データから描き直す
            shopsInitialized = true;
            shopsReady = true;
            buildDayButtons();
            buildGenreChips();
            render();
            loadTodayStatus();
        } catch (err) {
          renderShopsError();
        }
      }

      var shopsRetryBtn = document.getElementById("shops-retry");
      if (shopsRetryBtn) shopsRetryBtn.addEventListener("click", function () { loadShops(); });

      // 休業情報の取得状態: "idle" | "loading" | "live" | "cached" | "error"（webmcp.js が今回の取得結果かどうかの判定に使う）
      var statusLoadState = "idle";
      var statusRequest = 0;
      function loadTodayStatus() {
        var statusReq = ++statusRequest;
        statusLoadState = "loading";
        fetch(ALGOLIA_STATUS_URL, {
          method: "POST",
          headers: {
            "X-Algolia-Application-Id": ALGOLIA_APP_ID,
            "X-Algolia-API-Key": ALGOLIA_SEARCH_KEY,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ params: "query=&hitsPerPage=1" })
        })
          .then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.json();
          })
          .then(function (data) {
            if (!data || typeof data !== "object" || !Array.isArray(data.hits) || !data.hits.length) {
              throw new Error("bad payload");
            }
            var record = data.hits[0];
            if (!record || typeof record !== "object") throw new Error("bad payload");
            if (statusReq !== statusRequest) return;
            statusLoadState = "live";
            cacheSave(CACHE_STATUS_KEY, record);
            setTodayOfflineNote(null);
            renderTodayStatus(record);
          })
          .catch(function () {
            if (statusReq !== statusRequest) return;
            var cached = cacheLoad(CACHE_STATUS_KEY);
            if (cached && typeof cached.payload === "object") {
              statusLoadState = "cached";
              offlineMode = true;
              updateOfflineBar();
              setTodayOfflineNote(cached.savedAt);
              renderTodayStatus(cached.payload);
            } else {
              statusLoadState = "error";
              renderTodayError();
            }
          });
      }

      // ---- Elements ----
      var daysEl = document.getElementById("days");
      var chipsEl = document.getElementById("genre-chips");
      var sortSelEl = document.getElementById("sort-sel");
      var cardsEl = document.getElementById("cards");
      var emptyEl = document.getElementById("empty");
      var unknownCardsEl = document.getElementById("unknown-cards");
      var unknownTitleEl = document.getElementById("unknown-title");
      var unknownCountEl = document.getElementById("unknown-count");
      var resultLineEl = document.getElementById("result-line");
      var mapEl = document.getElementById("map");
      var mapWrapEl = document.querySelector(".map-wrap");
      var mapFallbackEl = document.getElementById("map-fallback");
      var mapNoteEl = document.getElementById("map-note");
      var popupEl = document.getElementById("map-popup");
      var popupNameEl = document.getElementById("map-popup-name");
      var popupMetaEl = document.getElementById("map-popup-meta");
      var popupHoursEl = document.getElementById("map-popup-hours");
      var popupRouteEl = document.getElementById("map-popup-route");
      var layoutEl = document.getElementById("layout");
      document.getElementById("map-popup-close").addEventListener("click", function () {
        selectedId = null;
        hidePopup();
        highlightRow(null, false);
        updateSheetDetail();
        if (mapHandle && typeof mapHandle.selectPlace === "function") mapHandle.selectPlace(null);
        scheduleClusterUpdate();
      });


      function countForDay(d) {
        return SHOPS.filter(function (s) { return s.days && s.days.indexOf(d) !== -1; }).length;
      }

      function buildDayButtons() {
        var tomorrow = addDays(todayDate, 1);
        var defs = [
          { key: "today", label: "今日", sub: (todayDate.getMonth() + 1) + "/" + todayDate.getDate(), cls: "", today: false },
          { key: "tomorrow", label: "明日", sub: (tomorrow.getMonth() + 1) + "/" + tomorrow.getDate(), cls: "", today: false },
          { key: "all", label: "全て", sub: SHOPS.length + "店", cls: "", today: false }
        ];
        for (var i = 1; i <= 7; i++) {
          defs.push({
            key: "d" + i, label: DAY_LABELS[i - 1], sub: countForDay(i) + "店",
            cls: i === 6 ? "sat" : (i === 7 ? "sun" : ""), today: i === todayNum
          });
        }
        // スマホ幅ではジャンルチップもこの行に同居するので、innerHTML で丸ごと置き換えず曜日ボタンだけを作り直す
        daysEl.querySelectorAll(".day-btn").forEach(function (btn) { btn.remove(); });
        daysEl.insertAdjacentHTML("afterbegin", defs.map(function (def) {
          return '<button type="button" class="day-btn ' + def.cls + '" data-key="' + def.key + '" aria-pressed="false">'
            + '<span>' + def.label + '</span>'
            + '<span class="cnt">' + def.sub + '</span>'
            + (def.today ? '<span class="today-dot" title="今日"></span>' : '')
            + '</button>';
        }).join(""));
        daysEl.querySelectorAll(".day-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            sel = selOfKey(btn.getAttribute("data-key"));
            render();
          });
        });
      }

      function buildGenreChips() {
        var defs = [{ key: "all", label: "全て" }].concat(GENRE_GROUPS.map(function (g) {
          return { key: g, label: g };
        }));
        chipsEl.innerHTML = defs.map(function (def) {
          var cnt = def.key === "all" ? SHOPS.length
            : SHOPS.filter(function (s) { return s.genre_group === def.key; }).length;
          return '<button type="button" class="chip" data-genre="' + esc(def.key) + '" aria-pressed="false">'
            + esc(def.label) + '<span class="chip-cnt">' + cnt + '</span></button>';
        }).join("");
        chipsEl.querySelectorAll(".chip").forEach(function (chip) {
          chip.addEventListener("click", function () {
            genreSel = chip.getAttribute("data-genre");
            render();
          });
        });
      }

      var searchInputEl = document.getElementById("search-input");
      // 検索中は、検索語とジャンルに一致する昼営業の店がない曜日ボタンをグレーにする（押せるまま）。
      // 休業と曜日は要確認の店は営業ありと数えない。「全て」と、店舗データが確定していない間はグレーにしない
      function updateDayAvailability() {
        daysEl.querySelectorAll(".day-btn").forEach(function (btn) {
          var key = btn.getAttribute("data-key");
          var none = false;
          if (searchQuery && shopsReady && key !== "all") {
            var of = selOfKey(key), t = targetInfo(of), tempSet = tempSetFor(of.kind);
            none = !SHOPS.some(function (shop) { return matchesFilter(shop) && stateOf(shop, t, tempSet) === "open"; });
          }
          btn.classList.toggle("no-hit", none);
          if (none) btn.setAttribute("title", "検索に一致する営業店はありません");
          else btn.removeAttribute("title");
        });
      }

      var searchCountEl = document.getElementById("search-count");
      function onSearchInput() {
        var q = searchInputEl.value.trim().toLowerCase();
        if (q === searchQuery) return;
        searchQuery = q;
        // 店舗データが届く前は描かない（0件に見せない）。届いた時点の render() が入力中の語を反映する
        if (shopsInitialized) render();
      }
      searchInputEl.addEventListener("input", onSearchInput);
      // かな漢字変換の確定後の値を取りこぼさない（同じ値なら何もしない）
      searchInputEl.addEventListener("compositionend", onSearchInput);

      // 検索欄の下の件数。一覧に並ぶ店（営業・休業・曜日は要確認）をすべて数える
      function updateSearchCount(openCount, closedCount, unknownCount) {
        var text = "";
        if (searchQuery && shopsReady) {
          var total = openCount + closedCount + unknownCount;
          var parts = [];
          if (closedCount) parts.push("休業" + closedCount);
          if (unknownCount) parts.push("曜日は要確認" + unknownCount);
          text = total
            ? "検索結果 " + total + "件" + (parts.length ? "（" + parts.join("・") + "を含む）" : "")
            : "該当するお店はありません";
        }
        // 検索中の読み上げはこの件数だけにする（一覧の見出しと二重に通知しない）
        resultLineEl.setAttribute("aria-live", searchQuery ? "off" : "polite");
        if (searchCountEl.textContent !== text) searchCountEl.textContent = text;
        syncSearchExtra();
      }
      // スマホ幅では件数の高さぶん、曜日バーと通知を下げる（高さは画面幅で変わるので実測する）
      function syncSearchExtra() {
        var extra = searchCountEl.textContent ? searchCountEl.offsetHeight + 4 : 0;
        wrapEl.style.setProperty("--search-extra", extra + "px");
      }

      sortSelEl.addEventListener("change", function () {
        sortSel = sortSelEl.value;
        if (sortSel === "near" && !userPos && !geoRequested) {
          geoRequested = true;
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(function (pos) {
              userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              render();
            }, function () { /* 取得できない場合は従来の並びのまま */ },
            { timeout: 8000, maximumAge: 600000 });
          }
        }
        render();
      });

      // 営業状態の判定: 'open' | 'temp'（本日臨時休業） | 'cal'（カレンダーで休業） | 'unknown'（曜日不明） | 'off'
      function stateOf(shop, t, tempSet) {
        if (t.mode === "date") {
          if (tempSet[shop.id]) return "temp";
          if (shop.closed_dates && shop.closed_dates.indexOf(t.iso) !== -1) return "cal";
          if (shop.open_dates && shop.open_dates.indexOf(t.iso) !== -1) return "open";
          if (!shop.days) return "unknown";
          return shop.days.indexOf(dowNum(t.date)) !== -1 ? "open" : "off";
        }
        if (t.mode === "dow") {
          if (!shop.days) return "unknown";
          return shop.days.indexOf(t.dow) !== -1 ? "open" : "off";
        }
        return shop.days ? "open" : "unknown";
      }

      function cardHTML(shop, pinIndex, st, t) {
        var closedCard = st === "temp" || st === "cal";
        var html = '<article class="card' + (closedCard ? ' card--closed' : '') + '" data-id="' + esc(shop.id) + '" data-name="' + esc(shop.name) + '">';
        html += '<div class="top">';
        if (pinIndex != null) html += '<span class="num" aria-hidden="true">' + (pinIndex + 1) + '</span>';
        html += '<h3>' + esc(shop.name) + '</h3>';
        var ri = remainInfo(shop, t);
        if (ri && !closedCard) html += '<span class="remain">' + ri.label + ' ' + fmtDur(ri.mins) + '</span>';
        html += '</div>';
        var badges = "";
        if (st === "temp") badges += '<span class="badge badge--temp">本日臨時休業</span>';
        if (st === "cal") badges += '<span class="badge badge--cal">カレンダーで休業</span>';
        if (!closedCard && openNowActive(t) && openNow(shop)) badges += '<span class="badge badge--open">営業中</span>';
        if (badges) html += '<p class="badges">' + badges + '</p>';
        var cardDist = distLabel(shop);
        html += '<p class="meta"><span class="town">' + esc(shop.town) + '</span>'
          + '<span class="genre">' + esc(shop.genre) + '</span>'
          + (shop.hours ? '<span class="hours">' + esc(shop.hours) + '</span>' : '')
          + (cardDist ? '<span class="dist">' + cardDist + '</span>' : '')
          + '</p>';
        if (shop.note) html += '<p class="note">' + esc(shop.note) + '</p>';
        if (t.mode === "date" && shop.has_calendar && shop.calendar_month !== monthOf(t.date)) {
          html += '<p class="cal-note">今月のカレンダー未取得</p>';
        }
        if (shop.status_tracked === false) {
          // 臨時休業を自動取得していない店には控えめに注記する（公式サイトがあれば注記からリンク）
          var noteUrl = shop.source_url ? safeUrl(shop.source_url) : null;
          if (noteUrl) {
            html += '<p class="untracked"><a href="' + esc(noteUrl) + '" target="_blank" rel="noopener noreferrer">臨時休業は自動取得していません</a></p>';
          } else {
            html += '<p class="untracked">臨時休業は自動取得していません</p>';
          }
        }
        html += '<p class="links">'
          + '<a class="route-btn" href="' + directionsUrl(shop) + '" target="_blank" rel="noopener noreferrer">' + ROUTE_LABEL + '</a>';
        if (shop.ig) {
          html += '<a class="ig-btn" href="https://www.instagram.com/' + encodeURIComponent(shop.ig) + '" target="_blank" rel="noopener noreferrer">'
            + IG_SVG + '<span>@' + esc(shop.ig) + '</span></a>';
        } else {
          var siteUrl = shop.source_url ? safeUrl(shop.source_url) : null;
          if (siteUrl) {
            html += '<a class="site-btn" href="' + esc(siteUrl) + '" target="_blank" rel="noopener noreferrer">'
              + LINK_SVG + '<span>公式サイト</span></a>';
          }
        }
        html += '</p>';
        html += '</article>';
        return html;
      }

      var mapHandle = null;
      var mapFailed = false;
      var currentRows = [];
      var currentPinShops = [];
      var currentPinClosed = [];
      var selectedId = null;
      var mapMountedHidden = false;
      function isNarrow() {
        return !!(window.matchMedia && window.matchMedia("(max-width: 879px)").matches);
      }
      // 地図は PC・スマホとも常に表示される（スマホは全画面の背面）
      function mapVisible() { return true; }

      // オフライン中は地図タイルを取得できないので、静止画の地図に切り替える（#17）
      function mapBlocked() { return mapFailed || isOffline(); }
      function applyMapFallbackVisibility() {
        var blocked = mapBlocked();
        mapEl.hidden = blocked;
        mapFallbackEl.hidden = !blocked;
        var lb = document.getElementById("locate-btn");
        if (lb) lb.hidden = blocked;
        if (blocked) { mapNoteEl.textContent = ""; hidePopup(); }
      }

      function onMapUnavailable() {
        mapFailed = true;
        mapEl.hidden = true;
        mapFallbackEl.hidden = false;
        mapNoteEl.textContent = "";
        hidePopup();
        var lb = document.getElementById("locate-btn");
        if (lb) lb.hidden = true;
      }

      function highlightRow(index, scroll) {
        currentRows.forEach(function (row, i) {
          if (row) row.classList.toggle("map-selected", i === index);
        });
        if (scroll && index != null && currentRows[index]) {
          currentRows[index].scrollIntoView({ block: "start" });
        }
      }

      function hidePopup() { if (popupEl) popupEl.hidden = true; }

      function showPopup(shop) {
        if (!shop || !popupEl) return;
        popupNameEl.textContent = shop.name;
        popupMetaEl.textContent = shop.town + "・" + shop.genre;
        popupHoursEl.textContent = shop.hours || "";
        popupHoursEl.hidden = !shop.hours;
        popupRouteEl.setAttribute("href", directionsUrl(shop));
        popupRouteEl.innerHTML = ROUTE_LABEL;
        popupEl.hidden = false;
        requestAnimationFrame(positionPopup);
      }

      function positionPopup() {
        if (popupEl.hidden || !mapWrapEl) return;
        if (isNarrow()) {
          // スマホの地図表示ではCSSで地図下部のミニカードとして固定する
          popupEl.style.left = "";
          popupEl.style.top = "";
          return;
        }
        var wrapRect = mapWrapEl.getBoundingClientRect();
        var pw = popupEl.offsetWidth, ph = popupEl.offsetHeight;
        var marker = mapEl.querySelector(".pin--on");
        var left, top;
        if (marker) {
          var mr = marker.getBoundingClientRect();
          var cx = mr.left - wrapRect.left + mr.width / 2;
          left = Math.min(Math.max(cx - pw / 2, 6), Math.max(wrapRect.width - pw - 6, 6));
          top = mr.top - wrapRect.top - ph - 14;
          if (top < 6) top = mr.bottom - wrapRect.top + 10;
        } else {
          left = Math.max((wrapRect.width - pw) / 2, 6);
          top = 8;
        }
        popupEl.style.left = left + "px";
        popupEl.style.top = top + "px";
      }

      function onPinSelect(index) {
        if (index == null || !currentPinShops[index]) {
          selectedId = null;
          highlightRow(null, false);
          hidePopup();
          updateSheetDetail();
          return;
        }
        selectedId = currentPinShops[index].id;
        // スマホでは一覧へスクロールせず、ボトムシートの中段に詳細カードを出す
        highlightRow(index, !isNarrow());
        showPopup(currentPinShops[index]);
        if (isNarrow()) {
          updateSheetDetail();
          setSheetState("mid");
        }
        scheduleClusterUpdate();
      }

      function restoreSelection() {
        if (!selectedId) return;
        var idx = -1;
        currentPinShops.forEach(function (s, i) { if (s.id === selectedId) idx = i; });
        if (idx === -1) { selectedId = null; return; }
        if (mapHandle && typeof mapHandle.selectPlace === "function") mapHandle.selectPlace(idx);
        highlightRow(idx, false);
        showPopup(currentPinShops[idx]);
      }

      function render() {
        hidePopup();
        hideClusterList();
        daysEl.querySelectorAll(".day-btn").forEach(function (btn) {
          btn.setAttribute("aria-pressed", String(btn.getAttribute("data-key") === selKey()));
        });
        chipsEl.querySelectorAll(".chip").forEach(function (chip) {
          chip.setAttribute("aria-pressed", String(chip.getAttribute("data-genre") === genreSel));
        });

        var t = targetInfo();
        var tempSet = tempSetFor(sel.kind);
        updateDayAvailability();

        var main = [], tail = [], unknown = [];
        SHOPS.forEach(function (shop, idx) {
          var e = { shop: shop, idx: idx, st: stateOf(shop, t, tempSet) };
          if (!matchesFilter(shop)) return;
          if (e.st === "open") main.push(e);
          else if (e.st === "temp" || e.st === "cal") tail.push(e);
          else if (e.st === "unknown") unknown.push(e);
        });

        // 並び順（休業の店は常に末尾の tail に残る）
        if (sortSel === "open" && openNowActive(t)) {
          main.sort(function (a, b) {
            return ((openNow(b.shop) ? 1 : 0) - (openNow(a.shop) ? 1 : 0)) || (a.idx - b.idx);
          });
        } else if (sortSel === "near" && userPos) {
          main.forEach(function (e) { e.dist = distKm(userPos, e.shop); });
          main.sort(function (a, b) { return (a.dist - b.dist) || (a.idx - b.idx); });
        }
        var shownMain = main.concat(tail);

        // ピンは表示中の一覧に対応させる。「全て」表示では曜日不明の店も加える
        var pinEntries = shownMain.slice();
        if (t.mode === "all") pinEntries = pinEntries.concat(unknown);
        var pinIndexOf = {};
        pinEntries.forEach(function (e, i) { pinIndexOf[e.shop.id] = i; });
        function pinOf(e) { return (e.shop.id in pinIndexOf) ? pinIndexOf[e.shop.id] : null; }

        // aria-live の切り替えを含むので、一覧の見出しを書き換える前に呼ぶ
        updateSearchCount(main.length, tail.length, unknown.length);

        // 件数表示（休業の店は営業件数に数えず、内訳を添える）
        var tempCount = tail.filter(function (e) { return e.st === "temp"; }).length;
        var calCount = tail.filter(function (e) { return e.st === "cal"; }).length;
        var dayPart;
        if (t.mode === "date") {
          dayPart = '<strong>' + t.label + '（' + (t.date.getMonth() + 1) + '月' + t.date.getDate() + '日・'
            + DAY_LABELS[dowNum(t.date) - 1] + '）</strong>にランチ営業のお店 ' + main.length + '店';
          if (tempCount && calCount) dayPart += '（ほか臨時休業' + tempCount + '店・カレンダー休業' + calCount + '店）';
          else if (tempCount) dayPart += '（ほか臨時休業' + tempCount + '店）';
          else if (calCount) dayPart += '（ほかカレンダー休業' + calCount + '店）';
        } else if (t.mode === "dow") {
          dayPart = '<strong>' + DAY_LABELS[t.dow - 1] + '曜日</strong>にランチ営業のお店 ' + main.length + '店';
        } else {
          dayPart = '<strong>全ての曜日</strong> — ' + main.length + '店 ＋ 曜日は要確認 ' + unknown.length + '店（全' + SHOPS.length + '店）';
        }
        resultLineEl.innerHTML = (genreSel !== "all" ? '<strong>' + esc(genreSel) + '</strong>：' : '') + dayPart;

        // 畳んだシートの1行サマリ: 対象の短い呼び名＋営業店数＋休業店数（あるときだけ）
        var sumHead = t.mode === "date" ? t.label
          : (t.mode === "dow" ? DAY_LABELS[t.dow - 1] + "曜日" : "全て");
        var closedTotal = tempCount + calCount;
        sheetSummaryEl.textContent = (genreSel !== "all" ? genreSel + "・" : "")
          + sumHead + " " + main.length + "店"
          + (closedTotal ? " · 休" + closedTotal : "")
          + " ▲ 一覧を見る";

        cardsEl.innerHTML = shownMain.map(function (e) {
          return cardHTML(e.shop, pinOf(e), e.st, t);
        }).join("");
        emptyEl.hidden = shownMain.length > 0;

        unknownTitleEl.style.display = unknown.length ? "" : "none";
        unknownCountEl.textContent = unknown.length ? "（" + unknown.length + "店）" : "";
        unknownCardsEl.innerHTML = unknown.map(function (e) {
          return cardHTML(e.shop, pinOf(e), "unknown", t);
        }).join("");

        // Map
        if (mapHandle && typeof mapHandle.destroy === "function") {
          try { mapHandle.destroy(); } catch (err) { /* ignore */ }
          mapHandle = null;
        }
        if (clusterLayerEl) clusterLayerEl.innerHTML = "";
        clusterGroups = [];
        clusterSig = "";
        currentRows = [];
        currentPinShops = [];
        currentPinClosed = [];
        applyMapFallbackVisibility();
        if (!mapBlocked() && window.MapHelpers && pinEntries.length) {
          var places = pinEntries.map(function (e) {
            return {
              label: e.shop.name, venue: e.shop.name, locality: "北杜市 " + e.shop.town,
              lat: e.shop.lat, lng: e.shop.lng,
              closed: e.st === "temp" || e.st === "cal"
            };
          });
          var cardById = {};
          cardsEl.querySelectorAll(".card").forEach(function (c) { cardById[c.getAttribute("data-id")] = c; });
          unknownCardsEl.querySelectorAll(".card").forEach(function (c) { cardById[c.getAttribute("data-id")] = c; });
          currentRows = pinEntries.map(function (e) { return cardById[e.shop.id] || null; });
          currentPinShops = pinEntries.map(function (e) { return e.shop; });
          currentPinClosed = pinEntries.map(function (e) { return e.st === "temp" || e.st === "cal"; });
          var mountOpts = {
            places: places,
            baseStyle: "light",
            marker: function (place, index, selected) {
              var mShop = currentPinShops[index];
              var mIcon = mShop && GENRE_PIN_ICONS[mShop.genre_group] ? GENRE_PIN_ICONS[mShop.genre_group] : "";
              // 番号 span はまとめ表示の対応付けに使うため常に先頭に置き、表示はCSSで幅ごとに切り替える
              return '<div class="pin' + (selected ? ' pin--on' : '') + (place.closed ? ' pin--closed' : '') + '">'
                + '<span class="pin-num">' + (index + 1) + '</span>'
                + '<span class="pin-ico" aria-hidden="true">' + mIcon + '</span>'
                + '</div>'
                + (selected && mShop ? '<span class="pin-label">' + esc(mShop.name) + '</span>' : '');
            },
            onSelectPlace: function (index) { onPinSelect(index); }
          };
          // まとめピンのタップで指定された表示範囲があれば最優先、次に現在地ボタンで指定された中心
          if (pendingView) {
            mountOpts.center = pendingView.center;
            mountOpts.zoom = pendingView.zoom;
            pendingView = null;
          } else if (mapCenter) { mountOpts.center = mapCenter; mountOpts.zoom = 14; }
          mapHandle = MapHelpers.mountMap(mapEl, mountOpts, onMapUnavailable);
          // マーカーは非同期に描画されるため、少し遅れてまとめ表示を再計算する
          [150, 600, 1400].forEach(function (ms) { setTimeout(scheduleClusterUpdate, ms); });
          mapMountedHidden = mapEl.clientWidth === 0;
          currentRows.forEach(function (row, i) {
            if (!row) return;
            row.addEventListener("click", function (ev) {
              selectedId = currentPinShops[i].id;
              if (mapHandle && typeof mapHandle.selectPlace === "function") mapHandle.selectPlace(i);
              highlightRow(i, false);
              if (mapVisible()) showPopup(currentPinShops[i]);
              if (isNarrow()) {
                updateSheetDetail();
                // カード内のリンクを押したときはシートを動かさない
                if (!(ev.target.closest && ev.target.closest("a"))) setSheetState("mid");
              }
            });
          });
          if (selectedId && mapVisible()) restoreSelection();
          var noCoord = pinEntries.filter(function (e) {
            return typeof e.shop.lat !== "number" || typeof e.shop.lng !== "number";
          }).length;
          mapNoteEl.textContent = noCoord
            ? "地図のピンは座標が確認できた " + (pinEntries.length - noCoord) + " 店のみ表示しています"
            : "";
        } else if (!mapBlocked()) {
          mapNoteEl.textContent = "";
        }
        // スマホ: 詳細カードとシートの高さ（畳んだ状態は見出しの高さ）を最新に保つ
        if (isNarrow()) {
          updateSheetDetail();
          applySheet(false);
        }
      }

      // ---- ピンのまとめ表示 ----
      // 地図ライブラリにクラスタ機能がないため、マーカー（DOM）の画面座標を測ってアプリ側でまとめる。
      // 地図の移動・ズームではマーカーの transform が書き換わるので、MutationObserver で検知して再計算する。
      var CLUSTER_PX = 48;
      var pendingView = null; // まとめピンのタップで次回マウント時に使う表示範囲 {center, zoom}
      var clusterLayerEl = null;
      var clusterListEl = null;
      var clusterListItemsEl = null;
      var clusterGroups = []; // {members:[pinIndex], x, y, closedCount, sameSpot}
      var lastPts = null; // 直近のマーカーのアンカー座標（currentPinShops と同順）
      var clusterSig = "";
      var clusterRafId = 0;
      var clusterPrevPts = null; // 前回測定したマーカー座標（拡大・移動の最中かどうか＝座標が安定したかの判定用）
      var clusterSettleTimer = 0;

      function ensureClusterEls() {
        if (!clusterLayerEl) {
          clusterLayerEl = document.createElement("div");
          clusterLayerEl.className = "cluster-layer";
          clusterLayerEl.addEventListener("click", function (ev) {
            var btn = ev.target.closest ? ev.target.closest(".cluster-pin") : null;
            if (!btn) return;
            var g = clusterGroups[parseInt(btn.getAttribute("data-group"), 10)];
            if (g) onClusterTap(g);
          });
          mapWrapEl.appendChild(clusterLayerEl);
        }
        if (!clusterListEl) {
          clusterListEl = document.createElement("div");
          clusterListEl.className = "cluster-list";
          clusterListEl.hidden = true;
          clusterListEl.innerHTML = '<button type="button" class="cluster-list-close" aria-label="リストを閉じる">×</button>'
            + '<p class="cl-title">同じ場所のお店</p><div class="cl-items"></div>';
          clusterListItemsEl = clusterListEl.querySelector(".cl-items");
          clusterListEl.querySelector(".cluster-list-close").addEventListener("click", hideClusterList);
          clusterListItemsEl.addEventListener("click", function (ev) {
            var btn = ev.target.closest ? ev.target.closest(".cl-item") : null;
            if (!btn) return;
            selectShopIndex(parseInt(btn.getAttribute("data-index"), 10));
          });
          mapWrapEl.appendChild(clusterListEl);
        }
      }

      function hideClusterList() { if (clusterListEl) clusterListEl.hidden = true; }

      // マーカーのアンカー座標（下端中央＝投影点）を地図ラッパー基準で返す。ピンの番号で対応付けする
      function markerPoints() {
        var markers = mapEl.querySelectorAll(".maplibregl-marker");
        if (!markers.length || markers.length !== currentPinShops.length) return null;
        var mapRect = mapEl.getBoundingClientRect();
        var byIndex = [], seen = {}, ok = true;
        for (var k = 0; k < markers.length; k++) {
          var numEl = markers[k].querySelector(".pin span");
          var n = numEl ? parseInt(numEl.textContent, 10) : NaN;
          if (isNaN(n) || n < 1 || n > markers.length || seen[n]) { ok = false; break; }
          seen[n] = true;
          byIndex[n - 1] = markers[k];
        }
        var ordered = ok ? byIndex : markers;
        var pts = [];
        for (var i = 0; i < markers.length; i++) {
          var r = ordered[i].getBoundingClientRect();
          pts.push({ el: ordered[i], x: r.left + r.width / 2 - mapRect.left, y: r.bottom - mapRect.top });
        }
        return pts;
      }

      function scheduleClusterUpdate() {
        if (clusterRafId) return;
        clusterRafId = requestAnimationFrame(function () {
          clusterRafId = 0;
          computeClusters();
        });
      }

      function computeClusters() {
        ensureClusterEls();
        if (mapBlocked() || !currentPinShops.length) {
          clusterGroups = []; lastPts = null; clusterSig = ""; clusterPrevPts = null;
          clusterLayerEl.innerHTML = "";
          clusterLayerEl.style.visibility = "";
          return;
        }
        var pts = markerPoints();
        if (!pts) {
          // マーカー描画の途中。古い座標のまとめピンを残さないよう隠し、次の変化で再計算する
          clusterLayerEl.style.visibility = "hidden";
          return;
        }
        lastPts = pts;
        // 拡大・移動のアニメーション中はマーカー座標がフレームごとに変わる。
        // 前回の測定から座標が動いている間は、古い座標のまとめピンを出さないよう
        // レイヤーを隠し、座標が安定した時点でまとめて描き直す。
        var moved = !clusterPrevPts || clusterPrevPts.length !== pts.length;
        if (!moved) {
          for (var ci = 0; ci < pts.length; ci++) {
            if (Math.abs(pts[ci].x - clusterPrevPts[ci].x) > 1 || Math.abs(pts[ci].y - clusterPrevPts[ci].y) > 1) { moved = true; break; }
          }
        }
        clusterPrevPts = pts;
        if (moved) {
          clusterLayerEl.style.visibility = "hidden";
          if (clusterSettleTimer) clearTimeout(clusterSettleTimer);
          clusterSettleTimer = setTimeout(scheduleClusterUpdate, 90);
          return;
        }
        clusterLayerEl.style.visibility = "";
        var sig = (selectedId || "") + "|" + currentPinClosed.map(function (c) { return c ? "1" : "0"; }).join("")
          + "|" + pts.map(function (p) { return Math.round(p.x) + "," + Math.round(p.y); }).join(";");
        if (sig === clusterSig) return;
        clusterSig = sig;
        var selIdx = -1;
        if (selectedId) currentPinShops.forEach(function (s, i) { if (s.id === selectedId) selIdx = i; });
        var used = {}, groups = [];
        for (var i = 0; i < pts.length; i++) {
          if (used[i] || i === selIdx) continue;
          var members = [i];
          used[i] = true;
          for (var j = i + 1; j < pts.length; j++) {
            if (used[j] || j === selIdx) continue;
            var dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y;
            if (dx * dx + dy * dy <= CLUSTER_PX * CLUSTER_PX) { members.push(j); used[j] = true; }
          }
          if (members.length > 1) groups.push(members);
        }
        var inGroup = {};
        clusterGroups = groups.map(function (members) {
          var sx = 0, sy = 0, closedCount = 0, sameSpot = true;
          var first = currentPinShops[members[0]];
          members.forEach(function (mi) {
            inGroup[mi] = true;
            sx += pts[mi].x; sy += pts[mi].y;
            if (currentPinClosed[mi]) closedCount++;
            var s = currentPinShops[mi];
            if (s.lat !== first.lat || s.lng !== first.lng) sameSpot = false;
          });
          return { members: members, x: sx / members.length, y: sy / members.length, closedCount: closedCount, sameSpot: sameSpot };
        });
        // まとめられた通常ピンは隠す（visibility なので座標は引き続き測れる）
        pts.forEach(function (p, i) {
          var v = inGroup[i] ? "hidden" : "";
          if (p.el.style.visibility !== v) p.el.style.visibility = v;
        });
        // まとめピンは地図の矩形の内側にだけ置く。座標は地図要素（#map）基準で統一する。
        // ・中心が地図の外にあるグループは、要素自体を作らない（余白つきの許容はしない）
        // ・中心が内側でも端に近いグループは、ピン全体（半径約24px）が地図内に収まる位置へ寄せる
        // レイヤーの overflow / clip-path による切り取りは補助で、上の2つで枠外描画を防ぐ。
        var mapSize = mapEl.getBoundingClientRect();
        var pinsHtml = "";
        clusterGroups.forEach(function (g, gi) {
          var cx = g.x, cy = g.y - 14;
          if (cx < 0 || cx > mapSize.width || cy < 0 || cy > mapSize.height) return;
          var mx = g.closedCount ? 56 : 34; // 「（休n）」ラベル付きはピンが横に広い
          cx = Math.min(Math.max(cx, mx), Math.max(mx, mapSize.width - mx));
          cy = Math.min(Math.max(cy, 24), Math.max(24, mapSize.height - 24));
          pinsHtml += '<button type="button" class="cluster-pin" data-group="' + gi + '" style="left:' + cx.toFixed(1) + 'px;top:' + cy.toFixed(1) + 'px" aria-label="'
            + g.members.length + '店が重なっています">'
            + '<span>' + g.members.length + '店</span>'
            + (g.closedCount ? '<span class="c-closed">（休' + g.closedCount + '）</span>' : '')
            + '</button>';
        });
        clusterLayerEl.innerHTML = pinsHtml;
        // 描画後の実測チェック: 地図の矩形からはみ出したピンは DOM から取り除く
        // （座標の測り違いなど、計算側で防ぎきれないケースへの最終保証）
        if (pinsHtml) {
          var mr = mapEl.getBoundingClientRect();
          clusterLayerEl.querySelectorAll(".cluster-pin").forEach(function (p) {
            var r = p.getBoundingClientRect();
            if (r.left < mr.left - 1 || r.top < mr.top - 1 || r.right > mr.right + 1 || r.bottom > mr.bottom + 1) p.remove();
          });
        }
      }

      // 地図の移動・ズーム（マーカーやキャンバスの style 変化）を検知してまとめ直す
      var clusterObserver = new MutationObserver(function () { scheduleClusterUpdate(); });
      clusterObserver.observe(mapEl, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
      window.addEventListener("resize", scheduleClusterUpdate);

      // 実機ではピンのタップがわずかな指の動きでドラッグ扱いになり、click が発火しないことがある。
      // pointerdown/up の移動が小さいタップを拾って選択を補完する（通常の click と重なっても同じ店の再選択で無害）
      function markerIndexOfEl(el) {
        if (!el) return -1;
        var numEl = el.querySelector(".pin span");
        var n = numEl ? parseInt(numEl.textContent, 10) : NaN;
        return isNaN(n) ? -1 : n - 1;
      }
      var markerTapStart = null;
      mapEl.addEventListener("pointerdown", function (ev) {
        var m = ev.target && ev.target.closest ? ev.target.closest(".maplibregl-marker") : null;
        markerTapStart = m ? { idx: markerIndexOfEl(m), x: ev.clientX, y: ev.clientY, t: Date.now() } : null;
      });
      mapEl.addEventListener("pointerup", function (ev) {
        if (!markerTapStart) return;
        var start = markerTapStart;
        markerTapStart = null;
        if (start.idx < 0) return;
        var m = ev.target && ev.target.closest ? ev.target.closest(".maplibregl-marker") : null;
        if (!m || markerIndexOfEl(m) !== start.idx) return;
        var dx = ev.clientX - start.x, dy = ev.clientY - start.y;
        if (dx * dx + dy * dy > 144 || Date.now() - start.t > 600) return;
        selectShopIndex(start.idx);
      });
      mapEl.addEventListener("pointercancel", function () { markerTapStart = null; });

      // Web Mercator のズーム0基準の投影（まとめピンの拡大範囲の計算用）
      // 地図ライブラリ（MapLibre 系）はタイルサイズ 512px 前提で、ズーム z のとき
      // 世界の幅は 512 * 2^z px になる。ここを 256 で計算すると、求めたズームを
      // そのまま地図に渡したときに約1段深く拡大してしまい、縦に長いグループでは
      // メンバーが画面の上下に飛んでしまう。そのため投影は 512 基準に合わせる。
      var WORLD_PX = 512;
      function project0(lat, lng) {
        var x = (lng + 180) / 360 * WORLD_PX;
        var s = Math.sin(lat * Math.PI / 180);
        var y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD_PX;
        return { x: x, y: y };
      }
      function unproject0(x, y) {
        var lng = x / WORLD_PX * 360 - 180;
        var n = Math.PI - 2 * Math.PI * y / WORLD_PX;
        var lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
        return { lat: lat, lng: lng };
      }
      // 現在のズームをマーカー間の実測距離から推定する
      function measureZoom() {
        if (!lastPts || lastPts.length < 2) return null;
        var best = null;
        for (var i = 0; i < lastPts.length; i++) {
          for (var j = i + 1; j < lastPts.length; j++) {
            var a = currentPinShops[i], b = currentPinShops[j];
            if (!a || !b) continue;
            var pa = project0(a.lat, a.lng), pb = project0(b.lat, b.lng);
            var wdx = pb.x - pa.x, wdy = pb.y - pa.y;
            var wd = Math.sqrt(wdx * wdx + wdy * wdy);
            if (wd < 0.02) continue;
            var pdx = lastPts[j].x - lastPts[i].x, pdy = lastPts[j].y - lastPts[i].y;
            var pd = Math.sqrt(pdx * pdx + pdy * pdy);
            if (!best || wd > best.wd) best = { wd: wd, pd: pd };
          }
        }
        if (!best || best.pd <= 0) return null;
        return Math.log2(best.pd / best.wd);
      }
      // グループ全体が収まる表示範囲（fitBounds 相当）を計算する。
      // 地図要素の実際の幅・高さの両方を使い、横・縦それぞれで全メンバーが収まる
      // 拡大率のうち小さい方（より浅い方）を選ぶ。中心はまとめピンの位置ではなく
      // メンバー全体の外接範囲の中心にし、スマホでは上に重なる絞り込み帯と
      // 下のシートに隠れない「見える範囲」の中心に来るようずらす。
      // 最後に安全マージンとしてズームを 0.4 段浅くする。
      function fitViewForShops(shops, memberIdx) {
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        shops.forEach(function (s) {
          var p = project0(s.lat, s.lng);
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        });
        var dx = Math.max(maxX - minX, 0.0001), dy = Math.max(maxY - minY, 0.0001);
        // 地図要素の実際の大きさ（レイアウト確定後の実測値を使う）
        var rect = mapEl.getBoundingClientRect();
        var w = mapEl.clientWidth || Math.round(rect.width) || 600;
        var h = mapEl.clientHeight || Math.round(rect.height) || 400;
        // 地図の上に重なって見えない帯: 上＝曜日・ジャンルの帯、下＝ボトムシート
        var topOcc = 0, botOcc = 0;
        if (isNarrow()) {
          botOcc = Math.min((typeof listColEl !== "undefined" && listColEl) ? listColEl.offsetHeight : 0, h);
          var dbRect = (typeof daybarEl !== "undefined" && daybarEl) ? daybarEl.getBoundingClientRect() : null;
          if (dbRect) topOcc = Math.max(0, Math.min(dbRect.bottom - rect.top, h));
        }
        var visW = Math.max(w, 160), visH = Math.max(h - topOcc - botOcc, 160);
        // 余白（パディング）を広めに取り、全メンバーがピン本体ごと見える範囲に収まるようにする
        var availW = Math.max(visW - 176, 120), availH = Math.max(visH - 176, 120);
        // 横・縦それぞれの収まる拡大率を求め、小さい方（浅い方）を採用する
        var zoom = Math.min(Math.log2(availW / dx), Math.log2(availH / dy));
        var cz = measureZoom();
        // 実測の画面座標からも同じ計算を行い、より浅い方に倒す（投影前提のずれへの保険）
        if (cz != null && memberIdx && lastPts) {
          var sMinX = Infinity, sMinY = Infinity, sMaxX = -Infinity, sMaxY = -Infinity, sOk = true;
          memberIdx.forEach(function (mi) {
            var pt = lastPts[mi];
            if (!pt) { sOk = false; return; }
            if (pt.x < sMinX) sMinX = pt.x;
            if (pt.x > sMaxX) sMaxX = pt.x;
            if (pt.y < sMinY) sMinY = pt.y;
            if (pt.y > sMaxY) sMaxY = pt.y;
          });
          if (sOk) {
            var spreadX = Math.max(sMaxX - sMinX, 1), spreadY = Math.max(sMaxY - sMinY, 1);
            var zoomEmp = cz + Math.min(Math.log2(availW / spreadX), Math.log2(availH / spreadY));
            if (zoomEmp < zoom) zoom = zoomEmp;
          }
        }
        // メンバー同士がごく近い場合に必要以上に深く拡大しないよう上限を設ける:
        // 現在のズームから最大 +3 段まで、かつ絶対上限は 15
        if (cz != null) zoom = Math.min(zoom, cz + 3);
        var fitZoom = zoom;
        // 安全マージン: 端のピンが切れないよう、求めた拡大率から 0.4 段浅くする
        zoom = fitZoom - 0.4;
        zoom = Math.max(2, Math.min(15, zoom));
        // マージンで現在より引いてしまう場合だけ、収まる範囲を超えない範囲で少しだけ寄せる
        if (cz != null && zoom <= cz && zoom < 15) zoom = Math.min(cz + 0.5, fitZoom, 15);
        // 中心は外接範囲の中心。見える範囲の中心が地図要素の中心からずれている分を補正する
        var scale = Math.pow(2, zoom);
        var cx = (minX + maxX) / 2;
        var cy = (minY + maxY) / 2 - (topOcc - botOcc) / 2 / scale;
        var c = unproject0(cx, cy);
        return { center: c, zoom: Math.round(zoom * 100) / 100 };
      }

      function onClusterTap(g) {
        if (g.sameSpot) { showClusterList(g); return; }
        hideClusterList();
        pendingView = fitViewForShops(g.members.map(function (mi) { return currentPinShops[mi]; }), g.members);
        render();
      }

      // 完全に同じ座標の店同士は拡大しても分かれないので、店名の選択リストを出す
      function showClusterList(g) {
        ensureClusterEls();
        clusterListItemsEl.innerHTML = g.members.map(function (mi) {
          var s = currentPinShops[mi];
          return '<button type="button" class="cl-item" data-index="' + mi + '">'
            + '<span>' + esc(s.name) + '</span>'
            + (currentPinClosed[mi] ? '<span class="badge badge--temp">本日臨時休業</span>' : '')
            + '</button>';
        }).join("");
        clusterListEl.hidden = false;
        if (isNarrow()) {
          clusterListEl.style.left = "";
          clusterListEl.style.top = "";
          return;
        }
        var wrapRect = mapWrapEl.getBoundingClientRect();
        var pw = clusterListEl.offsetWidth, ph = clusterListEl.offsetHeight;
        var left = Math.min(Math.max(g.x - pw / 2, 6), Math.max(wrapRect.width - pw - 6, 6));
        var top = g.y - ph - 46;
        if (top < 6) top = g.y + 18;
        clusterListEl.style.left = left + "px";
        clusterListEl.style.top = top + "px";
      }

      // 店名リストから選んだ店を開く（通常ピンのタップと同じ動作）
      function selectShopIndex(idx) {
        hideClusterList();
        if (idx == null || !currentPinShops[idx]) return;
        if (mapHandle && typeof mapHandle.selectPlace === "function") mapHandle.selectPlace(idx);
        onPinSelect(idx);
      }

      // ---- スマホ幅: ボトムシート（畳む／中段／全開の3段階） ----
      var sortWrapEl = document.querySelector(".sort-wrap");
      var controlsEl = document.querySelector(".controls");
      var resultRowEl = document.querySelector(".result-row");
      var statusEl = document.getElementById("today-status");
      var daybarEl = document.querySelector(".daybar");
      var listColEl = document.querySelector(".list-col");
      var wrapEl = document.querySelector(".wrap");
      var footerEl = document.querySelector("footer.caution");
      var mobileMq = window.matchMedia ? window.matchMedia("(max-width: 879px)") : { matches: false };

      // シートの見出し（ハンドル＋件数・並び順）と詳細カードの置き場を用意する（広い画面では非表示）
      var sheetHeadEl = document.createElement("div");
      sheetHeadEl.className = "sheet-head";
      var sheetHandleEl = document.createElement("button");
      sheetHandleEl.type = "button";
      sheetHandleEl.className = "sheet-handle";
      sheetHandleEl.setAttribute("aria-label", "お店一覧のパネルを開閉");
      sheetHandleEl.innerHTML = "<span></span>";
      sheetHeadEl.appendChild(sheetHandleEl);
      // 畳んだ状態でだけ出す短い1行サマリ（長い見出しと並び順は中段以上に回す）
      var sheetSummaryEl = document.createElement("div");
      sheetSummaryEl.className = "sheet-summary";
      sheetHeadEl.appendChild(sheetSummaryEl);
      listColEl.insertBefore(sheetHeadEl, listColEl.firstChild);
      var sheetDetailEl = document.createElement("div");
      sheetDetailEl.id = "sheet-detail";
      sheetDetailEl.hidden = true;
      listColEl.insertBefore(sheetDetailEl, sheetHeadEl.nextSibling);
      listColEl.setAttribute("data-sheet", "collapsed");
      listColEl.setAttribute("data-detail", "0");

      var sheetState = "collapsed"; // collapsed | mid | full
      var sheetDrag = null;
      function sheetHeights() {
        var padB = parseFloat(getComputedStyle(listColEl).paddingBottom) || 0;
        // 畳んだ高さは見出しの中身（1行サマリ）が状態で変わるため、畳んだ状態の見た目で実測する
        var prevSheet = listColEl.getAttribute("data-sheet");
        if (prevSheet !== "collapsed") listColEl.setAttribute("data-sheet", "collapsed");
        var collapsed = sheetHeadEl.offsetHeight + padB;
        if (prevSheet !== "collapsed") {
          if (prevSheet) listColEl.setAttribute("data-sheet", prevSheet);
          else listColEl.removeAttribute("data-sheet");
        }
        var full = window.innerHeight - daybarEl.getBoundingClientRect().bottom - 6;
        if (full < collapsed + 160) full = collapsed + 160;
        var mid = Math.min(330, full);
        if (mid < collapsed) mid = collapsed;
        return { collapsed: collapsed, mid: mid, full: full };
      }
      function applySheet(animate) {
        if (!isNarrow()) { listColEl.style.height = ""; return; }
        var h = sheetHeights()[sheetState];
        if (!animate) listColEl.classList.add("dragging");
        listColEl.style.height = h + "px";
        wrapEl.style.setProperty("--sheet-h", h + "px");
        if (!animate) { void listColEl.offsetHeight; listColEl.classList.remove("dragging"); }
      }
      function setSheetState(state) {
        sheetState = state;
        listColEl.setAttribute("data-sheet", state);
        applySheet(true);
      }
      function cycleSheet() {
        if (sheetState === "collapsed") setSheetState("mid");
        else if (sheetState === "mid") setSheetState("full");
        else setSheetState("collapsed");
      }

      // 中段に出す詳細カード（選んだ店＋近くで営業中の店）
      function sheetDetailHTML(shop) {
        var t = targetInfo();
        var tempSet = tempSetFor(sel.kind);
        var st = stateOf(shop, t, tempSet);
        var closedCard = st === "temp" || st === "cal";
        var pinIndex = null;
        currentPinShops.forEach(function (s, i) { if (s.id === shop.id) pinIndex = i; });
        var html = '<article class="card sheet-detail-card' + (closedCard ? ' card--closed' : '') + '">';
        html += '<button type="button" class="sheet-detail-close" aria-label="詳細を閉じる">×</button>';
        html += '<div class="top">';
        if (pinIndex != null) html += '<span class="num" aria-hidden="true">' + (pinIndex + 1) + '</span>';
        html += '<h3>' + esc(shop.name) + '</h3>';
        html += '</div>';
        var badges = "";
        if (st === "temp") badges += '<span class="badge badge--temp">本日臨時休業</span>';
        if (st === "cal") badges += '<span class="badge badge--cal">カレンダーで休業</span>';
        if (!closedCard && openNowActive(t) && openNow(shop)) badges += '<span class="badge badge--open">営業中</span>';
        if (badges) html += '<p class="badges">' + badges + '</p>';
        var ri = remainInfo(shop, t);
        if (ri && !closedCard) html += '<p class="remain-line">' + ri.label + ' あと ' + fmtDur(ri.mins) + '</p>';
        var detailDist = distLabel(shop);
        html += '<p class="meta"><span class="town">' + esc(shop.town) + '</span>'
          + '<span class="genre">' + esc(shop.genre) + '</span>'
          + (shop.hours ? '<span class="hours">' + esc(shop.hours) + '</span>' : '')
          + (detailDist ? '<span class="dist">' + detailDist + '</span>' : '')
          + '</p>';
        html += '<p class="links">'
          + '<a class="route-btn" href="' + directionsUrl(shop) + '" target="_blank" rel="noopener noreferrer">' + ROUTE_LABEL + '</a>';
        if (shop.ig) {
          html += '<a class="ig-btn" href="https://www.instagram.com/' + encodeURIComponent(shop.ig) + '" target="_blank" rel="noopener noreferrer">'
            + IG_SVG + '<span>@' + esc(shop.ig) + '</span></a>';
        } else {
          var siteUrl = shop.source_url ? safeUrl(shop.source_url) : null;
          if (siteUrl) {
            html += '<a class="site-btn" href="' + esc(siteUrl) + '" target="_blank" rel="noopener noreferrer">'
              + LINK_SVG + '<span>公式サイト</span></a>';
          }
        }
        html += '</p>';
        if (openNowActive(t) && !closedCard && typeof shop.lat === "number") {
          var near = [];
          SHOPS.forEach(function (s) {
            if (s.id === shop.id) return;
            if (typeof s.lat !== "number" || typeof s.lng !== "number") return;
            if (stateOf(s, t, tempSet) !== "open") return;
            if (!isOpenNow(s)) return;
            near.push({ shop: s, dist: distKm(shop, s) });
          });
          near.sort(function (a, b) { return a.dist - b.dist; });
          near = near.slice(0, 3);
          if (near.length) {
            html += '<p class="nearby-title">近くで営業中のお店</p>';
            near.forEach(function (n) {
              var nri = remainInfo(n.shop, t);
              var meta = esc(n.shop.town) + '・約' + n.dist.toFixed(1) + 'km';
              if (nri) meta += '・' + nri.label + ' ' + fmtDur(nri.mins);
              html += '<button type="button" class="nearby-row" data-id="' + esc(n.shop.id) + '">'
                + '<span class="n-name">' + esc(n.shop.name) + '</span>'
                + '<span class="n-meta">' + meta + '</span></button>';
            });
          }
        }
        html += '</article>';
        return html;
      }
      function updateSheetDetail() {
        if (!sheetDetailEl) return;
        var shop = null;
        if (selectedId) {
          for (var i = 0; i < SHOPS.length; i++) {
            if (SHOPS[i].id === selectedId) { shop = SHOPS[i]; break; }
          }
        }
        if (!shop) {
          sheetDetailEl.innerHTML = "";
          sheetDetailEl.hidden = true;
        } else {
          sheetDetailEl.innerHTML = sheetDetailHTML(shop);
          sheetDetailEl.hidden = false;
        }
        listColEl.setAttribute("data-detail", shop ? "1" : "0");
      }
      sheetDetailEl.addEventListener("click", function (ev) {
        if (ev.target.closest && ev.target.closest(".sheet-detail-close")) {
          selectedId = null;
          hidePopup();
          highlightRow(null, false);
          if (mapHandle && typeof mapHandle.selectPlace === "function") mapHandle.selectPlace(null);
          updateSheetDetail();
          return;
        }
        var row = ev.target.closest ? ev.target.closest(".nearby-row") : null;
        if (row) {
          var id = row.getAttribute("data-id");
          var idx = -1;
          currentPinShops.forEach(function (s, i) { if (s.id === id) idx = i; });
          selectedId = id;
          if (idx >= 0) {
            if (mapHandle && typeof mapHandle.selectPlace === "function") mapHandle.selectPlace(idx);
            highlightRow(idx, false);
          }
          updateSheetDetail();
        }
      });

      // ハンドルのドラッグで高さを変え、離した位置に一番近い段階へ吸着させる。タップは段階を順に切り替える
      var suppressHandleClick = false;
      sheetHandleEl.addEventListener("pointerdown", function (ev) {
        if (!isNarrow()) return;
        sheetDrag = { y: ev.clientY, h: listColEl.offsetHeight, moved: false };
        try { sheetHandleEl.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        listColEl.classList.add("dragging");
      });
      sheetHandleEl.addEventListener("pointermove", function (ev) {
        if (!sheetDrag) return;
        var dy = sheetDrag.y - ev.clientY;
        if (Math.abs(dy) > 4) sheetDrag.moved = true;
        var hs = sheetHeights();
        var h = Math.min(Math.max(sheetDrag.h + dy, hs.collapsed), hs.full);
        listColEl.style.height = h + "px";
        wrapEl.style.setProperty("--sheet-h", h + "px");
      });
      function endSheetDrag() {
        if (!sheetDrag) return;
        var wasMoved = sheetDrag.moved;
        sheetDrag = null;
        listColEl.classList.remove("dragging");
        if (wasMoved) {
          suppressHandleClick = true;
          setTimeout(function () { suppressHandleClick = false; }, 150);
          var hs = sheetHeights();
          var cur = listColEl.offsetHeight;
          var best = "collapsed", bestD = Infinity;
          [["collapsed", hs.collapsed], ["mid", hs.mid], ["full", hs.full]].forEach(function (p) {
            var d = Math.abs(cur - p[1]);
            if (d < bestD) { bestD = d; best = p[0]; }
          });
          setSheetState(best);
        }
      }
      sheetHandleEl.addEventListener("pointerup", endSheetDrag);
      sheetHandleEl.addEventListener("pointercancel", endSheetDrag);
      sheetHandleEl.addEventListener("click", function () {
        if (suppressHandleClick) return;
        if (isNarrow()) cycleSheet();
      });
      // 畳んだ行（サマリ部分を含む見出し全体）のタップでも中段へ上げる
      sheetHeadEl.addEventListener("click", function () {
        if (suppressHandleClick) return;
        if (isNarrow() && sheetState === "collapsed") setSheetState("mid");
      });
      window.addEventListener("resize", function () {
        syncSearchExtra();
        if (isNarrow() && !sheetDrag) applySheet(false);
      });

      // 現在地ボタン: 位置情報を取得し、地図の中心を現在地へ移す（近い順の並び替えとも位置を共有）
      var locateBtn = document.getElementById("locate-btn");
      locateBtn.addEventListener("click", function () {
        if (!navigator.geolocation) return;
        geoRequested = true;
        navigator.geolocation.getCurrentPosition(function (pos) {
          userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          mapCenter = { lat: userPos.lat, lng: userPos.lng };
          render();
        }, function () { /* 取得できない場合は何もしない */ },
        { timeout: 8000, maximumAge: 600000 });
      });

      // ---- 画面幅に応じて要素の置き場所を切り替える ----
      // 並び順セレクト: スマホ幅では結果行の右側へ、広い画面ではコントロール帯へ
      // 臨時休業ボックス: 一覧カラムの先頭（スマホ幅では全開時の一覧の先頭になる）
      // ジャンルチップ: スマホ幅では曜日ボタンと同じ1段の横スクロール行へ
      // 件数・並び順の行と注意書き: スマホ幅ではボトムシートの中へ
      function placeSort() {
        if (mobileMq.matches) {
          if (sortWrapEl.parentNode !== resultRowEl) resultRowEl.appendChild(sortWrapEl);
        } else {
          if (sortWrapEl.parentNode !== controlsEl) controlsEl.appendChild(sortWrapEl);
        }
      }
      function placeStatus() {
        if (mobileMq.matches) {
          if (statusEl.parentNode !== listColEl) {
            listColEl.insertBefore(statusEl, cardsEl);
          }
        } else {
          if (statusEl.parentNode !== listColEl) {
            listColEl.insertBefore(statusEl, listColEl.firstChild);
          }
        }
      }
      function placeResponsive() {
        if (mobileMq.matches) {
          listColEl.setAttribute("data-sheet", sheetState);
          if (chipsEl.parentNode !== daysEl) daysEl.appendChild(chipsEl);
          if (resultRowEl.parentNode !== sheetHeadEl) sheetHeadEl.appendChild(resultRowEl);
          if (footerEl.parentNode !== listColEl) listColEl.appendChild(footerEl);
        } else {
          if (chipsEl.parentNode !== controlsEl) {
            controlsEl.insertBefore(chipsEl, sortWrapEl.parentNode === controlsEl ? sortWrapEl : null);
          }
          if (resultRowEl.parentNode !== wrapEl) wrapEl.insertBefore(resultRowEl, layoutEl);
          if (footerEl.parentNode !== wrapEl) wrapEl.appendChild(footerEl);
          listColEl.style.height = "";
          listColEl.removeAttribute("data-sheet");
        }
        placeSort();
        placeStatus();
        syncSearchExtra();
        if (mobileMq.matches) applySheet(false);
      }
      placeResponsive();
      if (mobileMq.addEventListener) mobileMq.addEventListener("change", placeResponsive);
      else if (mobileMq.addListener) mobileMq.addListener(placeResponsive);

      loadShops();
