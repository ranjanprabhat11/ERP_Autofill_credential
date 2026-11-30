// ERP Autofill content script.
// Fills User ID, password and the security answer that matches the question shown on the page.
// Never fills OTP fields and never submits the form.
// OTP helpers: after the password is filled, the cursor moves to the OTP box,
// and a "Paste OTP" button pastes the clipboard into that box only.
(() => {
  "use strict";

  // Words ignored when comparing questions
  const STOP = new Set([
    "the", "a", "an", "of", "to", "in", "on", "at", "for", "is", "are", "was",
    "your", "you", "what", "which", "who", "s", "and", "or", "my", "please", "enter", "select"
  ]);
  const THRESHOLD = 0.6;

  const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const tokens = s => norm(s).split(" ").filter(t => t && !STOP.has(t));

  // Dice coefficient on token sets: 2 * common / (|A| + |B|)
  function similarity(a, b) {
    const A = new Set(tokens(a));
    const B = new Set(tokens(b));
    if (!A.size || !B.size) return 0;
    let common = 0;
    for (const t of A) if (B.has(t)) common++;
    return (2 * common) / (A.size + B.size);
  }

  const isVisible = el => !!el && el.offsetParent !== null && !el.disabled && !el.readOnly;

  // Text that describes an input: placeholder, name, id, aria-label, autocomplete, and its label
  function hintOf(el) {
    const parts = [el.placeholder, el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("autocomplete")];
    if (el.id) {
      const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lab) parts.push(lab.textContent);
    }
    const wrap = el.closest("label");
    if (wrap) parts.push(wrap.textContent);
    return norm(parts.join(" "));
  }

  const isOtp = h => /\botp\b|one time/.test(h);

  function findFields() {
    const inputs = [...document.querySelectorAll("input")].filter(isVisible);
    let userId = null, password = null, answer = null, otp = null;

    for (const el of inputs) {
      if (!otp && isOtp(hintOf(el))) otp = el;
    }

    // Security answer first, so it is never mistaken for the password
    for (const el of inputs) {
      if (el === otp) continue;
      const h = hintOf(el);
      if (!answer && /security|answer/.test(h)) answer = el;
    }

    for (const el of inputs) {
      if (el === answer || el === otp) continue;
      const h = hintOf(el);
      if (!userId && /rollno|roll no|employee|stakeholder|user ?id|username/.test(h)) userId = el;
      else if (!password && el.type === "password") password = el;
    }

    // Fallback for User ID: only on a real login form (a password box exists),
    // so ERP search boxes on other pages are never filled
    if (password && !userId) {
      userId = inputs.find(el =>
        el !== answer && el !== password && el !== otp &&
        (el.type === "text" || el.type === "email" || el.type === "") &&
        !isOtp(hintOf(el))
      ) || null;
    }
    return { userId, password, answer, otp };
  }

  // Paste button beside the OTP box. It writes only into the OTP box, and only on click.
  function addPasteButton(otpEl) {
    if (otpEl.dataset.erpOtpBtn) return;
    otpEl.dataset.erpOtpBtn = "1";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Paste OTP";
    btn.style.cssText = "margin-left:6px;padding:6px 10px;border-radius:6px;border:0;background:#1e3a8a;color:#fff;cursor:pointer;font-size:13px;";
    btn.addEventListener("click", async e => {
      e.preventDefault();
      try {
        const text = await navigator.clipboard.readText();
        const digits = (text.match(/\d{4,8}/) || [])[0];
        setValue(otpEl, digits || text.trim());
        otpEl.focus();
      } catch (err) {
        console.error("[ERP Autofill] clipboard read failed", err);
      }
    });
    otpEl.insertAdjacentElement("afterend", btn);
  }

  // Find the security question text near the answer box and return the best stored match
  function bestMatch(answerEl, questions) {
    const scope = answerEl.closest("form") || document.body;
    let best = null;
    scope.querySelectorAll("label, legend, p, span, div, h1, h2, h3, h4, h5, h6, b, strong, small, option, td, th, li")
      .forEach(el => {
        if (el.querySelector("input, select, textarea, button")) return;
        const text = el.textContent.replace(/\s+/g, " ").trim();
        if (text.length < 8 || text.length > 200) return;
        for (const q of questions) {
          const score = similarity(text, q.question);
          if (!best || score > best.score) best = { score, q };
        }
      });
    return best && best.score >= THRESHOLD ? best.q : null;
  }

  // Setting value through the native setter, so React/Angular pages register the change
  function setValue(el, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // No confident match: show the stored questions so the user picks one
  function showPicker(answerEl, questions) {
    if (answerEl.dataset.erpPicker || questions.length === 0) return;
    answerEl.dataset.erpPicker = "1";

    const box = document.createElement("div");
    box.style.cssText = "margin:6px 0;padding:8px;border:1px dashed #1e3a8a;border-radius:6px;background:#f8fafc;font:13px system-ui,sans-serif;color:#0f172a;";
    const title = document.createElement("div");
    title.textContent = "ERP Autofill: which question is shown? Click one:";
    box.appendChild(title);

    for (const q of questions) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = q.question;
      btn.style.cssText = "display:block;margin:4px 0;padding:6px 10px;cursor:pointer;";
      btn.addEventListener("click", e => {
        e.preventDefault();
        setValue(answerEl, q.answer);
        box.remove();
      });
      box.appendChild(btn);
    }
    answerEl.insertAdjacentElement("afterend", box);
  }

  // Real focus then blur, like a user clicking into and out of a box.
  // Some ERP pages only reveal the security question after this.
  function touch(el) {
    el.focus();
    el.blur();
  }

  // Find a visible button/link whose text is exactly `text` (inputs use their value)
  function findByText(selector, text) {
    return [...document.querySelectorAll(selector)].find(el => {
      if (!isVisible(el)) return false;
      const label = (el.tagName === "INPUT" ? el.value : el.textContent).trim().toLowerCase();
      return label === text.toLowerCase();
    }) || null;
  }

  // After Get OTP, the ERP shows an "OTP Sent!" dialog. Press its OK button.
  function dismissOtpSentDialog() {
    const ok = [...document.querySelectorAll("button, input[type=button]")].find(el => {
      if (!isVisible(el)) return false;
      const label = (el.tagName === "INPUT" ? el.value : el.textContent).trim().toLowerCase();
      if (label !== "ok") return false;
      let node = el;
      for (let i = 0; i < 6 && node; i++, node = node.parentElement) {
        if (/otp\s*sent/i.test(node.textContent)) return true;
      }
      return false;
    });
    if (ok) {
      ok.click();
      return true;
    }
    return false;
  }

  // Clicks Get OTP once per page load, then presses OK on the dialog. Never submits the login form.
  let otpRequested = false;
  function requestOtp() {
    if (otpRequested) return;
    const btn = findByText("button, input[type=button], input[type=submit], a", "Get OTP");
    if (!btn) return; // not on the page yet, the observer will try again
    otpRequested = true;
    btn.click();

    let tries = 0;
    const poll = setInterval(() => {
      tries++;
      if (dismissOtpSentDialog()) {
        clearInterval(poll);
        const otpEl = findFields().otp;
        if (otpEl) otpEl.focus();
      } else if (tries > 30) { // about 9 seconds
        clearInterval(poll);
      }
    }, 300);
  }

  const filled = new WeakSet();

  async function run() {
    const stored = await chrome.storage.local.get("erpCreds");
    const c = stored.erpCreds;
    if (!c) return;

    const { userId, password, answer, otp } = findFields();
    const questions = (c.questions || []).filter(q => q.question && q.answer);

    if (userId && c.userId && !userId.value && !filled.has(userId)) {
      setValue(userId, c.userId);
      filled.add(userId);
      touch(userId);
    }
    let justFilledPassword = false;
    if (password && c.password && !password.value && !filled.has(password)) {
      setValue(password, c.password);
      filled.add(password);
      touch(password);
      justFilledPassword = true;
    }

    // Move the cursor to the OTP box after the password is filled, but only if the user is not typing elsewhere
    if (otp) {
      addPasteButton(otp);
      const active = document.activeElement;
      if (justFilledPassword && !otp.value && (active === password || active === document.body)) {
        otp.focus();
      }
    }
    if (answer && !answer.value && !filled.has(answer)) {
      filled.add(answer);
      const q = bestMatch(answer, questions);
      if (q) setValue(answer, q.answer);
      else showPicker(answer, questions);
    }

    // Once the security answer is in place, request the OTP automatically (only if it was filled)
    if (answer && answer.value && (!password || password.value)) {
      requestOtp();
    }
  }

  // The ERP may render fields late or after User ID is entered, so re-check on DOM changes (debounced)
  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      run().catch(err => console.error("[ERP Autofill]", err));
    }, 250);
  }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();
