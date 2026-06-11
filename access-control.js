// ============================================
// Access Control — Role-Based Protection
// ============================================

/**
 * Check if user is authenticated
 */
function checkAuthentication() {
  const session = JSON.parse(localStorage.getItem("sts-session") || "null");
  if (!session || !session.role) {
    window.location.href = "login.html";
    return null;
  }
  return session;
}

/**
 * Require specific role(s)
 * @param {string|string[]} requiredRoles - Role(s) required to access
 */
function requireRole(requiredRoles) {
  const session = checkAuthentication();
  if (!session) return null;
  
  const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
  
  if (!roles.includes(session.role)) {
    window.location.href = "login.html";
    return null;
  }
  
  return session;
}

/**
 * Get current user session
 */
function getSession() {
  return JSON.parse(localStorage.getItem("sts-session") || "null");
}

/**
 * Logout user
 */
/**
 * Logout user
 */
function logout() {
  localStorage.removeItem("sts-session");
  window.location.href = "login.html";
}

/**
 * Logout with confirmation
 */
function confirmLogout() {
  if (confirm("Are you sure you want to logout?")) {
    logout();
  }
}

/**
 * Update navbar with user info and dropdown
 */
function updateUserNavbar() {
  const session = getSession();
  if (!session) return;
  
  const userMenu = document.querySelector(".user-menu");
  if (userMenu) {
    const roleMap = { "admin": "System Admin", "hod": "HOD", "volunteer": "Volunteer" };
    const displayRole = roleMap[session.role] || session.role;
    
    userMenu.innerHTML = `
      <div class="user-dropdown" id="user-dropdown">
        <button class="user-dropdown__toggle" onclick="toggleUserDropdown(event)">
          ${displayRole} ▼
        </button>
        <div class="user-dropdown__menu">
          <button onclick="confirmLogout()">Logout</button>
        </div>
      </div>
    `;
  }
}

function toggleUserDropdown(e) {
  e.stopPropagation();
  const dropdown = document.getElementById("user-dropdown");
  if (dropdown) {
    dropdown.classList.toggle("user-dropdown--active");
  }
}

// Close dropdown when clicking outside
document.addEventListener("click", () => {
  const dropdown = document.getElementById("user-dropdown");
  if (dropdown) {
    dropdown.classList.remove("user-dropdown--active");
  }
});

/**
 * Apply role-based navigation visibility
 */
function applyRoleNavigation() {
  const session = getSession();
  if (!session) return;

  const role = session.role;
  const workflowLink = document.querySelector('a[href="index.html"]');
  const analyticsLink = document.querySelector('a[href="analytics.html"]');
  const importLink = document.querySelector('a[href="import.html"]');
  const adminLink = document.querySelector('a[href="admin.html"]');
  
  // Tabs in analytics.html
  const reportsTabBtn = document.querySelector('button[data-target="tab-reports"]');
  const logsTabBtn = document.querySelector('button[data-target="tab-logs"]');

  if (role === "admin") {
    if (workflowLink) workflowLink.style.display = "inline-block";
    if (analyticsLink) analyticsLink.style.display = "inline-block";
    if (importLink) importLink.style.display = "inline-block";
    if (adminLink) adminLink.style.display = "inline-block";
    if (reportsTabBtn) reportsTabBtn.style.display = "inline-block";
    if (logsTabBtn) logsTabBtn.style.display = "inline-block";
    return;
  }

  if (role === "hod") {
    if (workflowLink) workflowLink.style.display = "inline-block";
    if (analyticsLink) analyticsLink.style.display = "inline-block";
    if (importLink) importLink.style.display = "none";
    if (adminLink) adminLink.style.display = "none";
    if (reportsTabBtn) reportsTabBtn.style.display = "inline-block";
    if (logsTabBtn) logsTabBtn.style.display = "inline-block";
    return;
  }

  // Volunteer
  if (workflowLink) workflowLink.style.display = "inline-block";
  if (analyticsLink) analyticsLink.style.display = "inline-block";
  if (importLink) importLink.style.display = "none";
  if (adminLink) adminLink.style.display = "none";
  
  if (reportsTabBtn) reportsTabBtn.style.display = "none";
  if (logsTabBtn) logsTabBtn.style.display = "none";
}

// Initialize on page load
document.addEventListener("DOMContentLoaded", () => {
  updateUserNavbar();
  applyRoleNavigation();
});
