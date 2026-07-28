// Contact form: AJAX submit via FormSubmit.co
//
// Spam is handled by the honeypot field in the markup alone — no captcha,
// nothing for a human to solve. The status line is the only copy this
// script owns, so it carries both languages and picks one off <html lang>.
// Everything else the form says lives in the markup.

(function () {
    const form = document.getElementById("contact-form");
    if (!form) return;

    const COPY = {
        en: {
            sending: "Sending…",
            sent: "Message sent. Thank you!",
            failed: "Could not send the message. Please email me directly."
        },
        ru: {
            sending: "Отправляю…",
            sent: "Сообщение отправлено. Спасибо!",
            failed: "Не удалось отправить. Напишите мне на почту напрямую."
        }
    };

    const copy = COPY[document.documentElement.lang] || COPY.en;

    const statusEl = document.getElementById("contact-status");
    const submitEl = document.getElementById("contact-submit");

    function setStatus(text, ok) {
        statusEl.textContent = text;
        statusEl.className = ok ? "status-ok" : "status-error";
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const data = new FormData(form);
        data.delete("_captcha"); // meaningful only for the non-AJAX endpoint

        submitEl.disabled = true;
        setStatus(copy.sending, true);

        try {
            const response = await fetch("https://formsubmit.co/ajax/ae6775d4f2906c58be8596d3fe429d89", {
                method: "POST",
                headers: { "Accept": "application/json" },
                body: data
            });
            if (!response.ok) throw new Error("HTTP " + response.status);
            form.reset();
            setStatus(copy.sent, true);
        } catch (error) {
            setStatus(copy.failed, false);
        } finally {
            submitEl.disabled = false;
        }
    });
})();
