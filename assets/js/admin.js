(function () {
  "use strict";

  if (typeof DK === "undefined") return;

  var loginView = document.getElementById("admin-login");
  var shell = document.getElementById("admin-shell");
  var loginForm = document.getElementById("admin-login-form");
  var loginStatus = document.getElementById("admin-login-status");
  var logoutButtons = Array.prototype.slice.call(document.querySelectorAll("[data-admin-logout]"));
  var refreshButtons = Array.prototype.slice.call(document.querySelectorAll("[data-admin-refresh]"));
  var modal = document.getElementById("detail-modal");
  var modalTitle = document.getElementById("modal-title");
  var modalBody = document.getElementById("modal-body");
  var modalFoot = document.getElementById("modal-foot");
  var regCache = [];
  var searchTimer = null;
  var currentRegistration = null;

  var timeLabels = {
    morning: "صباحية",
    evening: "مسائية",
    weekend: "نهاية الأسبوع",
    flexible: "مرنة"
  };

  var modeLabels = {
    onsite: "حضوري",
    online: "عن بُعد"
  };

  var levelLabels = {
    new: "مبتدئة تمامًا",
    beginner: "تعرف الحروف وبعض الكلمات",
    intermediate: "تقرأ ببطء وتحتاج ضبطًا",
    advanced: "تقرأ بطلاقة وتحفظ"
  };

  var subjectLabels = {
    registration: "استفسار عن التسجيل",
    programs: "استفسار عن برنامج",
    schedule: "المواعيد والمقاعد",
    visit: "حجز زيارة للدار",
    join: "انضمام معلمات",
    other: "موضوع آخر"
  };

  var relationshipLabels = {
    mother: "الأم",
    father: "الأب",
    self: "الطالبة نفسها",
    sister: "الأخت",
    other: "أخرى"
  };

  function qs(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function qsa(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function programById(id) {
    var list = window.DK_PROGRAMS || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function programName(id) {
    var program = programById(id);
    return program ? program.name : id || "—";
  }

  function statusLabel(status) {
    return (window.DK_STATUS_LABELS && window.DK_STATUS_LABELS[status]) || status || "—";
  }

  function statusClass(status) {
    return "status-badge status-" + (status || "pending");
  }

  function formatDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    if (isNaN(date.getTime())) return value;
    try {
      return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        year: "numeric",
        month: "short",
        day: "numeric"
      }).format(date);
    } catch (error) {
      return value;
    }
  }

  function api(path, options) {
    return DK.api(path, options).catch(function (error) {
      if (error && error.status === 401) showLogin();
      throw error;
    });
  }

  function showLogin() {
    if (loginView) loginView.hidden = false;
    if (shell) {
      shell.hidden = true;
      shell.classList.remove("is-visible");
    }
    logoutButtons.forEach(function (button) { button.hidden = true; });
    var password = document.getElementById("admin-password");
    if (password) {
      password.value = "";
      password.focus();
    }
  }

  function showShell() {
    if (loginView) loginView.hidden = true;
    if (shell) {
      shell.hidden = false;
      shell.classList.add("is-visible");
    }
    logoutButtons.forEach(function (button) { button.hidden = false; });
    loadAll();
  }

  function setLoginStatus(message, type) {
    if (!loginStatus) return;
    loginStatus.textContent = message;
    loginStatus.className = "form-status is-visible" + (type === "error" ? " is-error" : " is-success");
  }

  function activateTab(name) {
    qsa("[data-admin-tab]").forEach(function (button) {
      var active = button.getAttribute("data-admin-tab") === name;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    qsa("[data-admin-panel]").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.getAttribute("data-admin-panel") === name);
    });
    if (name === "messages") loadMessages();
    if (name === "registrations") loadRegistrations();
  }

  function barRow(label, count, max) {
    var row = document.createElement("div");
    row.className = "bar-row";
    var labelNode = document.createElement("span");
    labelNode.className = "bar-row__label";
    labelNode.textContent = label;
    var track = document.createElement("span");
    track.className = "bar-row__track";
    var fill = document.createElement("span");
    fill.className = "bar-row__fill";
    fill.style.width = (max ? Math.max(4, Math.round((count / max) * 100)) : 0) + "%";
    track.appendChild(fill);
    var valueNode = document.createElement("span");
    valueNode.className = "bar-row__value";
    valueNode.textContent = DK.latn(count);
    row.appendChild(labelNode);
    row.appendChild(track);
    row.appendChild(valueNode);
    return row;
  }

  function renderBars(container, entries) {
    if (!container) return;
    container.innerHTML = "";
    var usable = entries.filter(function (entry) { return entry.value > 0; });
    if (!usable.length) {
      var empty = document.createElement("p");
      empty.style.cssText = "font-size:.8rem;color:var(--muted);margin:0";
      empty.textContent = "لا توجد بيانات كافية بعد.";
      container.appendChild(empty);
      return;
    }
    var max = Math.max.apply(null, usable.map(function (entry) { return entry.value; }));
    usable.sort(function (a, b) { return b.value - a.value; });
    usable.forEach(function (entry) {
      container.appendChild(barRow(entry.label, entry.value, max));
    });
  }

  function setText(id, text) {
    var node = document.getElementById(id);
    if (node) node.textContent = DK.latn(text);
  }

  function loadStats() {
    return api("/api/admin/stats")
      .then(function (data) {
        var stats = (data && data.stats) || {};
        setText("stat-total", stats.total || 0);
        setText("stat-pending", stats.pending || 0);
        setText("stat-approved", stats.approved || 0);
        setText("stat-messages", stats.messages_new || 0);
        setText("tab-registrations-count", stats.total || 0);
        setText("tab-messages-count", stats.messages_new || 0);
        var byProgram = stats.by_program || {};
        renderBars(document.getElementById("chart-programs"), Object.keys(byProgram).map(function (key) {
          return { label: programName(key), value: byProgram[key] };
        }));
        var byStatus = stats.by_status || {};
        renderBars(document.getElementById("chart-status"), Object.keys(byStatus).map(function (key) {
          return { label: statusLabel(key), value: byStatus[key] };
        }));
      })
      .catch(function () {});
  }

  function statusBadge(status) {
    var badge = document.createElement("span");
    badge.className = statusClass(status);
    badge.textContent = statusLabel(status);
    return badge;
  }

  function actionButton(label, handler) {
    var button = document.createElement("button");
    button.className = "icon-action";
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    button.addEventListener("click", handler);
    return button;
  }

  function renderRegistrationRow(item) {
    var row = document.createElement("tr");
    var code = document.createElement("td");
    code.className = "cell-code";
    code.textContent = item.code;
    var name = document.createElement("td");
    var nameWrap = document.createElement("div");
    nameWrap.className = "cell-name";
    var strong = document.createElement("strong");
    strong.textContent = item.student_name;
    var small = document.createElement("small");
    small.textContent = item.guardian_name;
    nameWrap.appendChild(strong);
    nameWrap.appendChild(small);
    name.appendChild(nameWrap);
    var program = document.createElement("td");
    program.textContent = programName(item.program);
    var age = document.createElement("td");
    age.textContent = DK.latn(item.student_age) + " سنة";
    var phone = document.createElement("td");
    phone.setAttribute("dir", "ltr");
    phone.style.textAlign = "start";
    phone.textContent = item.phone;
    var status = document.createElement("td");
    status.appendChild(statusBadge(item.status));
    var date = document.createElement("td");
    date.textContent = formatDate(item.created_at);
    var actions = document.createElement("td");
    actions.className = "cell-actions";
    actions.appendChild(actionButton("عرض التفاصيل", function () {
      openRegistration(item.id);
    }));
    row.appendChild(code);
    row.appendChild(name);
    row.appendChild(program);
    row.appendChild(age);
    row.appendChild(phone);
    row.appendChild(status);
    row.appendChild(date);
    row.appendChild(actions);
    return row;
  }

  function buildQuery() {
    var params = [];
    var search = document.getElementById("reg-search");
    var status = document.getElementById("reg-status");
    var program = document.getElementById("reg-program");
    if (search && search.value.trim()) params.push("q=" + encodeURIComponent(search.value.trim()));
    if (status && status.value !== "all") params.push("status=" + encodeURIComponent(status.value));
    if (program && program.value !== "all") params.push("program=" + encodeURIComponent(program.value));
    return params.length ? "?" + params.join("&") : "";
  }

  function renderRegistrations(items, total) {
    var body = document.getElementById("registrations-body");
    var empty = document.getElementById("registrations-empty");
    var count = document.getElementById("registrations-count");
    if (!body) return;
    body.innerHTML = "";
    items.forEach(function (item) {
      body.appendChild(renderRegistrationRow(item));
    });
    if (count) count.textContent = DK.latn(typeof total === "number" ? total : items.length);
    if (empty) empty.hidden = items.length !== 0;
  }

  function loadRegistrations() {
    return api("/api/admin/registrations" + buildQuery())
      .then(function (data) {
        regCache = (data && data.items) || [];
        renderRegistrations(regCache, data && data.total);
      })
      .catch(function () {});
  }

  function loadRecent() {
    return api("/api/admin/registrations?limit=5")
      .then(function (data) {
        var body = document.getElementById("recent-body");
        var empty = document.getElementById("recent-empty");
        if (!body) return;
        body.innerHTML = "";
        var items = (data && data.items) || [];
        items.forEach(function (item) {
          var row = document.createElement("tr");
          var code = document.createElement("td");
          code.className = "cell-code";
          code.textContent = item.code;
          var name = document.createElement("td");
          name.textContent = item.student_name;
          var program = document.createElement("td");
          program.textContent = programName(item.program);
          var status = document.createElement("td");
          status.appendChild(statusBadge(item.status));
          var date = document.createElement("td");
          date.textContent = formatDate(item.created_at);
          var actions = document.createElement("td");
          actions.className = "cell-actions";
          actions.appendChild(actionButton("عرض التفاصيل", function () { openRegistration(item.id); }));
          row.appendChild(code);
          row.appendChild(name);
          row.appendChild(program);
          row.appendChild(status);
          row.appendChild(date);
          row.appendChild(actions);
          body.appendChild(row);
        });
        if (empty) empty.hidden = items.length !== 0;
      })
      .catch(function () {});
  }

  function renderMessageRow(item) {
    var row = document.createElement("tr");
    var sender = document.createElement("td");
    sender.textContent = item.name;
    var contact = document.createElement("td");
    contact.setAttribute("dir", "ltr");
    contact.style.textAlign = "start";
    contact.textContent = item.phone || item.email || "—";
    var subject = document.createElement("td");
    subject.textContent = subjectLabels[item.subject] || item.subject;
    var status = document.createElement("td");
    var badge = document.createElement("span");
    badge.className = "status-badge status-" + (item.status === "read" ? "read" : "new");
    badge.textContent = item.status === "read" ? "مقروءة" : "جديدة";
    status.appendChild(badge);
    var date = document.createElement("td");
    date.textContent = formatDate(item.created_at);
    var actions = document.createElement("td");
    actions.className = "cell-actions";
    actions.appendChild(actionButton("عرض الرسالة", function () { openMessage(item); }));
    row.appendChild(sender);
    row.appendChild(contact);
    row.appendChild(subject);
    row.appendChild(status);
    row.appendChild(date);
    row.appendChild(actions);
    return row;
  }

  function loadMessages() {
    return api("/api/admin/messages")
      .then(function (data) {
        var items = (data && data.items) || [];
        var body = document.getElementById("messages-body");
        var empty = document.getElementById("messages-empty");
        if (!body) return;
        body.innerHTML = "";
        items.forEach(function (item) { body.appendChild(renderMessageRow(item)); });
        if (empty) empty.hidden = items.length !== 0;
      })
      .catch(function () {});
  }

  function detailRow(label, text) {
    var wrap = document.createElement("div");
    var dt = document.createElement("dt");
    dt.textContent = label;
    var dd = document.createElement("dd");
    dd.textContent = text || "—";
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    return wrap;
  }

  function openModal(title) {
    if (!modal) return;
    if (modalTitle) modalTitle.textContent = title;
    if (modalBody) modalBody.innerHTML = "";
    if (modalFoot) modalFoot.innerHTML = "";
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    var close = qs("[data-modal-close]", modal);
    if (close) close.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    document.body.style.overflow = "";
    currentRegistration = null;
  }

  function openRegistration(id) {
    openModal("تفاصيل طلب التسجيل");
    modalBody.innerHTML = '<p style="color:var(--muted);font-size:.84rem">جارٍ تحميل التفاصيل…</p>';
    api("/api/admin/registrations/" + encodeURIComponent(id))
      .then(function (data) {
        var item = data.registration;
        currentRegistration = item;
        modalTitle.textContent = "الطلب " + item.code;
        modalBody.innerHTML = "";
        var list = document.createElement("div");
        list.className = "detail-list";
        list.appendChild(detailRow("رقم الطلب", item.code));
        list.appendChild(detailRow("اسم الطالبة", item.student_name));
        list.appendChild(detailRow("العمر", DK.latn(item.student_age) + " سنة"));
        list.appendChild(detailRow("المستوى", levelLabels[item.level] || item.level));
        list.appendChild(detailRow("البرنامج", programName(item.program)));
        list.appendChild(detailRow("نمط الحضور", modeLabels[item.mode] || item.mode));
        list.appendChild(detailRow("الفترة", timeLabels[item.preferred_time] || item.preferred_time));
        list.appendChild(detailRow("الحصة التجريبية", item.trial ? "مطلوبة" : "غير مطلوبة"));
        list.appendChild(detailRow("ولي الأمر", item.guardian_name + " — " + (relationshipLabels[item.relationship] || item.relationship)));
        list.appendChild(detailRow("الجوال", item.phone));
        list.appendChild(detailRow("البريد", item.email));
        list.appendChild(detailRow("ملاحظات الأسرة", item.notes));
        list.appendChild(detailRow("تاريخ الطلب", formatDate(item.created_at)));
        list.appendChild(detailRow("آخر تحديث", formatDate(item.updated_at)));
        modalBody.appendChild(list);
        var form = document.createElement("form");
        form.id = "modal-status-form";
        form.setAttribute("novalidate", "");
        var statusField = document.createElement("div");
        statusField.className = "field";
        var label = document.createElement("label");
        label.setAttribute("for", "modal-status");
        label.textContent = "حالة الطلب";
        var select = document.createElement("select");
        select.id = "modal-status";
        select.name = "status";
        ["pending", "approved", "rejected", "completed"].forEach(function (status) {
          var option = document.createElement("option");
          option.value = status;
          option.textContent = statusLabel(status);
          if (item.status === status) option.selected = true;
          select.appendChild(option);
        });
        statusField.appendChild(label);
        statusField.appendChild(select);
        var notesField = document.createElement("div");
        notesField.className = "field";
        notesField.style.marginTop = "12px";
        var notesLabel = document.createElement("label");
        notesLabel.setAttribute("for", "modal-notes");
        notesLabel.textContent = "ملاحظات تظهر لولي الأمر";
        var textarea = document.createElement("textarea");
        textarea.id = "modal-notes";
        textarea.name = "admin_notes";
        textarea.rows = 3;
        textarea.maxLength = 500;
        textarea.value = item.admin_notes || "";
        notesField.appendChild(notesLabel);
        notesField.appendChild(textarea);
        form.appendChild(statusField);
        form.appendChild(notesField);
        var submit = document.createElement("button");
        submit.className = "btn btn--primary";
        submit.type = "submit";
        submit.textContent = "حفظ التحديث";
        var remove = document.createElement("button");
        remove.className = "btn btn--danger btn--sm";
        remove.type = "button";
        remove.textContent = "حذف الطلب";
        remove.addEventListener("click", function () {
          if (!window.confirm("سيتم حذف الطلب " + item.code + " نهائيًا. هل تريدين المتابعة؟")) return;
          remove.disabled = true;
          api("/api/admin/registrations/" + encodeURIComponent(item.id), { method: "DELETE" })
            .then(function () {
              DK.toast("تم حذف الطلب.");
              closeModal();
              loadStats();
              loadRecent();
              loadRegistrations();
            })
            .catch(function (error) {
              remove.disabled = false;
              DK.toast((error && error.message) || "تعذّر حذف الطلب.", "error");
            });
        });
        if (modalFoot) {
          submit.setAttribute("form", "modal-status-form");
          var cancel = document.createElement("button");
          cancel.className = "btn btn--ghost";
          cancel.type = "button";
          cancel.textContent = "إغلاق";
          cancel.addEventListener("click", closeModal);
          modalFoot.appendChild(cancel);
          modalFoot.appendChild(remove);
          modalFoot.appendChild(submit);
        } else {
          form.appendChild(remove);
          form.appendChild(submit);
        }
        modalBody.appendChild(form);
        form.addEventListener("submit", function (event) {
          event.preventDefault();
          submit.disabled = true;
          submit.textContent = "جارٍ الحفظ…";
          api("/api/admin/registrations/" + encodeURIComponent(item.id), {
            method: "PATCH",
            body: { status: select.value, admin_notes: textarea.value }
          })
            .then(function () {
              DK.toast("تم تحديث حالة الطلب.");
              closeModal();
              loadStats();
              loadRecent();
              loadRegistrations();
            })
            .catch(function (error) {
              DK.toast((error && error.message) || "تعذّر حفظ التحديث.", "error");
            })
            .finally(function () {
              submit.disabled = false;
              submit.textContent = "حفظ التحديث";
            });
        });
      })
      .catch(function () {
        modalBody.innerHTML = '<p style="color:var(--danger)">تعذّر تحميل التفاصيل. أغلق النافذة وحاولي مرة أخرى.</p>';
      });
  }

  function openMessage(item) {
    openModal("رسالة من " + item.name);
    modalBody.innerHTML = "";
    var list = document.createElement("div");
    list.className = "detail-list";
    list.appendChild(detailRow("المرسل", item.name));
    list.appendChild(detailRow("الجوال", item.phone));
    list.appendChild(detailRow("البريد", item.email));
    list.appendChild(detailRow("الموضوع", subjectLabels[item.subject] || item.subject));
    list.appendChild(detailRow("التاريخ", formatDate(item.created_at)));
    list.appendChild(detailRow("الحالة", item.status === "read" ? "مقروءة" : "جديدة"));
    modalBody.appendChild(list);
    var messageBox = document.createElement("div");
    messageBox.style.cssText = "margin-top:16px;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:16px;font-size:.86rem;line-height:1.9;white-space:pre-wrap";
    messageBox.textContent = item.message;
    modalBody.appendChild(messageBox);
    var actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:8px;margin-top:16px;flex-wrap:wrap";
    if (item.status !== "read") {
      var mark = document.createElement("button");
      mark.className = "btn btn--secondary btn--sm";
      mark.type = "button";
      mark.textContent = "تحديد كمقروءة";
      mark.addEventListener("click", function () {
        mark.disabled = true;
        api("/api/admin/messages/" + encodeURIComponent(item.id), {
          method: "PATCH",
          body: { status: "read" }
        })
          .then(function () {
            DK.toast("تم تحديد الرسالة كمقروءة.");
            closeModal();
            loadStats();
            loadMessages();
          })
          .catch(function () {
            mark.disabled = false;
            DK.toast("تعذّر تحديث الرسالة.", "error");
          });
      });
      actions.appendChild(mark);
    }
    var remove = document.createElement("button");
    remove.className = "btn btn--danger btn--sm";
    remove.type = "button";
    remove.textContent = "حذف الرسالة";
    remove.addEventListener("click", function () {
      if (!window.confirm("سيتم حذف رسالة " + item.name + " نهائيًا. هل تريدين المتابعة؟")) return;
      remove.disabled = true;
      api("/api/admin/messages/" + encodeURIComponent(item.id), { method: "DELETE" })
        .then(function () {
          DK.toast("تم حذف الرسالة.");
          closeModal();
          loadStats();
          loadMessages();
        })
        .catch(function (error) {
          remove.disabled = false;
          DK.toast((error && error.message) || "تعذّر حذف الرسالة.", "error");
        });
    });
    if (item.phone) {
      var call = document.createElement("a");
      call.className = "btn btn--ghost btn--sm";
      call.href = "tel:" + item.phone;
      call.textContent = "اتصال";
      actions.appendChild(call);
    }
    if (item.email) {
      var email = document.createElement("a");
      email.className = "btn btn--ghost btn--sm";
      email.href = "mailto:" + item.email;
      email.textContent = "بريد";
      actions.appendChild(email);
    }
    actions.appendChild(remove);
    modalBody.appendChild(actions);
  }

  function loadAll() {
    loadStats();
    loadRegistrations();
    loadRecent();
    loadMessages();
  }

  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var password = document.getElementById("admin-password");
      var submit = document.getElementById("admin-login-submit");
      if (!password || password.value.length < 8) {
        DK.setFieldError(password, "أدخلي كلمة المرور (8 أحرف على الأقل).");
        return;
      }
      if (submit) {
        submit.disabled = true;
        submit.textContent = "جارٍ الدخول…";
      }
      DK.api("/api/admin/login", { method: "POST", body: { password: password.value } })
        .then(function (data) {
          if (data && data.token) DK.storeToken(data.token);
          setLoginStatus("", "success");
          password.value = "";
          showShell();
        })
        .catch(function (error) {
          var message = error && error.status === 429
            ? "محاولات كثيرة. انتظري خمس دقائق ثم حاولي مرة أخرى."
            : "كلمة المرور غير صحيحة. تحققي منها ثم أعيدي المحاولة.";
          setLoginStatus(message, "error");
          DK.setFieldError(password, message);
        })
        .finally(function () {
          if (submit) {
            submit.disabled = false;
            submit.textContent = "دخول";
          }
        });
    });
  }

  logoutButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      button.disabled = true;
      DK.api("/api/admin/logout", { method: "POST" })
        .catch(function () {})
        .finally(function () {
          DK.clearToken();
          button.disabled = false;
          showLogin();
          DK.toast("تم تسجيل الخروج.");
        });
    });
  });

  refreshButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      button.disabled = true;
      loadAll();
      window.setTimeout(function () { button.disabled = false; }, 600);
      DK.toast("تم تحديث البيانات.");
    });
  });

  qsa("[data-admin-tab]").forEach(function (button) {
    button.addEventListener("click", function () {
      activateTab(button.getAttribute("data-admin-tab"));
    });
  });

  var search = document.getElementById("reg-search");
  if (search) {
    search.addEventListener("input", function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(loadRegistrations, 300);
    });
  }

  ["reg-status", "reg-program"].forEach(function (id) {
    var select = document.getElementById(id);
    if (select) select.addEventListener("change", loadRegistrations);
  });

  if (modal) {
    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeModal();
    });
    qsa("[data-modal-close]", modal).forEach(function (button) {
      button.addEventListener("click", closeModal);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && modal.classList.contains("is-open")) closeModal();
    });
  }

  var passwordForm = document.getElementById("password-form");
  if (passwordForm) {
    passwordForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var current = document.getElementById("current-password");
      var next = document.getElementById("new-password");
      var confirm = document.getElementById("confirm-password");
      var submit = document.getElementById("password-submit");
      var status = document.getElementById("password-status");
      DK.clearFormErrors(passwordForm);
      if (status) {
        status.className = "form-status";
        status.textContent = "";
      }
      var ok = true;
      if (!current.value) {
        DK.setFieldError(current, "أدخلي كلمة المرور الحالية.");
        ok = false;
      }
      if (next.value.length < 12) {
        DK.setFieldError(next, "كلمة المرور الجديدة يجب أن تكون 12 حرفًا على الأقل.");
        ok = false;
      }
      if (next.value !== confirm.value) {
        DK.setFieldError(confirm, "كلمتا المرور غير متطابقتين.");
        ok = false;
      }
      if (!ok) return;
      submit.disabled = true;
      submit.textContent = "جارٍ التحديث…";
      api("/api/admin/password", {
        method: "POST",
        body: { current_password: current.value, new_password: next.value }
      })
        .then(function (data) {
          if (data && data.token) DK.storeToken(data.token);
          passwordForm.reset();
          if (status) {
            status.className = "form-status is-visible is-success";
            status.textContent = "تم تحديث كلمة المرور بنجاح. احفظيها في مكان آمن.";
          }
          DK.toast("تم تحديث كلمة المرور.");
        })
        .catch(function (error) {
          var message = (error && error.message) || "تعذّر تحديث كلمة المرور.";
          if (error && error.status === 401) return;
          DK.setFieldError(current, message);
          if (status) {
            status.className = "form-status is-visible is-error";
            status.textContent = message;
          }
        })
        .finally(function () {
          submit.disabled = false;
          submit.textContent = "تحديث كلمة المرور";
        });
    });
  }

  DK.api("/api/admin/me")
    .then(function (data) {
      if (data && data.authenticated) showShell();
      else {
        DK.clearToken();
        showLogin();
      }
    })
    .catch(function () {
      showLogin();
    });
})();
