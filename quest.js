/* Project Quest — a small collection game that runs on the whole site.

   Landing on a project page scores that project; progress is kept in
   localStorage, so it is purely local and survives reloads. The same file
   does both jobs: on a project page it records the visit, on the home page
   it paints progress onto whatever markup that page happens to use.

   Cost is one localStorage read plus one attribute on <html>. The reward
   look is expressed entirely in CSS off that attribute, so there is no
   JavaScript animation loop and no work at all on a repeat visit.

   Markup hooks (any page can opt in, all are optional):
     [data-quest-slug="tickby"]  card for a project; gets data-found when seen
     [data-quest-count]          textContent = projects found
     [data-quest-total]          textContent = projects in total
     [data-quest-bar]            gets --p (0..1) for a progress bar
     [data-quest-reset]          click clears progress
   On <html>: data-quest="<n>", data-quest-done when everything is found,
   and data-quest-fresh on the single page view right after the last find.

   There is also an undocumented way in — see wireShortcut at the bottom. */

(function () {
    "use strict";

    var KEY = "ikar.quest.v1";
    var FRESH = KEY + ".fresh";
    var SLUGS = [
        "2d-battle-simulator",
        "rock-paper-scissors",
        "yogaratova",
        "star-crawl-creator",
        "clippy-clicker",
        "apr-apy-calculator",
        "tickby",
        "2dbattle-online"
    ];
    var TOTAL = SLUGS.length;
    var root = document.documentElement;

    function read() {
        try {
            var list = JSON.parse(localStorage.getItem(KEY) || "[]");
            if (!Array.isArray(list)) return [];
            return list.filter(function (slug) { return SLUGS.indexOf(slug) > -1; });
        } catch (e) {
            return [];
        }
    }

    function store(key, value) {
        try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
    }

    var page = location.pathname.split("/").pop().replace(/\.html$/, "");
    var found = read();
    var scored = false;

    /* Scoring: being on the page is the whole action. The find is handed to
       the next page through sessionStorage, so the home page can celebrate
       it once — hence it is neither read nor cleared here. */
    if (SLUGS.indexOf(page) > -1 && found.indexOf(page) === -1) {
        found.push(page);
        store(KEY, JSON.stringify(found));
        try { sessionStorage.setItem(FRESH, page); } catch (e) { /* ignore */ }
        scored = true;
    }

    var fresh = "";
    if (!scored) {
        try {
            fresh = sessionStorage.getItem(FRESH) || "";
            sessionStorage.removeItem(FRESH);
        } catch (e) { /* ignore */ }
    }

    /* Set before first paint so a completed page never flashes its old skin. */
    root.setAttribute("data-quest", String(found.length));
    if (found.length === TOTAL) {
        root.setAttribute("data-quest-done", "");
        if (fresh) root.setAttribute("data-quest-fresh", "");
    }

    function paint() {
        var i, nodes;

        nodes = document.querySelectorAll("[data-quest-count]");
        for (i = 0; i < nodes.length; i++) nodes[i].textContent = found.length;

        nodes = document.querySelectorAll("[data-quest-total]");
        for (i = 0; i < nodes.length; i++) nodes[i].textContent = TOTAL;

        nodes = document.querySelectorAll("[data-quest-bar]");
        for (i = 0; i < nodes.length; i++) {
            nodes[i].style.setProperty("--p", found.length / TOTAL);
        }

        nodes = document.querySelectorAll("[data-quest-slug]");
        for (i = 0; i < nodes.length; i++) {
            var slug = nodes[i].getAttribute("data-quest-slug");
            if (found.indexOf(slug) === -1) continue;
            nodes[i].setAttribute("data-found", "");
            if (slug === fresh) nodes[i].setAttribute("data-found-new", "");
        }

        var reset = document.querySelector("[data-quest-reset]");
        if (reset) {
            reset.addEventListener("click", function (event) {
                event.preventDefault();
                try {
                    localStorage.removeItem(KEY);
                    sessionStorage.removeItem(FRESH);
                } catch (e) { /* ignore */ }
                location.reload();
            });
        }

        wireShortcut();
        wirePreview();
    }

    /* The back door: five quick taps on the name at the top of the home
       page score every project at once. Nothing marks it — no cursor, no
       title, no hint in the markup — it is just there for whoever thinks
       to try it.

       Home pages only, in either language: on a project page the <h1> is
       the project's own title, and that must not be tappable into a win. */

    function wireShortcut() {
        if (page !== "index" && page !== "") return;
        var h1 = document.querySelector("h1");
        if (!h1) return;
        if (found.length === TOTAL) return;

        var taps = 0;
        var last = 0;

        h1.addEventListener("click", function () {
            var now = Date.now();
            taps = now - last < 1000 ? taps + 1 : 1;
            last = now;
            if (taps < 5) return;

            store(KEY, JSON.stringify(SLUGS));
            /* Hand the win to the reload the same way a real find does, so
               the stamp and the bonus blocks play their reveal once. */
            try { sessionStorage.setItem(FRESH, SLUGS[SLUGS.length - 1]); } catch (e) { /* ignore */ }
            location.reload();
        });
    }

    /* A second, quieter back door: on a project page, five quick taps on
       the page's own <h1> (the project title) reveals that page's bonus
       block without actually scoring anything. Nothing is written to
       storage, so the peek does not survive a reload — it just sets
       data-quest-preview on <html> for the CSS to key off, alongside
       data-quest-done. Safe to reuse the same element wireShortcut uses on
       the home page: on a project page, tapping the title cannot grant a
       real win, only this preview. */

    function wirePreview() {
        if (SLUGS.indexOf(page) === -1) return;
        if (found.length === TOTAL) return;
        var h1 = document.querySelector("h1");
        if (!h1) return;

        var taps = 0;
        var last = 0;

        h1.addEventListener("click", function () {
            var now = Date.now();
            taps = now - last < 1000 ? taps + 1 : 1;
            last = now;
            if (taps < 5) return;

            root.setAttribute("data-quest-preview", "");
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", paint, { once: true });
    } else {
        paint();
    }
})();
