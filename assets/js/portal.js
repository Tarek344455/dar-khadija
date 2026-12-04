(function () {
  "use strict";

  var form = document.getElementById("portal-form");
  if (!form || typeof DK === "undefined") return;

  var result = document.getElementById("portal-result");
  var submit = document.getElementById("portal-submit");
  var errorNode = document.getElementById("portal-error");
  var statusClasses = {
    pending: "status-pending",
    approved: "status-approved",
    rejected: "status-rejected",
    completed: "status-completed"
  };

  var timeLabels = {
    morning: "صباحية",
    evening: "مسائية",
    weekend: "نهاية الأسبوع",
    flexible: "مرنة"
  };

  var modeLabels = {
    onsite: "حضوري في الدار",
    online: "عن بُعد"
  };

  var levelLabels = {
    new: "مبتدئة تمامًا",
    beginner: "تعرف الحروف وبعض الكلمات",
    intermediate: "تقرأ ببطء وتحتاج ضبطًا",
    advanced: "تقرأ بطلاقة وتحفظ"
  };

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

  function formatDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    if (isNaN(date.getTime())) return value;
    try {
      return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        year: "numeric",
        month: "long",
        day: "numeric"
      }).format(date);
    } catch (error) {
      return value;
    }
  }

  function maskPhone(phone) {
    var normalized = normalizePhone(phone);
    if (normalized.length < 6) return normalized;
    return normalized.slice(0, 3) + " •••• " + normalized.slice(-2);
  }

  function addDetail(label, text) {
    var wrap = document.createElement("div");
    var dt = document.createElement("dt");
    dt.textContent = label;
    var dd = document.createElement("dd");
    dd.textContent = text || "—";
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    return wrap;
  }

  function renderDetails(registration) {
    var grid = document.getElementById("portal-details");
    if (!grid) return;
    grid.innerHTML = "";
    var program = programById(registration.program);
    grid.appendChild(addDetail("البرنامج", program ? program.name : registration.program));
    grid.appendChild(addDetail("العمر", registration.student_age + " سنة"));
    grid.appendChild(addDetail("المستوى", levelLabels[registration.level] || registration.level));
    grid.appendChild(addDetail("نمط الحضور", modeLabels[registration.mode] || registration.mode));
    grid.appendChild(addDetail("الفترة", timeLabels[registration.preferred_time] || registration.preferred_time));
    grid.appendChild(addDetail("الحصة التجريبية", registration.trial ? "مطلوبة" : "غير مطلوبة"));
    grid.appendChild(addDetail("ولي الأمر", registration.guardian_name));
    grid.appendChild(addDetail("الجوال", maskPhone(registration.phone)));
    grid.appendChild(addDetail("تاريخ الطلب", formatDate(registration.created_at)));
  }

  function setTimeline(status) {
    var steps = Array.prototype.slice.call(document.querySelectorAll("[data-status-step]"));
    var order = ["submitted", "review", "decision", "start"];
    var current = 0;
    if (status === "pending") current = 1;
    else if (status === "approved") current = 3;
    else if (status === "rejected") current = 2;
    else if (status === "completed") current = 4;
    steps.forEach(function (step, index) {
      step.classList.toggle("is-done", index < current);
      step.classList.toggle("is-current", index === current - 1 && current < order.length);
    });
    if (current === 4) {
      steps.forEach(function (step) { step.classList.add("is-done"); });
    }
  }

  function render(registration) {
    document.getElementById("portal-code-display").textContent = registration.code;
    document.getElementById("portal-student").textContent = registration.student_name;
    var badge = document.getElementById("portal-status");
    badge.textContent = (window.DK_STATUS_LABELS && window.DK_STATUS_LABELS[registration.status]) || registration.status;
    badge.className = "status-badge " + (statusClasses[registration.status] || "status-pending");
    document.getElementById("portal-updated").textContent = formatDate(registration.updated_at || registration.created_at);
    renderDetails(registration);
    setTimeline(registration.status);
    var notes = document.getElementById("portal-notes");
    notes.innerHTML = "";
    var message = registration.admin_notes && String(registration.admin_notes).trim()
      ? registration.admin_notes
      : "طلبك محفوظ لدى الإدارة. سنتواصل معك على رقم الجوال المسجل لتأكيد الموعد واختبار المستوى. احتفظي برقم الطلب للمتابعة.";
    if (registration.status === "approved") {
      message = "تم قبول الطلب بفضل الله. تواصلي معنا لتأكيد أول حصة واستكمال إجراءات السداد. " + (registration.admin_notes || "");
    } else if (registration.status === "rejected") {
      message = "نعتذر عن قبول الطلب حاليًا لعدم توفر مقعد مناسب. " + (registration.admin_notes || "") + " يسعدنا التواصل معك عند توفر مقعد في الفترة القادمة.";
    }
    notes.textContent = message.trim();
    var whatsapp = document.getElementById("portal-whatsapp");
    if (whatsapp) {
      whatsapp.setAttribute("href", DK.whatsappUrl("السلام عليكم، أستفسر عن طلب التسجيل رقم " + registration.code + "."));
    }
    result.classList.add("is-visible");
    var top = result.getBoundingClientRect().top + window.pageYOffset - 100;
    window.scrollTo({ top: top, behavior: "smooth" });
  }

  function clearError() {
    errorNode.textContent = "";
    errorNode.style.display = "none";
    DK.clearFormErrors(form);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();
    var codeInput = document.getElementById("portal-code");
    var phoneInput = document.getElementById("portal-phone");
    var code = String(codeInput.value || "").trim().toUpperCase();
    var phone = normalizePhone(phoneInput.value);
    var ok = true;
    if (!/^DK-\d{4}-\d{4,6}$/.test(code)) {
      DK.setFieldError(codeInput, "رقم الطلب يبدأ بـ DK- ويتكون من أرقام، مثال: DK-2026-1234.");
      ok = false;
    }
    if (!/^05\d{8}$/.test(phone)) {
      DK.setFieldError(phoneInput, "أدخلي رقم الجوال المستخدم في الطلب.");
      ok = false;
    }
    if (!ok) return;
    if (submit) {
      submit.disabled = true;
      submit.textContent = "جارٍ البحث…";
    }
    DK.api("/api/lookup", { method: "POST", body: { code: code, phone: phone } })
      .then(function (data) {
        if (data && data.registration) render(data.registration);
      })
      .catch(function (error) {
        var message = error && error.status === 429
          ? "محاولات كثيرة. انتظري دقيقة ثم حاولي مرة أخرى."
          : "لم نجد طلبًا مطابقًا لهذا الرقم. تحققي من رقم الطلب والجوال، أو تواصلي معنا.";
        errorNode.textContent = message;
        errorNode.style.display = "block";
        if (error && error.status === 404) {
          DK.setFieldError(codeInput, "تحققي من رقم الطلب.");
        }
      })
      .finally(function () {
        if (submit) {
          submit.disabled = false;
          submit.textContent = "عرض حالة الطلب";
        }
      });
  });

  Array.prototype.slice.call(form.querySelectorAll("input")).forEach(function (input) {
    input.addEventListener("input", function () {
      DK.clearFieldError(input);
    });
  });

  var params = new URLSearchParams(window.location.search);
  if (params.get("code")) {
    document.getElementById("portal-code").value = params.get("code").toUpperCase();
  }
})();
