// Default API URL — matches our Django backend
const DEFAULT_API_URL = 'http://localhost:8000/api/v1';

// ============================================================
// Settings management
// ============================================================
// chrome.storage.local persists data in the browser.
// Unlike localStorage, it's available to both the popup and
// the background service worker (they run in separate contexts).

async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      { apiUrl: DEFAULT_API_URL, notificationsEnabled: false, pollInterval: 30 },
      resolve
    );
  });
}

async function saveSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.local.set(settings, resolve);
  });
}

// ============================================================
// API helper
// ============================================================

async function apiCall(path, options = {}) {
  const settings = await getSettings();
  const url = `${settings.apiUrl}${path}`;

  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

// ============================================================
// Tab switching
// ============================================================
// Event delegation: instead of adding listeners to each tab button,
// we listen on the parent .tabs container. This is more efficient
// and works even if tabs are added dynamically.

document.querySelector('.tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (!tab) return;

  const targetId = tab.dataset.tab;

  // Update active tab button
  document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
  tab.classList.add('active');

  // Show the matching content panel
  document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
  document.getElementById(`tab-${targetId}`).classList.add('active');
});

// ============================================================
// Load incidents
// ============================================================

async function loadIncidents() {
  const listEl = document.getElementById('incidents-list');

  try {
    const data = await apiCall('/incidents/?ordering=severity');

    // Filter to only show non-resolved incidents
    const active = data.results.filter((i) => i.status !== 'resolved');

    // Update connection status indicator
    document.getElementById('connection-status').className = 'status-dot connected';

    if (active.length === 0) {
      listEl.innerHTML = '<div class="empty-state">No active incidents — all clear!</div>';
      return;
    }

    // Build incident cards
    // Using .map().join('') is a common pattern to build HTML from arrays.
    // It's simpler than createElement for small UIs like this.
    listEl.innerHTML = active.map((incident) => `
      <div class="incident-card" data-id="${incident.id}">
        <span class="sev-badge sev-${incident.severity}">SEV${incident.severity}</span>
        <div class="incident-info">
          <div class="incident-title">${escapeHtml(incident.title)}</div>
          <div class="incident-meta">
            <span class="status-badge status-${incident.status}">${incident.status}</span>
            &nbsp;·&nbsp;${escapeHtml(incident.service)}
            &nbsp;·&nbsp;${timeAgo(incident.created_at)}
          </div>
        </div>
      </div>
    `).join('');

    // Click a card → open the incident in the dashboard
    listEl.querySelectorAll('.incident-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.id;
        chrome.tabs.create({ url: `http://localhost:3000/incidents/${id}` });
      });
    });

  } catch (err) {
    document.getElementById('connection-status').className = 'status-dot error';
    listEl.innerHTML = `
      <div class="empty-state">
        Failed to connect to API<br>
        <small>${escapeHtml(err.message)}</small>
      </div>
    `;
  }
}

// ============================================================
// Declare incident form
// ============================================================

document.getElementById('declare-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const btn = document.getElementById('submit-btn');
  const resultEl = document.getElementById('declare-result');
  btn.disabled = true;
  btn.textContent = 'Declaring...';
  resultEl.className = 'result-message';

  try {
    const incident = await apiCall('/incidents/', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('title').value,
        severity: Number(document.getElementById('severity').value),
        service: document.getElementById('service').value,
        description: document.getElementById('description').value,
      }),
    });

    resultEl.textContent = `Incident #${incident.id} created`;
    resultEl.className = 'result-message success';

    // Reset form
    document.getElementById('declare-form').reset();

    // Refresh the incidents list
    loadIncidents();

    // Notify background worker to send a notification if enabled
    chrome.runtime.sendMessage({ type: 'INCIDENT_CREATED', incident });

  } catch (err) {
    resultEl.textContent = `Error: ${err.message}`;
    resultEl.className = 'result-message error';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Declare Incident';
  }
});

// ============================================================
// Settings form
// ============================================================

// Load current settings into the form when the popup opens
getSettings().then((settings) => {
  document.getElementById('api-url').value = settings.apiUrl;
  document.getElementById('notifications-enabled').checked = settings.notificationsEnabled;
  document.getElementById('poll-interval').value = settings.pollInterval;
});

document.getElementById('save-settings').addEventListener('click', async () => {
  const resultEl = document.getElementById('settings-result');

  const settings = {
    apiUrl: document.getElementById('api-url').value || DEFAULT_API_URL,
    notificationsEnabled: document.getElementById('notifications-enabled').checked,
    pollInterval: Number(document.getElementById('poll-interval').value) || 30,
  };

  await saveSettings(settings);

  // Tell the background worker to update its polling interval
  chrome.runtime.sendMessage({ type: 'SETTINGS_UPDATED', settings });

  resultEl.textContent = 'Settings saved';
  resultEl.className = 'result-message success';
  setTimeout(() => { resultEl.className = 'result-message'; }, 2000);
});

// ============================================================
// Utility functions
// ============================================================

// IMPORTANT: Always escape user-generated content before inserting into HTML.
// This prevents XSS (Cross-Site Scripting) attacks. Even in an extension,
// incident titles could contain malicious HTML if someone crafts them.
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Simple relative time formatter (no library needed for this)
function timeAgo(dateStr) {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

// ============================================================
// Initialize
// ============================================================

// Load incidents when popup opens
loadIncidents();
