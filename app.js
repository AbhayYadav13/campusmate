/**
 * CampusMate — Main Application Logic (Vanilla JavaScript)
 * --------------------------------------------------------------------------
 * This file connects the UI with LocalStorage persistence and implements:
 *   1. Navigation & Mobile Drawer
 *   2. Dashboard Overview & Dynamic Welcome Message
 *   3. Attendance Tracker (percentage calculation + target insights)
 *   4. Assignment Manager (add, edit, complete, search, filter, sort, delete)
 *   5. Daily Class Timetable (day tabs + add, edit, delete classes)
 *   6. Exam Countdown (live ticking Days/Hours/Minutes/Seconds timers)
 *   7. Settings, Dark Mode, Export/Import JSON & Sample Data Reset
 */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     Constants & State
     ------------------------------------------------------------------------ */
  const STORAGE_KEY = "campusmate_state_v1";
  const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const VIEW_TITLES = {
    dashboard: "Dashboard",
    attendance: "Attendance Tracker",
    assignments: "Assignment Manager",
    timetable: "Daily Timetable",
    exams: "Exam Countdown",
  };

  let state = loadState();
  let currentView = "dashboard";
  let selectedDay = getTodayWeekday() || "Monday";
  let assignmentFilter = "all";
  let assignmentSearch = "";
  let assignmentSort = "due";
  let pendingConfirmCallback = null;

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  function generateId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  /** Escape text before inserting into HTML to prevent XSS issues */
  function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value == null ? "" : String(value);
    return div.innerHTML;
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const defaults = getDefaultData();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
        return defaults;
      }
      const parsed = JSON.parse(saved);
      const defaults = getDefaultData();
      return {
        ...defaults,
        ...parsed,
        profile: { ...defaults.profile, ...(parsed.profile || {}) },
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : defaults.subjects,
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : defaults.assignments,
        timetable: Array.isArray(parsed.timetable) ? parsed.timetable : defaults.timetable,
        exams: Array.isArray(parsed.exams) ? parsed.exams : defaults.exams,
      };
    } catch (err) {
      console.warn("Could not read LocalStorage, falling back to sample data.", err);
      return getDefaultData();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast("Unable to save changes to browser storage.", "error");
    }
  }

  function getTodayWeekday() {
    const dayIndex = new Date().getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    if (dayIndex === 0) return null; // Sunday has no regular college classes
    return WEEKDAYS[dayIndex - 1];
  }

  function formatTime12h(time24) {
    if (!time24 || !time24.includes(":")) return time24 || "";
    const [hStr, mStr] = time24.split(":");
    let hours = Number(hStr);
    const period = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${hours}:${mStr} ${period}`;
  }

  function formatDateNice(dateISO) {
    if (!dateISO) return "";
    const [y, m, d] = dateISO.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function getDaysDiffFromToday(dateISO) {
    const [y, m, d] = dateISO.split("-").map(Number);
    const target = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / 86400000);
  }

  function getExamDateTime(exam) {
    const [y, m, d] = exam.date.split("-").map(Number);
    const [hh, mm] = (exam.time || "09:00").split(":").map(Number);
    return new Date(y, m - 1, d, hh, mm, 0);
  }

  function getCountdownParts(targetDate) {
    const diffMs = targetDate.getTime() - Date.now();
    if (diffMs <= 0) {
      return { isPast: true, totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return { isPast: false, totalMs: diffMs, days, hours, minutes, seconds };
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function calculatePercentage(attended, total) {
    if (!total || total <= 0) return 0;
    return Math.round((attended / total) * 1000) / 10; // 1 decimal place
  }

  function getAttendanceStatus(percentage, target) {
    if (percentage >= target) return { key: "success", label: "On Track" };
    if (percentage >= target - 10) return { key: "warning", label: "Needs Focus" };
    return { key: "danger", label: "Critical" };
  }

  /** Calculates how many classes a student can skip OR must attend to hit target % */
  function getAttendanceInsight(attended, total, targetPercent) {
    const p = targetPercent / 100;
    if (total === 0) return "No classes recorded yet. Click Present or Absent to begin.";

    const currentPct = (attended / total) * 100;
    if (currentPct >= targetPercent) {
      const canSkip = Math.floor((attended / p) - total);
      if (canSkip <= 0) {
        return "Right on the border — attend the next class to stay safe.";
      }
      return `You can safely miss ${canSkip} ${canSkip === 1 ? "class" : "classes"} and stay ≥ ${targetPercent}%.`;
    }

    if (p >= 1) {
      return "100% target cannot be recovered after a missed class.";
    }
    const needToAttend = Math.ceil((p * total - attended) / (1 - p));
    return `Attend the next ${needToAttend} ${needToAttend === 1 ? "class" : "classes"} in a row to reach ${targetPercent}%.`;
  }

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }

  function updateSubjectSuggestions() {
    const list = document.getElementById("subjectSuggestions");
    if (!list) return;
    const names = new Set(state.subjects.map((s) => s.name));
    state.assignments.forEach((a) => names.add(a.subject));
    list.innerHTML = [...names]
      .filter(Boolean)
      .sort()
      .map((name) => `<option value="${escapeHtml(name)}"></option>`)
      .join("");
  }

  /* ------------------------------------------------------------------------
     Icons (Reusable inline SVGs)
     ------------------------------------------------------------------------ */
  const ICONS = {
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    inbox: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  };

  /* ------------------------------------------------------------------------
     Toasts, Modals & Confirm Dialog
     ------------------------------------------------------------------------ */
  function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3000);
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = false;
    const firstInput = modal.querySelector("input:not([type='hidden']), select, textarea");
    if (firstInput) setTimeout(() => firstInput.focus(), 40);
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = true;
    if (modalId === "confirmModal") pendingConfirmCallback = null;
  }

  function askConfirm(title, message, confirmText, onConfirm) {
    document.getElementById("confirmModalTitle").textContent = title;
    document.getElementById("confirmMessage").textContent = message;
    document.getElementById("confirmActionBtn").textContent = confirmText || "Confirm";
    pendingConfirmCallback = onConfirm;
    openModal("confirmModal");
  }

  /* ------------------------------------------------------------------------
     Theme & Navigation
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    const nextTheme = theme === "dark" ? "dark" : "light";
    state.theme = nextTheme;
    document.documentElement.setAttribute("data-theme", nextTheme);
    saveState();
  }

  function toggleMobileSidebar(forceOpen) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const isOpen = typeof forceOpen === "boolean" ? forceOpen : !sidebar.classList.contains("open");
    sidebar.classList.toggle("open", isOpen);
    backdrop.classList.toggle("visible", isOpen);
  }

  function switchView(viewName, updateHash = true) {
    if (!VIEW_TITLES[viewName]) viewName = "dashboard";
    currentView = viewName;

    document.querySelectorAll(".view").forEach((section) => {
      section.classList.toggle("active", section.id === `view-${viewName}`);
    });

    document.querySelectorAll("[data-nav]").forEach((el) => {
      const target = el.getAttribute("data-nav");
      if (el.classList.contains("nav-item") || el.classList.contains("bottom-nav-item")) {
        el.classList.toggle("active", target === viewName);
      }
    });

    document.getElementById("pageTitle").textContent = VIEW_TITLES[viewName];
    if (updateHash && window.location.hash !== `#${viewName}`) {
      history.replaceState(null, "", `#${viewName}`);
    }

    toggleMobileSidebar(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------------
     Header & Global Stats Rendering
     ------------------------------------------------------------------------ */
  function updateClock() {
    const now = new Date();
    const formatted = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const time = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    document.getElementById("liveDateText").textContent = `${formatted} • ${time}`;
  }

  function getOverallAttendance() {
    const totals = state.subjects.reduce(
      (acc, s) => {
        acc.attended += Number(s.attended) || 0;
        acc.total += Number(s.total) || 0;
        return acc;
      },
      { attended: 0, total: 0 }
    );
    return {
      ...totals,
      percentage: calculatePercentage(totals.attended, totals.total),
    };
  }

  function renderProfileAndBadges() {
    const { name, program, semester } = state.profile;
    const firstName = (name || "Student").trim().split(/\s+/)[0];
    document.getElementById("headerAvatar").textContent = firstName.charAt(0).toUpperCase();
    document.getElementById("headerStudentName").textContent = name || "Student";
    document.getElementById("headerStudentSub").textContent = `${program} • ${semester.replace("Semester ", "Sem ")}`;

    const overall = getOverallAttendance();
    const pendingCount = state.assignments.filter((a) => !a.completed).length;
    const upcomingExamsCount = state.exams.filter((e) => !getCountdownParts(getExamDateTime(e)).isPast).length;

    document.getElementById("navBadgeAttendance").textContent = `${Math.round(overall.percentage)}%`;
    document.getElementById("navBadgeAssignments").textContent = pendingCount;
    document.getElementById("navBadgeExams").textContent = upcomingExamsCount;
  }

  /* ------------------------------------------------------------------------
     1. Dashboard Rendering
     ------------------------------------------------------------------------ */
  function renderDashboard() {
    const firstName = (state.profile.name || "Student").trim().split(/\s+/)[0];
    const target = Number(state.profile.attendanceTarget) || 75;
    const overall = getOverallAttendance();
    const pendingAssignments = state.assignments.filter((a) => !a.completed);
    const completedCount = state.assignments.length - pendingAssignments.length;
    const todayName = getTodayWeekday();
    const todayClasses = todayName
      ? state.timetable.filter((c) => c.day === todayName).sort((a, b) => a.start.localeCompare(b.start))
      : [];

    // Welcome banner
    document.getElementById("welcomeChip").textContent = `${state.profile.semester} • ${state.profile.program}`;
    document.getElementById("welcomeTitle").textContent = `${getGreeting()}, ${firstName}!`;
    const summaryParts = [];
    if (todayClasses.length > 0) summaryParts.push(`${todayClasses.length} ${todayClasses.length === 1 ? "class" : "classes"} today`);
    if (pendingAssignments.length > 0) summaryParts.push(`${pendingAssignments.length} pending ${pendingAssignments.length === 1 ? "assignment" : "assignments"}`);
    document.getElementById("welcomeSubtitle").textContent =
      summaryParts.length > 0
        ? `You have ${summaryParts.join(" and ")}. Keep your momentum going today.`
        : "You're all caught up right now! Great time to revise or get ahead.";

    // KPI Cards
    const attEl = document.getElementById("dashAttendanceVal");
    attEl.textContent = `${overall.percentage.toFixed(1)}%`;
    const attStatus = getAttendanceStatus(overall.percentage, target);
    attEl.className = `stat-value text-${attStatus.key}`;
    document.getElementById("dashAttendanceHint").textContent = `${overall.attended}/${overall.total} attended • Goal ${target}%`;

    document.getElementById("dashPendingVal").textContent = pendingAssignments.length;
    document.getElementById("dashPendingHint").textContent = `${completedCount} completed`;

    document.getElementById("dashClassesVal").textContent = todayClasses.length;
    document.getElementById("dashClassesHint").textContent = todayName
      ? todayClasses.length > 0
        ? `First: ${formatTime12h(todayClasses[0].start)}`
        : "Free day — no classes"
      : "Sunday — enjoy your break";

    // Today's Classes Preview
    document.getElementById("dashTodayLabel").textContent = todayName
      ? `${todayName}'s scheduled sessions`
      : "Sunday — no regular classes";
    const scheduleContainer = document.getElementById("dashScheduleList");
    if (todayClasses.length === 0) {
      scheduleContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${ICONS.calendar}</div>
          <h4>No classes scheduled today</h4>
          <p>${todayName ? "Enjoy your free time or add a session to your timetable." : "Take a well-deserved Sunday reset before the week begins."}</p>
        </div>`;
    } else {
      scheduleContainer.innerHTML = `
        <div class="mini-list">
          ${todayClasses
            .slice(0, 4)
            .map(
              (c) => `
              <div class="mini-schedule-item">
                <div class="mini-time">${escapeHtml(formatTime12h(c.start))}</div>
                <div class="mini-info">
                  <strong>${escapeHtml(c.subject)}</strong>
                  <span>${escapeHtml(c.room)}${c.instructor ? ` • ${escapeHtml(c.instructor)}` : ""}</span>
                </div>
                <span class="badge ${getClassTypeBadge(c.type)}">${escapeHtml(c.type)}</span>
              </div>`
            )
            .join("")}
        </div>`;
    }

    // Upcoming Assignments Preview
    const asgContainer = document.getElementById("dashAssignmentsList");
    const sortedPending = [...pendingAssignments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 4);
    if (sortedPending.length === 0) {
      asgContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${ICONS.inbox}</div>
          <h4>All assignments complete!</h4>
          <p>Nothing pending on your list right now.</p>
        </div>`;
    } else {
      asgContainer.innerHTML = `
        <div class="mini-list">
          ${sortedPending
            .map((a) => {
              const due = formatDueRelative(a.dueDate, false);
              return `
                <div class="mini-schedule-item">
                  <button class="check-btn" type="button" data-action="toggle-assignment" data-id="${escapeHtml(a.id)}" aria-label="Mark ${escapeHtml(a.title)} complete">
                    ${ICONS.check}
                  </button>
                  <div class="mini-info">
                    <strong>${escapeHtml(a.title)}</strong>
                    <span>${escapeHtml(a.subject)} • <span class="due-text ${due.className}">${escapeHtml(due.label)}</span></span>
                  </div>
                  <span class="badge ${getPriorityBadge(a.priority)}">${escapeHtml(capitalize(a.priority))}</span>
                </div>`;
            })
            .join("")}
        </div>`;
    }

    // Attendance Health Bars
    const attList = document.getElementById("dashAttendanceList");
    if (state.subjects.length === 0) {
      attList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${ICONS.book}</div>
          <h4>No subjects yet</h4>
          <p>Add your semester subjects to monitor attendance health.</p>
        </div>`;
    } else {
      attList.innerHTML = state.subjects
        .slice(0, 5)
        .map((sub) => {
          const pct = calculatePercentage(sub.attended, sub.total);
          const status = getAttendanceStatus(pct, target);
          return `
            <div class="att-bar-row">
              <div class="att-bar-label">
                <strong>${escapeHtml(sub.name)}</strong>
                <span class="text-${status.key}">${pct.toFixed(1)}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill fill-${status.key}" style="width: ${Math.min(100, pct)}%"></div>
              </div>
            </div>`;
        })
        .join("");
    }

    updateLiveCountdowns();
  }

  /* ------------------------------------------------------------------------
     2. Attendance Tracker Rendering & Actions
     ------------------------------------------------------------------------ */
  function renderAttendance() {
    const target = Number(state.profile.attendanceTarget) || 75;
    document.getElementById("attendanceTargetLabel").textContent = `${target}%`;

    const overall = getOverallAttendance();
    const overallStatus = getAttendanceStatus(overall.percentage, target);
    const ringColor =
      overallStatus.key === "success"
        ? "var(--success)"
        : overallStatus.key === "warning"
        ? "var(--warning)"
        : "var(--danger)";
    const belowTargetCount = state.subjects.filter(
      (s) => calculatePercentage(s.attended, s.total) < target
    ).length;

    document.getElementById("attendanceSummaryStrip").innerHTML = `
      <div class="summary-ring-group">
        <div class="progress-ring" style="background: conic-gradient(${ringColor} ${Math.min(100, overall.percentage) * 3.6}deg, var(--surface-hover) 0deg);">
          <span class="text-${overallStatus.key}">${Math.round(overall.percentage)}%</span>
        </div>
        <div>
          <h3>Overall Attendance: ${overallStatus.label}</h3>
          <p>${
            state.subjects.length === 0
              ? "Add your subjects below to start tracking attendance."
              : belowTargetCount === 0
              ? `Great work! All ${state.subjects.length} subjects meet your ${target}% goal.`
              : `${belowTargetCount} ${belowTargetCount === 1 ? "subject is" : "subjects are"} currently below your ${target}% goal.`
          }</p>
        </div>
      </div>
      <div class="summary-metrics">
        <div class="summary-metric">
          <span>Attended</span>
          <strong>${overall.attended}</strong>
        </div>
        <div class="summary-metric">
          <span>Missed</span>
          <strong>${Math.max(0, overall.total - overall.attended)}</strong>
        </div>
        <div class="summary-metric">
          <span>Total Classes</span>
          <strong>${overall.total}</strong>
        </div>
      </div>`;

    const grid = document.getElementById("attendanceGrid");
    if (state.subjects.length === 0) {
      grid.innerHTML = `
        <div class="card empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">${ICONS.book}</div>
          <h4>No subjects added yet</h4>
          <p>Start by adding your courses to track attended classes and percentages.</p>
          <button class="btn btn-primary" type="button" data-action="open-add-subject">Add First Subject</button>
        </div>`;
      return;
    }

    grid.innerHTML = state.subjects
      .map((sub) => {
        const pct = calculatePercentage(sub.attended, sub.total);
        const status = getAttendanceStatus(pct, target);
        const insight = getAttendanceInsight(sub.attended, sub.total, target);

        return `
          <article class="subject-card">
            <div class="subject-card-top">
              <div class="subject-title-wrap">
                <span class="subject-code-tag color-${escapeHtml(sub.color || "blue")}">${escapeHtml(sub.code)}</span>
                <h3>${escapeHtml(sub.name)}</h3>
              </div>
              <div class="card-icon-actions">
                <button class="mini-icon-btn" type="button" data-action="edit-subject" data-id="${escapeHtml(sub.id)}" title="Edit subject" aria-label="Edit ${escapeHtml(sub.name)}">${ICONS.edit}</button>
                <button class="mini-icon-btn delete" type="button" data-action="delete-subject" data-id="${escapeHtml(sub.id)}" title="Delete subject" aria-label="Delete ${escapeHtml(sub.name)}">${ICONS.trash}</button>
              </div>
            </div>

            <div class="subject-stats-row">
              <span class="subject-percentage text-${status.key}">${pct.toFixed(1)}%</span>
              <span class="badge badge-${status.key}">${status.label}</span>
            </div>

            <div class="progress-track">
              <div class="progress-fill fill-${status.key}" style="width: ${Math.min(100, pct)}%"></div>
            </div>

            <div class="subject-counts">${sub.attended} attended out of ${sub.total} classes</div>
            <div class="subject-insight">${escapeHtml(insight)}</div>

            <div class="subject-actions">
              <button class="btn btn-present btn-sm" type="button" data-action="mark-present" data-id="${escapeHtml(sub.id)}">+1 Present</button>
              <button class="btn btn-absent btn-sm" type="button" data-action="mark-absent" data-id="${escapeHtml(sub.id)}">+1 Absent</button>
            </div>
          </article>`;
      })
      .join("");
  }

  function openSubjectModal(subject = null) {
    const form = document.getElementById("subjectForm");
    form.reset();
    document.getElementById("subjectFormError").hidden = true;

    if (subject) {
      document.getElementById("subjectModalTitle").textContent = "Edit Subject";
      document.getElementById("subjectId").value = subject.id;
      document.getElementById("subjectName").value = subject.name;
      document.getElementById("subjectCode").value = subject.code;
      document.getElementById("subjectColor").value = subject.color || "blue";
      document.getElementById("subjectAttended").value = subject.attended;
      document.getElementById("subjectTotal").value = subject.total;
    } else {
      document.getElementById("subjectModalTitle").textContent = "Add Subject";
      document.getElementById("subjectId").value = "";
      document.getElementById("subjectAttended").value = 0;
      document.getElementById("subjectTotal").value = 0;
    }
    openModal("subjectModal");
  }

  /* ------------------------------------------------------------------------
     3. Assignment Manager Rendering & Actions
     ------------------------------------------------------------------------ */
  function getPriorityBadge(priority) {
    if (priority === "high") return "badge-danger";
    if (priority === "medium") return "badge-warning";
    return "badge-neutral";
  }

  function capitalize(str) {
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
  }

  function formatDueRelative(dueISO, completed) {
    const niceDate = formatDateNice(dueISO);
    if (completed) return { label: `Due ${niceDate}`, className: "" };
    const diff = getDaysDiffFromToday(dueISO);
    if (diff < 0) return { label: `Overdue by ${Math.abs(diff)}d (${niceDate})`, className: "overdue" };
    if (diff === 0) return { label: `Due Today (${niceDate})`, className: "soon" };
    if (diff === 1) return { label: `Due Tomorrow (${niceDate})`, className: "soon" };
    if (diff <= 3) return { label: `Due in ${diff} days (${niceDate})`, className: "soon" };
    return { label: `Due ${niceDate}`, className: "" };
  }

  function renderAssignments() {
    const all = state.assignments;
    const completed = all.filter((a) => a.completed).length;
    const pending = all.length - completed;
    const highPending = all.filter((a) => a.priority === "high" && !a.completed).length;

    document.getElementById("countAll").textContent = all.length;
    document.getElementById("countPending").textContent = pending;
    document.getElementById("countCompleted").textContent = completed;
    document.getElementById("countHigh").textContent = highPending;

    const clearBtn = document.getElementById("clearCompletedBtn");
    clearBtn.disabled = completed === 0;
    clearBtn.style.opacity = completed === 0 ? "0.5" : "1";

    // Progress bar
    const progressWrap = document.getElementById("assignmentProgressWrap");
    if (all.length === 0) {
      progressWrap.innerHTML = "";
    } else {
      const pct = Math.round((completed / all.length) * 100);
      progressWrap.innerHTML = `
        <div class="assignment-progress-card">
          <strong>${completed}/${all.length} completed</strong>
          <div class="progress-track">
            <div class="progress-fill fill-success" style="width: ${pct}%"></div>
          </div>
          <span class="mono-num"><strong>${pct}%</strong></span>
        </div>`;
    }

    // Filter
    let filtered = all.filter((a) => {
      if (assignmentFilter === "pending" && a.completed) return false;
      if (assignmentFilter === "completed" && !a.completed) return false;
      if (assignmentFilter === "high" && (a.priority !== "high" || a.completed)) return false;

      if (assignmentSearch.trim()) {
        const q = assignmentSearch.trim().toLowerCase();
        const hay = `${a.title} ${a.subject} ${a.notes || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Sort
    const priorityRank = { high: 0, medium: 1, low: 2 };
    filtered.sort((a, b) => {
      // Keep completed items at bottom unless viewing only completed
      if (assignmentFilter !== "completed" && a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }
      if (assignmentSort === "priority") {
        return (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2) || a.dueDate.localeCompare(b.dueDate);
      }
      if (assignmentSort === "subject") {
        return a.subject.localeCompare(b.subject) || a.dueDate.localeCompare(b.dueDate);
      }
      if (assignmentSort === "recent") {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }
      return a.dueDate.localeCompare(b.dueDate);
    });

    const list = document.getElementById("assignmentList");
    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="card empty-state">
          <div class="empty-state-icon">${ICONS.inbox}</div>
          <h4>No matching assignments</h4>
          <p>${
            all.length === 0
              ? "Add your first assignment to stay ahead of deadlines."
              : "Try changing your search query or switching filter tabs."
          }</p>
          ${all.length === 0 ? `<button class="btn btn-primary" type="button" data-action="open-add-assignment">Add Assignment</button>` : ""}
        </div>`;
      return;
    }

    list.innerHTML = filtered
      .map((a) => {
        const due = formatDueRelative(a.dueDate, a.completed);
        const isOverdue = !a.completed && getDaysDiffFromToday(a.dueDate) < 0;
        return `
          <article class="assignment-item ${a.completed ? "completed" : ""} ${isOverdue ? "overdue" : ""}">
            <button class="check-btn ${a.completed ? "checked" : ""}" type="button" data-action="toggle-assignment" data-id="${escapeHtml(a.id)}" aria-label="${a.completed ? "Mark incomplete" : "Mark complete"}">
              ${ICONS.check}
            </button>
            <div class="assignment-content">
              <h3 class="assignment-title">${escapeHtml(a.title)}</h3>
              ${a.notes ? `<p class="assignment-notes">${escapeHtml(a.notes)}</p>` : ""}
              <div class="assignment-meta">
                <span class="badge badge-primary">${escapeHtml(a.subject)}</span>
                <span class="badge ${getPriorityBadge(a.priority)}">${escapeHtml(capitalize(a.priority))}</span>
                <span class="due-text ${due.className}">${escapeHtml(due.label)}</span>
              </div>
            </div>
            <div class="card-icon-actions">
              <button class="mini-icon-btn" type="button" data-action="edit-assignment" data-id="${escapeHtml(a.id)}" title="Edit assignment" aria-label="Edit ${escapeHtml(a.title)}">${ICONS.edit}</button>
              <button class="mini-icon-btn delete" type="button" data-action="delete-assignment" data-id="${escapeHtml(a.id)}" title="Delete assignment" aria-label="Delete ${escapeHtml(a.title)}">${ICONS.trash}</button>
            </div>
          </article>`;
      })
      .join("");
  }

  function openAssignmentModal(assignment = null) {
    const form = document.getElementById("assignmentForm");
    form.reset();
    updateSubjectSuggestions();

    if (assignment) {
      document.getElementById("assignmentModalTitle").textContent = "Edit Assignment";
      document.getElementById("assignmentId").value = assignment.id;
      document.getElementById("assignmentTitle").value = assignment.title;
      document.getElementById("assignmentSubject").value = assignment.subject;
      document.getElementById("assignmentDue").value = assignment.dueDate;
      document.getElementById("assignmentPriority").value = assignment.priority;
      document.getElementById("assignmentNotes").value = assignment.notes || "";
    } else {
      document.getElementById("assignmentModalTitle").textContent = "New Assignment";
      document.getElementById("assignmentId").value = "";
      document.getElementById("assignmentDue").value = offsetDateISO(3);
      document.getElementById("assignmentPriority").value = "medium";
    }
    openModal("assignmentModal");
  }

  /* ------------------------------------------------------------------------
     4. Timetable Rendering & Actions
     ------------------------------------------------------------------------ */
  function getClassTypeBadge(type) {
    if (type === "Lab") return "badge-violet";
    if (type === "Tutorial") return "badge-success";
    if (type === "Seminar") return "badge-warning";
    return "badge-primary";
  }

  function renderTimetable() {
    const todayName = getTodayWeekday();
    const tabs = document.getElementById("dayTabs");

    tabs.innerHTML = WEEKDAYS.map((day) => {
      const count = state.timetable.filter((c) => c.day === day).length;
      const isActive = day === selectedDay;
      const isToday = day === todayName;
      return `
        <button class="day-tab ${isActive ? "active" : ""}" type="button" role="tab" aria-selected="${isActive}" data-day="${day}">
          ${isToday ? `<span class="today-dot" title="Today"></span>` : ""}
          <span>${day.slice(0, 3)}</span>
          <small>${count} ${count === 1 ? "class" : "classes"}</small>
        </button>`;
    }).join("");

    const dayClasses = state.timetable
      .filter((c) => c.day === selectedDay)
      .sort((a, b) => a.start.localeCompare(b.start));

    document.getElementById("timetableDayTitle").textContent =
      selectedDay + (selectedDay === todayName ? " (Today)" : "");
    document.getElementById("timetableDaySummary").textContent =
      dayClasses.length === 0
        ? "No classes scheduled"
        : `${dayClasses.length} ${dayClasses.length === 1 ? "session" : "sessions"} scheduled`;

    const list = document.getElementById("timetableList");
    if (dayClasses.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${ICONS.calendar}</div>
          <h4>Free day on ${escapeHtml(selectedDay)}!</h4>
          <p>No classes added for this day yet. Click below to add one.</p>
          <button class="btn btn-primary" type="button" data-action="open-add-class">Add Class</button>
        </div>`;
      return;
    }

    list.innerHTML = `
      <div class="timeline">
        ${dayClasses
          .map(
            (c) => `
            <div class="timeline-item type-${escapeHtml(c.type.toLowerCase())}">
              <div class="timeline-time">
                <strong>${escapeHtml(formatTime12h(c.start))}</strong>
                <span>to ${escapeHtml(formatTime12h(c.end))}</span>
              </div>
              <div class="timeline-details">
                <h4>${escapeHtml(c.subject)}</h4>
                <div class="timeline-meta">
                  <span class="badge ${getClassTypeBadge(c.type)}">${escapeHtml(c.type)}</span>
                  <span>${escapeHtml(c.room)}</span>
                  ${c.instructor ? `<span>• ${escapeHtml(c.instructor)}</span>` : ""}
                </div>
              </div>
              <div class="card-icon-actions">
                <button class="mini-icon-btn" type="button" data-action="edit-class" data-id="${escapeHtml(c.id)}" title="Edit class" aria-label="Edit ${escapeHtml(c.subject)}">${ICONS.edit}</button>
                <button class="mini-icon-btn delete" type="button" data-action="delete-class" data-id="${escapeHtml(c.id)}" title="Delete class" aria-label="Delete ${escapeHtml(c.subject)}">${ICONS.trash}</button>
              </div>
            </div>`
          )
          .join("")}
      </div>`;
  }

  function openClassModal(cls = null) {
    const form = document.getElementById("classForm");
    form.reset();
    document.getElementById("classFormError").hidden = true;
    updateSubjectSuggestions();

    if (cls) {
      document.getElementById("classModalTitle").textContent = "Edit Class";
      document.getElementById("classId").value = cls.id;
      document.getElementById("classDay").value = cls.day;
      document.getElementById("classType").value = cls.type;
      document.getElementById("classSubject").value = cls.subject;
      document.getElementById("classStart").value = cls.start;
      document.getElementById("classEnd").value = cls.end;
      document.getElementById("classRoom").value = cls.room;
      document.getElementById("classInstructor").value = cls.instructor || "";
    } else {
      document.getElementById("classModalTitle").textContent = "Add Class";
      document.getElementById("classId").value = "";
      document.getElementById("classDay").value = selectedDay;
      document.getElementById("classStart").value = "09:00";
      document.getElementById("classEnd").value = "10:00";
    }
    openModal("classModal");
  }

  /* ------------------------------------------------------------------------
     5. Exam Countdown Rendering & Live Ticker
     ------------------------------------------------------------------------ */
  function renderExams() {
    const upcoming = [];
    const past = [];

    state.exams.forEach((exam) => {
      const dt = getExamDateTime(exam);
      if (dt.getTime() > Date.now()) {
        upcoming.push({ ...exam, _dt: dt });
      } else {
        past.push({ ...exam, _dt: dt });
      }
    });

    upcoming.sort((a, b) => a._dt - b._dt);
    past.sort((a, b) => b._dt - a._dt);

    const upcomingGrid = document.getElementById("upcomingExamsGrid");
    if (upcoming.length === 0) {
      upcomingGrid.innerHTML = `
        <div class="card empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">${ICONS.clock}</div>
          <h4>No upcoming exams</h4>
          <p>Add your upcoming mid-terms, finals, or quizzes to start a live countdown.</p>
          <button class="btn btn-primary" type="button" data-action="open-add-exam">Add Exam</button>
        </div>`;
    } else {
      upcomingGrid.innerHTML = upcoming
        .map((exam) => {
          const cd = getCountdownParts(exam._dt);
          const urgencyClass = cd.days <= 3 ? "urgent" : cd.days <= 7 ? "soon" : "";
          const badgeClass = cd.days <= 3 ? "badge-danger" : cd.days <= 7 ? "badge-warning" : "badge-primary";
          const urgencyLabel = cd.days <= 3 ? "Urgent" : cd.days <= 7 ? "Coming Soon" : "Upcoming";

          return `
            <article class="exam-card ${urgencyClass}" data-exam-id="${escapeHtml(exam.id)}">
              <div class="exam-card-head">
                <div>
                  <span class="badge ${badgeClass}">${escapeHtml(exam.type)} • ${urgencyLabel}</span>
                  <h3>${escapeHtml(exam.title)}</h3>
                </div>
                <div class="card-icon-actions">
                  <button class="mini-icon-btn" type="button" data-action="edit-exam" data-id="${escapeHtml(exam.id)}" title="Edit exam" aria-label="Edit ${escapeHtml(exam.title)}">${ICONS.edit}</button>
                  <button class="mini-icon-btn delete" type="button" data-action="delete-exam" data-id="${escapeHtml(exam.id)}" title="Delete exam" aria-label="Delete ${escapeHtml(exam.title)}">${ICONS.trash}</button>
                </div>
              </div>

              <div class="countdown-strip" data-countdown-for="${escapeHtml(exam.id)}">
                <div class="countdown-unit"><strong data-unit="d">${cd.days}</strong><span>Days</span></div>
                <div class="countdown-unit"><strong data-unit="h">${pad2(cd.hours)}</strong><span>Hours</span></div>
                <div class="countdown-unit"><strong data-unit="m">${pad2(cd.minutes)}</strong><span>Mins</span></div>
                <div class="countdown-unit"><strong data-unit="s">${pad2(cd.seconds)}</strong><span>Secs</span></div>
              </div>

              <div class="exam-date-line">
                <span>${escapeHtml(formatDateNice(exam.date))}</span>
                <span>• ${escapeHtml(formatTime12h(exam.time))}</span>
                ${exam.room ? `<span>• ${escapeHtml(exam.room)}</span>` : ""}
              </div>

              ${exam.syllabus ? `<div class="exam-syllabus"><strong>Focus:</strong> ${escapeHtml(exam.syllabus)}</div>` : ""}
            </article>`;
        })
        .join("");
    }

    const pastSection = document.getElementById("pastExamsSection");
    const pastGrid = document.getElementById("pastExamsGrid");
    if (past.length === 0) {
      pastSection.hidden = true;
    } else {
      pastSection.hidden = false;
      pastGrid.innerHTML = past
        .map(
          (exam) => `
          <article class="exam-card past">
            <div class="exam-card-head">
              <div>
                <span class="badge badge-neutral">${escapeHtml(exam.type)} • Completed</span>
                <h3>${escapeHtml(exam.title)}</h3>
              </div>
              <div class="card-icon-actions">
                <button class="mini-icon-btn" type="button" data-action="edit-exam" data-id="${escapeHtml(exam.id)}" title="Edit exam" aria-label="Edit ${escapeHtml(exam.title)}">${ICONS.edit}</button>
                <button class="mini-icon-btn delete" type="button" data-action="delete-exam" data-id="${escapeHtml(exam.id)}" title="Delete exam" aria-label="Delete ${escapeHtml(exam.title)}">${ICONS.trash}</button>
              </div>
            </div>
            <div class="exam-date-line">
              <span>${escapeHtml(formatDateNice(exam.date))}</span>
              <span>• ${escapeHtml(formatTime12h(exam.time))}</span>
              ${exam.room ? `<span>• ${escapeHtml(exam.room)}</span>` : ""}
            </div>
          </article>`
        )
        .join("");
    }
  }

  /** Lightweight 1-second updater so countdown numbers tick smoothly without rebuilding the DOM */
  function updateLiveCountdowns() {
    const upcoming = state.exams
      .map((exam) => ({ exam, dt: getExamDateTime(exam), cd: getCountdownParts(getExamDateTime(exam)) }))
      .filter((item) => !item.cd.isPast)
      .sort((a, b) => a.dt - b.dt);

    // Dashboard KPI + Spotlight
    const kpiVal = document.getElementById("dashNextExamVal");
    const kpiHint = document.getElementById("dashNextExamHint");
    const spotlight = document.getElementById("dashExamSpotlight");

    if (upcoming.length === 0) {
      kpiVal.textContent = "—";
      kpiHint.textContent = "No upcoming exams";
      spotlight.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">${ICONS.clock}</div>
          <h4>No exams on the calendar</h4>
          <p>Add your next exam to activate the live countdown.</p>
          <button class="btn btn-primary btn-sm" type="button" data-action="open-add-exam">Add Exam</button>
        </div>`;
    } else {
      const next = upcoming[0];
      kpiVal.textContent = next.cd.days > 0 ? `${next.cd.days}d ${pad2(next.cd.hours)}h` : `${pad2(next.cd.hours)}h ${pad2(next.cd.minutes)}m`;
      kpiHint.textContent = next.exam.title;

      const urgencyBadge =
        next.cd.days <= 3
          ? `<span class="badge badge-danger">Urgent</span>`
          : next.cd.days <= 7
          ? `<span class="badge badge-warning">Soon</span>`
          : `<span class="badge badge-primary">${escapeHtml(next.exam.type)}</span>`;

      const existingStrip = spotlight.querySelector(`[data-spotlight-id="${next.exam.id}"]`);
      if (existingStrip) {
        existingStrip.querySelector('[data-unit="d"]').textContent = next.cd.days;
        existingStrip.querySelector('[data-unit="h"]').textContent = pad2(next.cd.hours);
        existingStrip.querySelector('[data-unit="m"]').textContent = pad2(next.cd.minutes);
        existingStrip.querySelector('[data-unit="s"]').textContent = pad2(next.cd.seconds);
      } else {
        spotlight.innerHTML = `
          <div class="spotlight-box" data-spotlight-id="${escapeHtml(next.exam.id)}">
            <div class="spotlight-top">
              <div>
                <h4>${escapeHtml(next.exam.title)}</h4>
                <p class="spotlight-meta">${escapeHtml(formatDateNice(next.exam.date))} • ${escapeHtml(formatTime12h(next.exam.time))}${next.exam.room ? ` • ${escapeHtml(next.exam.room)}` : ""}</p>
              </div>
              ${urgencyBadge}
            </div>
            <div class="countdown-strip">
              <div class="countdown-unit"><strong data-unit="d">${next.cd.days}</strong><span>Days</span></div>
              <div class="countdown-unit"><strong data-unit="h">${pad2(next.cd.hours)}</strong><span>Hours</span></div>
              <div class="countdown-unit"><strong data-unit="m">${pad2(next.cd.minutes)}</strong><span>Mins</span></div>
              <div class="countdown-unit"><strong data-unit="s">${pad2(next.cd.seconds)}</strong><span>Secs</span></div>
            </div>
            ${next.exam.syllabus ? `<p class="card-subtitle"><strong>Focus:</strong> ${escapeHtml(next.exam.syllabus)}</p>` : ""}
          </div>`;
      }
    }

    // Tick every card inside the Exams view
    let expiredDetected = false;
    document.querySelectorAll("[data-countdown-for]").forEach((strip) => {
      const id = strip.getAttribute("data-countdown-for");
      const exam = state.exams.find((e) => e.id === id);
      if (!exam) return;
      const cd = getCountdownParts(getExamDateTime(exam));
      if (cd.isPast) {
        expiredDetected = true;
        return;
      }
      strip.querySelector('[data-unit="d"]').textContent = cd.days;
      strip.querySelector('[data-unit="h"]').textContent = pad2(cd.hours);
      strip.querySelector('[data-unit="m"]').textContent = pad2(cd.minutes);
      strip.querySelector('[data-unit="s"]').textContent = pad2(cd.seconds);
    });

    if (expiredDetected) {
      renderExams();
      renderProfileAndBadges();
    }
  }

  function openExamModal(exam = null) {
    const form = document.getElementById("examForm");
    form.reset();
    updateSubjectSuggestions();

    if (exam) {
      document.getElementById("examModalTitle").textContent = "Edit Exam";
      document.getElementById("examId").value = exam.id;
      document.getElementById("examTitle").value = exam.title;
      document.getElementById("examType").value = exam.type;
      document.getElementById("examRoom").value = exam.room || "";
      document.getElementById("examDate").value = exam.date;
      document.getElementById("examTime").value = exam.time || "09:30";
      document.getElementById("examSyllabus").value = exam.syllabus || "";
    } else {
      document.getElementById("examModalTitle").textContent = "Add Exam";
      document.getElementById("examId").value = "";
      document.getElementById("examDate").value = offsetDateISO(7);
      document.getElementById("examTime").value = "09:30";
    }
    openModal("examModal");
  }

  /* ------------------------------------------------------------------------
     6. Settings / Profile / Backup / Reset
     ------------------------------------------------------------------------ */
  function openSettingsModal() {
    document.getElementById("profileName").value = state.profile.name || "";
    document.getElementById("profileProgram").value = state.profile.program || "";
    document.getElementById("profileSemester").value = state.profile.semester || "";
    document.getElementById("profileTarget").value = state.profile.attendanceTarget || 75;
    openModal("settingsModal");
  }

  function exportDataAsJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `campusmate-backup-${offsetDateISO(0)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Backup exported as JSON!");
  }

  function importDataFromJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== "object" || !parsed.profile) {
          throw new Error("Invalid backup file format");
        }
        const defaults = getDefaultData();
        state = {
          ...defaults,
          ...parsed,
          profile: { ...defaults.profile, ...(parsed.profile || {}) },
          subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
          assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
          timetable: Array.isArray(parsed.timetable) ? parsed.timetable : [],
          exams: Array.isArray(parsed.exams) ? parsed.exams : [],
        };
        applyTheme(state.theme);
        saveState();
        renderAll();
        closeModal("settingsModal");
        showToast("Backup restored successfully!");
      } catch (err) {
        showToast("Invalid JSON backup file. Please choose a valid CampusMate export.", "error");
      }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------------------
     Master Render Function
     ------------------------------------------------------------------------ */
  function renderAll() {
    renderProfileAndBadges();
    renderDashboard();
    renderAttendance();
    renderAssignments();
    renderTimetable();
    renderExams();
    updateSubjectSuggestions();
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Navigation buttons (sidebar, brand, dashboard cards, bottom nav)
    document.addEventListener("click", (e) => {
      const navTrigger = e.target.closest("[data-nav]");
      if (navTrigger) {
        e.preventDefault();
        switchView(navTrigger.getAttribute("data-nav"));
        return;
      }

      // Close modal buttons
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) {
        closeModal(closeBtn.getAttribute("data-close-modal"));
        return;
      }

      // Day tab clicks
      const dayTab = e.target.closest("[data-day]");
      if (dayTab) {
        selectedDay = dayTab.getAttribute("data-day");
        renderTimetable();
        return;
      }

      // Filter chip clicks
      const filterChip = e.target.closest("[data-filter]");
      if (filterChip) {
        assignmentFilter = filterChip.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach((chip) => {
          const active = chip === filterChip;
          chip.classList.toggle("active", active);
          chip.setAttribute("aria-selected", String(active));
        });
        renderAssignments();
        return;
      }

      // Dynamic data-action handlers
      const actionBtn = e.target.closest("[data-action]");
      if (!actionBtn) return;
      const action = actionBtn.getAttribute("data-action");
      const id = actionBtn.getAttribute("data-id");

      handleAction(action, id);
    });

    // Close modals by clicking the overlay backdrop
    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });

    // Close modals or mobile drawer with Escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay:not([hidden])").forEach((m) => closeModal(m.id));
        toggleMobileSidebar(false);
      }
    });

    // Confirm dialog action
    document.getElementById("confirmActionBtn").addEventListener("click", () => {
      if (typeof pendingConfirmCallback === "function") {
        pendingConfirmCallback();
      }
      closeModal("confirmModal");
    });

    // Mobile drawer controls
    document.getElementById("mobileMenuBtn").addEventListener("click", () => toggleMobileSidebar(true));
    document.getElementById("sidebarCloseBtn").addEventListener("click", () => toggleMobileSidebar(false));
    document.getElementById("sidebarBackdrop").addEventListener("click", () => toggleMobileSidebar(false));

    // Topbar & Sidebar static buttons
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
      showToast(`Switched to ${state.theme} mode.`);
    });
    document.getElementById("openSettingsBtn").addEventListener("click", openSettingsModal);
    document.getElementById("profilePillBtn").addEventListener("click", openSettingsModal);

    // Quick add & section primary buttons
    document.getElementById("quickAddAssignmentBtn").addEventListener("click", () => openAssignmentModal());
    document.getElementById("addSubjectBtn").addEventListener("click", () => openSubjectModal());
    document.getElementById("addAssignmentBtn").addEventListener("click", () => openAssignmentModal());
    document.getElementById("addClassBtn").addEventListener("click", () => openClassModal());
    document.getElementById("addExamBtn").addEventListener("click", () => openExamModal());

    // Timetable jump to today
    document.getElementById("jumpTodayBtn").addEventListener("click", () => {
      const todayName = getTodayWeekday();
      if (todayName) {
        selectedDay = todayName;
        renderTimetable();
        showToast(`Showing ${todayName}'s schedule.`);
      } else {
        selectedDay = "Monday";
        renderTimetable();
        showToast("Today is Sunday! Showing Monday's schedule.", "warning");
      }
    });

    // Clear completed assignments
    document.getElementById("clearCompletedBtn").addEventListener("click", () => {
      const completedCount = state.assignments.filter((a) => a.completed).length;
      if (completedCount === 0) return;
      askConfirm(
        "Clear completed assignments?",
        `This will permanently remove ${completedCount} completed ${completedCount === 1 ? "assignment" : "assignments"}.`,
        "Clear All",
        () => {
          state.assignments = state.assignments.filter((a) => !a.completed);
          saveState();
          renderAll();
          showToast(`Cleared ${completedCount} completed ${completedCount === 1 ? "assignment" : "assignments"}.`);
        }
      );
    });

    // Assignment search & sort
    document.getElementById("assignmentSearch").addEventListener("input", (e) => {
      assignmentSearch = e.target.value;
      renderAssignments();
    });
    document.getElementById("assignmentSort").addEventListener("change", (e) => {
      assignmentSort = e.target.value;
      renderAssignments();
    });

    // Form Submit: Subject (Attendance)
    document.getElementById("subjectForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("subjectId").value;
      const name = document.getElementById("subjectName").value.trim();
      const code = document.getElementById("subjectCode").value.trim().toUpperCase();
      const color = document.getElementById("subjectColor").value;
      const attended = Math.max(0, Number(document.getElementById("subjectAttended").value));
      const total = Math.max(0, Number(document.getElementById("subjectTotal").value));
      const errEl = document.getElementById("subjectFormError");

      if (attended > total) {
        errEl.textContent = "Attended classes cannot be greater than total classes held.";
        errEl.hidden = false;
        return;
      }

      if (id) {
        const idx = state.subjects.findIndex((s) => s.id === id);
        if (idx !== -1) state.subjects[idx] = { ...state.subjects[idx], name, code, color, attended, total };
        showToast("Subject updated!");
      } else {
        state.subjects.push({ id: generateId("sub"), name, code, color, attended, total });
        showToast("Subject added!");
      }
      saveState();
      closeModal("subjectModal");
      renderAll();
    });

    // Form Submit: Assignment
    document.getElementById("assignmentForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("assignmentId").value;
      const title = document.getElementById("assignmentTitle").value.trim();
      const subject = document.getElementById("assignmentSubject").value.trim();
      const dueDate = document.getElementById("assignmentDue").value;
      const priority = document.getElementById("assignmentPriority").value;
      const notes = document.getElementById("assignmentNotes").value.trim();

      if (id) {
        const idx = state.assignments.findIndex((a) => a.id === id);
        if (idx !== -1) {
          state.assignments[idx] = { ...state.assignments[idx], title, subject, dueDate, priority, notes };
        }
        showToast("Assignment updated!");
      } else {
        state.assignments.unshift({
          id: generateId("asg"),
          title,
          subject,
          dueDate,
          priority,
          notes,
          completed: false,
          createdAt: Date.now(),
        });
        showToast("Assignment added!");
      }
      saveState();
      closeModal("assignmentModal");
      renderAll();
    });

    // Form Submit: Timetable Class
    document.getElementById("classForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("classId").value;
      const day = document.getElementById("classDay").value;
      const type = document.getElementById("classType").value;
      const subject = document.getElementById("classSubject").value.trim();
      const start = document.getElementById("classStart").value;
      const end = document.getElementById("classEnd").value;
      const room = document.getElementById("classRoom").value.trim();
      const instructor = document.getElementById("classInstructor").value.trim();
      const errEl = document.getElementById("classFormError");

      if (start >= end) {
        errEl.textContent = "End time must be after start time.";
        errEl.hidden = false;
        return;
      }

      if (id) {
        const idx = state.timetable.findIndex((c) => c.id === id);
        if (idx !== -1) state.timetable[idx] = { ...state.timetable[idx], day, type, subject, start, end, room, instructor };
        showToast("Class updated!");
      } else {
        state.timetable.push({ id: generateId("cls"), day, type, subject, start, end, room, instructor });
        showToast(`Class added to ${day}!`);
      }
      selectedDay = day;
      saveState();
      closeModal("classModal");
      renderAll();
    });

    // Form Submit: Exam
    document.getElementById("examForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("examId").value;
      const title = document.getElementById("examTitle").value.trim();
      const type = document.getElementById("examType").value;
      const room = document.getElementById("examRoom").value.trim();
      const date = document.getElementById("examDate").value;
      const time = document.getElementById("examTime").value;
      const syllabus = document.getElementById("examSyllabus").value.trim();

      if (id) {
        const idx = state.exams.findIndex((ex) => ex.id === id);
        if (idx !== -1) state.exams[idx] = { ...state.exams[idx], title, type, room, date, time, syllabus };
        showToast("Exam updated!");
      } else {
        state.exams.push({ id: generateId("exm"), title, type, room, date, time, syllabus });
        showToast("Exam added to countdown!");
      }
      saveState();
      closeModal("examModal");
      renderAll();
    });

    // Form Submit: Student Profile & Target
    document.getElementById("profileForm").addEventListener("submit", (e) => {
      e.preventDefault();
      state.profile = {
        name: document.getElementById("profileName").value.trim() || "Student",
        program: document.getElementById("profileProgram").value.trim() || "College Student",
        semester: document.getElementById("profileSemester").value.trim() || "Semester 1",
        attendanceTarget: Math.min(100, Math.max(50, Number(document.getElementById("profileTarget").value) || 75)),
      };
      saveState();
      closeModal("settingsModal");
      renderAll();
      showToast("Profile & settings saved!");
    });

    // Data Backup / Import / Reset
    document.getElementById("exportDataBtn").addEventListener("click", exportDataAsJson);
    document.getElementById("importDataInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) importDataFromJson(file);
      e.target.value = "";
    });
    document.getElementById("resetSampleBtn").addEventListener("click", () => {
      askConfirm(
        "Reset to sample data?",
        "This will replace all current subjects, assignments, timetable entries, and exams with the default CampusMate sample data.",
        "Reset Data",
        () => {
          const currentTheme = state.theme;
          state = getDefaultData();
          state.theme = currentTheme;
          saveState();
          closeModal("settingsModal");
          renderAll();
          showToast("Sample student data restored!");
        }
      );
    });
  }

  function handleAction(action, id) {
    switch (action) {
      case "open-add-subject":
        openSubjectModal();
        break;
      case "open-add-assignment":
        openAssignmentModal();
        break;
      case "open-add-class":
        openClassModal();
        break;
      case "open-add-exam":
        openExamModal();
        break;

      case "mark-present": {
        const sub = state.subjects.find((s) => s.id === id);
        if (!sub) return;
        sub.attended += 1;
        sub.total += 1;
        saveState();
        renderAll();
        showToast(`Marked present for ${sub.code}!`);
        break;
      }
      case "mark-absent": {
        const sub = state.subjects.find((s) => s.id === id);
        if (!sub) return;
        sub.total += 1;
        saveState();
        renderAll();
        showToast(`Marked absent for ${sub.code}.`, "warning");
        break;
      }
      case "edit-subject": {
        const sub = state.subjects.find((s) => s.id === id);
        if (sub) openSubjectModal(sub);
        break;
      }
      case "delete-subject": {
        const sub = state.subjects.find((s) => s.id === id);
        if (!sub) return;
        askConfirm("Delete subject?", `Remove "${sub.name}" and its attendance records?`, "Delete", () => {
          state.subjects = state.subjects.filter((s) => s.id !== id);
          saveState();
          renderAll();
          showToast("Subject removed.");
        });
        break;
      }

      case "toggle-assignment": {
        const asg = state.assignments.find((a) => a.id === id);
        if (!asg) return;
        asg.completed = !asg.completed;
        saveState();
        renderAll();
        showToast(asg.completed ? "Assignment marked complete!" : "Assignment moved back to pending.");
        break;
      }
      case "edit-assignment": {
        const asg = state.assignments.find((a) => a.id === id);
        if (asg) openAssignmentModal(asg);
        break;
      }
      case "delete-assignment": {
        const asg = state.assignments.find((a) => a.id === id);
        if (!asg) return;
        askConfirm("Delete assignment?", `Remove "${asg.title}" permanently?`, "Delete", () => {
          state.assignments = state.assignments.filter((a) => a.id !== id);
          saveState();
          renderAll();
          showToast("Assignment deleted.");
        });
        break;
      }

      case "edit-class": {
        const cls = state.timetable.find((c) => c.id === id);
        if (cls) openClassModal(cls);
        break;
      }
      case "delete-class": {
        const cls = state.timetable.find((c) => c.id === id);
        if (!cls) return;
        askConfirm("Delete class?", `Remove "${cls.subject}" from ${cls.day}?`, "Delete", () => {
          state.timetable = state.timetable.filter((c) => c.id !== id);
          saveState();
          renderAll();
          showToast("Class removed from timetable.");
        });
        break;
      }

      case "edit-exam": {
        const exam = state.exams.find((ex) => ex.id === id);
        if (exam) openExamModal(exam);
        break;
      }
      case "delete-exam": {
        const exam = state.exams.find((ex) => ex.id === id);
        if (!exam) return;
        askConfirm("Delete exam?", `Remove "${exam.title}" from your countdowns?`, "Delete", () => {
          state.exams = state.exams.filter((ex) => ex.id !== id);
          saveState();
          renderAll();
          showToast("Exam deleted.");
        });
        break;
      }
    }
  }

  /* ------------------------------------------------------------------------
     App Initialization
     ------------------------------------------------------------------------ */
  function init() {
    applyTheme(state.theme);
    updateClock();
    renderAll();
    bindEvents();

    // Respect URL hash on load (e.g. #attendance or #exams)
    const initialHash = window.location.hash.replace("#", "");
    if (VIEW_TITLES[initialHash]) {
      switchView(initialHash, false);
    }

    // Tick exam countdowns every second & refresh clock every 30s
    setInterval(updateLiveCountdowns, 1000);
    setInterval(updateClock, 30000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
