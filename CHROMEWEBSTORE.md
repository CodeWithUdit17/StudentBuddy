# Chrome Web Store Metadata & Deployment Guide: Student Buddy

## Basic Information
- **Title**: Student Buddy - Study & Focus Companion
- **Short Description**: All-in-one student toolkit: Pomodoro Timer, Ambient Sounds, Site Blocker, Notes & Web Highlighter, Flashcards & Analytics.
- **Category**: Productivity / Education
- **Version**: 1.0.0
- **Manifest Version**: 3

---

## Detailed Description (Store Listing Copy)

**Student Buddy** is the ultimate study workspace and focus companion designed specifically for high school, college students, and self-learners. Boost your academic performance, prevent burnout, and manage study goals right from your browser.

### 🌟 Key Features

1. ⏱️ **Smart Pomodoro Timer**:
   - Customizable Focus (25m), Short Break (5m), and Long Break (15m) sessions.
   - Background persistent clock with live badge notifications.

2. 🎧 **Focus Ambient Audio Synthesizer**:
   - Synthesized Lo-Fi Vinyl Crackle, Rain soundscapes, Ocean Waves, and Pink Noise.
   - Built-in Web Audio API generator — no external streaming required.

3. 🛡️ **Distraction Site Blocker**:
   - Block distracting websites (YouTube, TikTok, Reddit, Instagram, X/Twitter) during active focus timer sessions using Chrome Declarative Net Request rules.

4. 📚 **In-Page Web Selection Highlighter & Notes Hub**:
   - Highlight and save quotes on any webpage with a single click.
   - Organize notes with tags and export as Markdown (`.md`) files.

5. 📑 **Instant APA Citation Generator**:
   - Automatically extracts article title, author, domain, and publish date into standard APA citation notes.

6. 🎴 **Active Recall Flashcards Studio**:
   - Create flashcards, run self-testing quiz sessions, and track retention.

7. 📊 **Study Productivity Analytics**:
   - Track daily focus hours, assignment completions, and study streaks.

---

## Permissions Justification

Every permission declared in `manifest.json` is strictly required for core user-facing functionality:

| Permission | Purpose & Justification |
| :--- | :--- |
| `storage` | Required to save user preferences, focus timer state, study notes, flashcards, tasks, and analytics locally on device. |
| `sidePanel` | Enables the full-screen interactive Student Buddy side panel interface for detailed note taking, flashcards, and planner access. |
| `declarativeNetRequest` | Required to dynamically block distracting websites chosen by the user during active focus timer sessions. |
| `declarativeNetRequestWithHostAccess` | Allows site blocking rules to apply across user-selected blocked domains during study mode. |
| `alarms` | Required for reliable background Pomodoro timer ticks even when the extension popup is closed. |
| `notifications` | Required to trigger desktop alerts when a focus or break session finishes. |
| `tabs` | Required to query current page URL and title for creating APA citations and web notes. |
| `scripting` | Enables content script injection for floating text selection toolbar and bionic reading toggle. |
| `contextMenus` | Adds quick right-click actions ("Save selection to Student Buddy Notes", "Generate Citation for Page"). |
| `<all_urls>` (Host Permission) | Enables text selection highlighting, web quote saving, and bionic reading formatting across study materials and academic web pages. |

---

## Privacy & Data Handling Disclosure

- **Data Collection**: Student Buddy does **NOT** collect, track, transmit, or sell any personal user data.
- **Local Storage**: All notes, tasks, flashcards, timer statistics, and preferences are strictly stored locally on the user's browser using `chrome.storage.local`.
- **Remote Communications**: No analytics trackers, third-party advertising, or remote tracking scripts are contained in this extension.

---

## Unpacked Loading Instructions for Testing

1. Open Google Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** in the top-right corner toggle.
3. Click **Load unpacked**.
4. Select the directory: `C:\Users\codei\.gemini\antigravity-ide\scratch\student-buddy-extension`.
5. Pin **Student Buddy** from the Chrome extension puzzle icon menu.
