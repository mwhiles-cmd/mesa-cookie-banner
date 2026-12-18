/*
 * MESA cookie consent banner for Wix sites
 * Uses Wix's own consent system (window.consentPolicyManager), so Wix Analytics,
 * Google Analytics, Google Ads and Facebook Pixel integrations follow the visitor's choice.
 *
 * Model: US opt-out. Tracking runs by default; the banner informs visitors and lets them
 * decline. The banner shows until the visitor makes a choice.
 *
 * Options (attributes on the <script> tag):
 *   data-accent   Button color, e.g. "#6E6E6E" (default grey)
 *   data-privacy  Privacy policy link. Leave it off: the banner uses the site's own
 *                 footer Privacy Policy link, and falls back to "/privacy-policy"
 *   data-floating "false" to hide the small "Cookie settings" button after a choice
 *
 * A footer link can reopen the settings: link it to  #cookie-settings
 */
(function () {
  if (window.__mesaCookieBanner) return;
  window.__mesaCookieBanner = true;

  var script = document.currentScript || {};
  var data = script.dataset || {};
  var ACCENT = data.accent || "#6E6E6E";
  var PRIVACY_SET = /^https?:/i.test(data.privacy || "") ? data.privacy : "";
  var FLOATING = data.floating !== "false";

  var TEXT = {
    title: "We value your privacy",
    body: "We use cookies to improve your experience and our advertising.",
    privacy: "Privacy Policy",
    accept: "Accept All",
    decline: "Decline",
    customize: "Customize",
    save: "Save Choices",
    settings: "Cookie settings",
    cats: [
      { key: "essential", name: "Essential", desc: "Needed for the site to work, like security and page loading. These are always on.", locked: true },
      { key: "functional", name: "Functional", desc: "Remember your choices and support features like chat and embedded maps." },
      { key: "analytics", name: "Analytics", desc: "Help us see which pages are visited so we can improve the site." },
      { key: "advertising", name: "Advertising", desc: "Measure our ads and show you more relevant ones. Also covers sharing data with ad partners." }
    ]
  };

  var root, shadow, panel, floatBtn;

  // Small cookie icon for the "Cookie settings" button
  var COOKIE_SVG =
    '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
      '<path d="M32 4a28 28 0 1 0 28 28 9 9 0 0 1-9-9 9 9 0 0 1-9-9 9 9 0 0 1-10-10z" fill="#9A9A9A" stroke="#6E6E6E" stroke-width="2"/>' +
      '<circle cx="22" cy="24" r="4" fill="#444444"/>' +
      '<circle cx="36" cy="38" r="4.5" fill="#444444"/>' +
      '<circle cx="20" cy="42" r="3.5" fill="#444444"/>' +
      '<circle cx="44" cy="48" r="3" fill="#444444"/>' +
      '<circle cx="30" cy="52" r="2.5" fill="#444444"/>' +
    '</svg>';

  function whenReady(cb) {
    if (window.consentPolicyManager) return cb(window.consentPolicyManager);
    window.addEventListener("consentPolicyManagerReady", function () {
      cb(window.consentPolicyManager);
    }, { once: true });
  }

  function current(m) {
    try { return m.getCurrentConsentPolicy() || {}; } catch (e) { return {}; }
  }

  function save(m, policy) {
    // advertising also controls sharing data with third parties (CCPA "sale/share")
    policy.dataToThirdParty = policy.advertising;
    try { m.setConsentPolicy(policy, function () {}, function () {}); } catch (e) {}
    hide();
    showFloating();
  }

  function css() {
    return [
      ":host{all:initial}",
      "*{box-sizing:border-box;font-family:inherit}",
      ".wrap{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;justify-content:center;padding:10px;font-family:Helvetica,Arial,sans-serif;pointer-events:none}",
      ".card{pointer-events:auto;width:100%;max-width:860px;background:#111;color:#fff;border-left:4px solid " + ACCENT + ";border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.35);padding:10px 14px;display:flex;gap:16px;align-items:center}",
      ".txt{flex:1;min-width:0}",
      "h2{display:none}",
      "p{margin:0;font-size:13px;line-height:1.4;color:#E6E6E6}",
      "a{color:#fff;text-decoration:underline}",
      ".btns{display:flex;gap:8px;flex-shrink:0;align-items:center}",
      "button{cursor:pointer;font-size:11px;font-weight:700;letter-spacing:.3px;text-transform:uppercase;border-radius:3px;padding:4px 9px;border:1px solid " + ACCENT + ";background:transparent;color:#fff;white-space:nowrap}",
      "button.primary{background:" + ACCENT + "}",
      "button.link{border:none;padding:4px 4px;text-decoration:underline;text-transform:none;font-weight:400;letter-spacing:0}",
      "button:focus-visible{outline:2px solid #fff;outline-offset:2px}",
      ".prefs{margin-top:10px;display:none;border-top:1px solid #333;padding-top:6px}",
      ".prefs.open{display:block}",
      ".row{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;padding:6px 0}",
      ".row b{font-size:13px}",
      ".row span{display:block;font-size:12px;color:#C8C8C8;margin-top:2px}",
      ".sw{position:relative;width:44px;height:24px;flex-shrink:0}",
      ".sw input{opacity:0;width:0;height:0}",
      ".sl{position:absolute;inset:0;background:#444;border-radius:24px;transition:.2s;cursor:pointer}",
      ".sl:before{content:'';position:absolute;width:18px;height:18px;left:3px;top:3px;background:#fff;border-radius:50%;transition:.2s}",
      "input:checked+.sl{background:#8A8A8A}",
      "input:checked+.sl:before{transform:translateX(20px)}",
      "input:disabled+.sl{opacity:.6;cursor:default}",
      "input:focus-visible+.sl{outline:2px solid #fff;outline-offset:2px}",
      ".card.expanded{flex-direction:column;align-items:stretch;max-height:calc(100vh - 20px);overflow-y:auto}",
      ".card.expanded .btns{justify-content:flex-end}",
      ".fl{position:fixed;left:14px;bottom:14px;z-index:2147483000;width:24px;height:24px;padding:0;border:none;border-radius:50%;background:transparent;opacity:.5;line-height:0;transition:opacity .2s,transform .2s}",
      ".fl:hover,.fl:focus-visible{opacity:1;transform:scale(1.08)}",
      ".fl svg{width:24px;height:24px;display:block}",
      "@media (max-width:760px){.wrap{padding:8px}.card{flex-direction:column;align-items:stretch;gap:8px;padding:10px 12px}.btns{justify-content:flex-end}p{font-size:12px}}"
    ].join("");
  }

  // Use the site's own Privacy Policy link, so it is right on every site and address
  function privacyLink() {
    if (PRIVACY_SET) return PRIVACY_SET;
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      if (/privacy/i.test(links[i].getAttribute("href") || "")) return links[i].href;
    }
    return "/privacy-policy";
  }

  function build(m) {
    var PRIVACY = privacyLink();
    root = document.createElement("div");
    root.id = "mesa-cookie-banner";
    document.body.appendChild(root);
    shadow = root.attachShadow({ mode: "open" });

    var style = document.createElement("style");
    style.textContent = css();
    shadow.appendChild(style);

    var wrap = document.createElement("div");
    wrap.className = "wrap";
    wrap.innerHTML =
      '<div class="card" role="dialog" aria-live="polite" aria-label="Cookie consent">' +
        '<div class="txt">' +
          "<h2>" + TEXT.title + "</h2>" +
          "<p>" + TEXT.body + ' <a href="' + PRIVACY + '">' + TEXT.privacy + "</a></p>" +
          '<div class="prefs" id="prefs"></div>' +
        "</div>" +
        '<div class="btns">' +
          '<button class="link" id="cust">' + TEXT.customize + "</button>" +
          '<button id="dec">' + TEXT.decline + "</button>" +
          '<button class="primary" id="acc">' + TEXT.accept + "</button>" +
        "</div>" +
      "</div>";
    shadow.appendChild(wrap);
    panel = wrap;

    var prefs = shadow.getElementById("prefs");
    prefs.innerHTML = TEXT.cats.map(function (c) {
      return '<div class="row"><div><b>' + c.name + "</b><span>" + c.desc + "</span></div>" +
        '<label class="sw"><input type="checkbox" data-k="' + c.key + '"' + (c.locked ? " checked disabled" : "") +
        ' aria-label="' + c.name + ' cookies"><span class="sl"></span></label></div>';
    }).join("");

    var card = shadow.querySelector(".card");
    var acc = shadow.getElementById("acc");
    var dec = shadow.getElementById("dec");
    var cust = shadow.getElementById("cust");

    acc.onclick = function () {
      save(m, { functional: true, analytics: true, advertising: true });
    };
    dec.onclick = function () {
      save(m, { functional: false, analytics: false, advertising: false });
    };
    cust.onclick = function () {
      if (!prefs.classList.contains("open")) {
        syncToggles(m);
        prefs.classList.add("open");
        card.classList.add("expanded");
        cust.textContent = TEXT.save;
        cust.className = "primary";
        acc.style.display = "none";
        dec.style.display = "none";
        var first = prefs.querySelector("input:not([disabled])");
        if (first) first.focus();
      } else {
        var p = {};
        prefs.querySelectorAll("input[data-k]").forEach(function (i) {
          if (i.dataset.k !== "essential") p[i.dataset.k] = i.checked;
        });
        save(m, p);
      }
    };
  }

  function syncToggles(m) {
    var cur = current(m);
    var pol = cur.policy || {};
    shadow.querySelectorAll("input[data-k]").forEach(function (i) {
      if (i.dataset.k === "essential") return;
      // Opt-out model: before any choice, everything shows as on
      i.checked = cur.defaultPolicy !== false ? true : pol[i.dataset.k] !== false;
    });
  }

  function resetPanel() {
    var prefs = shadow.getElementById("prefs");
    var card = shadow.querySelector(".card");
    var cust = shadow.getElementById("cust");
    prefs.classList.remove("open");
    card.classList.remove("expanded");
    cust.textContent = TEXT.customize;
    cust.className = "link";
    shadow.getElementById("acc").style.display = "";
    shadow.getElementById("dec").style.display = "";
  }

  function show(m, expanded) {
    if (!root) build(m);
    resetPanel();
    panel.style.display = "flex";
    if (floatBtn) floatBtn.style.display = "none";
    if (expanded) shadow.getElementById("cust").click();
  }

  function hide() {
    if (panel) panel.style.display = "none";
  }

  function showFloating() {
    if (!FLOATING) return;
    if (!floatBtn) {
      floatBtn = document.createElement("button");
      floatBtn.className = "fl";
      floatBtn.innerHTML = COOKIE_SVG;
      floatBtn.title = TEXT.settings;
      floatBtn.setAttribute("aria-label", "Open cookie settings");
      floatBtn.onclick = function () { whenReady(function (m) { show(m, true); }); };
      shadow.appendChild(floatBtn);
    }
    floatBtn.style.display = "block";
  }

  function init() {
    whenReady(function (m) {
      var cur = current(m);
      if (cur.defaultPolicy !== false) {
        // Honor Global Privacy Control browser signals (required in some US states)
        if (navigator.globalPrivacyControl === true) {
          if (!root) build(m);
          try { m.setConsentPolicy({ advertising: false, dataToThirdParty: false }, function () {}, function () {}); } catch (e) {}
        }
        show(m, false);
      } else {
        if (!root) build(m);
        hide();
        showFloating();
      }
    });

    // Any link to #cookie-settings (for example in the footer) reopens the settings
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href$="#cookie-settings"]');
      if (!a) return;
      e.preventDefault();
      whenReady(function (m) { show(m, true); });
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
