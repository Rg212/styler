// ===========================================
// AI Themer -- Background Service Worker
// Handles extension lifecycle events
// ===========================================

var DEFAULT_SETTINGS = {
  activeTheme: 'kawaii-pink',
  customSettings: {
    bgColor: '#343541',
    textColor: '#ececf1',
    accentColor: '#10a37f',
    chatBgColor: 'rgba(52, 53, 65, 0.9)',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    backgroundImage: '',
    bgOpacity: 0.2,
    bubbleStyle: 'modern'
  },
  perSiteOverrides: {}
};

// Fallback themes if themes.json fetch fails
var FALLBACK_THEMES = [
  {
    id: 'kawaii-pink', name: 'Kawaii Pink',
    colors: { bgColor: '#ffe6f2', textColor: '#d63384', accentColor: '#ff69b4', chatBgColor: 'rgba(255, 230, 242, 0.9)' },
    fontFamily: '\'Comic Sans MS\', cursive, sans-serif', backgroundImage: '', bgOpacity: 0.15, bubbleStyle: 'pill'
  },
  {
    id: 'spider-verse', name: 'Spider-Verse',
    colors: { bgColor: '#1a1a1a', textColor: '#ffffff', accentColor: '#e23636', chatBgColor: 'rgba(26, 26, 26, 0.85)' },
    fontFamily: '\'Arial Black\', sans-serif', backgroundImage: '', bgOpacity: 0.1, bubbleStyle: 'modern'
  },
  {
    id: 'dark-amoled', name: 'AMOLED Dark',
    colors: { bgColor: '#000000', textColor: '#ffffff', accentColor: '#00ff88', chatBgColor: 'rgba(0, 0, 0, 0.95)' },
    fontFamily: 'system-ui, -apple-system, sans-serif', backgroundImage: '', bgOpacity: 0.05, bubbleStyle: 'modern'
  },
  {
    id: 'ocean-blue', name: 'Ocean Blue',
    colors: { bgColor: '#0a1628', textColor: '#e0f0ff', accentColor: '#4a9eff', chatBgColor: 'rgba(10, 22, 40, 0.85)' },
    fontFamily: '\'Inter\', system-ui, sans-serif', backgroundImage: '', bgOpacity: 0.15, bubbleStyle: 'rounded'
  },
  {
    id: 'nordic-frost', name: 'Nordic Frost',
    colors: { bgColor: '#2e3440', textColor: '#eceff4', accentColor: '#88c0d0', chatBgColor: 'rgba(59, 66, 82, 0.9)' },
    fontFamily: '\'Inter\', sans-serif', backgroundImage: '', bgOpacity: 0.05, bubbleStyle: 'modern'
  },
  {
    id: 'cyberpunk-2077', name: 'Cyberpunk',
    colors: { bgColor: '#000000', textColor: '#fcee0a', accentColor: '#00ff9f', chatBgColor: 'rgba(25, 25, 25, 0.9)' },
    fontFamily: '\'Courier New\', monospace', backgroundImage: '', bgOpacity: 0.2, bubbleStyle: 'squared'
  },
  {
    id: 'sepia-notebook', name: 'Sepia Notebook',
    colors: { bgColor: '#f4ecd8', textColor: '#5b4636', accentColor: '#a67c52', chatBgColor: 'rgba(255, 255, 255, 0.6)' },
    fontFamily: '\'Georgia\', serif', backgroundImage: '', bgOpacity: 0.1, bubbleStyle: 'rounded'
  }
];

/**
 * Initialize default settings on first install
 * Loads themes from themes.json, falls back to FALLBACK_THEMES
 */
function initializeDefaults() {
  chrome.storage.local.get(['activeTheme', 'customSettings', 'themes', 'perSiteOverrides'], function(result) {
    var updates = {};

    // Set default customSettings if not present
    if (!result.customSettings) {
      updates.customSettings = DEFAULT_SETTINGS.customSettings;
    }
    if (!result.activeTheme) {
      updates.activeTheme = DEFAULT_SETTINGS.activeTheme;
    }
    if (!result.perSiteOverrides) {
      updates.perSiteOverrides = {};
    }

    // Only load themes if not already set
    if (!result.themes) {
      // Try fetching from themes.json
      try {
        var url = chrome.runtime.getURL('themes.json');
        fetch(url)
          .then(function(response) { return response.json(); })
          .then(function(themes) {
            updates.themes = themes;
            applyUpdates(updates);
          })
          .catch(function() {
            // Fallback to hardcoded themes
            updates.themes = FALLBACK_THEMES;
            applyUpdates(updates);
          });
      } catch(e) {
        updates.themes = FALLBACK_THEMES;
        applyUpdates(updates);
      }
    } else if (Object.keys(updates).length > 0) {
      applyUpdates(updates);
    }
  });
}

function applyUpdates(updates) {
  if (Object.keys(updates).length > 0) {
    chrome.storage.local.set(updates, function() {
      console.log('AI Themer: Settings initialized');
    });
  }
}

/**
 * Handle extension icon click -- popup opens automatically via default_popup
 */

// ===========================================
// Lifecycle Events
// ===========================================

chrome.runtime.onInstalled.addListener(function(details) {
  if (details.reason === 'install') {
    initializeDefaults();
  }
});

// Keep service worker alive for messaging
chrome.runtime.onConnect.addListener(function(port) {
  port.onDisconnect.addListener(function() {
    // Cleanup if needed
  });
});

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.type === 'reset-defaults') {
    chrome.storage.local.clear(function() {
      initializeDefaults();
      sendResponse({ success: true });
    });
    return true;
  }
});

/**
 * Check if a URL belongs to a supported extension host
 */
function isExtensionHost(url) {
  try {
    var parsed = new URL(url);
    return parsed.hostname === 'chatgpt.com' ||
           parsed.hostname === 'claude.ai' ||
           parsed.hostname === 'chat.deepseek.com';
  } catch(e) {
    return false;
  }
}

/**
 * Cross-tab sync: broadcast setting changes to all open supported-host tabs
 */
chrome.storage.onChanged.addListener(function(changes, area) {
  if (area !== 'local') return;

  chrome.tabs.query({}, function(tabs) {
    tabs.forEach(function(tab) {
      if (!tab.url || !isExtensionHost(tab.url)) return;

      if (changes.customSettings) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'apply-theme',
          settings: changes.customSettings.newValue
        }, function() {
          // Ignore errors (tab may not have content script ready)
        });
      }

      if (changes.perSiteOverrides) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'refresh-theme'
        }, function() {
          // Ignore errors (tab may not have content script ready)
        });
      }
    });
  });
});
