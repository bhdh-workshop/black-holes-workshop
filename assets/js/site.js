/* Small helpers shared by every page: mobile menu, sticky header, reveal-on-scroll,
   countdown and tabs. No libraries needed. */
(function () {
  "use strict";
  var root = document.documentElement;

  /* ---- workshop start date (used by the countdown on the home page) ---- */
  var START = new Date("2027-03-08T09:00:00+01:00");
  var END = new Date("2027-03-19T18:00:00+01:00");

  /* ---- mobile menu ---- */
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = root.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () {
        root.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && root.classList.contains("nav-open")) {
        root.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ---- Overview edition selector ---- */
  var edition = document.querySelector(".edition-switcher");
  if (edition) {
    var editionButton = edition.querySelector(".edition-toggle");
    var editionOptions = edition.querySelector(".edition-options");
    var editionHero = edition.closest(".hero");
    function positionEdition() {
      editionOptions.classList.remove("opens-up", "align-left");
      var menu = editionOptions.getBoundingClientRect();
      var hero = editionHero.getBoundingClientRect();
      if (menu.left < hero.left + 12) editionOptions.classList.add("align-left");
      if (menu.bottom > Math.min(hero.bottom, window.innerHeight) - 12) {
        editionOptions.classList.add("opens-up");
      }
    }
    function closeEdition(restoreFocus) {
      editionOptions.hidden = true;
      editionButton.setAttribute("aria-expanded", "false");
      if (restoreFocus) editionButton.focus();
    }
    editionButton.addEventListener("click", function () {
      if (!editionOptions.hidden) { closeEdition(false); return; }
      editionOptions.hidden = false;
      editionButton.setAttribute("aria-expanded", "true");
      positionEdition();
    });
    document.addEventListener("click", function (e) {
      if (!edition.contains(e.target)) closeEdition(false);
    });
    edition.addEventListener("focusout", function (e) {
      if (!edition.contains(e.relatedTarget)) closeEdition(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !editionOptions.hidden) closeEdition(true);
    });
    window.addEventListener("resize", function () {
      if (!editionOptions.hidden) positionEdition();
    });
  }

  /* ---- header background once the page scrolls ---- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("scrolled", window.scrollY > 10);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---- reveal on scroll ---- */
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el, i) {
      el.style.transitionDelay = (el.dataset.delay || 0) + "ms";
      io.observe(el);
    });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---- countdown ---- */
  var cd = document.querySelector("[data-countdown]");
  if (cd) {
    var now = new Date();
    var days = Math.ceil((START - now) / 86400000);
    if (days > 1) cd.innerHTML = "T&nbsp;&minus;&nbsp;<strong>" + days + "</strong> days";
    else if (days === 1) cd.innerHTML = "<strong>Tomorrow</strong>";
    else if (now <= END) cd.innerHTML = "<strong>Happening now</strong>";
    else cd.innerHTML = "Thank you for coming";
  }

  /* ---- tabs (practical info page) ---- */
  document.querySelectorAll("[role=tablist]").forEach(function (list) {
    var tabs = list.querySelectorAll("[role=tab]");
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, n = tabs.length;
        if (k === "ArrowRight" || k === "ArrowLeft") {
          var j = (i + (k === "ArrowRight" ? 1 : n - 1)) % n;
          tabs[j].focus();
          select(tabs[j]);
        }
      });
    });
  });


  /* ---- copy-to-clipboard buttons (open problems page) ---- */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var src = document.querySelector(btn.getAttribute("data-copy"));
      if (!src) return;
      var text = src.textContent;
      function done() {
        btn.textContent = "Copied";
        btn.classList.add("done");
        setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1800);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else fallback();
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  });

  /* ---- current year in footer ---- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
