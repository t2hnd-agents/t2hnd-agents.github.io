/* WebMCP 実験: 読み取り専用の検索ツール find_lunch を1つ登録する（#44）
 *
 * - 有効になるのは URL に ?webmcp=1 が付いていて、ブラウザが document.modelContext を持つときだけ。
 *   通常のURLでは何もしない。非対応ブラウザや登録の失敗でも、地図は通常どおり動く。
 * - API は Chrome の公式ドキュメント（developer.chrome.com/docs/ai/webmcp）に合わせる:
 *   document.modelContext.registerTool({ name, description, inputSchema, execute, annotations })
 * - 読み込み済みの店舗データ（SHOPS）と app.js の stateOf() をそのまま使う。
 *   店舗データの再取得、画面・地図・選択曜日・位置情報・ストレージの書き換えはしない。
 * - app.js のあとに読み込む（app.js のトップレベルの変数と関数を参照する）。
 */
(function () {
  "use strict";
  var enabled = false;
  try { enabled = new URLSearchParams(location.search).get("webmcp") === "1"; } catch (e) { /* 無効のまま */ }
  if (!enabled) return;

  var MAX_RESULTS = 30;
  var STATE_LABELS = {
    open: "営業予定",
    temp: "本日臨時休業",
    cal: "カレンダーで休業",
    unknown: "曜日は要確認（営業日が不明）",
    off: "定休日"
  };

  function dataStatus() {
    // 取得中・取得失敗は「該当なし」や「営業」と区別して返す
    if (!shopsReady) {
      var errEl = document.getElementById("shops-error");
      return (errEl && !errEl.hidden) ? "error" : "loading";
    }
    return "ready";
  }

  function normDate(v) {
    if (v === "today" || v === "今日") return "today";
    if (v === "tomorrow" || v === "明日") return "tomorrow";
    return null;
  }

  // 呼び出し時点の日本時間（JST）の日付。ページを開いた時点の todayDate / todayISO は使わない（日付またぎ・端末のタイムゾーン対策）。
  // 年月日だけ JST で、時刻 0:00 の Date を返す（app.js の isoOf / addDays / dowNum はこの Date の年月日を読む）
  function jstToday() {
    var j = new Date(Date.now() + 9 * 3600000);
    return new Date(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate());
  }

  // 検索対象日。画面の選択ではなく、引数の日付と呼び出し時点の今日だけで決める
  function targetOf(kind, base) {
    var d = kind === "tomorrow" ? addDays(base, 1) : base;
    return { mode: "date", date: d, iso: isoOf(d), label: kind === "tomorrow" ? "明日" : "今日" };
  }

  // 休業レコードから臨時休業の店 id の集合を作る。app.js の renderTodayStatus と同じ照合（id 優先、無ければ店名。
  // id と店名が食い違う要素は店舗を特定できないものとして外す）。ただし today はページを開いた時点ではなく、呼び出し時点の日付を使う
  function closedIdsOf(record, iso) {
    var ids = {};
    if (!record || record.date !== iso || !Array.isArray(record.closed)) return ids;
    record.closed.forEach(function (it) {
      if (!it) return;
      var shop = null;
      if (it.id) {
        shop = SHOPS.filter(function (s) { return s.id === it.id; })[0] || null;
        if (shop && it.name && normShopName(shop.name) !== normShopName(it.name)) return;
      }
      if (!shop && it.name) shop = SHOPS.filter(function (s) { return s.name === it.name; })[0] || null;
      if (shop) ids[shop.id] = true;
    });
    return ids;
  }

  function hasCoords(shop) {
    return typeof shop.lat === "number" && isFinite(shop.lat) && typeof shop.lng === "number" && isFinite(shop.lng);
  }

  function linkOf(shop) {
    if (shop.ig) return "https://www.instagram.com/" + encodeURIComponent(shop.ig);
    return shop.source_url ? safeUrl(shop.source_url) : null;
  }

  function findLunch(args) {
    var kind = normDate(args && args.date);
    if (!kind) {
      return { status: "invalid_input", message: "date には today（今日）か tomorrow（明日）を指定してください。" };
    }
    var status = dataStatus();
    if (status !== "ready") {
      return {
        status: status,
        message: status === "loading"
          ? "店舗データを読み込み中です。少し待ってからもう一度呼んでください。検索結果が0件という意味ではありません。"
          : "店舗データを取得できませんでした。0件という意味ではなく、営業の有無も分かりません。"
      };
    }

    var keyword = (args && typeof args.keyword === "string" ? args.keyword : "").trim().toLowerCase();
    var words = keyword ? keyword.split(/\s+/) : [];
    var base = jstToday();
    var nowISO = isoOf(base);
    var t = targetOf(kind, base);
    // 臨時休業の反映は「今日」だけで、レコードの日付が呼び出し時点の今日（JST）のときだけ。
    // さらに、今回の取得（live）か前回保存分（cached）として確定している間だけ使う。
    // 再取得中・取得失敗で前回のレコードがメモリに残っていても判定と件数には使わない（temporary_closure_info の unavailable と一致させる）
    var tempUsable = kind === "today" && (statusLoadState === "live" || statusLoadState === "cached");
    var tempSet = tempUsable ? closedIdsOf(statusRecord, nowISO) : {};

    var matched = [];
    SHOPS.forEach(function (shop) {
      var hay = (shop.name + " " + shop.town + " " + shop.genre + " " + (shop.genre_group || "")).toLowerCase();
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) === -1) return;
      var st = stateOf(shop, t, tempSet);
      matched.push({ shop: shop, st: st });
    });
    // 営業予定を先に、その他は元の並びのまま
    var order = { open: 0, unknown: 1, temp: 2, cal: 2, off: 3 };
    matched = matched
      .map(function (m, i) { return { m: m, i: i }; })
      .sort(function (a, b) { return (order[a.m.st] - order[b.m.st]) || (a.i - b.i); })
      .map(function (x) { return x.m; });

    var counts = { open: 0, temp: 0, cal: 0, unknown: 0, off: 0 };
    matched.forEach(function (m) { counts[m.st] += 1; });

    var tempInfo;
    if (kind !== "today") tempInfo = "not_applicable"; // 臨時休業は当日分だけ取得している
    else if (statusLoadState !== "live" && statusLoadState !== "cached") tempInfo = "unavailable"; // 再取得中・取得失敗・未取得（手元に古いレコードが残っていても使わない）
    else if (!statusRecord || statusRecord.date !== nowISO) tempInfo = "stale"; // 前日以前の情報なので反映していない
    else tempInfo = statusLoadState === "cached" ? "cached" : "available"; // cached は前回保存分

    // 検索に実際に使うデータごとに取得元を決める（共通の offlineMode は見ない）
    var shopsCached = shopsLoadSource === "cached";
    var tempCached = kind === "today" && statusLoadState === "cached";
    var cached = shopsCached || tempCached;
    var notes = [];
    if (shopsCached) notes.push("店舗一覧は取得に失敗したため前回保存したデータです。営業予定は確定ではありません。");
    if (tempCached) notes.push("今日の臨時休業情報は前回保存したデータです。");
    if (tempInfo === "unavailable" || tempInfo === "stale" || tempInfo === "cached") {
      notes.push("今日の臨時休業情報が最新ではない（取得中・取得失敗・前回保存分・前日以前）ため、営業予定でも臨時休業の可能性があります。");
    }
    if (kind === "tomorrow") notes.push("明日の臨時休業は取得していません（カレンダー休業は反映済み）。");

    return {
      status: "ok",
      date: kind === "today" ? "今日" : "明日",
      date_iso: t.iso,
      keyword: keyword,
      data_source: cached ? "cached" : "live",
      shop_data_source: shopsCached ? "cached" : "live",
      temporary_closure_info: tempInfo,
      notes: notes,
      total_matches: matched.length,
      counts: {
        open: counts.open,
        temporary_closed: counts.temp,
        calendar_closed: counts.cal,
        days_unknown: counts.unknown,
        regular_off: counts.off
      },
      shops: matched.slice(0, MAX_RESULTS).map(function (m) {
        var s = m.shop;
        return {
          name: s.name,
          town: s.town,
          genre: s.genre,
          hours: s.hours || null,
          state: m.st,
          state_label: STATE_LABELS[m.st],
          temporary_closure_tracked: !!s.status_tracked, // 画面の追跡対象件数（TRACKED_COUNT）と同じ条件。省略・不明は追跡済みとして案内しない
          directions_url: hasCoords(s) ? directionsUrl(s) : null, // 緯度・経度が両方そろうときだけ
          link_url: linkOf(s)
        };
      }),
      truncated: matched.length > MAX_RESULTS
    };
  }

  var tool = {
    name: "find_lunch",
    title: "北杜ランチ検索",
    description: "北杜ランチマップの店を、キーワードと日付（今日・明日）で探す読み取り専用の検索。"
      + "営業判定は地図と同じ。state が open の店だけが営業予定で、temp（臨時休業）・cal（カレンダー休業）・"
      + "unknown（曜日不明）・off（定休日）は営業予定ではない。status が loading / error のときは該当なしではない。",
    inputSchema: {
      type: "object",
      properties: {
        keyword: {
          type: "string",
          description: "店名・地名・ジャンルのキーワード（例: 大泉 そば）。空白区切りの語はすべて含む店を探す。省略すると全店。"
        },
        date: {
          type: "string",
          enum: ["today", "tomorrow"],
          description: "today（今日）か tomorrow（明日）"
        }
      },
      required: ["date"]
    },
    annotations: { readOnlyHint: true },
    execute: function (args) {
      try { return findLunch(args || {}); }
      catch (e) { return { status: "error", message: "検索中にエラーが起きました。" }; }
    }
  };

  try {
    var mc = document.modelContext;
    if (mc && typeof mc.registerTool === "function") {
      var p = mc.registerTool(tool);
      if (p && typeof p.catch === "function") p.catch(function () { /* 登録に失敗しても通常どおり動く */ });
    }
  } catch (e) { /* 同期的に失敗しても通常どおり動く */ }
})();
