/*C3-MHC-BEGIN*/
/* C3 Mile High Club - mod menu. F2 / Insert / the C3 tab.  Single-player helper.
   MENU tab:   cash, hearts, club members, crew trust and tier.
   SCENES tab: plays ANY scene in the game's own theatre, unlocked or not.
   Appended to the end of game.js by the installer (so it can use the game's own functions).
   TO EDIT: change the MENU_ITEMS list below. Each line is one button. */
;(function () {
  try {
    var ROOMS = ["lav", "cabin", "cockpit"];
    var state = { tab: "menu", girl: null, room: "all", topUp: false };
    var forced = null;
    var CASH_CAP = 2000000000;      /* the game truncates cash to 32 bits in places, so stay under 2^31 */
    var COUNT_CAP = 999999;
    var TOP_UP_TO = 1000000000;

    /* ---------- small helpers ---------- */
    function say(msg) {
      try { if (typeof toast === "function") { toast(msg); return; } } catch (e) {}
      var d = document.createElement("div"); d.textContent = msg;
      d.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483647;background:#1c0208;color:#ff2a3d;border:1px solid #ff2a3d;padding:6px 12px;font:12px Consolas,monospace";
      document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3500);
    }
    function inFlight() { return (typeof flying !== "undefined" && flying) || (typeof F !== "undefined" && F); }
    function ground() { if (inFlight()) { say("LAND FIRST: EDIT ON THE GROUND"); return false; } return true; }
    function num(n) { return (Number(n) || 0).toLocaleString("en-US"); }
    function save() { try { dSave(); } catch (e) {} }

    function bump(key, n, cap, label) {
      if (!ground()) return;
      D[key] = Math.min(cap, Math.max(0, (Number(D[key]) || 0) + n));
      save(); say(label + ": " + num(D[key])); refreshReadout();
    }
    function setVal(key, v, label) {
      if (!ground()) return;
      D[key] = v; save(); say(label + ": " + num(D[key])); refreshReadout();
    }
    function maxCrew() {
      if (!ground()) return;
      var top = (typeof MAX_TIER !== "undefined") ? MAX_TIER : 3, n = 0;
      Object.keys(D.crew || {}).forEach(function (g) {
        var c = D.crew[g]; if (!c) return;
        c.trust = 100; c.tier = Math.max(c.tier || 1, top); n++;
      });
      save(); say("MAX TRUST AND TIER FOR " + n + " GIRLS");
    }

    /* ---------- THE MENU: edit here ----------
       {t:"head", label}   section title        {t:"info", label, get:fn}   live readout
       {t:"btn", label, run}   a button         {t:"topup"}   keep-cash-topped-up checkbox      */
    var MENU_ITEMS = [
      { t: "head", label: "Cash" },
      { t: "info", label: "Cash", get: function () { return "$" + num(D.cash); } },
      { t: "btn", label: "+10K",  run: function () { bump("cash", 1e4, CASH_CAP, "CASH"); } },
      { t: "btn", label: "+100K", run: function () { bump("cash", 1e5, CASH_CAP, "CASH"); } },
      { t: "btn", label: "+1M",   run: function () { bump("cash", 1e6, CASH_CAP, "CASH"); } },
      { t: "btn", label: "+100M", run: function () { bump("cash", 1e8, CASH_CAP, "CASH"); } },
      { t: "btn", label: "SET MAX", run: function () { setVal("cash", CASH_CAP, "CASH"); } },
      { t: "topup" },

      { t: "head", label: "Hearts" },
      { t: "info", label: "Hearts", get: function () { return num(D.hearts); } },
      { t: "btn", label: "+10",   run: function () { bump("hearts", 10, COUNT_CAP, "HEARTS"); } },
      { t: "btn", label: "+100",  run: function () { bump("hearts", 100, COUNT_CAP, "HEARTS"); } },
      { t: "btn", label: "+1000", run: function () { bump("hearts", 1000, COUNT_CAP, "HEARTS"); } },
      { t: "btn", label: "SET 999", run: function () { setVal("hearts", 999, "HEARTS"); } },

      { t: "head", label: "Club members" },
      { t: "info", label: "Club", get: function () { return num(D.club); } },
      { t: "btn", label: "+10",   run: function () { bump("club", 10, COUNT_CAP, "CLUB"); } },
      { t: "btn", label: "+100",  run: function () { bump("club", 100, COUNT_CAP, "CLUB"); } },
      { t: "btn", label: "+1000", run: function () { bump("club", 1000, COUNT_CAP, "CLUB"); } },
      { t: "btn", label: "SET 999", run: function () { setVal("club", 999, "CLUB"); } },

      { t: "head", label: "Crew" },
      { t: "btn", label: "Max trust + tier, all girls", run: maxCrew }
    ];

    /* ---------- scene viewer ---------- */
    function girls() {
      var ids = (typeof TRIO !== "undefined" ? TRIO.slice() : ["mei", "june", "coco"]);
      try { if (typeof hired === "function") ids = ids.concat(hired()); } catch (e) {}
      return ids.filter(function (g) { return SCENE_ART[g + "-lav-1"]; });
    }
    function nameOf(a) { try { return CREW[a].name; } catch (e) { return a.toUpperCase(); } }
    function listFor(a) {
      var re = new RegExp("^" + a + "-(lav|cabin|cockpit)-(\\d+)([a-z]*)$"), out = [];
      Object.keys(SCENE_ART).forEach(function (k) {
        var m = re.exec(k);
        if (m) out.push({ a: a, room: m[1], t: +m[2], v: m[3] });
      });
      out.sort(function (x, y) {
        return ROOMS.indexOf(x.room) - ROOMS.indexOf(y.room) || x.t - y.t || (x.v < y.v ? -1 : x.v > y.v ? 1 : 0);
      });
      out.forEach(function (e, i) { e.n = i + 1; });
      return out;
    }
    function entry(e) { return e.v ? [e.a, e.room, e.t, "pt:" + e.room + "-" + e.t + e.v] : [e.a, e.room, e.t]; }

    var prevList = thList;
    thList = function () { return forced ? forced : prevList.apply(this, arguments); };

    function play(list, i) {
      try {
        if (inFlight()) { say("LAND FIRST: SCENES PLAY ON THE GROUND"); return; }
        var all = list.map(entry), e = list[i];
        forced = all;
        thOpen(e.a, e.room, e.t, all[i][3]);
        forced = null;
        panel.style.display = "none";
      } catch (err) { forced = null; say("COULD NOT PLAY: " + (err && err.message)); }
    }
    function unlockAll() {
      var n = 0;
      girls().forEach(function (a) {
        listFor(a).forEach(function (e) { var k = a + "-" + e.room + "-" + e.t + e.v; if (!D.scenes[k]) { D.scenes[k] = 1; n++; } });
      });
      try { SCENE_CAT.forEach(function (s) { if (s && s.id && !D.scenes[s.id]) { D.scenes[s.id] = 1; n++; } }); } catch (e) {}
      try { D.galSeen = Object.keys(D.scenes).length; } catch (e) {}
      save(); say("MARKED " + n + " SCENES AS UNLOCKED");
    }

    /* keep cash topped up (only on the ground) */
    setInterval(function () {
      if (!state.topUp || inFlight()) return;
      try { if ((Number(D.cash) || 0) < TOP_UP_TO) { D.cash = TOP_UP_TO; save(); refreshReadout(); } } catch (e) {}
    }, 1000);

    /* ---------- UI ---------- */
    var panel = document.createElement("div");
    panel.style.cssText = "position:fixed;top:12px;right:12px;z-index:2147483646;width:330px;max-height:92vh;overflow-y:auto;" +
      "background:linear-gradient(180deg,rgba(26,2,6,.97),rgba(8,0,2,.97));color:#ffd6da;font:12px/1.4 Consolas,'Cascadia Mono','Courier New',monospace;" +
      "border:1px solid #ff2a3d;box-shadow:0 0 14px rgba(255,30,60,.55),inset 0 0 24px rgba(255,30,60,.12);" +
      "clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px));padding:12px;display:none;user-select:none;";
    var css = document.createElement("style");
    css.textContent =
      ".c3b{background:linear-gradient(180deg,#3a0610,#1c0208);color:#ff6b7a;border:1px solid #ff2a3d;padding:4px 8px;margin:2px;cursor:pointer;font:inherit;text-transform:uppercase}" +
      ".c3b:hover{background:#ff2a3d;color:#000;box-shadow:0 0 10px #ff2a3d}" +
      ".c3b.on{background:#ff2a3d;color:#000}" +
      ".c3h{margin:0 0 8px;font-size:14px;color:#ff2a3d;letter-spacing:3px;text-shadow:0 0 8px #ff2a3d;display:flex;justify-content:space-between}" +
      ".c3s{margin:10px 0 4px;font-size:11px;color:#ff2a3d;letter-spacing:2px;border-bottom:1px solid #7a1220}" +
      ".c3d{opacity:.55;font-size:10px;margin-top:8px}" +
      ".c3g{display:flex;flex-wrap:wrap}" +
      ".c3i b{color:#fff;text-shadow:0 0 6px #ff2a3d}" +
      ".c3l{display:block;margin:3px 0;cursor:pointer}";
    document.head.appendChild(css);
    document.body.appendChild(panel);

    var readouts = [];
    function refreshReadout() {
      readouts.forEach(function (r) { try { r.node.textContent = r.get(); } catch (e) { r.node.textContent = "?"; } });
    }
    function el(tag, cls, text) {
      var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e;
    }
    function btn(label, fn, on) { var b = el("button", "c3b" + (on ? " on" : ""), label); b.onclick = fn; return b; }

    function renderMenu() {
      MENU_ITEMS.forEach(function (it) {
        if (it.t === "head") { panel.appendChild(el("div", "c3s", "// " + it.label.toUpperCase())); }
        else if (it.t === "info") {
          var d = el("div", "c3i"); d.appendChild(document.createTextNode(it.label + ": "));
          var b = el("b", "", ""); d.appendChild(b); panel.appendChild(d);
          readouts.push({ node: b, get: it.get });
        }
        else if (it.t === "btn") { panel.appendChild(btn(it.label, function () { try { it.run(); } catch (e) { say("ERROR: " + e.message); } })); }
        else if (it.t === "topup") {
          var l = el("label", "c3l"), c = document.createElement("input"); c.type = "checkbox"; c.checked = state.topUp;
          c.onchange = function () { state.topUp = c.checked; };
          l.appendChild(c); l.appendChild(document.createTextNode(" Keep cash topped up (1B, on the ground)")); panel.appendChild(l);
        }
      });
      refreshReadout();
      panel.appendChild(el("div", "c3d", "Land first: changes made mid-flight get overwritten when the flight ends."));
    }

    function renderScenes() {
      var gs = girls();
      if (!state.girl || gs.indexOf(state.girl) < 0) state.girl = gs[0];
      var L = listFor(state.girl), shown = L.filter(function (e) { return state.room === "all" || e.room === state.room; });
      panel.appendChild(el("div", "c3s", "// GIRL"));
      var g1 = el("div", "c3g");
      gs.forEach(function (a) { g1.appendChild(btn(nameOf(a), function () { state.girl = a; render(); }, a === state.girl)); });
      panel.appendChild(g1);
      panel.appendChild(el("div", "c3s", "// ROOM"));
      var g2 = el("div", "c3g");
      ["all"].concat(ROOMS).forEach(function (r) { g2.appendChild(btn(r, function () { state.room = r; render(); }, r === state.room)); });
      panel.appendChild(g2);
      panel.appendChild(el("div", "c3s", "// SCENES (" + shown.length + " of " + L.length + ")"));
      panel.appendChild(btn("▶ Play all in order", function () { play(shown, 0); }));
      var g3 = el("div", "c3g");
      shown.forEach(function (e, i) {
        var b = btn(String(e.n), function () { play(shown, i); });
        b.title = e.room.toUpperCase() + " tier " + e.t + e.v; g3.appendChild(b);
      });
      panel.appendChild(g3);
      panel.appendChild(el("div", "c3s", "// SAVE"));
      panel.appendChild(btn("Mark all unlocked in save", unlockAll));
      panel.appendChild(el("div", "c3d", "Land first. In the player: arrows = next/previous, Esc = back."));
    }

    function render() {
      panel.innerHTML = ""; readouts = [];
      var h = el("div", "c3h"); h.innerHTML = "<span>&#9650; C3 MILE HIGH CLUB</span><span class='c3d' style='margin:0'>F2 hide</span>";
      panel.appendChild(h);
      var tabs = el("div", "c3g");
      tabs.appendChild(btn("Menu", function () { state.tab = "menu"; render(); }, state.tab === "menu"));
      tabs.appendChild(btn("Scenes", function () { state.tab = "scenes"; render(); }, state.tab === "scenes"));
      panel.appendChild(tabs);
      if (state.tab === "menu") renderMenu(); else renderScenes();
      panel.appendChild(el("div", "c3d", "Made by C3"));
    }
    ["keydown", "keyup", "mousedown"].forEach(function (n) { panel.addEventListener(n, function (e) { e.stopPropagation(); }); });

    var poll = null;
    function toggle() {
      var show = panel.style.display === "none";
      if (show) { render(); poll = setInterval(refreshReadout, 700); }
      else if (poll) { clearInterval(poll); poll = null; }
      panel.style.display = show ? "block" : "none";
    }
    function onKey(e) { if (e.key === "F2" || e.code === "F2" || e.key === "Insert") { e.preventDefault(); toggle(); } }
    window.addEventListener("keydown", onKey, true);
    /* the game's screens live in iframes, which take the keyboard focus: listen inside them too */
    setInterval(function () {
      try {
        document.querySelectorAll("iframe").forEach(function (f) {
          try { var w = f.contentWindow; if (w && !w.__c3Hooked) { w.__c3Hooked = true; w.addEventListener("keydown", onKey, true); } } catch (e) {}
        });
      } catch (e) {}
    }, 500);

    var tab = el("button", "", "C3");
    tab.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483646;opacity:.7;background:#1c0208;color:#ff2a3d;border:1px solid #ff2a3d;padding:4px 8px;font:12px Consolas,monospace;cursor:pointer;box-shadow:0 0 8px #ff2a3d";
    tab.onclick = toggle; document.body.appendChild(tab);
    say("C3 MILE HIGH CLUB LOADED (F2, Insert, or the C3 tab)");
  } catch (err) {
    try {
      var d = document.createElement("div"); d.textContent = "C3 MOD ERROR: " + (err && err.message);
      d.style.cssText = "position:fixed;left:8px;top:8px;z-index:2147483647;background:#8a1c1c;color:#fff;padding:6px 10px;font:12px sans-serif";
      document.body.appendChild(d);
    } catch (e2) {}
  }
})();
/*C3-MHC-END*/
