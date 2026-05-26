// ===========================================
// AI Themer -- Popup Script
// UI interactions, storage operations, messaging
// ===========================================

(function() {
  'use strict';

  // ===========================================
  // State
  // ===========================================

  var currentTabId = null;
  var currentSettings = {};
  var themes = [];
  var currentThemeId = null;
  var currentHost = null;
  var overrideActive = false;

  // ===========================================
  // DOM References
  // ===========================================

  var dom = {};

  function cacheDom() {
    dom.currentSite = document.getElementById('current-site');
    dom.presetScroll = document.getElementById('preset-scroll');
    dom.bgColor = document.getElementById('bg-color');
    dom.textColor = document.getElementById('text-color');
    dom.accentColor = document.getElementById('accent-color');
    dom.chatBgColor = document.getElementById('chat-bg-color');
    dom.fontFamily = document.getElementById('font-family');
    dom.bgOpacity = document.getElementById('bg-opacity');
    dom.opacityValue = document.getElementById('opacity-value');
    dom.bubbleStyle = document.getElementById('bubble-style');
    dom.uploadBtn = document.getElementById('upload-bg-btn');
    dom.bgImageInput = document.getElementById('bg-image-input');
    dom.bgImageName = document.getElementById('bg-image-name');
    dom.clearBgBtn = document.getElementById('clear-bg-btn');
    dom.overrideContainer = document.getElementById('override-container');
    dom.overrideToggle = document.getElementById('override-toggle');
    dom.resetBtn = document.getElementById('reset-btn');
  }

  // ===========================================
  // Tab Detection
  // ===========================================

  function detectCurrentTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (tabs && tabs.length > 0) {
        var tab = tabs[0];
        currentTabId = tab.id;
        var url = tab.url || '';
        var siteName = getSiteNameFromUrl(url);
        dom.currentSite.textContent = siteName || 'Unsupported site';
        dom.currentSite.style.color = siteName ? 'var(--popup-accent)' : '#e74c3c';
        // Re-check overrides if we have settings loaded
        if (Object.keys(currentSettings).length > 0) {
          loadPerSiteOverrides();
        }
      }
    });
  }

  function getSiteNameFromUrl(url) {
    if (url.includes('chatgpt.com')) return 'ChatGPT';
    if (url.includes('claude.ai')) return 'Claude';
    if (url.includes('chat.deepseek.com')) return 'DeepSeek';
    return null;
  }

  // ===========================================
  // Load Settings
  // ===========================================

  function loadSettings() {
    chrome.storage.local.get(['activeTheme', 'customSettings', 'themes', 'perSiteOverrides'], function(result) {
      themes = result.themes || [];
      var globalThemeId = result.activeTheme || 'kawaii-pink';
      var globalSettings = result.customSettings || {};
      var overrides = result.perSiteOverrides || {};

      // Get current hostname from active tab URL to check for override
      chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
        if (tabs && tabs.length > 0) {
          var url = tabs[0].url || '';
          currentHost = extractHostname(url);

          if (currentHost && overrides[currentHost]) {
            overrideActive = true;
            currentThemeId = overrides[currentHost].activeTheme || globalThemeId;
          } else {
            overrideActive = false;
            currentThemeId = globalThemeId;
          }

          // If current theme is a preset, load its settings
          var theme = themes.find(function(t) { return t.id === currentThemeId; });
          if (theme) {
            currentSettings = JSON.parse(JSON.stringify(globalSettings));
            if (theme.colors) {
              currentSettings.bgColor = theme.colors.bgColor || currentSettings.bgColor;
              currentSettings.textColor = theme.colors.textColor || currentSettings.textColor;
              currentSettings.accentColor = theme.colors.accentColor || currentSettings.accentColor;
              currentSettings.chatBgColor = theme.colors.chatBgColor || currentSettings.chatBgColor;
            }
            if (theme.fontFamily) currentSettings.fontFamily = theme.fontFamily;
            if (theme.bgOpacity !== undefined) currentSettings.bgOpacity = theme.bgOpacity;
            if (theme.bubbleStyle) currentSettings.bubbleStyle = theme.bubbleStyle;
            if (theme.backgroundImage !== undefined) currentSettings.backgroundImage = theme.backgroundImage;
          } else {
            currentSettings = globalSettings;
            currentThemeId = 'default';
          }

          renderPresets();
          populateControls(currentSettings);
          updateOverrideUI();
        }
      });
    });
  }

  /**
   * Extract hostname from a URL string
   */
  function extractHostname(url) {
    try {
      var u = new URL(url);
      return u.hostname;
    } catch(e) {
      return null;
    }
  }

  /**
   * Check if host is a supported chatbot site
   */
  function isSupportedHost(host) {
    return host === 'chatgpt.com' || host === 'claude.ai' || host === 'chat.deepseek.com';
  }

  /**
   * Get display name for a supported host
   */
  function getSiteDisplayName(host) {
    var names = {
      'chatgpt.com': 'ChatGPT',
      'claude.ai': 'Claude',
      'chat.deepseek.com': 'DeepSeek'
    };
    return names[host] || host;
  }

  /**
   * Load per-site overrides from storage and apply if found
   */
  function loadPerSiteOverrides() {
    chrome.storage.local.get(['perSiteOverrides'], function(result) {
      var overrides = result.perSiteOverrides || {};

      // Get current hostname from active tab URL
      chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
        if (tabs && tabs.length > 0) {
          var url = tabs[0].url || '';
          currentHost = extractHostname(url);
          if (currentHost && overrides[currentHost]) {
            overrideActive = true;
            var overrideTheme = overrides[currentHost].activeTheme;
            if (overrideTheme) {
              applyPreset(overrideTheme);
            }
          } else {
            overrideActive = false;
          }
          updateOverrideUI();
        }
      });
    });
  }

  /**
   * Enable or disable per-site override for current host
   */
  function togglePerSiteOverride(enable) {
    if (!currentHost) return;

    chrome.storage.local.get(['perSiteOverrides'], function(result) {
      var overrides = result.perSiteOverrides || {};

      if (enable) {
        overrides[currentHost] = { activeTheme: currentThemeId };
      } else {
        delete overrides[currentHost];
      }

      chrome.storage.local.set({ perSiteOverrides: overrides }, function() {
        overrideActive = enable;
        updateOverrideUI();
      });
    });
  }

  /**
   * Update the override UI indicator
   */
  function updateOverrideUI() {
    if (!dom.overrideContainer || !dom.overrideToggle) return;

    if (currentHost && isSupportedHost(currentHost)) {
      dom.overrideContainer.style.display = 'flex';
      if (overrideActive) {
        dom.overrideToggle.textContent = 'Disable per-site';
        dom.overrideToggle.classList.add('active');
      } else {
        dom.overrideToggle.textContent = 'Enable for this site';
        dom.overrideToggle.classList.remove('active');
      }
    } else {
      dom.overrideContainer.style.display = 'none';
    }
  }

  // ===========================================
  // Theme Presets
  // ===========================================

  function renderPresets() {
    dom.presetScroll.innerHTML = '';

    var allThemes = [
      {
        id: 'default',
        name: 'Custom',
        colors: { bgColor: '#343541', textColor: '#ececf1', accentColor: '#10a37f', chatBgColor: 'rgba(52,53,65,0.9)' }
      }
    ].concat(themes);

    allThemes.forEach(function(theme) {
      var card = document.createElement('div');
      card.className = 'preset-card' + (theme.id === currentThemeId ? ' active' : '');
      card.dataset.themeId = theme.id;

      var dot = document.createElement('div');
      dot.className = 'preview-dot';
      dot.style.background = 'linear-gradient(135deg, ' +
        (theme.colors ? (theme.colors.bgColor || '#343541') : '#343541') + ', ' +
        (theme.colors ? (theme.colors.accentColor || '#10a37f') : '#10a37f') + ')';
      card.appendChild(dot);

      var name = document.createElement('span');
      name.className = 'preset-name';
      name.textContent = theme.name;
      card.appendChild(name);

      card.addEventListener('click', function() {
        applyPreset(theme.id);
      });

      dom.presetScroll.appendChild(card);
    });
  }

  function applyPreset(themeId) {
    currentThemeId = themeId;

    if (themeId === 'default') {
      // Re-load global custom settings
      chrome.storage.local.get(['customSettings'], function(result) {
        currentSettings = result.customSettings || {};
        populateControls(currentSettings);
        updatePresetActive('default');
        saveAndApply();
      });
      return;
    }

    var theme = themes.find(function(t) { return t.id === themeId; });
    if (!theme) return;

    // Merge theme colors into settings
    if (theme.colors) {
      currentSettings.bgColor = theme.colors.bgColor || currentSettings.bgColor;
      currentSettings.textColor = theme.colors.textColor || currentSettings.textColor;
      currentSettings.accentColor = theme.colors.accentColor || currentSettings.accentColor;
      currentSettings.chatBgColor = theme.colors.chatBgColor || currentSettings.chatBgColor;
    }
    if (theme.fontFamily) currentSettings.fontFamily = theme.fontFamily;
    if (theme.bgOpacity !== undefined) currentSettings.bgOpacity = theme.bgOpacity;
    if (theme.bubbleStyle) currentSettings.bubbleStyle = theme.bubbleStyle;
    if (theme.backgroundImage !== undefined) currentSettings.backgroundImage = theme.backgroundImage;

    // Update UI
    populateControls(currentSettings);
    updatePresetActive(themeId);

    // Save and apply
    saveAndApply();
  }

  function updatePresetActive(themeId) {
    var cards = dom.presetScroll.querySelectorAll('.preset-card');
    cards.forEach(function(card) {
      card.classList.toggle('active', card.dataset.themeId === themeId);
    });
  }

  // ===========================================
  // Populate Controls
  // ===========================================

  function populateControls(settings) {
    dom.bgColor.value = settings.bgColor || '#343541';
    dom.textColor.value = settings.textColor || '#ececf1';
    dom.accentColor.value = settings.accentColor || '#10a37f';
    dom.chatBgColor.value = settings.chatBgColor ? rgbToHex(settings.chatBgColor) : '#343541';

    // Set font family
    if (settings.fontFamily) {
      try {
        dom.fontFamily.value = settings.fontFamily;
      } catch(e) {
        // Font option might not exist, ignore
      }
    }

    // Opacity
    var opacity = Math.round((settings.bgOpacity || 0.2) * 100);
    dom.bgOpacity.value = opacity;
    dom.opacityValue.textContent = opacity + '%';

    // Bubble style
    if (settings.bubbleStyle) {
      dom.bubbleStyle.value = settings.bubbleStyle;
    }

    // Background image name
    if (settings.backgroundImage) {
      dom.bgImageName.textContent = 'Image loaded';
      dom.clearBgBtn.style.display = 'inline-block';
    } else {
      dom.bgImageName.textContent = 'No image';
      dom.clearBgBtn.style.display = 'none';
    }
  }

  /**
   * Convert rgba string to hex for color input compatibility
   */
  function rgbToHex(rgba) {
    if (!rgba || rgba.startsWith('#')) return rgba || '#343541';
    var match = rgba.match(/\d+/g);
    if (!match) return '#343541';
    var r = parseInt(match[0], 10);
    var g = parseInt(match[1], 10);
    var b = parseInt(match[2], 10);
    return '#' + [r, g, b].map(function(x) {
      return x.toString(16).padStart(2, '0');
    }).join('');
  }

  // ===========================================
  // Save and Apply
  // ===========================================

  function saveAndApply() {
    if (overrideActive && currentHost) {
      chrome.storage.local.get(['perSiteOverrides'], function(result) {
        var overrides = result.perSiteOverrides || {};
        overrides[currentHost] = { activeTheme: currentThemeId };

        chrome.storage.local.set({ perSiteOverrides: overrides }, function() {
          sendThemeToContent(currentSettings);
        });
      });
    } else {
      // Saving globally
      var updates = {
        activeTheme: currentThemeId,
        customSettings: currentSettings
      };
      chrome.storage.local.set(updates, function() {
        sendThemeToContent(currentSettings);
      });
    }
  }

  function sendThemeToContent(settings) {
    if (!currentTabId) return;

    chrome.tabs.sendMessage(currentTabId, {
      type: 'apply-theme',
      settings: settings
    }, function(response) {
      if (chrome.runtime.lastError) {
        // Content script not loaded (e.g., unsupported page)
      }
    });
  }

  // ===========================================
  // Event Handlers
  // ===========================================

  function setupEventListeners() {
    // Override toggle
    dom.overrideToggle.addEventListener('click', function() {
      togglePerSiteOverride(!overrideActive);
    });

    // Reset button
    dom.resetBtn.addEventListener('click', function() {
      if (confirm('Are you sure you want to reset all settings to defaults?')) {
        chrome.runtime.sendMessage({ type: 'reset-defaults' }, function() {
          loadSettings();
          // Also need to refresh content if possible
          sendThemeToContent(currentSettings);
        });
      }
    });

    // Color pickers
    dom.bgColor.addEventListener('input', function() {
      currentSettings.bgColor = dom.bgColor.value;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    dom.textColor.addEventListener('input', function() {
      currentSettings.textColor = dom.textColor.value;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    dom.accentColor.addEventListener('input', function() {
      currentSettings.accentColor = dom.accentColor.value;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    dom.chatBgColor.addEventListener('input', function() {
      currentSettings.chatBgColor = dom.chatBgColor.value;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    // Font family
    dom.fontFamily.addEventListener('change', function() {
      currentSettings.fontFamily = dom.fontFamily.value;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    // Opacity slider
    dom.bgOpacity.addEventListener('input', function() {
      var val = parseInt(dom.bgOpacity.value, 10);
      dom.opacityValue.textContent = val + '%';
      currentSettings.bgOpacity = val / 100;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    // Bubble style
    dom.bubbleStyle.addEventListener('change', function() {
      currentSettings.bubbleStyle = dom.bubbleStyle.value;
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });

    // Upload background image
    dom.uploadBtn.addEventListener('click', function() {
      dom.bgImageInput.click();
    });

    dom.bgImageInput.addEventListener('change', function() {
      var file = dom.bgImageInput.files[0];
      if (!file) return;

      var reader = new FileReader();
      reader.onload = function(e) {
        currentSettings.backgroundImage = e.target.result;
        dom.bgImageName.textContent = file.name;
        dom.clearBgBtn.style.display = 'inline-block';
        currentThemeId = 'default';
        updatePresetActive('default');
        saveAndApply();
      };
      reader.readAsDataURL(file);
    });

    // Clear background image
    dom.clearBgBtn.addEventListener('click', function() {
      currentSettings.backgroundImage = '';
      dom.bgImageName.textContent = 'No image';
      dom.clearBgBtn.style.display = 'none';
      dom.bgImageInput.value = '';
      currentThemeId = 'default';
      updatePresetActive('default');
      saveAndApply();
    });
  }

  // ===========================================
  // Initialization
  // ===========================================

  function init() {
    cacheDom();
    detectCurrentTab();
    loadSettings();
    setupEventListeners();

    // Re-detect tab when popup regains focus
    window.addEventListener('focus', function() {
      detectCurrentTab();
      loadSettings();
    });
  }

  document.addEventListener('DOMContentLoaded', init);

})();
