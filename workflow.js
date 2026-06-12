// ============================================
// Workflow Queue — Main JavaScript
// ============================================

let students = [];
let currentFilter = "all";
let searchQuery = "";
let selectedBranch = "all";
let isLoading = false;

const BRANCHES = ["all", "CSE", "AIML", "CIC"];
const IST_TIMEZONE = "Asia/Kolkata";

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

function normalizeString(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeBranch(value) {
  return String(value || "").trim().toUpperCase();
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

function getStatusClass(status) {
  switch (status) {
    case "Completed":
      return "status-badge--completed";
    case "In Progress":
      return "status-badge--progress";
    default:
      return "status-badge--pending";
  }
}

function formatPhone(phone) {
  if (!phone) return "—";
  return String(phone).trim();
}

function parseTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  const date = new Date(value);
  if (!isNaN(date.getTime())) return date;
  const raw = String(value).trim();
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

function formatDateTime(value) {
  if (!value) return "—";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed) {
      const formattedPattern = /^\d{1,2}\s+[A-Za-z]{3},\s*\d{1,2}:\d{2}\s*(am|pm)$/i;
      if (formattedPattern.test(trimmed)) {
        return trimmed.replace(/\bAM\b|\bPM\b/g, (match) => match.toLowerCase());
      }
    }
  }
  const date = parseTimestamp(value);
  if (!date) return "—";
  const datePart = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: IST_TIMEZONE
  });
  const timePart = date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: IST_TIMEZONE
  }).toLowerCase();
  return `${datePart}, ${timePart}`;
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
// WORKFLOW LOGIC
// ============================================

function getWorkflowState(student) {
  const hasToken = !!student.TokenNumber;
  const reported = isStepComplete(student.Reported || student.reported);
  const phoneStep = isStepComplete(student.PhoneStep || student.phoneStep);
  const scanningStep = isStepComplete(student.ScanningStep || student.scanningStep);
  const finalVerification = isStepComplete(student.FinalVerification || student.finalVerification);

  return {
    canGenerateToken: !hasToken,
    canReport: hasToken && !reported,
    canPhone: reported && !phoneStep,
    canScan: phoneStep && !scanningStep,
    canVerify: scanningStep && !finalVerification
  };
}

function renderStepCell(completed, timestamp) {
  if (completed) {
    const time = formatDateTime(timestamp) || "—";
    return `
      <div class="step-status step-status--done">
        <span class="step-icon">✅</span>
        <span class="step-time">${time}</span>
      </div>
    `;
  }

  return `<div class="step-status step-status--pending">— Pending</div>`;
}

function renderPhoneCell(studentPhone, parentPhone, phoneStep, phoneStepTime) {
  const time = phoneStep ? (formatDateTime(phoneStepTime) || "—") : "";
  const timeClass = phoneStep ? "phone-row phone-row--time" : "phone-row phone-row--pending";

  return `
    <div class="phone-cell">
      <div class="phone-row">
        <span class="phone-icon">📞</span>
        <span class="phone-value">${formatPhone(studentPhone)}</span>
      </div>
      <div class="phone-row">
        <span class="phone-icon">👨‍👩‍👧</span>
        <span class="phone-value">${formatPhone(parentPhone)}</span>
      </div>
      <div class="${timeClass}">
        ${phoneStep ? `✅ ${time}` : "— Pending"}
      </div>
    </div>
  `;
}

// ============================================
// FILTERING & RENDERING
// ============================================

function filterStudents(list = students) {
  const query = normalizeString(searchQuery);
  const branchFilter = normalizeBranch(selectedBranch);

  return list.filter((student) => {
    const status = getStatus(student);
    if (currentFilter !== "all" && status !== currentFilter) return false;

    const branchValue = normalizeBranch(student.Branch || student.branch);
    if (branchFilter !== "ALL" && branchValue !== branchFilter) return false;

    if (!query) return true;

    const name = normalizeString(student.Name || student.name);
    const rank = normalizeString(student.Rank || student.rank);
    const branch = normalizeString(student.Branch || student.branch);
    const studentPhone = normalizeString(student.StudentPhone || student.studentPhone);
    const parentPhone = normalizeString(student.ParentPhone || student.parentPhone);
    const token = normalizeString(student.TokenNumber);

    return [name, rank, branch, studentPhone, parentPhone, token].some((value) =>
      value && value.includes(query)
    );
  });
}

function renderStudents(list) {
  const tbody = document.getElementById("student-tbody");
  const table = document.getElementById("student-table");
  const cardContainer = document.getElementById("student-card-container");
  const countEl = document.getElementById("student-count");
  if (!tbody || !countEl || !table || !cardContainer) return;

  countEl.textContent = `${list.length} student records shown`;

  // Processing card is now handled by handleProcessingSearch() independently.
  
  table.style.display = "table";

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="empty-state">
            <div class="empty-state__icon">🔍</div>
            <div class="empty-state__text">No students found</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  const rows = list
    .map((student) => {
      const status = getStatus(student);
      const statusClass = getStatusClass(status);
      const name = student.Name || student.name || "";
      const rank = student.Rank || student.rank || "";
      const branch = student.Branch || student.branch || "";
      const branchKey = normalizeBranch(branch).toLowerCase();
      const branchClass = branchKey ? `cell-branch cell-branch--${branchKey}` : "cell-branch";
      const reported = isStepComplete(student.Reported || student.reported);
      const reportedTime = student.ReportedTime || student.reportedTime || "";
      const token = student.TokenNumber || "";
      const hasToken = !!token;
      
      let tokenBadge = hasToken ? `<span class="token-badge">${token}</span>` : "—";
      
      return `
        <tr class="student-row student-row--${status.toLowerCase().replace(" ", "-")}">
          <td>${tokenBadge}</td>
          <td>${rank || "—"}</td>
          <td>
            <div class="cell-name">
              <div class="cell-name__text">${name || "—"}</div>
            </div>
          </td>
          <td><span class="${branchClass}">${branch || "—"}</span></td>
          <td>${renderStepCell(reported, reportedTime)}</td>
          <td>
            <span class="status-badge ${statusClass}">
              <span class="status-badge__dot"></span>
              ${status}
            </span>
          </td>
          <td>
            <div class="action-btns">
              <button class="btn btn--sm btn--secondary" onclick="viewTimeline('${btoa(encodeURIComponent(JSON.stringify(student)))}')">
                Details
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.innerHTML = rows;
  tbody.classList.remove("table-fade");
  void tbody.offsetWidth;
  tbody.classList.add("table-fade");
}

// ============================================
// PROCESSING PANEL LOGIC
// ============================================

function updateStatsStrip() {
  const container = document.getElementById("processing-stats-strip");
  if (!container) return;
  
  const todayQueue = students.length;
  const waiting = students.filter(s => {
    const st = getStatus(s);
    return st === "Pending" || st === "Arrived";
  }).length;
  const inProgress = students.filter(s => getStatus(s) === "In Progress").length;
  const completed = students.filter(s => getStatus(s) === "Completed").length;
  
  container.innerHTML = `
    <div class="stat-mini-card">
      <div class="stat-mini-card__value">${todayQueue}</div>
      <div class="stat-mini-card__label">Today's Queue</div>
    </div>
    <div class="stat-mini-card">
      <div class="stat-mini-card__value" style="color: var(--warning);">${waiting}</div>
      <div class="stat-mini-card__label">Waiting</div>
    </div>
    <div class="stat-mini-card">
      <div class="stat-mini-card__value" style="color: var(--primary);">${inProgress}</div>
      <div class="stat-mini-card__label">In Progress</div>
    </div>
    <div class="stat-mini-card">
      <div class="stat-mini-card__value" style="color: var(--success);">${completed}</div>
      <div class="stat-mini-card__label">Completed</div>
    </div>
  `;
}

function handleProcessingSearch() {
  const input = document.getElementById("processing-search-input");
  const container = document.getElementById("processing-panel-container");
  if (!input || !container) return;
  
  updateStatsStrip();

  const query = normalizeString(input.value);
  if (!query) {
    container.style.display = "none";
    container.innerHTML = "";
    return;
  }

  const matches = students.filter(student => {
    const name = normalizeString(student.Name || student.name);
    const rank = normalizeString(student.Rank || student.rank);
    const token = normalizeString(student.TokenNumber);
    return [name, rank, token].some(val => val && val.includes(query));
  });

  const exactMatches = matches.filter(student => {
    const name = normalizeString(student.Name || student.name);
    const rank = normalizeString(student.Rank || student.rank);
    const token = normalizeString(student.TokenNumber);
    return name === query || rank === query || token === query;
  });

  // Use exact match if available, otherwise fallback to partial match if only 1 exists
  const finalMatch = exactMatches.length === 1 ? exactMatches : (matches.length === 1 ? matches : []);

  if (finalMatch.length === 1) {
    container.style.display = "block";
    container.innerHTML = renderProcessingCard(finalMatch[0]);
  } else {
    container.style.display = "block";
    container.innerHTML = `<div style="padding: 16px; color: var(--warning); font-weight: 600; border: 1px solid var(--warning); border-radius: 8px; background: rgba(255,165,0,0.1);">Could not find exactly 1 student. Please try a specific Token or Rank.</div>`;
  }
}

// Ensure processing input handles Enter key
document.addEventListener("DOMContentLoaded", () => {
  const processingInput = document.getElementById("processing-search-input");
  if (processingInput) {
    processingInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleProcessingSearch();
    });
  }
});

function renderProcessingCard(student) {
  const status = getStatus(student);
  const name = student.Name || student.name || "";
  const rank = student.Rank || student.rank || "";
  const branch = student.Branch || student.branch || "";
  const token = student.TokenNumber || "";
  const hasToken = !!token;
  
  const workflow = getWorkflowState(student);
  
  const reported = isStepComplete(student.Reported || student.reported);
  const reportedTime = student.ReportedTime || student.reportedTime || "Pending";
  
  const phoneStep = isStepComplete(student.PhoneStep || student.phoneStep);
  const phoneStepTime = student.PhoneStepTime || student.phoneStepTime || "Pending";
  
  const scanningStep = isStepComplete(student.ScanningStep || student.scanningStep);
  const scanningStepTime = student.ScanningStepTime || student.scanningStepTime || "Pending";
  
  const finalVerification = isStepComplete(student.FinalVerification || student.finalVerification);
  const finalVerificationTime = student.FinalVerificationTime || student.finalVerificationTime || "Pending";
  
  const tokenGeneratedTime = student.TokenGeneratedTime || student.tokenGeneratedTime || "Pending";

  const session = getSession();
  const isVolunteer = session && session.role === "volunteer";
  const isReadOnly = session && session.role !== "volunteer";

  // If final verification is completed, lock all buttons
  const isLocked = finalVerification;

  let actionButtonsHtml = "";
  if (!isReadOnly) {
    if (!hasToken) {
      actionButtonsHtml += `
        <button class="btn--workflow-action btn--action-green" data-action="generate" data-rank="${rank}" onclick="generateTokenHandler('${rank}', '${branch}')" title="Generate new token">
          🎟 Generate Token
        </button>
      `;
    }
    
    actionButtonsHtml += `
          <button class="btn--workflow-action btn--action-blue" data-action="report" data-rank="${rank}" onclick="markArrived('${rank}')" ${!workflow.canReport || isLocked ? "disabled" : ""} title="Mark student as arrived">
            ${reported ? "✅ Arrived" : "📍 Mark Arrived"}
          </button>
          <button class="btn--workflow-action btn--action-purple" data-action="phone" data-rank="${rank}" onclick="completePhoneStep('${rank}')" ${!workflow.canPhone || isLocked ? "disabled" : ""} title="Collect phone numbers">
            ${phoneStep ? "✅ Phone Step" : "📞 Phone Step"}
          </button>
          <button class="btn--workflow-action btn--action-emerald" data-action="scan" data-rank="${rank}" onclick="completeScan('${rank}')" ${!workflow.canScan || isLocked ? "disabled" : ""} title="Mark documents scanned">
            ${scanningStep ? "✅ Scan Complete" : "🖨 Scan Documents"}
          </button>
          <button class="btn--workflow-action btn--action-green" data-action="verify" data-rank="${rank}" onclick="completeFinal('${rank}')" ${!workflow.canVerify || isLocked ? "disabled" : ""} title="Mark as verified">
            ${finalVerification ? "✅ Verified" : "🎓 Final Verify"}
          </button>
    `;
  }

  // Determine status color
  let statusColor = "var(--text-secondary)";
  if (status === "Completed") statusColor = "var(--success)";
  if (status === "In Progress") statusColor = "var(--primary)";
  if (status === "Pending") statusColor = "var(--warning)";

  return `
    <div class="processing-panel-wrapper">
      <div class="processing-card">
        <div class="processing-card__header">
          <div class="processing-card__student-info">
            <div class="student-avatar">👤</div>
            <div>
              <div class="processing-card__title">
                ${name}
                <span class="status-badge-header" style="background: ${statusColor}22; color: ${statusColor}; border: 1px solid ${statusColor}55;">
                  ${status === 'Completed' ? '🟢' : status === 'In Progress' ? '🔵' : '🟡'} ${status}
                </span>
              </div>
              <div class="processing-card__subtitle">
                <span>🎓 Rank: ${rank}</span>
                <span>🏢 Branch: ${branch}</span>
              </div>
            </div>
          </div>
          ${hasToken ? `<div class="premium-token-badge">🎟 TOKEN: ${token}</div>` : ""}
        </div>
        
        <div class="processing-card__body">
          <div class="processing-card__left">
            <div class="workflow-progress-bar">
              <div class="progress-step ${hasToken ? 'active' : ''}">🎟 Token</div>
              <div class="progress-arrow">→</div>
              <div class="progress-step ${reported ? 'active' : ''}">📍 Arrived</div>
              <div class="progress-arrow">→</div>
              <div class="progress-step ${phoneStep ? 'active' : ''}">📞 Phone</div>
              <div class="progress-arrow">→</div>
              <div class="progress-step ${scanningStep ? 'active' : ''}">🖨 Scan</div>
              <div class="progress-arrow">→</div>
              <div class="progress-step ${finalVerification ? 'active' : ''}">🎓 Verify</div>
            </div>

            <div class="info-mini-cards-grid">
              <div class="info-mini-card">
                <span class="info-mini-card__label">📞 Student Phone</span>
                <span class="info-mini-card__value">${formatPhone(student.StudentPhone || student.studentPhone)}</span>
              </div>
              <div class="info-mini-card">
                <span class="info-mini-card__label">👨‍👩‍👧 Parent Phone</span>
                <span class="info-mini-card__value">${formatPhone(student.ParentPhone || student.parentPhone)}</span>
              </div>
              <div class="info-mini-card">
                <span class="info-mini-card__label">📊 Current Status</span>
                <span class="info-mini-card__value" style="color: ${statusColor};">${status}</span>
              </div>
            </div>
          </div>
          
          <div class="processing-card__right">
            <div class="vertical-timeline">
              <div class="vertical-timeline-item">
                <div class="timeline-connector ${hasToken ? 'active' : ''}"></div>
                <div class="timeline-icon ${hasToken ? 'done' : ''}">${hasToken ? '✓' : '○'}</div>
                <div class="timeline-content">
                  <div class="timeline-title ${hasToken ? '' : 'pending'}">${hasToken ? '🟢 Token Generated' : '⚪ Token Pending'}</div>
                  <div class="timeline-time">${hasToken ? tokenGeneratedTime : ''}</div>
                </div>
              </div>
              <div class="vertical-timeline-item">
                <div class="timeline-connector ${reported ? 'active' : ''}"></div>
                <div class="timeline-icon ${reported ? 'done' : ''}">${reported ? '✓' : '○'}</div>
                <div class="timeline-content">
                  <div class="timeline-title ${reported ? '' : 'pending'}">${reported ? '🟢 Arrived' : '⚪ Arrival Pending'}</div>
                  <div class="timeline-time">${reported ? reportedTime : ''}</div>
                </div>
              </div>
              <div class="vertical-timeline-item">
                <div class="timeline-connector ${phoneStep ? 'active' : ''}"></div>
                <div class="timeline-icon ${phoneStep ? 'done' : ''}">${phoneStep ? '✓' : '○'}</div>
                <div class="timeline-content">
                  <div class="timeline-title ${phoneStep ? '' : 'pending'}">${phoneStep ? '🟢 Phone Completed' : '⚪ Phone Step Pending'}</div>
                  <div class="timeline-time">${phoneStep ? phoneStepTime : ''}</div>
                </div>
              </div>
              <div class="vertical-timeline-item">
                <div class="timeline-connector ${scanningStep ? 'active' : ''}"></div>
                <div class="timeline-icon ${scanningStep ? 'done' : ''}">${scanningStep ? '✓' : '○'}</div>
                <div class="timeline-content">
                  <div class="timeline-title ${scanningStep ? '' : 'pending'}">${scanningStep ? '🟢 Scan Completed' : '⚪ Scan Pending'}</div>
                  <div class="timeline-time">${scanningStep ? scanningStepTime : ''}</div>
                </div>
              </div>
              <div class="vertical-timeline-item">
                <div class="timeline-connector ${finalVerification ? 'active' : ''}"></div>
                <div class="timeline-icon ${finalVerification ? 'done' : ''}">${finalVerification ? '✓' : '○'}</div>
                <div class="timeline-content">
                  <div class="timeline-title ${finalVerification ? '' : 'pending'}">${finalVerification ? '🟢 Final Verification' : '⚪ Verification Pending'}</div>
                  <div class="timeline-time">${finalVerification ? finalVerificationTime : ''}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        ${!isReadOnly ? `
        <div class="processing-card__actions">
          ${actionButtonsHtml}
        </div>
        ` : ''}
      </div>
    </div>
  `;
}

function updateDashboard() {
  const filtered = filterStudents(students);
  updateStatsStrip();
  renderStudents(filtered);
  
  // Re-run processing search if input exists so the card updates after action
  const pInput = document.getElementById("processing-search-input");
  if (pInput && pInput.value.trim() !== "") {
    handleProcessingSearch();
  }
}

// ============================================
// WORKFLOW HANDLERS
// ============================================

function setActionButtonLoading(rank, action, isLoading) {
  const buttons = document.querySelectorAll(
    `button[data-action="${action}"][data-rank="${rank}"]`
  );
  if (!buttons.length) return;

  buttons.forEach(button => {
    if (isLoading) {
      button.dataset.originalText = button.textContent;
      button.textContent = "Updating...";
      button.classList.add("btn--loading");
      button.disabled = true;
    } else {
      button.textContent = button.dataset.originalText || button.textContent;
      button.classList.remove("btn--loading");
    }
  });
}

async function generateTokenHandler(rank, branch) {
  try {
    const student = students.find(s => (s.Rank || s.rank) == rank);
    if (!student) return;

    if (student.TokenNumber) return;

    setActionButtonLoading(rank, "generate", true);
    const result = await generateToken(rank, branch);
    if (result.success) {
      student.TokenNumber = result.token;
      student.TokenGeneratedTime = result.tokenGeneratedTime;
      showToast(`✓ Token ${result.token} generated successfully`);
      updateDashboard();
      setTimeout(() => {
        loadStudents({ silent: true });
      }, 1500);
    } else {
      setActionButtonLoading(rank, "generate", false);
      showToast(result.error || "Failed to generate token.", "error");
    }
  } catch (error) {
    console.error("generateTokenHandler error:", error);
    setActionButtonLoading(rank, "generate", false);
    showToast("Unexpected error. Please try again.", "error");
  }
}

async function markArrived(rank) {
  try {
    const student = students.find(s => (s.Rank || s.rank) == rank);
    if (!student) return;

    const reported = isStepComplete(student.Reported || student.reported);
    if (reported) return;

    setActionButtonLoading(rank, "report", true);
    const result = await updateWorkflowStep(rank, "reported", true);
    if (result.success) {
      student.Reported = true;
      student.Status = getStatus(student);
      showToast(`✓ ${student.Name || student.name} marked as arrived`);
      updateDashboard();
      setTimeout(() => {
        loadStudents({ silent: true });
      }, 1500);
    } else {
      setActionButtonLoading(rank, "report", false);
      showToast(result.error || "Failed to update student.", "error");
    }
  } catch (error) {
    console.error("markArrived error:", error);
    setActionButtonLoading(rank, "report", false);
    showToast("Unexpected error. Please try again.", "error");
  }
}

async function completePhoneStep(rank, studentPhone, parentPhone) {
  try {
    const student = students.find(s => (s.Rank || s.rank) == rank);
    if (!student) return;

    const phoneStep = isStepComplete(student.PhoneStep || student.phoneStep);
    if (phoneStep) return;

    if (!studentPhone || !parentPhone) {
      openPhoneModal(rank);
      return;
    }

    setActionButtonLoading(rank, "phone", true);
    const result = await updateWorkflowStep(rank, "phoneStep", true, studentPhone, parentPhone);
    if (result.success) {
      student.PhoneStep = true;
      student.StudentPhone = studentPhone;
      student.ParentPhone = parentPhone;
      student.Status = getStatus(student);
      closePhoneModal();
      showToast(`✓ Phone numbers saved for ${student.Name || student.name}`);
      updateDashboard();
      setTimeout(() => {
        loadStudents({ silent: true });
      }, 1500);
    } else {
      setActionButtonLoading(rank, "phone", false);
      showToast(result.error || "Failed to update student.", "error");
    }
  } catch (error) {
    console.error("completePhoneStep error:", error);
    setActionButtonLoading(rank, "phone", false);
    showToast("Unexpected error. Please try again.", "error");
  }
}

async function completeScan(rank) {
  try {
    const student = students.find(s => (s.Rank || s.rank) == rank);
    if (!student) return;

    const scanningStep = isStepComplete(student.ScanningStep || student.scanningStep);
    if (scanningStep) return;

    setActionButtonLoading(rank, "scan", true);
    const result = await updateWorkflowStep(rank, "scanningStep", true);
    if (result.success) {
      student.ScanningStep = true;
      student.Status = getStatus(student);
      showToast(`✓ Scanning completed for ${student.Name || student.name}`);
      updateDashboard();
      setTimeout(() => {
        loadStudents({ silent: true });
      }, 1500);
    } else {
      setActionButtonLoading(rank, "scan", false);
      showToast(result.error || "Failed to update student.", "error");
    }
  } catch (error) {
    console.error("completeScan error:", error);
    setActionButtonLoading(rank, "scan", false);
    showToast("Unexpected error. Please try again.", "error");
  }
}

async function completeFinal(rank) {
  try {
    const student = students.find(s => (s.Rank || s.rank) == rank);
    if (!student) return;

    const finalVerification = isStepComplete(student.FinalVerification || student.finalVerification);
    if (finalVerification) return;

    setActionButtonLoading(rank, "verify", true);
    const result = await updateWorkflowStep(rank, "finalVerification", true);
    if (result.success) {
      student.FinalVerification = true;
      student.Status = getStatus(student);
      showToast(`✓ Final verification completed for ${student.Name || student.name}`);
      updateDashboard();
      setTimeout(() => {
        loadStudents({ silent: true });
      }, 1500);
    } else {
      setActionButtonLoading(rank, "verify", false);
      showToast(result.error || "Failed to update student.", "error");
    }
  } catch (error) {
    console.error("completeFinal error:", error);
    setActionButtonLoading(rank, "verify", false);
    showToast("Unexpected error. Please try again.", "error");
  }
}

// ============================================
// PHONE MODAL
// ============================================

function openPhoneModal(rank) {
  const student = students.find(s => (s.Rank || s.rank) == rank);
  if (!student) return;

  const modal = document.getElementById("phone-modal");
  const studentNameEl = document.getElementById("modal-student-name");
  const studentPhoneInput = document.getElementById("student-phone-input");
  const parentPhoneInput = document.getElementById("parent-phone-input");

  studentNameEl.textContent = student.Name || student.name || "";
  studentPhoneInput.value = (student.StudentPhone || student.studentPhone) || "";
  parentPhoneInput.value = (student.ParentPhone || student.parentPhone) || "";

  modal.dataset.rank = rank;
  modal.classList.add("modal--active");
}

function closePhoneModal() {
  const modal = document.getElementById("phone-modal");
  modal.classList.remove("modal--active");
}

async function savePhoneStep() {
  const modal = document.getElementById("phone-modal");
  const rank = modal.dataset.rank;
  const studentPhone = document.getElementById("student-phone-input").value.trim();
  const parentPhone = document.getElementById("parent-phone-input").value.trim();

  if (!studentPhone || !parentPhone) {
    showToast("Please enter both phone numbers", "error");
    return;
  }

  await completePhoneStep(rank, studentPhone, parentPhone);
}

// ============================================
// TIMELINE MODAL
// ============================================

function viewTimeline(base64Data) {
  try {
    const student = JSON.parse(decodeURIComponent(atob(base64Data)));
    
    document.getElementById("tl-name").textContent = student.Name || student.name || "—";
    document.getElementById("tl-rank").textContent = student.Rank || student.rank || "—";
    document.getElementById("tl-branch").textContent = student.Branch || student.branch || "—";
    document.getElementById("tl-status").textContent = student.Status || getStatus(student);
    document.getElementById("tl-sphone").textContent = student.StudentPhone || student.studentPhone || "—";
    document.getElementById("tl-pphone").textContent = student.ParentPhone || student.parentPhone || "—";

    const container = document.getElementById("timeline-container");
    
    const steps = [
      { title: "Token Generated", done: !!student.TokenNumber, time: student.TokenGeneratedTime },
      { title: "Arrived", done: isStepComplete(student.Reported || student.reported), time: student.ReportedTime || student.reportedTime },
      { title: "Phone Collection", done: isStepComplete(student.PhoneStep || student.phoneStep), time: student.PhoneStepTime || student.phoneStepTime },
      { title: "Documents Scanned", done: isStepComplete(student.ScanningStep || student.scanningStep), time: student.ScanningStepTime || student.scanningStepTime },
      { title: "Final Verification", done: isStepComplete(student.FinalVerification || student.finalVerification), time: student.FinalVerificationTime || student.finalVerificationTime }
    ];

    container.innerHTML = steps.map(step => {
      const isDone = step.done;
      const icon = isDone ? "✓" : "○";
      const timeStr = (isDone && step.time) ? formatDateTime(step.time) : "Pending";
      const cls = isDone ? "timeline-step timeline-step--done" : "timeline-step";
      
      return `
        <div class="${cls}">
          <div class="timeline-icon">${icon}</div>
          <div class="timeline-content">
            <div class="timeline-title">${step.title}</div>
            <div class="timeline-time">${timeStr}</div>
          </div>
        </div>
      `;
    }).join("");

    const modal = document.getElementById("timeline-modal");
    modal.classList.add("modal--active");
  } catch (e) {
    console.error("Error displaying timeline", e);
  }
}

function closeTimelineModal() {
  document.getElementById("timeline-modal").classList.remove("modal--active");
}

// ============================================
// FILTERING & SEARCH
// ============================================

function setFilter(filter) {
  currentFilter = filter;

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.remove("filter-btn--active");
  });

  const activeBtn = document.querySelector(`.filter-btn[data-filter="${filter}"]`);
  if (activeBtn) activeBtn.classList.add("filter-btn--active");

  updateDashboard();
}

function setBranch(branch) {
  selectedBranch = branch || "all";

  const select = document.getElementById("branch-select");
  if (select && select.value !== branch) {
    select.value = branch;
  }

  updateDashboard();
}

function setupSearch() {
  const searchInput = document.getElementById("search-input");
  if (!searchInput) return;

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    updateDashboard();
  });
}

function setupFilters() {
  const buttons = document.querySelectorAll(".filter-btn");
  if (!buttons.length) return;
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter || "all";
      setFilter(filter);
    });
  });
}

function setupBranchSelect() {
  const select = document.getElementById("branch-select");
  if (!select) return;

  select.addEventListener("change", (e) => {
    setBranch(e.target.value);
  });
}

// ============================================
// DATA LOADING
// ============================================

async function loadStudents(options = {}) {
  const { silent = false } = options;
  isLoading = true;
  document.body.classList.add("is-loading");
  if (!silent) {
    showToast("Loading students...", "success");
  }

  students = await fetchStudents();

  if (students.length === 0) {
    if (!silent) {
      showToast("No students loaded. Check your Google Apps Script URL in api.js", "error");
    }
  } else if (!silent) {
    showToast(`✓ Loaded ${students.length} students`, "success");
  }

  updateDashboard();
  isLoading = false;
  document.body.classList.remove("is-loading");
}

// ============================================
// INIT
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  setupSearch();
  setupFilters();
  setupBranchSelect();
  updateDateTime();
  setInterval(updateDateTime, 60000);
  loadStudents();
  setInterval(() => {
    if (!isLoading) {
      loadStudents({ silent: true });
    }
  }, 30000);

  const refreshFlag = localStorage.getItem("sts-refresh-workflow");
  if (refreshFlag) {
    localStorage.removeItem("sts-refresh-workflow");
    loadStudents();
  }

  window.addEventListener("storage", (event) => {
    if (event.key === "sts-refresh-workflow") {
      localStorage.removeItem("sts-refresh-workflow");
      loadStudents();
    }
  });

  const closeBtn = document.querySelector(".modal__close");
  if (closeBtn) {
    closeBtn.addEventListener("click", closePhoneModal);
  }

  const modal = document.getElementById("phone-modal");
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePhoneModal();
    });
  }
});
