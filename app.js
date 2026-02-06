const elements = {
  username: document.getElementById("username"),
  apikey: document.getElementById("apikey"),
  command: document.getElementById("command"),
  // Optional extra parameter elements
  extra: document.getElementById("extra"),
  extraField: document.getElementById("extra-field"),
  extraLabel: document.getElementById("extra-label"),
  fetchData: document.getElementById("fetch-data"),
  clearData: document.getElementById("clear-data"),
  status: document.getElementById("status"),
  dataPreview: document.getElementById("data-preview"),
  recordCount: document.getElementById("record-count"),
  lastUpdated: document.getElementById("last-updated"),
  importFile: document.getElementById("import-file"),
  exportData: document.getElementById("export-data"),
  // Sections for JSON and table views
  jsonSection: document.getElementById("json-section"),
  tableSection: document.getElementById("table-section"),
  toggleView: document.getElementById("toggle-view"),
  toggleDetails: document.getElementById("toggle-details"),
  exportCsv: document.getElementById("export-csv"),
  tableContainer: document.getElementById("table-container"),
  tableRecordCount: document.getElementById("table-record-count"),
  tableLastUpdated: document.getElementById("table-last-updated"),
};

// Configuration for each command. Commands with null config require no extra parameters.
const commandConfig = {
  profile: null,
  full: null,
  stories: null,
  domain: null,
  account_info: null,
  following: {
    paramName: "limit",
    label: "Limit (optional)",
    placeholder: "e.g. 100 or full",
  },
  comments: {
    paramName: "video_url",
    label: "Video URL",
    placeholder: "Enter full video URL",
  },
};

/**
 * Escape HTML special characters to prevent XSS when injecting strings into the DOM.
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  if (typeof text !== "string") {
    return text;
  }
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Convert a two-letter ISO country code to a flag emoji.
 * For example, "DE" -> 🇩🇪. Returns empty string if code is invalid.
 * @param {string} code
 * @returns {string}
 */
function countryCodeToEmoji(code) {
  if (!code || typeof code !== "string" || code.length !== 2) {
    return "";
  }
  const upper = code.toUpperCase();
  const codePoints = [];
  for (let i = 0; i < 2; i++) {
    const cp = upper.charCodeAt(i);
    // A-Z maps to regional indicator symbols starting at 0x1F1E6 (A)
    // 65 ("A") -> 0x1F1E6, 90 ("Z") -> 0x1F1FF
    codePoints.push(127397 + cp);
  }
  return String.fromCodePoint(...codePoints);
}

/**
 * Format a numeric value with locale separators. If input cannot be parsed as a number, returns it unchanged.
 * @param {any} val
 * @returns {string}
 */
function formatNumber(val) {
  const num = Number(val);
  return Number.isNaN(num) ? String(val) : num.toLocaleString();
}

/**
 * Convert a UNIX timestamp (seconds or milliseconds) to a human-readable date/time string.
 * Detects if timestamp is in seconds (length 10 or less) or milliseconds (length 13 or more).
 * Returns an empty string if input cannot be parsed.
 * @param {any} ts
 * @returns {string}
 */
function formatTimestamp(ts) {
  const num = Number(ts);
  if (!num || Number.isNaN(num)) {
    return '';
  }
  // Determine if seconds or milliseconds
  let date;
  if (String(num).length <= 10) {
    date = new Date(num * 1000);
  } else {
    date = new Date(num);
  }
  return date.toLocaleString();
}

// Fields whose values should be displayed in monospace font in the details view
const monospaceKeys = new Set([
  'aweme_count',
  'commerce_user_level',
  'enterprise_verify_reason',
  'sec_uid',
  'uid',
  'secret'
]);

/**
 * Render the following list into an interactive list/table view.
 * Each entry is displayed with an avatar, username and truncated signature in a summary row.
 * Clicking the row reveals additional information about the user.
 * @param {Array<Object>} followings
 */
function renderTable(followings) {
  let html = "";
  followings.forEach((user) => {
    // Avatar image; fall back gracefully
    const avatar = user.avatar_thumb || user.avatar_larger || "";
    // Determine username (login id) and nickname (display name)
    const userName = user.username || user.uid || "";
    const nickName = user.nickname || userName;
    // Bio / signature; truncate to three lines for summary
    const signature = user.signature || "";
    // We'll limit the summary bio to roughly 150 characters to avoid overflow; clamp via CSS
    const truncated = signature;
    // Region flag and code
    const region = user.region || "";
    const flag = countryCodeToEmoji(region);
    const regionHtml = region
      ? `<span class="region">${flag ? flag + " " : ""}${escapeHtml(region)}</span>`
      : "";
    // Stats: follower, following, favorites, timestamp conversion
    const followerCount = formatNumber(user.follower_count ?? "");
    const followingCount = formatNumber(user.following_count ?? "");
    const favoritesCount = formatNumber(user.total_favorited ?? "");
    const editedTime = user.unique_id_modify_time ? formatTimestamp(user.unique_id_modify_time) : "";
    const isPrivate = user.is_private ? true : false;
    const profileLink = user.profile_deep_link || "#";
    // Build details lines for each key except excluded ones. Include all info in dropdown.
    let detailsLines = "";
    Object.entries(user).forEach(([key, value]) => {
      // Skip avatar URLs and profile link because they are represented in the summary
      if (key === 'avatar_thumb' || key === 'avatar_larger' || key === 'profile_deep_link') {
        return;
      }
      let display = value;
      if (display === null || display === undefined) {
        display = "";
      }
      // Convert objects or arrays to JSON string
      if (typeof display === 'object') {
        try {
          display = JSON.stringify(display);
        } catch (e) {
          display = String(display);
        }
      }
      // Wrap certain values in a <code> tag for monospace display
      const valueHtml = monospaceKeys.has(key)
        ? `<code>${escapeHtml(String(display))}</code>`
        : escapeHtml(String(display));
      detailsLines += `<p><strong>${escapeHtml(key)}:</strong> ${valueHtml}</p>`;
    });
    // Compose the HTML for this user
    html += `<details class="follower-item">
      <summary>
        <img src="${avatar}" alt="${escapeHtml(nickName)}" class="avatar" />
        <div class="summary-content">
          <div class="summary-top">
            <span class="nickname">${escapeHtml(nickName)}</span>
            ${isPrivate ? `<span class="private-tag">PRIVATE</span>` : ''}
          </div>
          <div class="summary-second">
            <a href="${escapeHtml(profileLink)}" class="username-link" target="_blank" rel="noopener">@${escapeHtml(userName)}</a>
            ${regionHtml}
          </div>
          <div class="summary-stats">
            <div class="stat">
              <span class="stat-label">Followers</span>
              <span class="stat-value">${followerCount}</span>
            </div>
            <div class="stat">
              <span class="stat-label">Following</span>
              <span class="stat-value">${followingCount}</span>
            </div>
            <div class="stat">
              <span class="stat-label">Favorites</span>
              <span class="stat-value">${favoritesCount}</span>
            </div>
            <div class="stat">
              <span class="stat-label">Username edited</span>
              <span class="stat-value">${escapeHtml(editedTime)}</span>
            </div>
          </div>
          <div class="summary-bio">${escapeHtml(truncated)}</div>
        </div>
      </summary>
      <div class="details">
        ${detailsLines}
      </div>
    </details>`;
  });
  elements.tableContainer.innerHTML = `<div class="follower-list">${html}</div>`;
}

/**
 * Show the following list view if data is available. Updates record count and timestamps.
 */
function showTableView() {
  const followings = state.data && state.data.followings;
  if (!followings || !followings.length) {
    setStatus("No following data to display. Try fetching the following list first.", "error");
    return;
  }
  renderTable(followings);
  elements.tableRecordCount.textContent = `Records: ${followings.length}`;
  elements.tableLastUpdated.textContent = state.updatedAt
    ? `Last updated: ${new Date(state.updatedAt).toLocaleString()}`
    : "";
  // Hide JSON preview and show table view
  elements.jsonSection.style.display = "none";
  elements.tableSection.style.display = "block";

  // Update toggle view button and enable details toggle
  if (elements.toggleView) {
    elements.toggleView.textContent = "Back to JSON View";
  }
  if (elements.toggleDetails) {
    elements.toggleDetails.style.display = "inline-block";
    elements.toggleDetails.textContent = detailsExpanded ? "Collapse All" : "Expand All";
  }
}

/**
 * Return to the JSON preview view.
 */
function showJsonView() {
  elements.tableSection.style.display = "none";
  elements.jsonSection.style.display = "block";

  // Update toggle view button and disable details toggle
  if (elements.toggleView) {
    elements.toggleView.textContent = "Show Following List";
  }
  if (elements.toggleDetails) {
    elements.toggleDetails.style.display = "none";
  }
}

/**
 * Export the following list data to a CSV file.
 */
function exportCSV() {
  const followings = state.data && state.data.followings;
  if (!followings || !followings.length) {
    setStatus("No following data to export.", "error");
    return;
  }
  const header = [
    "username",
    "nickname",
    "follower_count",
    "following_count",
    "total_likes",
    "region",
    "verified",
    "signature",
    "avatar_thumb",
    "profile_link",
  ];
  const rows = followings.map((u) => [
    u.username || u.uid || "",
    u.nickname || "",
    u.follower_count ?? "",
    u.following_count ?? "",
    u.total_favorited ?? "",
    u.region || "",
    u.verified ? "Yes" : "No",
    (u.signature || "").replace(/\n/g, " "),
    u.avatar_thumb || u.avatar_larger || "",
    u.profile_deep_link || "",
  ]);
  const csvLines = [];
  // header line
  csvLines.push(header.map((h) => `"${h}"`).join(","));
  rows.forEach((row) => {
    const line = row
      .map((val) => {
        const v = val != null ? String(val) : "";
        // escape quotes by doubling them
        const escaped = v.replace(/"/g, '""');
        return `"${escaped}"`;
      })
      .join(",");
    csvLines.push(line);
  });
  const csvContent = csvLines.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `followings-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  setStatus("CSV export ready.", "success");
}

/**
 * Toggle all follower details open or closed. Updates the button label accordingly.
 */
function toggleDetails() {
  const items = elements.tableContainer.querySelectorAll('.follower-item');
  if (!items.length) {
    return;
  }
  if (!detailsExpanded) {
    items.forEach((d) => {
      d.setAttribute('open', '');
    });
    detailsExpanded = true;
    elements.toggleDetails.textContent = 'Collapse All';
  } else {
    items.forEach((d) => {
      d.removeAttribute('open');
    });
    detailsExpanded = false;
    elements.toggleDetails.textContent = 'Expand All';
  }
}

/**
 * Toggle between JSON preview and followers list view. Adjusts button labels and details toggle visibility.
 */
function toggleView() {
  const jsonVisible = elements.jsonSection.style.display !== 'none';
  if (jsonVisible) {
    showTableView();
  } else {
    showJsonView();
  }
}

const state = { data: null, updatedAt: null };

// Track whether all details are expanded or collapsed in the followers list
let detailsExpanded = false;

function setStatus(message, tone = "") {
  elements.status.textContent = message;
  elements.status.dataset.tone = tone;
}

function updatePreview() {
  if (!state.data) {
    elements.dataPreview.textContent = "";
    elements.recordCount.textContent = "No data loaded.";
    elements.lastUpdated.textContent = "";
    elements.exportData.disabled = true;
    return;
  }
  const pretty = JSON.stringify(state.data, null, 2);
  elements.dataPreview.textContent = pretty;
  const recordCount = Array.isArray(state.data)
    ? state.data.length
    : Object.keys(state.data || {}).length;
  elements.recordCount.textContent = `Records: ${recordCount}`;
  elements.lastUpdated.textContent = state.updatedAt
    ? `Last updated: ${new Date(state.updatedAt).toLocaleString()}`
    : "";
  elements.exportData.disabled = false;
}

function getCookie(name) {
  const v = `; ${document.cookie}`;
  const parts = v.split(`; ${name}=`);
  if (parts.length === 2) {
    return decodeURIComponent(parts.pop().split(";").shift());
  }
  return null;
}

function setCookie(name, value, days = 365) {
  const date = new Date(Date.now() + days * 86400000);
  const expires = `expires=${date.toUTCString()}`;
  document.cookie = `${name}=${encodeURIComponent(value)}; ${expires}; path=/; Secure; SameSite=Strict`;
}

async function fetchData() {
  const username = elements.username.value.trim();
  const apikey = elements.apikey.value.trim();
  const cmd = elements.command.value.trim();
  // Username is required for most commands except comments filter is optional. Profile always requires a username.
  if (!username && cmd !== "comments") {
    setStatus("Please enter a username first.", "error");
    return;
  }
  if (!apikey) {
    setStatus("Please provide your API key.", "error");
    return;
  }
  if (!cmd) {
    setStatus("Please select a command.", "error");
    return;
  }
  // Save the key in a cookie for convenience (Secure and SameSite=Strict).
  setCookie("omar_key", apikey);
  // Build the base URL with the API key.
  let url = `https://api.omar-thing.site/?key=${encodeURIComponent(apikey)}`;
  // Append type parameter unless the profile endpoint omits it.
  if (cmd !== "profile") {
    url += `&type=${encodeURIComponent(cmd)}`;
  }
  // For all commands except comments, username is required. For comments it is optional.
  if (username) {
    url += `&username=${encodeURIComponent(username)}`;
  }
  // Append extra parameter if present and configured.
  const config = commandConfig[cmd] || null;
  const extraVal = elements.extra.value.trim();
  if (config && extraVal) {
    url += `&${encodeURIComponent(config.paramName)}=${encodeURIComponent(extraVal)}`;
  }
  setStatus("Fetching data…");
  elements.fetchData.disabled = true;
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    const data = await response.json();
    state.data = data;
    state.updatedAt = new Date().toISOString();
    updatePreview();
    // If the response contains a followings array, enable the toggle view button
    if (state.data && Array.isArray(state.data.followings) && state.data.followings.length) {
      elements.toggleView.style.display = "inline-block";
      // Reset the toggle button to prompt list view initially
      elements.toggleView.textContent = 'Show Following List';
      // Hide details toggle until the list view is shown
      elements.toggleDetails.style.display = 'none';
    } else {
      elements.toggleView.style.display = 'none';
      elements.toggleDetails.style.display = 'none';
    }
    setStatus("Data fetched successfully.", "success");
  } catch (error) {
    // Generic error message without exposing secrets.
    setStatus(`Fetch failed: ${error.message}`, "error");
  } finally {
    elements.fetchData.disabled = false;
  }
}

function clearData() {
  state.data = null;
  state.updatedAt = null;
  updatePreview();
  // Hide the list view and show JSON preview by default when clearing data
  elements.tableSection.style.display = "none";
  elements.jsonSection.style.display = "block";
  elements.toggleView.style.display = "none";
  elements.toggleDetails.style.display = "none";
  setStatus("Data cleared.", "success");
}

function handleImport(event) {
  const file = event.target.files[0];
  if (!file) {
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      state.data = parsed;
      state.updatedAt = new Date().toISOString();
      updatePreview();
      // Show or hide the toggle view button based on presence of followings in imported data
      if (state.data && Array.isArray(state.data.followings) && state.data.followings.length) {
        elements.toggleView.style.display = "inline-block";
        elements.toggleView.textContent = 'Show Following List';
        elements.toggleDetails.style.display = 'none';
      } else {
        elements.toggleView.style.display = "none";
        elements.toggleDetails.style.display = 'none';
      }
      // Ensure we're in the JSON view after import
      elements.tableSection.style.display = "none";
      elements.jsonSection.style.display = "block";
      // Reset details expansion state
      detailsExpanded = false;
      setStatus("Import complete.", "success");
    } catch (error) {
      setStatus("Import failed. Please upload valid JSON.", "error");
    }
  };
  reader.readAsText(file);
}

function handleExport() {
  if (!state.data) {
    setStatus("No data to export.", "error");
    return;
  }
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `omar-api-data-export.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  setStatus("Export ready.", "success");
}

function init() {
  const savedKey = getCookie("omar_key");
  if (savedKey) {
    elements.apikey.value = savedKey;
  }
  elements.fetchData.addEventListener("click", fetchData);
  elements.clearData.addEventListener("click", clearData);
  elements.importFile.addEventListener("change", handleImport);
  elements.exportData.addEventListener("click", handleExport);
  // Update the extra parameter field when the command changes.
  function updateExtraField() {
    const cmd = elements.command.value;
    const cfg = commandConfig[cmd] || null;
    if (!cfg) {
      // Hide and reset extra field when not needed.
      elements.extraField.style.display = "none";
      elements.extra.value = "";
    } else {
      // Show extra field with appropriate label and placeholder.
      elements.extraField.style.display = "grid";
      elements.extraLabel.textContent = cfg.label;
      elements.extra.placeholder = cfg.placeholder;
    }
  }
  elements.command.addEventListener("change", updateExtraField);
  // Initial call to set correct visibility for extra field based on the default selection.
  updateExtraField();
  setStatus("Ready. Fetch data or import a saved JSON file.");

  // Event listeners for CSV export, view toggle, and details toggle
  elements.exportCsv.addEventListener("click", exportCSV);
  elements.toggleView.addEventListener("click", toggleView);
  elements.toggleDetails.addEventListener("click", toggleDetails);
}

init();