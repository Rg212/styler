# 🎨 AI Themer

**AI Themer** is a browser extension that allows you to customize the appearance of your favorite AI chatbot websites, including ChatGPT, Claude, and DeepSeek. Choose from a variety of beautiful presets or create your own unique look!

## ✨ Features

- **🎯 Platform Support**: Optimized for `chatgpt.com`, `claude.ai`, and `chat.deepseek.com`.
- **🌈 Theme Presets**: Quick-apply beautiful themes like *Kawaii Pink*, *Spider-Verse*, *Nordic Frost*, *Cyberpunk*, and more.
- **🎨 Full Customization**:
  - Background, Text, Accent, and Chat Bubble colors.
  - Custom Font selection.
  - Background Image upload with adjustable opacity.
  - Chat Bubble styles (Modern, Rounded, Squared, Pill).
- **📍 Per-Site Overrides**: Set a specific theme for one site while keeping a global theme for others.
- **🔄 Real-time Sync**: Changes apply instantly across all open tabs.

## 🚀 Installation

1. Clone or download this repository.
2. Open your Chrome-based browser and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top right toggle).
4. Click **Load unpacked** and select the root directory of this project.
5. Pin the extension for quick access!

## 🛠️ How to Use

1. Click the **AI Themer** icon in your toolbar while visiting a supported chatbot site.
2. Select a **Theme Preset** to change the look instantly.
3. Use the **Customize** section to fine-tune colors, fonts, and backgrounds.
4. If you want a specific look for just the current site, click **"Enable for this site"** in the Site Specific section.
5. Use **"Reset to Defaults"** if you want to start over.

## 📂 Project Structure

- `assets/icons/`: Extension icons.
- `content/`: Content scripts and CSS injected into the chatbot pages.
- `popup/`: The extension popup interface.
- `background.js`: Service worker for lifecycle and storage management.
- `manifest.json`: Extension configuration.
- `themes.json`: List of available theme presets.

## 📄 License

MIT License. Feel free to use and modify!
