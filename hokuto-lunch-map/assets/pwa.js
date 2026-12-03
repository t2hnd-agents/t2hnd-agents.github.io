// PWA: Service Worker 登録、更新通知、インストール案内（scope は /hokuto-lunch-map/ のみ）
(function () {
  var DAY = 24 * 60 * 60 * 1000;
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  var isStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;

  // ---- 更新通知 ----
  var updateBar = document.getElementById("update-bar");
  var updateBtn = document.getElementById("update-btn");
  var waitingWorker = null;
  var updateRequested = false; // 「更新」を押したタブだけが再読み込みする
  function showUpdate(worker) {
    waitingWorker = worker;
    if (updateBar) updateBar.hidden = false;
  }
  if (updateBtn) {
    updateBtn.addEventListener("click", function () {
      if (!waitingWorker) return;
      updateBtn.disabled = true;
      updateRequested = true;
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
    });
  }

  if ("serviceWorker" in navigator) {
    var hadController = !!navigator.serviceWorker.controller;
    var reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      // 初回インストール時（以前は SW なし）は再読み込みしない。
      // 別のタブで更新が適用されたときも、このタブは再読み込みしない（地図操作を途切れさせない）。次に開き直したとき最新になる
      if (!hadController || reloading) return;
      if (!updateRequested) { if (updateBar) updateBar.hidden = true; return; }
      reloading = true;
      window.location.reload();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { scope: "./" }).then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
        reg.addEventListener("updatefound", function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", function () {
            if (nw.state === "installed" && navigator.serviceWorker.controller) showUpdate(nw);
          });
        });
        // 開きっぱなしでも更新を拾う
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") reg.update().catch(function () {});
        });
      }).catch(function () { /* 登録できなくても通常のページとして動く */ });
    });
  }

  // ---- インストール案内 ----
  var box = document.getElementById("install-box");
  var text = document.getElementById("install-text");
  var addBtn = document.getElementById("install-btn");
  var closeBtn = document.getElementById("install-close");
  if (!box || isStandalone) return;

  // 訪問回数（2回目以降の訪問で案内を出す）
  var visits = parseInt(lsGet("hlm:visits") || "0", 10) || 0;
  visits += 1;
  lsSet("hlm:visits", String(visits));

  var dismissedAt = parseInt(lsGet("hlm:install-dismissed") || "0", 10) || 0;
  var snoozed = dismissedAt && (Date.now() - dismissedAt) < 30 * DAY;

  var deferredPrompt = null;
  function hideBox() { box.hidden = true; }
  function dismiss() {
    lsSet("hlm:install-dismissed", String(Date.now()));
    hideBox();
  }
  if (closeBtn) closeBtn.addEventListener("click", dismiss);

  window.addEventListener("beforeinstallprompt", function (ev) {
    ev.preventDefault();
    deferredPrompt = ev;
    if (visits >= 2 && !snoozed) {
      if (text) text.textContent = "ホーム画面に追加すると、アプリのようにすぐ開けます。";
      if (addBtn) addBtn.hidden = false;
      box.hidden = false;
    }
  });
  if (addBtn) {
    addBtn.addEventListener("click", function () {
      if (!deferredPrompt) return;
      var p = deferredPrompt;
      deferredPrompt = null;
      hideBox();
      p.prompt();
      if (p.userChoice) p.userChoice.then(function (c) {
        if (c && c.outcome !== "accepted") lsSet("hlm:install-dismissed", String(Date.now()));
      });
    });
  }
  window.addEventListener("appinstalled", hideBox);

  // iOS Safari: 案内は一度だけ（standalone でないときのみ）
  var ua = window.navigator.userAgent || "";
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1);
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (isIOS && isSafari && !lsGet("hlm:ios-hint-shown")) {
    lsSet("hlm:ios-hint-shown", "1");
    if (text) text.textContent = "「共有」ボタン → 「ホーム画面に追加」で、アプリのように開けます。";
    if (addBtn) addBtn.hidden = true;
    box.hidden = false;
  }
})();
