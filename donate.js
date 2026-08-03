// Support section: copy a wallet address to the clipboard.
//
// Either button in a row does it — the address itself or the word in the
// last column. The address it copies is read off the row rather than each
// button, so a row states its address exactly once.
//
// The confirmation is an attribute, not a string: the last column is drawn
// by CSS off data-copied, the same arrangement as the state column on the
// works table, so both languages stay in the stylesheet and this file owns
// no wording at all.

(function () {
    const timers = new WeakMap();

    document.addEventListener("click", async function (event) {
        const trigger = event.target.closest(".support-addr, .support-copy");
        if (!trigger) return;

        const row = trigger.closest("tr");
        const source = row && row.querySelector("[data-copy]");
        if (!source) return;

        clearTimeout(timers.get(row));
        row.removeAttribute("data-copied");
        row.removeAttribute("data-copy-failed");

        try {
            await navigator.clipboard.writeText(source.dataset.copy);
            row.setAttribute("data-copied", "");
        } catch (error) {
            row.setAttribute("data-copy-failed", "");
        }

        timers.set(row, setTimeout(function () {
            row.removeAttribute("data-copied");
            row.removeAttribute("data-copy-failed");
        }, 2500));
    });
})();
