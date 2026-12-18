# Design — Telegram Drive (macOS 27 Spatial Precision)

## Direction
A flagship native desktop and companion mobile drive inspired by **macOS 27** spatial craft: OS-adaptive frameless window chrome, detached floating islands, crisp hairline specular highlights, inset-rounded interactive states, and high-contrast accessible typography without generic web-template clutter.

## Frameless OS-Adaptive Titlebar
- Native external OS titlebars are replaced on desktop:
  - **macOS**: `titleBarStyle: "Overlay"` + `hiddenTitle: true`, leaving a 72px safe zone on the left for native traffic lights inside a unified 52px drag bar.
  - **Windows & Linux**: `window.set_decorations(false)` in Tauri setup, paired with OS-native right-aligned Minimize / Maximize / Close controls (Windows 11 Fluent geometry on Windows, Adwaita circular pills on Linux).
- The unified 52px titlebar hosts: Sidebar toggle, Floating Segmented Navigation Pill (`Files` · `Library` · `Transfers` · `Settings`), Centered Spotlight Command Capsule (`⌘K` / `Ctrl K`), and global Theme / Help controls.

## Spatial Layout
- **Floating Islands**: Window backdrop (`--mac-window-bg`) frames two detached rounded (`18px`) elevated surfaces with 1px hairline strokes, subtle top specular rims, and soft ambient elevation:
  1. **Floating Source-List Sidebar (`234px` expanded / `64px` collapsed)**: Account Identity Capsule at top, compact 3-up Quick Views (`Recents`, `Favorites`, `Pinned` + `More views`), Cloud Folders & Groups, and serene single-row Sync / Log Out footer.
  2. **Floating Main Workspace Stage**: Hosts active page content (`Files`, `Library`, `Transfers`, `Settings`).
- **Files Stage**: Single compact header + stable-height contextual toolbar (switching seamlessly between search/filter/view/sort and selection batch actions without vertical jump), inset-rounded macOS Finder-grade list rows with soft tinted squircle file badges or gallery-grade media cards, plus an optional resizable Quick Look right inspector.
- **Settings**: macOS System Settings-inspired two-pane split with colorful squircle category icons and inset grouped preference cards.
- **Transfers**: Clean summary strip, segmented Uploads/Downloads queue tabs, and grouped progress cards.
- **Mobile (iOS 27 Companion)**: Translucent sticky top bar with capsule folder switcher, inset grouped file cards, and floating capsule bottom navigation dock.

## Palette & Compatibility
- Default Light (**Alabaster Mist**): cool platinum backdrop `#e7ebf2`, crisp white elevated stage `#ffffff`, Apple Precision Blue accent `#0071e3`.
- Default Dark (**Obsidian Graphite**): deep obsidian backdrop `#0b0d12`, elevated graphite stage `#14171d`, luminous dark-mode blue accent `#52a8ff` (with high-contrast `#146ef5` primary fills for WCAG AA >= 4.5:1).
- All 15 built-in presets and user custom themes continue to work via the 28 dynamic `--color-app-*` / `--color-telegram-*` variables; all macOS 27 material layers derive automatically via `color-mix()`.
- Performance Mode (`body.performance-mode`) and `prefers-reduced-motion` cleanly disable backdrop blur and motion transitions while retaining spatial hierarchy.
