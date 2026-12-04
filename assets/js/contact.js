(function () {
  "use strict";

  var form = document.getElementById("contact-form");
  if (!form || typeof DK === "undefined") return;

  var submit = document.getElementById("contact-submit");
  var status = document.getElementById("contact-status");
  var consentError = document.getElementById("contact-consent-error");
  var subjects = {
    registration: "استفسار عن التسجيل",
    programs: "استفسار عن برنامج",
    schedule: "المواعيد والمقاعد",
    visit: "حجز زيارة للدار",
    join: "انضمام معلمات",
    other: "موضوع آخر"
  };

  function value(name) {
    var input = form.querySelector('[name="' + name + '"]');
    return input ? String(input.value || "").trim() : "";
  }

  function normalizePhone(raw) {
    var digits = String(raw || "").replace(/[^\d+]/g, "");
    if (digits.indexOf("+966") === 0) digits = "0" + digits.slice(4);
    else if (digits.indexOf("00966") === 0) digits = "0" + digits.slice(5);
    else if (digits.indexOf("966") === 0) digits = "0" + digits.slice(3);
    return digits;
  }

  function setStatus(message, type) {
    if (!status) return;
    status.textContent = message;
    status.className = "form-status is-visible" + (type === "error" ? " is-error" : " is-success");
  }

  function validate() {
    DK.clearFormErrors(form);
    if (consentError) consentError.textContent = "";
    var ok = true;
    var name = value("name");
    var phone = normalizePhone(value("phone"));
    var email = value("email");
    var subject = value("subject");
    var message = value("message");
    var consent = form.querySelector('[name="consent"]');
    if (name.replace(/\s+/g, " ").length < 2) {
      DK.setFieldError(form.querySelector('[name="name"]'), "اكتبي اسمك الكريم.");
      ok = false;
    }
    if (!/^05\d{8}$/.test(phone)) {
      DK.setFieldError(form.querySelector('[name="phone"]'), "أدخلي رقم جوال سعودي صحيح يبدأ بـ 05.");
      ok = false;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      DK.setFieldError(form.querySelector('[name="email"]'), "صيغة البريد الإلكتروني غير صحيحة.");
      ok = false;
    }
    if (!subjects[subject]) {
      DK.setFieldError(form.querySelector('[name="subject"]'), "اختاري موضوع الرسالة.");
      ok = false;
    }
    if (message.length < 10) {
      DK.setFieldError(form.querySelector('[name="message"]'), "اكتبي رسالة من 10 أحرف على الأقل.");
      ok = false;
    }
    if (!consent || !consent.checked) {
      if (consentError) consentError.textContent = "يجب الموافقة على سياسة الخصوصية قبل الإرسال.";
      ok = false;
    }
    return ok;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (submit && submit.disabled) return;
    if (!validate()) return;
    var payload = {
      name: value("name").replace(/\s+/g, " "),
      phone: normalizePhone(value("phone")),
      email: value("email"),
      subject: value("subject"),
      message: value("message"),
      consent: 1,
      website: value("website")
    };
    if (submit) {
      submit.disabled = true;
      submit.textContent = "جارٍ الإرسال…";
    }
    DK.api("/api/messages", { method: "POST", body: payload })
      .then(function () {
        form.reset();
        setStatus("وصلت رسالتك بفضل الله. سنرد خلال يوم عمل واحد على رقم الجوال أو البريد الذي أدخلتِه.", "success");
        DK.toast("تم إرسال رسالتك بنجاح.");
        var first = form.querySelector("input");
        if (first) first.focus();
      })
      .catch(function (error) {
        var message = error && error.status === 429
          ? "تم إرسال رسائل كثيرة من هذا الجهاز. انتظري قليلًا ثم حاولي مرة أخرى."
          : "تعذّر إرسال الرسالة. تحققي من الاتصال وحاولي مرة أخرى.";
        if (error && error.data && error.data.fields) {
          Object.keys(error.data.fields).forEach(function (name) {
            if (name === "consent") {
              if (consentError) consentError.textContent = error.data.fields[name];
            } else {
              var input = form.querySelector('[name="' + name + '"]');
              if (input) DK.setFieldError(input, error.data.fields[name]);
            }
          });
        }
        setStatus(message, "error");
      })
      .finally(function () {
        if (submit) {
          submit.disabled = false;
          submit.textContent = "إرسال الرسالة";
        }
      });
  });

  Array.prototype.slice.call(form.querySelectorAll("input, select, textarea")).forEach(function (input) {
    input.addEventListener("input", function () {
      DK.clearFieldError(input);
      if (status) status.className = "form-status";
    });
  });
})();
