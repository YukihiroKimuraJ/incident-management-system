// ============================================================
// Background Service Worker (Manifest V3)
// ============================================================
// This runs independently of the popup. Chrome manages its lifecycle:
// - Started when an event fires (alarm, message, install)
// - Stopped after ~30s of inactivity
// - All state is lost on restart → use chrome.storage for persistence
//
// Key difference from V2: NO persistent background page.
// You can't use setInterval or global variables reliably.

const DEFAULT_API_URL = 'http://localhost:8000/api/v1';
const ALARM_NAME = 'check-incidents';

// ============================================================
// Extension lifecycle events
// ============================================================

// onInstalled fires when the extension is first installed or updated.
// Good place for one-time setup like creating alarms.
chrome.runtime.onInstalled.addListener(async () => {
  console.log('[IMS] Extension installed');

  // Set default settings
  const settings = await getSettings();
  await chrome.storage.local.set({
    apiUrl: settings.apiUrl || DEFAULT_API_URL,
    notificationsEnabled: settings.notificationsEnabled ?? false,
    pollInterval: settings.pollInterval || 30,
    knownIncidentIds: settings.knownIncidentIds || [],
  });

  // Start polling alarm
  setupAlarm(settings.pollInterval || 30);
});

// ============================================================
// Alarm-based polling
// ============================================================
// chrome.alarms survive service worker restarts.
// This is the correct way to do periodic work in Manifest V3.

function setupAlarm(intervalSeconds) {
  // Clear existing alarm first
  chrome.alarms.clear(ALARM_NAME, () => {
    chrome.alarms.create(ALARM_NAME, {
      periodInMinutes: Math.max(intervalSeconds / 60, 0.5),
      // delayInMinutes: 0 would fire immediately, but minimum is 0.5 in production
    });
    console.log(`[IMS] Polling every ${intervalSeconds}s`);
  });
}

// Alarm fires → check for new incidents
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  const settings = await getSettings();
  if (!settings.notificationsEnabled) return;

  try {
    await checkForNewIncidents(settings);
  } catch (err) {
    console.error('[IMS] Poll failed:', err.message);
  }
});

// ============================================================
// Check for new incidents and notify
// ============================================================

async function checkForNewIncidents(settings) {
  const res = await fetch(
    `${settings.apiUrl}/incidents/?ordering=-created_at`,
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (!res.ok) return;

  const data = await res.json();

  // Get the IDs we've already seen
  const knownIds = new Set(settings.knownIncidentIds || []);

  // Find new SEV1/SEV2 incidents we haven't notified about
  const newCritical = data.results.filter(
    (i) => i.severity <= 2 && i.status !== 'resolved' && !knownIds.has(i.id)
  );

  // Send a desktop notification for each new critical incident
  for (const incident of newCritical) {
    chrome.notifications.create(`incident-${incident.id}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: `SEV${incident.severity}: ${incident.title}`,
      message: `Service: ${incident.service}\nStatus: ${incident.status}`,
      priority: 2,
      requireInteraction: true, // Stays visible until user dismisses
    });
  }

  // Update known IDs so we don't re-notify
  const allIds = data.results.map((i) => i.id);
  await chrome.storage.local.set({ knownIncidentIds: allIds });
}

// Click notification → open the incident in the dashboard
chrome.notifications.onClicked.addListener((notificationId) => {
  const match = notificationId.match(/^incident-(\d+)$/);
  if (match) {
    chrome.tabs.create({ url: `http://localhost:3000/incidents/${match[1]}` });
  }
});

// ============================================================
// Message handling (from popup)
// ============================================================

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'SETTINGS_UPDATED') {
    setupAlarm(msg.settings.pollInterval);
  }

  if (msg.type === 'INCIDENT_CREATED' && msg.incident) {
    // Show notification for manually created incidents too
    chrome.notifications.create(`incident-${msg.incident.id}`, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: `Incident Declared: ${msg.incident.title}`,
      message: `SEV${msg.incident.severity} · ${msg.incident.service}`,
      priority: 1,
    });
  }
});

// ============================================================
// Helper
// ============================================================

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      {
        apiUrl: DEFAULT_API_URL,
        notificationsEnabled: false,
        pollInterval: 30,
        knownIncidentIds: [],
      },
      resolve
    );
  });
}
