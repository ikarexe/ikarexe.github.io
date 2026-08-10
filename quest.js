/* Project Quest — a small collection game that runs on the whole site.

   Landing on a project page scores that project; progress is kept in
   localStorage, so it is purely local and survives reloads. The same file
   does both jobs: on a project page it records the visit, on the home page
   it paints progress onto whatever markup that page happens to use.

   Cost is one localStorage read plus one attribute on <html>. The reward
   look is expressed largely in CSS off that attribute, so there is no
   JavaScript animation loop and no work at all on a repeat visit — the one
   exception is the one-off confetti burst below, which only ever runs once,
   at the exact moment the quest completes.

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

    function applyRootState() {
        root.setAttribute("data-quest", String(found.length));
        if (found.length === TOTAL) {
            root.setAttribute("data-quest-done", "");
        } else {
            root.removeAttribute("data-quest-done");
        }
    }

    /* Set before first paint so a completed page never flashes its old skin. */
    applyRootState();
    if (found.length === TOTAL && fresh) root.setAttribute("data-quest-fresh", "");

    /* Repaints the dynamic bits from the current `found` list. Safe to call
       more than once — e.g. after a bfcache restore — unlike wire(), which
       binds listeners exactly once per page. */
    function render() {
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
            if (found.indexOf(slug) === -1) {
                nodes[i].removeAttribute("data-found");
                continue;
            }
            nodes[i].setAttribute("data-found", "");
            if (slug === fresh) nodes[i].setAttribute("data-found-new", "");
        }
    }

    function wire() {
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

    function paint() {
        render();
        wire();
        celebrate();
    }

    /* Back-forward cache keeps this whole script's state frozen, so a page
       reached via the browser's Back/Forward buttons never re-runs the code
       above — its `found` list, and everything painted from it, would stay
       stuck at whatever it was when the page was first opened. Refresh both
       on every bfcache restore. */

    window.addEventListener("pageshow", function (event) {
        if (!event.persisted) return;
        found = read();
        applyRootState();
        render();
    });

    /* Cross-tab: opening a project in a new tab scores it there, but a home
       page left open in the original tab has no reason to know that — it
       never reloads. The `storage` event is the browser telling every
       other same-origin tab that localStorage changed, so this fires there
       the moment the other tab writes its find, and the count updates
       without the visitor lifting a finger. (It never fires in the tab
       that made the write, so this cannot double up with the normal
       load-time scoring above.) */

    window.addEventListener("storage", function (event) {
        if (event.key !== KEY) return;

        var was = found;
        var wasDone = was.length === TOTAL;
        found = read();
        if (found.length === was.length) return;

        applyRootState();
        render();

        var justFound = found.filter(function (slug) { return was.indexOf(slug) === -1; });
        for (var i = 0; i < justFound.length; i++) {
            var node = document.querySelector('[data-quest-slug="' + justFound[i] + '"]');
            if (node) node.setAttribute("data-found-new", "");
        }

        if (!wasDone && found.length === TOTAL) {
            root.setAttribute("data-quest-fresh", "");
            celebrate();
        }
    });

    /* The one-off reward: a confetti burst across the whole page at the
       exact moment the last project is found — but only while the player
       is actually looking at the tab. If the completing navigation lands
       in a background tab, the burst waits for the tab to come forward
       instead of firing unseen. */

    function celebrate() {
        if (!root.hasAttribute("data-quest-fresh")) return;
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        if (document.visibilityState === "visible") {
            launchConfetti();
            return;
        }

        document.addEventListener("visibilitychange", function onVisible() {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", onVisible);
            launchConfetti();
        });
    }

    function launchConfetti() {
        var COLORS = ["#0f6fff", "#ff5252", "#ffca28", "#66bb6a", "#ab47bc", "#ffffff"];
        var COUNT = 390;
        /* A hard cap only, not a target: pieces are meant to fall all the
           way past the bottom of the screen on their own (see `alive`
           below). This just guarantees cleanup if a slow piece would
           otherwise take unreasonably long to clear the viewport. */
        var MAX_DURATION = 9000;

        var canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.style.cssText =
            "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;";
        document.body.appendChild(canvas);
        var ctx = canvas.getContext("2d");
        var dpr = window.devicePixelRatio || 1;

        function size() {
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        size();
        window.addEventListener("resize", size);

        var pieces = [];
        for (var i = 0; i < COUNT; i++) {
            pieces.push({
                x: Math.random() * window.innerWidth,
                y: -20 - Math.random() * window.innerHeight,
                w: 5 + Math.random() * 6,
                h: 8 + Math.random() * 10,
                color: COLORS[(Math.random() * COLORS.length) | 0],
                speed: 2.2 + Math.random() * 3.4,
                drift: (Math.random() - 0.5) * 2.4,
                spin: Math.random() * Math.PI * 2,
                spinSpeed: (Math.random() - 0.5) * 0.3
            });
        }

        var start = null;

        function frame(ts) {
            if (!start) start = ts;
            var elapsed = ts - start;
            var vw = window.innerWidth;
            var vh = window.innerHeight;
            ctx.clearRect(0, 0, vw, vh);

            var alive = false;
            for (var i = 0; i < pieces.length; i++) {
                var p = pieces[i];
                p.y += p.speed;
                p.x += p.drift;
                p.spin += p.spinSpeed;
                if (p.y < vh + 20) alive = true;

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.spin);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                ctx.restore();
            }

            if (alive && elapsed < MAX_DURATION) {
                requestAnimationFrame(frame);
            } else {
                window.removeEventListener("resize", size);
                canvas.remove();
            }
        }

        requestAnimationFrame(frame);
    }

    /* The back door: five quick taps on the name at the top of the home
       page score every project at once. Nothing marks it — no cursor, no
       title, no hint in the markup — it is just there for whoever thinks
       to try it.

       Home pages only, in either language: on a project page the <h1> is
       the project's own title, and that must not be tappable into a win.

       Once the quest is already done, the same element turns into a toy
       instead: every click drops a fresh confetti burst, no taps needed.
       There being nothing left to unlock is exactly why this is safe to
       leave live permanently. */

    function wireShortcut() {
        if (page !== "index" && page !== "") return;
        var h1 = document.querySelector("h1");
        if (!h1) return;

        if (found.length === TOTAL) {
            h1.addEventListener("click", function () {
                if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                launchConfetti();
            });
            return;
        }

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
