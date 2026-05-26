// ===========================================
// AI Themer — Content Script Engine
// Runs on chatgpt.com, claude.ai, chat.deepseek.com
// ===========================================

(function() {
  'use strict';

  const SUPPORTED_HOSTS = ['chatgpt.com', 'claude.ai', 'chat.deepseek.com'];

  /**
   * Get the current site's hostname from the page URL
   */
  function getCurrentHost() {
    return window.location.hostname;
  }

  /**
   * Get the current site name for display in popup
   * @returns {string|null} Site display name or null if unsupported
   */
  function getCurrentSiteName() {
    var host = getCurrentHost();
    var siteMap = {
      'chatgpt.com': 'ChatGPT',
      'claude.ai': 'Claude',
      'chat.deepseek.com': 'DeepSeek'
    };
    return siteMap[host] || null;
  }

  /**
   * Get site-specific CSS class or attribute to add to body
   * @returns {string} CSS class for this site
   */
  function getSiteClass() {
    var host = getCurrentHost();
    var classMap = {
      'chatgpt.com': 'at-site-chatgpt',
      'claude.ai': 'at-site-claude',
      'chat.deepseek.com': 'at-site-deepseek'
    };
    return classMap[host] || 'at-site-unknown';
  }

  /**
   * Determine if current host is supported
   */
  function isSupportedHost(host) {
    return SUPPORTED_HOSTS.includes(host);
  }

  /**
   * Apply CSS variables to the document root
   * @param {Object} settings - Theme settings object
   */
  function applyCSSVariables(settings) {
    const root = document.documentElement;
    if (!root) return;

    const vars = {
      '--at-bg-color': settings.bgColor || '#343541',
      '--at-text-color': settings.textColor || '#ececf1',
      '--at-accent-color': settings.accentColor || '#10a37f',
      '--at-chat-bg': settings.chatBgColor || 'rgba(52, 53, 65, 0.9)',
      '--at-font-family': settings.fontFamily || 'system-ui, -apple-system, sans-serif',
      '--at-bubble-radius': getBubbleRadius(settings.bubbleStyle || 'modern'),
      '--at-bg-opacity': String(settings.bgOpacity ?? 0.2),
    };

    Object.entries(vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }

  /**
   * Convert bubble style string to border-radius value
   */
  function getBubbleRadius(style) {
    switch (style) {
      case 'squared': return '0px';
      case 'rounded': return '8px';
      case 'pill': return '24px';
      case 'modern': return '12px';
      default: return '8px';
    }
  }

  /**
   * Create or update the background image layer div
   * @param {string} imageUrl - Base64 data URL or file path
   * @param {number} opacity - Opacity value (0 to 1)
   */
  function applyBackgroundImage(imageUrl, opacity) {
    let bgLayer = document.getElementById('ai-themer-bg-layer');

    if (!bgLayer) {
      bgLayer = document.createElement('div');
      bgLayer.id = 'ai-themer-bg-layer';
      document.body.appendChild(bgLayer);
    }

    if (imageUrl && imageUrl.trim() !== '') {
      bgLayer.style.backgroundImage = 'url(' + imageUrl + ')';
      bgLayer.style.opacity = String(opacity ?? 0.2);
    } else {
      bgLayer.style.backgroundImage = 'none';
      bgLayer.style.opacity = '0';
    }
  }

  /**
   * Load settings from chrome.storage and apply theme
   */
  function loadAndApplyTheme() {
    if (!isSupportedHost(getCurrentHost())) return;

    chrome.storage.local.get(['activeTheme', 'customSettings', 'perSiteOverrides', 'themes'], function(result) {
      var host = getCurrentHost();
      var settings = result.customSettings || {};
      var overrides = result.perSiteOverrides || {};
      var themes = result.themes || [];

      // Check for per-site override
      var hostOverride = overrides[host];
      if (hostOverride && hostOverride.activeTheme) {
        var overrideTheme = themes.find(function(t) { return t.id === hostOverride.activeTheme; });
        if (overrideTheme) {
          // Apply override theme's colors merged with current customSettings
          if (overrideTheme.colors) {
            settings = {
              bgColor: overrideTheme.colors.bgColor || settings.bgColor,
              textColor: overrideTheme.colors.textColor || settings.textColor,
              accentColor: overrideTheme.colors.accentColor || settings.accentColor,
              chatBgColor: overrideTheme.colors.chatBgColor || settings.chatBgColor,
              fontFamily: overrideTheme.fontFamily || settings.fontFamily,
              backgroundImage: overrideTheme.backgroundImage !== undefined ? overrideTheme.backgroundImage : settings.backgroundImage,
              bgOpacity: overrideTheme.bgOpacity !== undefined ? overrideTheme.bgOpacity : settings.bgOpacity,
              bubbleStyle: overrideTheme.bubbleStyle || settings.bubbleStyle
            };
          }
        }
      }

      // Apply CSS variables
      applyCSSVariables(settings);

      // Apply background image
      if (settings.backgroundImage) {
        applyBackgroundImage(settings.backgroundImage, settings.bgOpacity);
      } else {
        // Ensure existing bg layer is hidden
        applyBackgroundImage('', 0);
      }

      // Apply font family to body explicitly
      if (settings.fontFamily) {
        document.body.style.fontFamily = settings.fontFamily;
      }

      // Apply accent color as meta theme-color if possible
      if (settings.accentColor) {
        var metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
          metaTheme.content = settings.accentColor;
        }
      }
    });
  }

  /**
   * Handle incoming messages from the popup
   */
  function handleMessage(message, sender, sendResponse) {
    if (message.type === 'refresh-theme') {
      loadAndApplyTheme();
      sendResponse({ success: true, reloaded: true });
      return true;
    }

    if (message.type === 'apply-theme') {
      var settings = message.settings || {};

      // If per-site override is active, ensure we still apply passed settings
      // but site-specific override will be re-checked on next full load
      applyCSSVariables(settings);
      if (settings.backgroundImage !== undefined) {
        applyBackgroundImage(settings.backgroundImage, settings.bgOpacity);
      } else {
        applyBackgroundImage('', 0);
      }
      if (settings.fontFamily) {
        document.body.style.fontFamily = settings.fontFamily;
      }
      sendResponse({
        success: true,
        site: getCurrentSiteName(),
        host: getCurrentHost()
      });
      return true;
    }
    return true; // Keep message channel open for async response
  }

  /**
   * Initialize MutationObserver to re-apply theme on DOM changes
   */
  function initMutationObserver() {
    let debounceTimer = null;
    const DEBOUNCE_MS = 500;

    const observer = new MutationObserver(function(mutations) {
      // Fast check: did the body class get removed?
      const siteClass = getSiteClass();
      if (!document.body.classList.contains(siteClass)) {
        document.body.classList.add(siteClass);
      }

      // Debounced check for CSS variables
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      debounceTimer = setTimeout(function() {
        const root = document.documentElement;
        if (!root.style.getPropertyValue('--at-bg-color')) {
          loadAndApplyTheme();
        }
      }, DEBOUNCE_MS);
    });

    // Observe body for class changes and documentElement for CSS variables
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class']
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style']
    });
  }

  // ===========================================
  // Initialization
  // ===========================================

  // Only run on supported hosts
  if (!isSupportedHost(getCurrentHost())) return;

  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      loadAndApplyTheme();
      // Add site-specific body class for CSS targeting
      document.body.classList.add(getSiteClass());
      initMutationObserver();
    });
  } else {
    loadAndApplyTheme();
    // Add site-specific body class for CSS targeting
    document.body.classList.add(getSiteClass());
    initMutationObserver();
  }

  // Listen for real-time updates from popup
  chrome.runtime.onMessage.addListener(handleMessage);

})();
