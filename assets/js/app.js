(function () {
  "use strict";

  var DK = (window.DK = window.DK || {});
  var config = window.DK_CONFIG || {};

  DK.config = config;

  DK.qs = function (selector, scope) {
    return (scope || document).querySelector(selector);
  };

  DK.qsa = function (selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  };

  DK.latn = function (value) {
    return new Intl.NumberFormat("ar-SA-u-nu-latn").format(value);
  };

  DK.money = function (value) {
    return DK.latn(value) + " " + (config.currency || "ر.س");
  };

  DK.getProgram = function (id) {
    return (window.DK_PROGRAMS || []).find(function (program) {
      return program.id === id;
    });
  };

  DK.debounce = function (fn, wait) {
    var timer = null;
    return function () {
      var args = arguments;
      var context = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(context, args);
      }, wait);
    };
  };

  DK.whatsappUrl = function (message) {
    var text = message || "السلام عليكم، أرغب في الاستفسار عن التسجيل في " + (config.name || "الدار") + ".";
    return "https://wa.me/" + (config.whatsapp || "") + "?text=" + encodeURIComponent(text);
  };

  DK.toast = function (message, type) {
    var region = DK.qs("#toast-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "toast-region";
      region.className = "toast-region";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    var toast = document.createElement("div");
    toast.className = "toast" + (type === "error" ? " toast--error" : "");
    toast.setAttribute("role", "status");
    var icon = document.createElement("span");
    icon.innerHTML = type === "error" ? "!" : "✓";
    icon.style.fontWeight = "800";
    var text = document.createElement("span");
    text.textContent = message;
    toast.appendChild(icon);
    toast.appendChild(text);
    region.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "opacity .25s ease, transform .25s ease";
      setTimeout(function () {
        toast.remove();
      }, 260);
    }, 4200);
  };

  DK.api = function (path, options) {
    var opts = options || {};
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, opts.timeout || 20000);
    var base = "";
    var token = "";
    try {
      base = String(
        (window.DK_API_BASE || (window.DK_CONFIG && window.DK_CONFIG.apiBase) || "")
      ).replace(/\/+$/, "");
      token = window.sessionStorage.getItem("dk_admin_token") || "";
    } catch (error) {
      base = "";
      token = "";
    }
    var headers = Object.assign(
      { Accept: "application/json" },
      opts.body ? { "Content-Type": "application/json" } : {},
      opts.headers || {}
    );
    if (base && token) headers.Authorization = "Bearer " + token;
    return fetch(base + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: base ? "omit" : "same-origin",
      signal: controller.signal
    })
      .then(function (response) {
        return response
          .json()
          .catch(function () {
            return {};
          })
          .then(function (data) {
            if (!response.ok) {
              var error = new Error(data.error || "تعذّر إتمام الطلب. حاولي مرة أخرى.");
              error.status = response.status;
              error.data = data;
              throw error;
            }
            return data;
          });
      })
      .finally(function () {
        clearTimeout(timer);
      });
  };

  DK.storeToken = function (token) {
    if (!token) return;
    try {
      window.sessionStorage.setItem("dk_admin_token", token);
    } catch (error) {
      return;
    }
  };

  DK.clearToken = function () {
    try {
      window.sessionStorage.removeItem("dk_admin_token");
    } catch (error) {
      return;
    }
  };

  DK.setFieldError = function (input, message) {    var field = input.closest(".field");
    if (!field) return;
    field.classList.add("has-error");
    input.setAttribute("aria-invalid", "true");
    var error = field.querySelector(".field__error");
    if (error) error.textContent = message;
  };

  DK.clearFieldError = function (input) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
    var error = field.querySelector(".field__error");
    if (error) error.textContent = "";
  };

  DK.clearFormErrors = function (form) {
    DK.qsa(".field.has-error", form).forEach(function (field) {
      field.classList.remove("has-error");
    });
    DK.qsa("[aria-invalid]", form).forEach(function (input) {
      input.removeAttribute("aria-invalid");
    });
  };

  DK.applyConfig = function () {
    DK.qsa("[data-config]").forEach(function (node) {
      var key = node.getAttribute("data-config");
      var value = config[key];
      if (typeof value === "string") node.textContent = value;
    });
    var links = {
      phone: "tel:" + (config.phone || ""),
      whatsapp: DK.whatsappUrl(),
      email: "mailto:" + (config.email || ""),
      map: config.mapUrl || "#",
      instagram: config.social && config.social.instagram,
      x: config.social && config.social.x,
      youtube: config.social && config.social.youtube,
      telegram: config.social && config.social.telegram
    };
    DK.qsa("[data-link]").forEach(function (node) {
      var key = node.getAttribute("data-link");
      var href = links[key];
      if (!href) return;
      node.setAttribute("href", href);
      if (key === "whatsapp" || key === "instagram" || key === "x" || key === "youtube" || key === "telegram") {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
      }
    });
    DK.qsa("[data-whatsapp-message]").forEach(function (node) {
      node.setAttribute("href", DK.whatsappUrl(node.getAttribute("data-whatsapp-message")));
    });
    var yearNodes = DK.qsa("[data-year]");
    yearNodes.forEach(function (node) {
      node.textContent = new Date().getFullYear();
    });
  };

  DK.setupTheme = function () {
    var toggle = DK.qs("[data-theme-toggle]");
    var meta = DK.qs('meta[name="theme-color"]');
    function apply(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      if (meta) meta.setAttribute("content", theme === "dark" ? "#071a14" : "#0a3b2e");
      if (toggle) {
        toggle.setAttribute("aria-label", theme === "dark" ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن");
        toggle.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      }
    }
    apply(document.documentElement.getAttribute("data-theme") || "light");
    if (!toggle) return;
    toggle.addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme");
      var next = current === "dark" ? "light" : "dark";
      apply(next);
      try {
        localStorage.setItem("dk-theme", next);
      } catch (error) {
        console.warn("theme preference was not saved", error);
      }
    });
  };

  DK.setupNav = function () {
    var nav = DK.qs("#primary-nav");
    var toggle = DK.qs("[data-nav-toggle]");
    var backdrop = DK.qs("#nav-backdrop");
    if (!nav || !toggle) return;

    function close() {
      nav.classList.remove("is-open");
      if (backdrop) backdrop.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    }

    function open() {
      nav.classList.add("is-open");
      if (backdrop) backdrop.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    }

    toggle.addEventListener("click", function () {
      if (nav.classList.contains("is-open")) close();
      else open();
    });

    if (backdrop) backdrop.addEventListener("click", close);

    DK.qsa("a", nav).forEach(function (link) {
      link.addEventListener("click", close);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") close();
    });

    DK.qsa(".nav__item.has-menu", nav).forEach(function (item) {
      var button = item.querySelector(".nav__toggle");
      if (!button) return;
      button.addEventListener("click", function (event) {
        event.preventDefault();
        var isOpen = item.classList.toggle("is-open");
        button.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });
    });

    document.addEventListener("click", function (event) {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) {
        DK.qsa(".nav__item.has-menu.is-open", nav).forEach(function (item) {
          item.classList.remove("is-open");
          var button = item.querySelector(".nav__toggle");
          if (button) button.setAttribute("aria-expanded", "false");
        });
      }
    });

    var page = document.body.getAttribute("data-page");
    DK.qsa(".nav__link[data-nav]", nav).forEach(function (link) {
      if (link.getAttribute("data-nav") === page) link.classList.add("is-active");
    });
  };

  DK.setupHeader = function () {
    var header = DK.qs("#site-header");
    if (!header) return;
    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
  };

  DK.setupReveal = function () {
    var nodes = DK.qsa("[data-reveal]");
    if (!nodes.length) return;
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(function (node) {
        node.classList.add("is-visible");
      });
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    nodes.forEach(function (node) {
      observer.observe(node);
    });
  };

  DK.setupCounters = function () {
    var nodes = DK.qsa("[data-count]");
    if (!nodes.length) return;
    function animate(node) {
      var target = parseInt(node.getAttribute("data-count"), 10) || 0;
      var start = performance.now();
      var duration = 1400;
      function frame(now) {
        var progress = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        node.textContent = DK.latn(Math.round(target * eased));
        if (progress < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(function (node) {
        node.textContent = DK.latn(parseInt(node.getAttribute("data-count"), 10) || 0);
      });
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          animate(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.4 }
    );
    nodes.forEach(function (node) {
      observer.observe(node);
    });
  };

  DK.setupTestimonials = function () {
    var track = DK.qs("[data-testimonials]");
    if (!track) return;
    DK.qsa("[data-testimonial-dir]").forEach(function (button) {
      button.addEventListener("click", function () {
        var direction = button.getAttribute("data-testimonial-dir") === "next" ? -1 : 1;
        track.scrollBy({ left: direction * Math.min(track.clientWidth, 420), behavior: "smooth" });
      });
    });
  };

  DK.setupTabs = function () {
    DK.qsa("[data-tabs]").forEach(function (tabs) {
      var buttons = DK.qsa("[data-tab]", tabs);
      var panels = DK.qsa("[data-panel]", tabs);
      buttons.forEach(function (button) {
        button.addEventListener("click", function () {
          var id = button.getAttribute("data-tab");
          buttons.forEach(function (item) {
            var active = item === button;
            item.classList.toggle("is-active", active);
            item.setAttribute("aria-selected", active ? "true" : "false");
          });
          panels.forEach(function (panel) {
            panel.classList.toggle("is-active", panel.getAttribute("data-panel") === id);
          });
        });
      });
    });
  };

  DK.setupProgramFilters = function () {
    var chips = DK.qsa("[data-filter]");
    if (!chips.length) return;
    var cards = DK.qsa("[data-category]");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var filter = chip.getAttribute("data-filter");
        chips.forEach(function (item) {
          var active = item === chip;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", active ? "true" : "false");
        });
        cards.forEach(function (card) {
          var show = filter === "all" || card.getAttribute("data-category") === filter;
          card.classList.toggle("program-card--hidden", !show);
        });
      });
    });
  };

  DK.setupSchedule = function () {
    var table = DK.qs("#schedule-table");
    if (!table) return;
    var program = DK.qs("#schedule-program");
    var period = DK.qs("#schedule-period");
    var count = DK.qs("#schedule-count");
    var empty = DK.qs("#schedule-empty");
    var rows = DK.qsa("tbody tr", table);

    function apply() {
      var programValue = program ? program.value : "all";
      var periodValue = period ? period.value : "all";
      var visible = 0;
      rows.forEach(function (row) {
        var show =
          (programValue === "all" || row.getAttribute("data-program") === programValue) &&
          (periodValue === "all" || row.getAttribute("data-period") === periodValue);
        row.classList.toggle("is-filtered", !show);
        if (show) visible += 1;
      });
      if (count) count.textContent = DK.latn(visible);
      if (empty) empty.hidden = visible !== 0;
    }

    if (program) program.addEventListener("change", apply);
    if (period) period.addEventListener("change", apply);
    apply();
  };

  DK.prayerNames = {
    Fajr: "الفجر",
    Sunrise: "الشروق",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء"
  };

  DK.parseTime = function (value) {
    var parts = String(value).split(":");
    var date = new Date();
    date.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);
    return date;
  };

  DK.formatClock = function (date) {
    return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    }).format(date);
  };

  DK.fallbackTimings = {
    Fajr: "05:10",
    Sunrise: "06:30",
    Dhuhr: "12:00",
    Asr: "15:20",
    Maghrib: "18:10",
    Isha: "19:30"
  };

  DK.setupPrayer = function () {
    var nextNode = DK.qs("#prayer-next");
    var listNode = DK.qs("#prayer-times");
    if (!nextNode && !listNode) return;
    var prayer = config.prayer || {};
    var cacheKey = "dk-prayer-" + (prayer.city || "city") + "-" + new Date().toDateString();
    var timings = null;

    function fromCache() {
      try {
        var raw = localStorage.getItem(cacheKey);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        return parsed.timings || null;
      } catch (error) {
        return null;
      }
    }

    function saveCache(data) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ timings: data, saved: Date.now() }));
      } catch (error) {
        console.warn("prayer times were not cached", error);
      }
    }

    function render() {
      if (!timings) return;
      if (listNode) {
        listNode.innerHTML = "";
        ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"].forEach(function (key) {
          var row = document.createElement("div");
          row.className = "prayer-time";
          var name = document.createElement("span");
          name.textContent = DK.prayerNames[key];
          var time = document.createElement("strong");
          time.textContent = DK.formatClock(DK.parseTime(timings[key]));
          row.appendChild(name);
          row.appendChild(time);
          listNode.appendChild(row);
        });
      }
      if (!nextNode) return;
      var order = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
      var now = new Date();
      var nextKey = null;
      var nextDate = null;
      order.forEach(function (key) {
        var date = DK.parseTime(timings[key]);
        if (!nextDate && date > now) {
          nextKey = key;
          nextDate = date;
        }
      });
      if (!nextDate) {
        nextKey = "Fajr";
        nextDate = DK.parseTime(timings.Fajr);
        nextDate.setDate(nextDate.getDate() + 1);
      }
      function arabicCount(count, forms) {
        if (count === 1) return forms[0];
        if (count === 2) return forms[1];
        if (count >= 3 && count <= 10) return DK.latn(count) + " " + forms[2];
        return DK.latn(count) + " " + forms[3];
      }

      function update() {
        var remaining = nextDate - new Date();
        if (remaining < 0) remaining = 0;
        var minutes = Math.floor(remaining / 60000);
        var hours = Math.floor(minutes / 60);
        minutes = minutes % 60;
        nextNode.innerHTML = "";
        var label = document.createElement("span");
        label.textContent = "الصلاة القادمة: ";
        var strong = document.createElement("strong");
        strong.textContent = DK.prayerNames[nextKey] + " " + DK.formatClock(nextDate);
        var countdown = document.createElement("span");
        countdown.style.opacity = "0.75";
        var parts = [];
        if (hours > 0) {
          parts.push(arabicCount(hours, ["ساعة", "ساعتان", "ساعات", "ساعة"]));
        }
        if (minutes > 0) {
          parts.push(arabicCount(minutes, ["دقيقة", "دقيقتان", "دقائق", "دقيقة"]));
        }
        countdown.textContent = remaining < 60000
          ? " (بعد أقل من دقيقة)"
          : " (بعد " + parts.join(" و") + ")";
        nextNode.appendChild(label);
        nextNode.appendChild(strong);
        nextNode.appendChild(countdown);
      }
      update();
      clearInterval(DK.prayerTimer);
      DK.prayerTimer = setInterval(update, 30000);
    }

    timings = fromCache();
    if (timings) {
      render();
      return;
    }
    timings = DK.fallbackTimings;
    render();
    var url =
      "https://api.aladhan.com/v1/timingsByCity?city=" +
      encodeURIComponent(prayer.city || "Riyadh") +
      "&country=" +
      encodeURIComponent(prayer.country || "Saudi Arabia") +
      "&method=" +
      encodeURIComponent(prayer.method || 4);
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, 9000);
    fetch(url, { signal: controller.signal })
      .then(function (response) {
        return response.json();
      })
      .then(function (data) {
        if (data && data.data && data.data.timings) {
          timings = data.data.timings;
          saveCache(timings);
          render();
        }
      })
      .catch(function (error) {
        console.warn("prayer times fallback in use", error);
      })
      .finally(function () {
        clearTimeout(timer);
      });
  };

  DK.setupHijri = function () {
    var nodes = DK.qsa("[data-hijri]");
    if (!nodes.length) return;
    try {
      var formatted = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());
      nodes.forEach(function (node) {
        node.textContent = formatted;
      });
    } catch (error) {
      nodes.forEach(function (node) {
        node.textContent = new Intl.DateTimeFormat("ar-SA", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric"
        }).format(new Date());
      });
    }
  };

  DK.setupBackToTop = function () {
    var button = DK.qs("#to-top");
    if (!button) return;
    function update() {
      button.classList.toggle("is-visible", window.scrollY > 600);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    button.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  DK.setupPrint = function () {
    DK.qsa("[data-print]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.print();
      });
    });
  };

  DK.setupCopy = function () {
    DK.qsa("[data-copy-target]").forEach(function (button) {
      button.addEventListener("click", function () {
        var target = DK.qs(button.getAttribute("data-copy-target"));
        if (!target) return;
        var text = target.textContent.trim();
        if (!navigator.clipboard) {
          DK.toast("تعذّر النسخ التلقائي، يمكنك تحديد الرقم يدويًا.", "error");
          return;
        }
        navigator.clipboard
          .writeText(text)
          .then(function () {
            DK.toast("تم نسخ رقم الطلب.");
          })
          .catch(function (error) {
            console.warn("copy failed", error);
            DK.toast("تعذّر النسخ، يمكنك تحديد الرقم يدويًا.", "error");
          });
      });
    });
  };

  DK.setupPwa = function () {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (error) {
        console.warn("service worker registration failed", error);
      });
    });
  };

  DK.setupFooterLinks = function () {
    DK.qsa("[data-footer-year]").forEach(function (node) {
      node.textContent = new Date().getFullYear();
    });
  };

  DK.setupRetry = function () {
    var button = DK.qs("[data-retry]");
    if (!button) return;
    button.addEventListener("click", function () {
      window.location.reload();
    });
  };

  DK.init = function () {
    DK.applyConfig();
    DK.setupTheme();
    DK.setupNav();
    DK.setupHeader();
    DK.setupReveal();
    DK.setupCounters();
    DK.setupTestimonials();
    DK.setupTabs();
    DK.setupProgramFilters();
    DK.setupSchedule();
    DK.setupPrayer();
    DK.setupHijri();
    DK.setupBackToTop();
    DK.setupPrint();
    DK.setupCopy();
    DK.setupPwa();
    DK.setupFooterLinks();
    DK.setupRetry();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", DK.init);
  } else {
    DK.init();
  }
})();
