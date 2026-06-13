// ============================================
// Analytics Dashboard — Main JavaScript
// ============================================

let students = [];

const BRANCHES = ["all", "CSE", "AIML", "CIC"];
const IST_TIMEZONE = "Asia/Kolkata";
let visibleBranches = BRANCHES.slice(1);

// ============================================
// UTILITIES
// ============================================

function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  const icon = type === "success" ? "✓" : "!";
  const className = type === "success" ? "toast--success" : "toast--error";
  toast.className = `toast ${className}`;
  toast.innerHTML = `<span class="toast__icon">${icon}</span> ${message}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "toast-out 0.3s ease forwards";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function isStepComplete(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const str = value.toUpperCase();
    return str === "TRUE" || str === "YES";
  }
  return !!value;
}

function getStatus(student) {
  const steps = [
    isStepComplete(student.Reported || student.reported),
    isStepComplete(student.PhoneStep || student.phoneStep),
    isStepComplete(student.ScanningStep || student.scanningStep),
    isStepComplete(student.FinalVerification || student.finalVerification)
  ];
  const completedCount = steps.filter(Boolean).length;
  if (completedCount === 0) return "Pending";
  if (completedCount === 4) return "Completed";
  return "In Progress";
}

function normalizeBranch(value) {
  return String(value || "").trim().toUpperCase();
}

function parseTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  
  const raw = String(value).trim();
  if (!raw) return null;

  // Dedicated parser for DD/MM/YYYY HH:mm:ss
  // Example: 12/06/2026 18:04:27
  const dmyMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})$/);
  if (dmyMatch) {
    const day = String(dmyMatch[1]).padStart(2, '0');
    const month = String(dmyMatch[2]).padStart(2, '0');
    const year = dmyMatch[3];
    const hour = String(dmyMatch[4]).padStart(2, '0');
    const minute = String(dmyMatch[5]).padStart(2, '0');
    const second = String(dmyMatch[6]).padStart(2, '0');
    
    // Create strict ISO string with Asia/Kolkata offset (+05:30)
    const isoString = `${year}-${month}-${day}T${hour}:${minute}:${second}+05:30`;
    const parsed = new Date(isoString);
    if (!isNaN(parsed.getTime())) return parsed;
  }

  // Fallback for standard formats
  const date = new Date(raw);
  if (!isNaN(date.getTime())) return date;
  
  const match = raw.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (!match) return null;
  const now = new Date();
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3].toLowerCase();
  if (period === "pm" && hours < 12) hours += 12;
  if (period === "am" && hours === 12) hours = 0;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
}

function formatDateLabel(date) {
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: IST_TIMEZONE
  });
}

function getIstDateParts(date) {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = formatter.formatToParts(date);
  const lookup = {};
  parts.forEach((part) => {
    lookup[part.type] = part.value;
  });
  return {
    year: lookup.year,
    month: lookup.month,
    day: lookup.day
  };
}

function getLocalDateKey(date) {
  const parts = getIstDateParts(date);
  return [parts.year, parts.month, parts.day].join("-");
}

function formatDuration(minutes) {
  if (!minutes || minutes <= 0 || Number.isNaN(minutes)) return "—";
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function updateDateTime() {
  const el = document.getElementById("navbar-datetime");
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleString("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: IST_TIMEZONE
  });
}

// ============================================
// ANALYTICS
// ============================================

function updateProgressBar(total, completed) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const progressFill = document.getElementById("progress-fill");
  const progressPercent = document.getElementById("progress-percent");

  if (progressFill) {
    progressFill.style.width = percent + "%";
  }
  if (progressPercent) {
    progressPercent.textContent = percent + "%";
  }
}

function updateBranchAnalytics(list) {
  const analytics = {};

  const branches = visibleBranches.length ? visibleBranches : BRANCHES.slice(1);
  branches.forEach((branch) => {
    analytics[branch] = {
      total: 0,
      pending: 0,
      inProgress: 0,
      completed: 0
    };
  });

  list.forEach((student) => {
    const branch = normalizeBranch(student.Branch || student.branch);
    if (analytics[branch]) {
      analytics[branch].total++;
      const status = getStatus(student);
      if (status === "Pending") analytics[branch].pending++;
      else if (status === "In Progress") analytics[branch].inProgress++;
      else analytics[branch].completed++;
    }
  });

  const container = document.getElementById("branch-analytics");
  if (!container) return;

  const renderRow = (label, value, percent, variant) => `
    <div class="analytics-row analytics-row--${variant}">
      <div class="analytics-row__top">
        <span class="analytics-row__label">${label}</span>
        <div class="analytics-row__meta">
          <span class="analytics-row__value">${value}</span>
          <span class="analytics-row__percent">${percent}%</span>
        </div>
      </div>
      <div class="analytics-row__bar">
        <span style="width: ${percent}%"></span>
      </div>
    </div>
  `;

  container.innerHTML = branches
    .map((branch) => {
      const data = analytics[branch];
      const total = data.total;
      const pending = data.pending;
      const inProgress = data.inProgress;
      const completed = data.completed;
      const percentTotal = total > 0 ? 100 : 0;
      const percentPending = total > 0 ? Math.round((pending / total) * 100) : 0;
      const percentProgress = total > 0 ? Math.round((inProgress / total) * 100) : 0;
      const percentCompleted = total > 0 ? Math.round((completed / total) * 100) : 0;

      return `
        <div class="analytics-card">
          <div class="analytics-card__header">
            <div>
              <div class="analytics-card__branch">${branch}</div>
              <div class="analytics-card__subtitle">${total} Students</div>
            </div>
            <div class="analytics-card__badge">${percentCompleted}% Complete</div>
          </div>
          <div class="analytics-rows">
            ${renderRow("Total", total, percentTotal, "total")}
            ${renderRow("Pending", pending, percentPending, "pending")}
            ${renderRow("In Progress", inProgress, percentProgress, "progress")}
            ${renderRow("Completed", completed, percentCompleted, "completed")}
          </div>
        </div>
      `;
    })
    .join("");
}

function calculateDailyStats(list) {
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  const todayLabel = formatDateLabel(today);
  const byDate = {};
  const branchToday = {};
  const completionMinutes = [];

  const branches = visibleBranches.length ? visibleBranches : BRANCHES.slice(1);
  branches.forEach((branch) => {
    branchToday[branch] = {
      arrivals: 0,
      completed: 0,
      inProgress: 0,
      pending: 0
    };
  });

  const todayStats = {
    arrivals: 0,
    completed: 0,
    inProgress: 0,
    pending: 0,
    avgCompletionMinutes: 0, // Legacy
    avgWaitingMinutes: 0,
    avgProcessingMinutes: 0,
    currentQueueLength: 0,
    processed: 0
  };

  const waitingMinutes = [];
  const processingMinutes = [];

  list.forEach((student) => {
    const reportedTime = parseTimestamp(student.ReportedTime || student.reportedTime);
    if (!reportedTime) return;

    const dateKey = getLocalDateKey(reportedTime);
    const dateLabel = formatDateLabel(reportedTime);
    const status = getStatus(student);

    if (!byDate[dateKey]) {
      byDate[dateKey] = {
        label: dateLabel,
        arrivals: 0,
        completed: 0,
        inProgress: 0,
        pending: 0
      };
    }

    byDate[dateKey].arrivals++;
    if (status === "Completed") byDate[dateKey].completed++;
    else if (status === "In Progress") byDate[dateKey].inProgress++;
    else byDate[dateKey].pending++;

    if (dateKey === todayKey) {
      todayStats.arrivals++;
      if (status === "Completed") todayStats.completed++;
      else if (status === "In Progress") todayStats.inProgress++;
      else todayStats.pending++;

      const branch = normalizeBranch(student.Branch || student.branch);
      if (branchToday[branch]) {
        branchToday[branch].arrivals++;
        if (status === "Completed") branchToday[branch].completed++;
        else if (status === "In Progress") branchToday[branch].inProgress++;
        else branchToday[branch].pending++;
      }

      if (status === "Completed") {
        const finalTime = parseTimestamp(
          student.FinalVerificationTime || student.finalVerificationTime
        );
        if (finalTime) {
          const diff = (finalTime - reportedTime) / 60000;
          if (diff >= 0) completionMinutes.push(diff);
        }
      }
    }
    
    // Global metrics (across all dates)
    const tokenTime = parseTimestamp(student.TokenGeneratedTime || student.tokenGeneratedTime);
    const phoneTime = parseTimestamp(student.PhoneStepTime || student.phoneStepTime);
    const finalTime = parseTimestamp(student.FinalVerificationTime || student.finalVerificationTime);
    
    const reported = isStepComplete(student.Reported || student.reported);
    const finalVerification = isStepComplete(student.FinalVerification || student.finalVerification);
    
    if (reported && !finalVerification) {
       todayStats.currentQueueLength++;
    }

    if (tokenTime && phoneTime) {
        const diff = (phoneTime - tokenTime) / 60000;
        if (diff >= 0) waitingMinutes.push(diff);
    }
    
    if (tokenTime && finalTime) {
        const diff = (finalTime - tokenTime) / 60000;
        if (diff >= 0) processingMinutes.push(diff);
    }
  });

  if (completionMinutes.length) {
    const totalMinutes = completionMinutes.reduce((sum, value) => sum + value, 0);
    todayStats.avgCompletionMinutes = totalMinutes / completionMinutes.length;
  }

  if (waitingMinutes.length) {
    todayStats.avgWaitingMinutes = waitingMinutes.reduce((a,b)=>a+b,0) / waitingMinutes.length;
  }
  
  if (processingMinutes.length) {
    todayStats.avgProcessingMinutes = processingMinutes.reduce((a,b)=>a+b,0) / processingMinutes.length;
  }

  todayStats.processed = todayStats.completed + todayStats.inProgress;

  return {
    todayKey,
    todayLabel,
    today: todayStats,
    byDate,
    branchToday
  };
}

function renderInsightCard({ label, value, meta, variant, barPercent }) {
  const variantClass = variant ? `insight-card--${variant}` : "";
  const bar =
    typeof barPercent === "number"
      ? `
    <div class="insight-card__bar">
      <span style="width: ${barPercent}%"></span>
    </div>`
      : "";

  return `
    <div class="insight-card ${variantClass}">
      <div class="insight-card__label">${label}</div>
      <div class="insight-card__value">${value}</div>
      ${meta ? `<div class="insight-card__meta">${meta}</div>` : ""}
      ${bar}
    </div>
  `;
}

function updateDailyAnalytics(stats) {
  const container = document.getElementById("daily-analytics");
  if (!container) return;

  const { today, todayLabel } = stats;
  const base = today.arrivals || 0;
  const percent = (value) => (base > 0 ? Math.round((value / base) * 100) : 0);

  container.innerHTML = [
    renderInsightCard({
      label: "Today's Total Arrivals",
      value: today.arrivals,
      meta: todayLabel
    }),
    renderInsightCard({
      label: "Students Completed Today",
      value: today.completed,
      meta: "Final verified",
      variant: "success",
      barPercent: percent(today.completed)
    }),
    renderInsightCard({
      label: "Current Queue Length",
      value: today.currentQueueLength,
      meta: "Arrived, pending final verification",
      variant: "warning"
    }),
    renderInsightCard({
      label: "Average Waiting Time",
      value: formatDuration(today.avgWaitingMinutes),
      meta: "Token Gen → Phone Step"
    }),
    renderInsightCard({
      label: "Average Processing Time",
      value: formatDuration(today.avgProcessingMinutes),
      meta: "Token Gen → Final Verification",
      variant: "progress"
    }),
    renderInsightCard({
      label: "Today's In Progress",
      value: today.inProgress,
      meta: "Active counselling",
      variant: "progress",
      barPercent: percent(today.inProgress)
    })
  ].join("");
}

function updateDateAnalytics(stats) {
  const container = document.getElementById("date-analytics");
  if (!container) return;

  const entries = Object.entries(stats.byDate).sort((a, b) =>
    b[0].localeCompare(a[0])
  );

  if (!entries.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon">📅</div>
        <div class="empty-state__text">No date-wise records available yet.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = entries
    .map(([key, data]) => {
      const total = data.arrivals;
      const percentCompleted = total > 0 ? Math.round((data.completed / total) * 100) : 0;
      return `
        <div class="date-analytics-card">
          <div class="date-analytics-card__header">
            <div class="date-analytics-card__title">${data.label}</div>
            <div class="date-analytics-card__badge">${percentCompleted}% Complete</div>
          </div>
          <div class="date-analytics-list">
            <div class="date-analytics-item"><span>Arrived</span><span>${data.arrivals}</span></div>
            <div class="date-analytics-item"><span>Completed</span><span>${data.completed}</span></div>
            <div class="date-analytics-item"><span>In Progress</span><span>${data.inProgress}</span></div>
            <div class="date-analytics-item"><span>Pending</span><span>${data.pending}</span></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function updateBranchDailyAnalytics(stats) {
  const container = document.getElementById("branch-daily-analytics");
  if (!container) return;

  const branches = visibleBranches.length ? visibleBranches : BRANCHES.slice(1);
  container.innerHTML = branches
    .map((branch) => {
      const data = stats.branchToday[branch] || {
        arrivals: 0,
        completed: 0,
        inProgress: 0,
        pending: 0
      };

      return `
        <div class="insight-card">
          <div class="insight-card__label">${branch}</div>
          <div class="insight-card__value">${data.arrivals}</div>
          <div class="insight-card__meta">Today Arrived</div>
          <div class="date-analytics-list">
            <div class="date-analytics-item"><span>Completed</span><span>${data.completed}</span></div>
            <div class="date-analytics-item"><span>In Progress</span><span>${data.inProgress}</span></div>
            <div class="date-analytics-item"><span>Pending</span><span>${data.pending}</span></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function updateProcessFlowAnalytics(list, stats) {
  const container = document.getElementById("process-analytics");
  if (!container) return;

  const total = list.length;
  const waitingPhone = list.filter((student) => {
    const reported = isStepComplete(student.Reported || student.reported);
    const phoneStep = isStepComplete(student.PhoneStep || student.phoneStep);
    return reported && !phoneStep;
  }).length;

  const waitingScan = list.filter((student) => {
    const phoneStep = isStepComplete(student.PhoneStep || student.phoneStep);
    const scanningStep = isStepComplete(student.ScanningStep || student.scanningStep);
    return phoneStep && !scanningStep;
  }).length;

  const waitingFinal = list.filter((student) => {
    const scanningStep = isStepComplete(student.ScanningStep || student.scanningStep);
    const finalVerification = isStepComplete(student.FinalVerification || student.finalVerification);
    return scanningStep && !finalVerification;
  }).length;

  const percent = (value) => (total > 0 ? Math.round((value / total) * 100) : 0);

  container.innerHTML = [
    renderInsightCard({
      label: "Waiting for Phone Step",
      value: waitingPhone,
      meta: "Reported but phone pending",
      variant: "warning",
      barPercent: percent(waitingPhone)
    }),
    renderInsightCard({
      label: "Waiting for Scanning",
      value: waitingScan,
      meta: "Phone done, scan pending",
      variant: "progress",
      barPercent: percent(waitingScan)
    }),
    renderInsightCard({
      label: "Waiting for Final Verification",
      value: waitingFinal,
      meta: "Scanning done, final pending",
      variant: "success",
      barPercent: percent(waitingFinal)
    }),
    renderInsightCard({
      label: "Completed Today",
      value: stats.today.completed,
      meta: "Final verified today",
      variant: "success",
      barPercent: percent(stats.today.completed)
    }),
    renderInsightCard({
      label: "Average Processing Time",
      value: formatDuration(stats.today.avgProcessingMinutes),
      meta: "Token Gen → Final verification",
      variant: "progress"
    })
  ].join("");
}

function animateValue(elementId, newValue) {
  const el = document.getElementById(elementId);
  if (!el) return;

  const oldValue = parseInt(el.textContent, 10);
  el.textContent = newValue;

  if (oldValue !== newValue) {
    el.classList.remove("stat-card__value--animate");
    void el.offsetWidth;
    el.classList.add("stat-card__value--animate");
  }
}

function updateAnalytics(list) {
  const total = list.length;
  let completed = 0;
  let pending = 0;
  let inProgress = 0;

  list.forEach((student) => {
    const status = getStatus(student);
    if (status === "Completed") completed++;
    else if (status === "In Progress") inProgress++;
    else pending++;
  });

  animateValue("stat-total", total);
  animateValue("stat-completed", completed);
  animateValue("stat-pending", pending);
  animateValue("stat-progress", inProgress);

  const countEl = document.getElementById("student-count");
  if (countEl) countEl.textContent = `${total} student records`;

  updateProgressBar(total, completed);
  updateBranchAnalytics(list);

  const dailyStats = calculateDailyStats(list);
  updateDailyAnalytics(dailyStats);
  updateDateAnalytics(dailyStats);
  updateBranchDailyAnalytics(dailyStats);
  updateProcessFlowAnalytics(list, dailyStats);
  
  renderCharts(list, dailyStats);
}

// ============================================
// CHARTS (Chart.js)
// ============================================

let branchChartInstance = null;
let statusChartInstance = null;
let trendChartInstance = null;

function renderCharts(list, dailyStats) {
  if (typeof Chart === 'undefined') return;
  
  Chart.defaults.color = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim();
  Chart.defaults.font.family = "'Inter', sans-serif";

  // Branch Chart
  const branchCounts = {};
  list.forEach(s => {
    const b = normalizeBranch(s.Branch || s.branch);
    if (!branchCounts[b]) branchCounts[b] = 0;
    branchCounts[b]++;
  });
  
  const bCtx = document.getElementById('branchChart');
  if (bCtx) {
    if (branchChartInstance) branchChartInstance.destroy();
    branchChartInstance = new Chart(bCtx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(branchCounts),
        datasets: [{
          data: Object.values(branchCounts),
          backgroundColor: ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'],
          borderWidth: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
  }

  // Status Chart
  const sCtx = document.getElementById('statusChart');
  if (sCtx) {
    let pending = 0, inProgress = 0, completed = 0;
    list.forEach(s => {
      const st = getStatus(s);
      if (st === 'Completed') completed++;
      else if (st === 'In Progress') inProgress++;
      else pending++;
    });
    
    if (statusChartInstance) statusChartInstance.destroy();
    statusChartInstance = new Chart(sCtx, {
      type: 'pie',
      data: {
        labels: ['Pending', 'In Progress', 'Completed'],
        datasets: [{
          data: [pending, inProgress, completed],
          backgroundColor: ['#f59e0b', '#3b82f6', '#10b981'],
          borderWidth: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
  }

  // Trend Chart
  const tCtx = document.getElementById('trendChart');
  if (tCtx) {
    const dates = Object.keys(dailyStats.byDate).sort();
    const arrivals = dates.map(d => dailyStats.byDate[d].arrivals);
    const completeds = dates.map(d => dailyStats.byDate[d].completed);
    
    if (trendChartInstance) trendChartInstance.destroy();
    trendChartInstance = new Chart(tCtx, {
      type: 'line',
      data: {
        labels: dates,
        datasets: [
          { label: 'Arrivals', data: arrivals, borderColor: '#3b82f6', backgroundColor: '#3b82f6', tension: 0.3 },
          { label: 'Completed', data: completeds, borderColor: '#10b981', backgroundColor: '#10b981', tension: 0.3 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }
}

// ============================================
// DATA LOADING
// ============================================

async function loadStudents(options = {}) {
  const { silent = false } = options;
  document.body.classList.add("is-loading");
  if (!silent) {
    showToast("Loading analytics...", "success");
  }

  students = await fetchStudents();

  if (students.length === 0) {
    if (!silent) {
      showToast("No students loaded. Check your Google Apps Script URL in api.js", "error");
    }
  } else if (!silent) {
    showToast(`✓ Loaded ${students.length} students`, "success");
  }

  visibleBranches = BRANCHES.slice(1);
  const filtered = students; // HOD and Admin now see all branches

  updateAnalytics(filtered);
  document.body.classList.remove("is-loading");
}

// ============================================
// INIT
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  setupTabs();
  setupLogs();
  setupExports();
  updateDateTime();
  setInterval(updateDateTime, 60000);
  loadStudents();
  setInterval(() => loadStudents({ silent: true }), 30000);
});

// ============================================
// TABS
// ============================================

function setupTabs() {
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanes = document.querySelectorAll(".tab-pane");

  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      tabBtns.forEach(b => {
        b.classList.remove("tab-btn--active");
        b.style.color = "var(--text-secondary)";
        b.style.borderBottom = "none";
      });
      tabPanes.forEach(p => {
        p.classList.remove("tab-pane--active");
        p.style.display = "none";
      });

      btn.classList.add("tab-btn--active");
      btn.style.color = "var(--primary)";
      btn.style.borderBottom = "3px solid var(--primary)";

      const targetId = btn.getAttribute("data-target");
      const targetPane = document.getElementById(targetId);
      if (targetPane) {
        targetPane.classList.add("tab-pane--active");
        targetPane.style.display = "block";
      }

      if (targetId === "tab-logs") {
        loadAuditLogs();
      }
    });
  });
}

// ============================================
// AUDIT LOGS
// ============================================

function setupLogs() {
  const refreshBtn = document.getElementById("refresh-logs-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", loadAuditLogs);
  }
}

async function loadAuditLogs() {
  const tbody = document.getElementById("logs-tbody");
  if (!tbody) return;

  tbody.innerHTML = `
    <tr>
      <td colspan="6">
        <div class="empty-state">
          <div class="empty-state__icon">⏳</div>
          <div class="empty-state__text">Loading audit logs...</div>
        </div>
      </td>
    </tr>
  `;

  const logs = await fetchAuditLogs();

  if (!logs || logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="empty-state">
            <div class="empty-state__icon">📄</div>
            <div class="empty-state__text">No audit logs found.</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = logs.map(log => {
    return `
      <tr>
        <td>${formatDateTime(log.Timestamp) || "—"}</td>
        <td>${log.UserEmail || "—"}</td>
        <td>${log.UserRole || "—"}</td>
        <td>${log.StudentRank || "—"}</td>
        <td>${log.Branch || "—"}</td>
        <td>
          <span style="font-weight: 600; color: var(--primary);">${log.Action || "—"}</span><br/>
          <span style="font-size: 12px; color: var(--text-secondary);">${log.Details || ""}</span>
        </td>
      </tr>
    `;
  }).join("");
}

// ============================================
// EXPORTS
// ============================================

function setupExports() {
  const expStudentsCsv = document.getElementById("export-students-csv-btn");
  if (expStudentsCsv) expStudentsCsv.addEventListener("click", () => exportStudents("csv"));

  const expStudentsExcel = document.getElementById("export-students-excel-btn");
  if (expStudentsExcel) expStudentsExcel.addEventListener("click", () => exportStudents("excel"));

  const expStudentsPdf = document.getElementById("export-students-pdf-btn");
  if (expStudentsPdf) expStudentsPdf.addEventListener("click", () => exportStudents("pdf"));

  const expLogs = document.getElementById("export-logs-btn");
  if (expLogs) {
    expLogs.addEventListener("click", exportLogs);
  }
}

async function exportStudents(format = "csv") {
  try {
    const btn = document.getElementById(`export-students-${format}-btn`);
    if (btn) {
      btn.textContent = "Exporting...";
      btn.disabled = true;
    }

    const result = await fetchStudents();
    if (!Array.isArray(result) || result.length === 0) {
      alert("No student data to export.");
      if (btn) { btn.textContent = format.toUpperCase(); btn.disabled = false; }
      return;
    }

    const headers = [
      "Rank", "Name", "Branch", "Reported", "ReportedTime",
      "StudentPhone", "ParentPhone", "PhoneStep", "PhoneStepTime",
      "ScanningStep", "ScanningStepTime", "FinalVerification", "FinalVerificationTime", "Status"
    ];

    const rows = result.map(student => headers.map(header => student[header] || ""));

    if (format === "csv") {
      const csvContent = [headers, ...rows].map(row =>
        row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ).join("\\n");
      triggerDownload(csvContent, "student_workflow_export.csv", "text/csv;charset=utf-8;");
    } else if (format === "excel" && typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Students");
      XLSX.writeFile(wb, "student_workflow_export.xlsx");
    } else if (format === "pdf" && window.jspdf) {
      const doc = new window.jspdf.jsPDF('landscape');
      doc.text("Student Workflow Export", 14, 15);
      doc.autoTable({
        head: [headers],
        body: rows,
        startY: 20,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 130, 246] }
      });
      doc.save("student_workflow_export.pdf");
    }

    if (btn) { btn.textContent = format.toUpperCase(); btn.disabled = false; }
  } catch (err) {
    console.error("Export error:", err);
    alert("Error exporting data.");
  }
}

function triggerDownload(content, fileName, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}
    
async function exportLogs() {
  try {
    const btn = document.getElementById("export-logs-btn");
    btn.textContent = "Exporting...";
    btn.disabled = true;

    const result = await fetchAuditLogs();
    if (!Array.isArray(result) || result.length === 0) {
      alert("No audit logs to export.");
      btn.textContent = "Export Audit Logs";
      btn.disabled = false;
      return;
    }

    const headers = ["Timestamp", "UserEmail", "UserRole", "StudentRank", "Branch", "Action", "Details"];
    
    const rows = result.map(log => headers.map(header => log[header] || ""));
    const csvContent = [headers, ...rows].map(row =>
      row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")
    ).join("\\n");

    triggerDownload(csvContent, "audit_logs_export.csv", "text/csv;charset=utf-8;");
    
    btn.textContent = "Export Audit Logs";
    btn.disabled = false;
  } catch (e) {
    console.error(e);
    alert("Export failed.");
  }
}
