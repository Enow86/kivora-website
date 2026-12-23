/* KIVORA Technologies - small vanilla script. No libraries. */
(function () {
  "use strict";
  var cfg = window.KIVORA_CONFIG || {};
  var doc = document;

  function isSet(v) { return v && !/X{3,}|YOURDOMAIN/.test(v); }
  function waOk(v) { return /^[0-9]{8,15}$/.test(v || ""); }

  /* ---- Contact details from config.js ---- */
  function applyConfig() {
    var map = { contact: cfg.email, careers: cfg.careersEmail };
    [].forEach.call(doc.querySelectorAll("[data-email]"), function (el) {
      var addr = map[el.getAttribute("data-email")];
      if (!addr) return;
      var subject = el.getAttribute("data-subject");
      el.setAttribute("href", "mailto:" + addr + (subject ? "?subject=" + encodeURIComponent(subject) : ""));
      if (el.hasAttribute("data-email-text")) el.textContent = addr;
    });
    [].forEach.call(doc.querySelectorAll("[data-wa]"), function (el) {
      if (!waOk(cfg.whatsapp)) return;
      var text = el.getAttribute("data-wa-text") || "";
      el.setAttribute("href", "https://wa.me/" + cfg.whatsapp + (text ? "?text=" + encodeURIComponent(text) : ""));
      el.setAttribute("rel", "noopener");
      el.setAttribute("target", "_blank");
    });
    [].forEach.call(doc.querySelectorAll("[data-year]"), function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  /* ---- Mobile navigation ---- */
  function setupNav() {
    var btn = doc.querySelector(".nav-toggle");
    var nav = doc.getElementById("primary-nav");
    if (!btn || !nav) return;
    function set(open) {
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("is-open", open);
      doc.body.classList.toggle("nav-locked", open);
    }
    btn.addEventListener("click", function () {
      set(btn.getAttribute("aria-expanded") !== "true");
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") { set(false); btn.focus(); }
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) set(false);
    });
    var mq = window.matchMedia("(min-width: 75em)");
    (mq.addEventListener ? mq.addEventListener("change", function () { set(false); }) : null);
  }

  /* ---- Remember language choice (used by the root page only) ---- */
  function rememberLang() {
    [].forEach.call(doc.querySelectorAll(".lang a"), function (a) {
      a.addEventListener("click", function () {
        try { localStorage.setItem("kivora-lang", a.getAttribute("hreflang")); } catch (e) {}
      });
    });
  }

  /* ---- Quotation forms ---- */
  function openMail(url) {
    var a = doc.createElement("a");
    a.href = url;
    a.className = "sr";
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
  }

  function collect(form) {
    var lines = [];
    [].forEach.call(form.querySelectorAll("[data-label]"), function (el) {
      var label = el.getAttribute("data-label");
      var val = "";
      if (el.type === "checkbox") return;
      if (el.tagName === "FIELDSET") {
        var checked = el.querySelector("input:checked");
        val = checked ? checked.value : "";
      } else if (el.tagName === "SELECT") {
        val = el.value ? el.options[el.selectedIndex].text : "";
      } else {
        val = (el.value || "").trim();
      }
      if (val) lines.push(label + ": " + val);
    });
    return lines;
  }

  function setStatus(form, kind, text) {
    var s = form.querySelector(".form-status");
    if (!s) return;
    s.className = "form-status is-" + kind;
    s.textContent = text;
    s.focus && s.focus();
  }

  function setupForms() {
    [].forEach.call(doc.querySelectorAll("form[data-quote-form]"), function (form) {
      // Pre-select a service from ?service=fiber
      var params = new URLSearchParams(window.location.search);
      var pre = params.get("service");
      var sel = form.querySelector("select[name=service]");
      if (pre && sel) {
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].getAttribute("data-key") === pre) { sel.selectedIndex = i; break; }
        }
      }
      var msgs = form.dataset;
      var subjectPrefix = msgs.subject || "Quotation request";

      function buildSubject() {
        var who = (form.querySelector("[name=company]") || form.querySelector("[name=name]") || {}).value || "";
        var svc = sel && sel.value ? sel.options[sel.selectedIndex].text : "";
        return [subjectPrefix, svc, who.trim()].filter(Boolean).join(" - ");
      }

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var trap = form.querySelector("[name=_gotcha]");
        if (trap && trap.value) return; // spam bot
        if (!form.checkValidity()) { form.reportValidity(); return; }
        var lines = collect(form);
        var subject = buildSubject();

        if (cfg.formEndpoint) {
          var payload = { _subject: subject, message: lines.join("\n") };
          [].forEach.call(form.querySelectorAll("[name]"), function (el) {
            if (el.name === "_gotcha" || el.type === "checkbox") return;
            if (el.type === "radio" && !el.checked) return;
            payload[el.name] = el.value;
          });
          var btn = form.querySelector("[type=submit]");
          btn.disabled = true;
          fetch(cfg.formEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload)
          }).then(function (r) {
            if (!r.ok) throw new Error("bad status");
            form.reset();
            setStatus(form, "ok", msgs.msgSent);
          }).catch(function () {
            setStatus(form, "error", msgs.msgError);
          }).then(function () { btn.disabled = false; });
        } else if (isSet(cfg.email)) {
          openMail("mailto:" + cfg.email + "?subject=" + encodeURIComponent(subject) +
            "&body=" + encodeURIComponent(lines.join("\n")));
          setStatus(form, "ok", msgs.msgMail);
        } else {
          setStatus(form, "error", msgs.msgNoConfig);
        }
      });

      var wa = form.querySelector("[data-send-wa]");
      if (wa) {
        wa.addEventListener("click", function () {
          if (!form.checkValidity()) { form.reportValidity(); return; }
          if (!waOk(cfg.whatsapp)) { setStatus(form, "error", msgs.msgNoWa); return; }
          var text = buildSubject() + "\n\n" + collect(form).join("\n");
          window.open("https://wa.me/" + cfg.whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
        });
      }
    });
  }

  function init() {
    applyConfig();
    setupNav();
    rememberLang();
    setupForms();
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})();
