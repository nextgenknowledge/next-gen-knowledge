/* NextGen Knowledge: soft, money-themed page changes, a different one for each page.
   Loaded in <head>. Clicking a link to another page on this site fades the page to cream
   while a small animation plays, then the next page fades up.

     Home       stocks   a little chart line climbs
     About      coin     a gold coin flips
     Donate     cash     a dollar bill slides in
     Courses    savings  a coin drops into a jar that fills up
     Programs   receipt  a short receipt prints
     Fin City   skyline  little city buildings rise
     Team       card     a card swipes through
     Partners   vault    a vault dial spins
     the rest   stamp    an approved check pops in

   The look lives in site.css. People who ask for less motion get plain page changes. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var KEY = "ngk-vt";
  var COVER_MS = 520;
  var HOLD_MS = 60;
  var REVEAL_MS = 550;
  var PAGES = {
    "index.html": ["Home", "stocks"],
    "about.html": ["About", "coin"],
    "donate.html": ["Donate", "cash"],
    "courses.html": ["Courses", "savings"],
    "programs.html": ["Programs", "receipt"],
    "fin-city.html": ["Fin City", "skyline"],
    "stock-pitch.html": ["Stock Pitch", "stocks"],
    "team.html": ["Team", "card"],
    "partnerships.html": ["Partners", "vault"],
    "privacy.html": ["Privacy", "stamp"],
    "terms.html": ["Terms", "stamp"],
    "accessibility.html": ["Accessibility", "stamp"],
    "enroll.html": ["Enroll", "stamp"]
  };
  var THEMES = ["stocks", "coin", "cash", "savings", "receipt", "skyline", "card", "vault", "stamp"];

  /* ---- is this page arriving from a transition? cover it before anything paints ---- */
  var pending = null;
  try {
    pending = JSON.parse(sessionStorage.getItem(KEY) || "null");
    sessionStorage.removeItem(KEY);
  } catch (e) {}
  if (pending && (reduce || Date.now() - pending.t > 5000 || THEMES.indexOf(pending.theme) < 0)) pending = null;
  if (pending) document.documentElement.classList.add("vt-hold", "vt-hold-" + pending.theme);

  function rand(min, max) { return min + Math.random() * (max - min); }

  function pageFor(url) {
    var file = url.pathname.split("/").pop() || "index.html";
    return PAGES[file] || ["NextGen", "stamp"];
  }

  function label(theme, name) {
    switch (theme) {
      case "stocks": return name + ' <span class="up">&#9650; +' + rand(2, 24).toFixed(1) + "%</span>";
      case "card": return '<span class="ok">&#10003;</span> ' + name;
      default: return name;
    }
  }

  function parts(theme) {
    var h = "", i;
    if (theme === "stocks") {
      h = '<svg viewBox="0 0 112 84"><polyline pathLength="1" points="4,72 26,56 42,62 64,36 80,44 104,12"/><circle cx="104" cy="12" r="6"/></svg>';
    } else if (theme === "coin") {
      h = '<div class="vt-coin-face">$</div>';
    } else if (theme === "cash") {
      h = '<div class="vt-bill b2"></div><div class="vt-bill">$</div>';
    } else if (theme === "savings") {
      h = '<div class="vt-jar"></div><span class="vt-jar-coin"></span>';
    } else if (theme === "receipt") {
      h = '<div class="vt-slip"><i></i><i></i><i></i><b></b></div>';
    } else if (theme === "skyline") {
      var hs = [38, 62, 48, 80, 54, 30];
      h = '<div class="vt-city">';
      for (i = 0; i < hs.length; i++) h += '<i style="--h:' + hs[i] + "px;--d:" + i * 45 + 'ms"></i>';
      h += "</div>";
    } else if (theme === "card") {
      h = '<div class="vt-cc"><span></span></div>';
    } else if (theme === "vault") {
      h = '<div class="vt-dial"><i></i></div>';
    } else {
      h = '<div class="vt-mark">&#10003;</div>';
    }
    return '<div class="vt-motif">' + h + "</div>";
  }

  function overlay(theme, name, text, state) {
    var o = document.createElement("div");
    o.id = "ngk-vt";
    o.className = "vt vt-" + theme + (state ? " " + state : "");
    o.setAttribute("aria-hidden", "true");
    o.innerHTML = parts(theme) + '<div class="vt-label">' + text + "</div>";
    return o;
  }

  /* ---- reveal the page we just landed on ---- */
  function reveal() {
    var o = overlay(pending.theme, pending.name, pending.label, "");
    var root = document.documentElement;
    document.body.appendChild(o);
    root.classList.add("vt-arrive");
    root.classList.remove("vt-hold", "vt-hold-" + pending.theme);
    setTimeout(function () {
      o.classList.add("is-out");
      setTimeout(function () { o.remove(); root.classList.remove("vt-arrive"); }, REVEAL_MS + 150);
    }, HOLD_MS);
  }
  if (pending) {
    if (document.body) reveal();
    else document.addEventListener("DOMContentLoaded", reveal, { once: true });
  }

  /* ---- cover the page we're leaving ---- */
  function go(url) {
    if (document.getElementById("ngk-vt")) return;
    var page = pageFor(url), name = page[0], theme = page[1];
    var text = label(theme, name);
    document.body.appendChild(overlay(theme, name, text, "is-in"));
    try { sessionStorage.setItem(KEY, JSON.stringify({ theme: theme, name: name, label: text, t: Date.now() })); } catch (e) {}
    setTimeout(function () { location.href = url.href; }, COVER_MS);
  }

  document.addEventListener("click", function (e) {
    if (reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
    var url;
    try { url = new URL(a.getAttribute("href"), location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (!/(\.html|\/)$/.test(url.pathname)) return;                                      // pages only, not files
    if (url.pathname === location.pathname && url.search === location.search) return;   // same page or #anchor
    e.preventDefault();
    go(url);
  });

  /* ---- coming back with the Back button: drop any leftover cover ---- */
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    var o = document.getElementById("ngk-vt");
    if (o) o.remove();
    document.documentElement.className = document.documentElement.className.replace(/\bvt-(hold|arrive)(-\w+)?\b/g, "").trim();
  });
})();
