(function () {
  "use strict";

  var form = document.getElementById("registration-form");
  if (!form || typeof DK === "undefined") return;

  var panels = Array.prototype.slice.call(form.querySelectorAll("[data-step-panel]"));
  var indicators = Array.prototype.slice.call(document.querySelectorAll("[data-step-indicator]"));
  var nextButtons = Array.prototype.slice.call(form.querySelectorAll("[data-wizard-next]"));
  var backButtons = Array.prototype.slice.call(form.querySelectorAll("[data-wizard-back]"));
  var reviewList = document.getElementById("review-list");
  var successSummary = document.getElementById("success-summary");
  var successPanel = document.getElementById("registration-success");
  var submitButton = document.getElementById("register-submit");
  var formCard = form.closest(".form-card");
  var currentStep = 1;
  var submitting = false;

  var timeLabels = {
    morning: "صباحية",
    evening: "مسائية",
    weekend: "نهاية الأسبوع",
    flexible: "مرنة"
  };

  var levelLabels = {
    new: "مبتدئة تمامًا",
    beginner: "تعرف الحروف وبعض الكلمات",
    intermediate: "تقرأ ببطء وتحتاج ضبطًا",
    advanced: "تقرأ بطلاقة وتحفظ"
  };

  var relationshipLabels = {
    mother: "الأم",
    father: "الأب",
    self: "الطالبة نفسها",
    sister: "الأخت",
    other: "أخرى"
  };

  function field(name) {
    return form.querySelector('[name="' + name + '"]');
  }

  function radioValue(name) {
    var checked = form.querySelector('[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  }

  function value(name) {
    var input = field(name);
    return input ? String(input.value || "").trim() : "";
  }

  function programById(id) {
    var list = window.DK_PROGRAMS || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function normalizePhone(raw) {
    var digits = String(raw || "").replace(/[^\d+]/g, "");
    if (digits.indexOf("+966") === 0) digits = "0" + digits.slice(4);
    else if (digits.indexOf("00966") === 0) digits = "0" + digits.slice(5);
    else if (digits.indexOf("966") === 0) digits = "0" + digits.slice(3);
    return digits;
  }

  function isoPhone(raw) {
    var normalized = normalizePhone(raw);
    if (!normalized) return "";
    return normalized.charAt(0) === "0" ? normalized : "0" + normalized;
  }

  function validName(text) {
    return text.replace(/\s+/g, " ").length >= 2;
  }

  function validEmail(text) {
    if (!text) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text);
  }

  function validPhone(text) {
    return /^05\d{8}$/.test(normalizePhone(text));
  }

  function setRadioError(name, message) {
    var input = field(name);
    if (!input) return;
    var wrap = input.closest(".field");
    if (!wrap) return;
    wrap.classList.add("has-error");
    var error = wrap.querySelector(".field__error");
    if (error) error.textContent = message;
  }

  function clearRadioError(name) {
    var input = field(name);
    if (!input) return;
    var wrap = input.closest(".field");
    if (!wrap) return;
    wrap.classList.remove("has-error");
    var error = wrap.querySelector(".field__error");
    if (error) error.textContent = "";
  }

  function setError(name, message) {
    var input = field(name);
    if (!input) return;
    DK.setFieldError(input, message);
  }

  function clearError(name) {
    var input = field(name);
    if (!input) return;
    DK.clearFieldError(input);
  }

  function validateStudent() {
    var ok = true;
    DK.clearFormErrors(form);
    var name = value("student_name");
    var age = parseInt(value("student_age"), 10);
    if (!validName(name)) {
      setError("student_name", "اكتبي اسم الطالبة كاملًا (حرفان على الأقل).");
      ok = false;
    }
    if (!age || age < 4 || age > 70) {
      setError("student_age", "العمر يجب أن يكون بين 4 و70 سنة.");
      ok = false;
    }
    return ok;
  }

  function validateProgram() {
    var ok = true;
    DK.clearFormErrors(form);
    if (!programById(value("program"))) {
      setError("program", "اختاري البرنامج المناسب للطالبة.");
      ok = false;
    }
    if (!radioValue("mode")) {
      setRadioError("mode", "اختاري نمط الحضور.");
      ok = false;
    }
    if (!timeLabels[value("preferred_time")]) {
      setError("preferred_time", "اختاري الفترة المفضلة.");
      ok = false;
    }
    return ok;
  }

  function validateGuardian() {
    var ok = true;
    DK.clearFormErrors(form);
    var consent = field("consent");
    var consentError = document.getElementById("consent-error");
    if (consentError) consentError.textContent = "";
    if (!validName(value("guardian_name"))) {
      setError("guardian_name", "اكتبي اسم ولي الأمر كاملًا.");
      ok = false;
    }
    if (!validPhone(value("phone"))) {
      setError("phone", "أدخلي رقم جوال سعودي صحيح يبدأ بـ 05.");
      ok = false;
    }
    if (!validEmail(value("email"))) {
      setError("email", "صيغة البريد الإلكتروني غير صحيحة.");
      ok = false;
    }
    if (!consent || !consent.checked) {
      if (consentError) consentError.textContent = "يجب الموافقة على سياسة الخصوصية للمتابعة.";
      ok = false;
    }
    return ok;
  }

  function validateStep(step) {
    if (step === 1) return validateStudent();
    if (step === 2) return validateProgram();
    return validateGuardian();
  }

  function addReviewItem(list, label, text) {
    if (!list) return;
    var item = document.createElement("div");
    item.className = "review-item";
    var dt = document.createElement("dt");
    dt.textContent = label;
    var dd = document.createElement("dd");
    dd.textContent = text || "—";
    item.appendChild(dt);
    item.appendChild(dd);
    list.appendChild(item);
  }

  function buildReview() {
    if (!reviewList) return;
    reviewList.innerHTML = "";
    var program = programById(value("program"));
    addReviewItem(reviewList, "الطالبة", value("student_name"));
    addReviewItem(reviewList, "العمر", value("student_age") ? value("student_age") + " سنة" : "");
    addReviewItem(reviewList, "البرنامج", program ? program.name : "");
    addReviewItem(reviewList, "الفترة", timeLabels[value("preferred_time")] || "");
    addReviewItem(reviewList, "نمط الحضور", radioValue("mode") === "online" ? "عن بُعد" : "حضوري");
    addReviewItem(reviewList, "الحصة التجريبية", field("trial") && field("trial").checked ? "مطلوبة" : "غير مطلوبة");
    addReviewItem(reviewList, "ولي الأمر", value("guardian_name"));
    addReviewItem(reviewList, "الجوال", isoPhone(value("phone")));
    if (value("email")) addReviewItem(reviewList, "البريد", value("email"));
  }

  function updateSummary() {
    var program = programById(value("program"));
    var nodes = {
      program: document.querySelector('[data-summary="program"]'),
      age: document.querySelector('[data-summary="age"]'),
      mode: document.querySelector('[data-summary="mode"]'),
      time: document.querySelector('[data-summary="time"]'),
      trial: document.querySelector('[data-summary="trial"]'),
      fee: document.querySelector('[data-summary="fee"]')
    };
    if (nodes.program) nodes.program.textContent = program ? program.name : "لم يُحدد بعد";
    if (nodes.age) nodes.age.textContent = value("student_age") ? value("student_age") + " سنة" : "—";
    if (nodes.mode) nodes.mode.textContent = radioValue("mode") === "online" ? "عن بُعد" : "حضوري";
    if (nodes.time) nodes.time.textContent = timeLabels[value("preferred_time")] || "لم تُحدد";
    if (nodes.trial) nodes.trial.textContent = field("trial") && field("trial").checked ? "مطلوبة" : "غير مطلوبة";
    if (nodes.fee) nodes.fee.textContent = program ? program.fee + " ر.س / شهريًا" : "—";
  }

  function showStep(step) {
    currentStep = step;
    panels.forEach(function (panel) {
      panel.classList.toggle("is-active", parseInt(panel.getAttribute("data-step-panel"), 10) === step);
    });
    indicators.forEach(function (indicator) {
      var index = parseInt(indicator.getAttribute("data-step-indicator"), 10);
      indicator.classList.toggle("is-active", index === step);
      indicator.classList.toggle("is-done", index < step);
    });
    if (step === 3) buildReview();
    if (formCard) {
      var top = formCard.getBoundingClientRect().top + window.pageYOffset - 90;
      window.scrollTo({ top: top, behavior: "smooth" });
    }
    var first = panels[step - 1].querySelector("input, select, textarea");
    if (first) window.setTimeout(function () { first.focus(); }, 320);
  }

  function collect() {
    return {
      student_name: value("student_name").replace(/\s+/g, " "),
      student_age: parseInt(value("student_age"), 10),
      level: value("level"),
      notes: value("notes"),
      program: value("program"),
      mode: radioValue("mode"),
      preferred_time: value("preferred_time"),
      trial: field("trial") && field("trial").checked ? 1 : 0,
      guardian_name: value("guardian_name").replace(/\s+/g, " "),
      relationship: value("relationship"),
      phone: isoPhone(value("phone")),
      email: value("email"),
      consent: field("consent") && field("consent").checked ? 1 : 0,
      website: value("website")
    };
  }

  function renderSuccess(registration) {
    form.hidden = true;
    if (successPanel) successPanel.classList.add("is-visible");
    var codeNode = document.getElementById("reg-code-value");
    if (codeNode) codeNode.textContent = registration.code;
    if (successSummary) {
      successSummary.innerHTML = "";
      var program = programById(registration.program);
      addReviewItem(successSummary, "الطالبة", registration.student_name);
      addReviewItem(successSummary, "البرنامج", program ? program.name : registration.program);
      addReviewItem(successSummary, "الفترة", timeLabels[registration.preferred_time] || registration.preferred_time);
      addReviewItem(successSummary, "ولي الأمر", registration.guardian_name);
      addReviewItem(successSummary, "الجوال", registration.phone);
    }
    var top = (successPanel ? successPanel.getBoundingClientRect().top : 0) + window.pageYOffset - 110;
    window.scrollTo({ top: top, behavior: "smooth" });
    DK.toast("تم استلام طلبك، واحتفظي برقم الطلب.");
  }

  function handleError(error) {
    submitting = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "إرسال طلب التسجيل";
    }
    if (error && error.data && error.data.fields) {
      Object.keys(error.data.fields).forEach(function (name) {
        if (name === "consent") {
          var consentError = document.getElementById("consent-error");
          if (consentError) consentError.textContent = error.data.fields[name];
        } else if (name === "mode") {
          setRadioError("mode", error.data.fields[name]);
        } else {
          setError(name, error.data.fields[name]);
        }
      });
    }
    var message = error && error.status === 429
      ? "تم إرسال طلبات كثيرة من هذا الجهاز. انتظري قليلًا ثم حاولي مرة أخرى."
      : (error && error.message) || "تعذّر إرسال الطلب. تحققي من الاتصال وحاولي مرة أخرى.";
    DK.toast(message, "error");
    if (error && error.status === 429) {
      var status = document.createElement("p");
      status.className = "form-note";
      status.style.color = "var(--danger)";
      status.textContent = message;
      var nav = form.querySelector('[data-step-panel="3"] .wizard-nav');
      if (nav && !form.querySelector(".register-rate-error")) {
        status.classList.add("register-rate-error");
        nav.parentNode.insertBefore(status, nav);
      }
    }
  }

  nextButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (validateStep(currentStep)) showStep(Math.min(currentStep + 1, 3));
      else {
        var invalid = form.querySelector(".has-error input, .has-error select, .has-error textarea");
        if (invalid) invalid.focus();
      }
    });
  });

  backButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      showStep(Math.max(currentStep - 1, 1));
    });
  });

  Array.prototype.slice.call(form.querySelectorAll("input, select, textarea")).forEach(function (input) {
    input.addEventListener("input", function () {
      if (input.name === "mode") clearRadioError("mode");
      else DK.clearFieldError(input);
      if (input.name === "consent") {
        var consentError = document.getElementById("consent-error");
        if (consentError) consentError.textContent = "";
      }
      updateSummary();
      if (currentStep === 3) buildReview();
    });
    input.addEventListener("change", function () {
      updateSummary();
      if (currentStep === 3) buildReview();
    });
  });

  form.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && currentStep < 3 && event.target.tagName !== "TEXTAREA") {
      event.preventDefault();
      var next = form.querySelector('[data-step-panel="' + currentStep + '"] [data-wizard-next]');
      if (next) next.click();
    }
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (submitting) return;
    if (!validateStudent()) {
      showStep(1);
      return;
    }
    if (!validateProgram()) {
      showStep(2);
      return;
    }
    if (!validateGuardian()) return;
    submitting = true;
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "جارٍ إرسال الطلب…";
    }
    var payload = collect();
    DK.api("/api/register", { method: "POST", body: payload })
      .then(function (data) {
        submitting = false;
        if (data && data.registration) renderSuccess(data.registration);
      })
      .catch(handleError);
  });

  var params = new URLSearchParams(window.location.search);
  var requestedProgram = params.get("program");
  if (requestedProgram && programById(requestedProgram)) {
    var programSelect = field("program");
    if (programSelect) programSelect.value = requestedProgram;
  }
  if (params.get("trial") === "1") {
    var trial = field("trial");
    if (trial) trial.checked = true;
  }
  updateSummary();
})();
