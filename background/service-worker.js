// Background Service Worker - Student Buddy Extension (Manifest V3)

const DEFAULT_SETTINGS = {
  timer: {
    workDuration: 25 * 60,
    shortBreakDuration: 5 * 60,
    longBreakDuration: 15 * 60,
    mode: 'work', // 'work' | 'shortBreak' | 'longBreak'
    state: 'idle', // 'idle' | 'running' | 'paused'
    remaining: 25 * 60,
    targetEndTime: null,
    sessionsCompleted: 0
  },
  blocker: {
    enabled: false,
    blockDuringWorkOnly: true,
    sites: ['youtube.com', 'tiktok.com', 'instagram.com', 'reddit.com', 'twitter.com', 'x.com', 'facebook.com']
  },
  stats: {
    todayMinutes: 0,
    completedTasks: 0,
    streakDays: 1,
    lastActiveDate: new Date().toISOString().split('T')[0],
    history: [] // [{ date: 'YYYY-MM-DD', minutes: N, tasks: N }]
  },
  notes: [],
  tasks: [],
  flashcards: []
};

// Initialize Storage and Context Menus on Installation
chrome.runtime.onInstalled.addListener(async () => {
  console.log('[Student Buddy SW] Installed / Updated.');
  
  const existing = await chrome.storage.local.get(null);
  const initialData = {};

  if (!existing.timer) initialData.timer = DEFAULT_SETTINGS.timer;
  if (!existing.blocker) initialData.blocker = DEFAULT_SETTINGS.blocker;
  if (!existing.stats) initialData.stats = DEFAULT_SETTINGS.stats;
  if (!existing.notes) initialData.notes = DEFAULT_SETTINGS.notes;
  if (!existing.tasks) initialData.tasks = DEFAULT_SETTINGS.tasks;
  if (!existing.flashcards) initialData.flashcards = DEFAULT_SETTINGS.flashcards;

  if (Object.keys(initialData).length > 0) {
    await chrome.storage.local.set(initialData);
  }

  // Create Context Menus
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'sb_save_selection',
      title: 'Save selection to Student Buddy Notes',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'sb_cite_page',
      title: 'Generate Citation for this Page',
      contexts: ['page']
    });
    chrome.contextMenus.create({
      id: 'sb_open_sidepanel',
      title: 'Open Student Buddy Side Panel',
      contexts: ['page', 'selection']
    });
  });

  await updateBadgeState();
});

// Handle Context Menu Clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'sb_open_sidepanel' && tab?.windowId) {
    await chrome.sidePanel.open({ windowId: tab.windowId });
  } else if (info.menuItemId === 'sb_save_selection' && info.selectionText) {
    await saveQuickNote({
      text: info.selectionText,
      sourceTitle: tab?.title || 'Web Selection',
      sourceUrl: tab?.url || '',
      tags: ['highlight']
    });
    showNotification('Note Saved', 'Selection added to your Student Buddy Notes!');
  } else if (info.menuItemId === 'sb_cite_page' && tab) {
    const citation = formatAPA(tab.title || 'Untitled', tab.url || '', new Date());
    await saveQuickNote({
      text: `Citation (APA):\n${citation}`,
      sourceTitle: tab.title || 'Page Citation',
      sourceUrl: tab.url || '',
      tags: ['citation']
    });
    showNotification('Citation Saved', 'APA citation saved to notes!');
  }
});

// Helper for Notifications
function showNotification(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
    title: title,
    message: message
  });
}

// Format Citation APA Style
function formatAPA(title, url, date) {
  let hostname = 'Website';
  try {
    hostname = new URL(url).hostname.replace('www.', '');
  } catch (e) {}
  const year = date.getFullYear();
  const dateStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  return `"${title}." ${hostname}, ${year}, ${url}. Accessed ${dateStr}.`;
}

// Save Quick Note
async function saveQuickNote(noteObj) {
  const { notes = [] } = await chrome.storage.local.get('notes');
  const newNote = {
    id: 'note_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    title: noteObj.sourceTitle || 'Web Highlight',
    content: noteObj.text,
    url: noteObj.sourceUrl || '',
    tags: noteObj.tags || ['highlight'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  notes.unshift(newNote);
  await chrome.storage.local.set({ notes });
  return newNote;
}

// Timer Tick Alarms
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'sb_pomodoro_tick') {
    await processTimerTick();
  }
});

async function processTimerTick() {
  const { timer, blocker, stats } = await chrome.storage.local.get(['timer', 'blocker', 'stats']);
  if (!timer || timer.state !== 'running') return;

  const now = Date.now();
  if (timer.targetEndTime) {
    timer.remaining = Math.max(0, Math.round((timer.targetEndTime - now) / 1000));
  } else {
    timer.remaining = Math.max(0, timer.remaining - 1);
  }

  if (timer.remaining <= 0) {
    // Session completed!
    await handleSessionCompletion(timer, blocker, stats);
  } else {
    await chrome.storage.local.set({ timer });
    await updateBadgeState(timer);
  }
}

async function handleSessionCompletion(timer, blocker, stats) {
  await chrome.alarms.clear('sb_pomodoro_tick');
  
  const wasWork = timer.mode === 'work';
  let title = '';
  let message = '';

  if (wasWork) {
    timer.sessionsCompleted = (timer.sessionsCompleted || 0) + 1;
    const addedMinutes = Math.round((timer.workDuration || 1500) / 60);
    
    // Update daily focus statistics
    stats.todayMinutes = (stats.todayMinutes || 0) + addedMinutes;
    const today = new Date().toISOString().split('T')[0];
    if (stats.lastActiveDate !== today) {
      stats.streakDays = (stats.streakDays || 0) + 1;
      stats.lastActiveDate = today;
    }
    
    // Add to history log
    const histIdx = (stats.history || []).findIndex(h => h.date === today);
    if (histIdx >= 0) {
      stats.history[histIdx].minutes += addedMinutes;
    } else {
      if (!stats.history) stats.history = [];
      stats.history.push({ date: today, minutes: addedMinutes, tasks: 0 });
    }

    // Determine next mode
    if (timer.sessionsCompleted % 4 === 0) {
      timer.mode = 'longBreak';
      timer.remaining = timer.longBreakDuration || 15 * 60;
      title = 'Focus Session Completed 🎉';
      message = 'Great work! Take a well-deserved 15-minute Long Break.';
    } else {
      timer.mode = 'shortBreak';
      timer.remaining = timer.shortBreakDuration || 5 * 60;
      title = 'Focus Session Completed 🌟';
      message = 'Awesome job! Time for a 5-minute Short Break.';
    }
  } else {
    timer.mode = 'work';
    timer.remaining = timer.workDuration || 25 * 60;
    title = 'Break Ended ⏰';
    message = 'Break time is over! Ready to focus again?';
  }

  timer.state = 'idle';
  timer.targetEndTime = null;

  await chrome.storage.local.set({ timer, stats });
  await updateBlockerRules(false); // Unblock sites during breaks or when idle
  await updateBadgeState(timer);

  showNotification(title, message);
}

// Badge UI Updates
async function updateBadgeState(timerObj) {
  const timer = timerObj || (await chrome.storage.local.get('timer')).timer;
  if (!timer) return;

  if (timer.state === 'running') {
    const mins = Math.ceil(timer.remaining / 60);
    await chrome.action.setBadgeText({ text: `${mins}m` });
    const color = timer.mode === 'work' ? '#4F46E5' : '#10B981';
    await chrome.action.setBadgeBackgroundColor({ color });
  } else if (timer.state === 'paused') {
    await chrome.action.setBadgeText({ text: 'PAUSE' });
    await chrome.action.setBadgeBackgroundColor({ color: '#F59E0B' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

// Declarative Net Request Site Blocker
async function updateBlockerRules(shouldBlock) {
  const { blocker } = await chrome.storage.local.get('blocker');
  if (!blocker) return;

  // Remove existing dynamic rules
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map(r => r.id);

  if (!shouldBlock || !blocker.enabled || !blocker.sites || blocker.sites.length === 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: removeRuleIds,
      addRules: []
    });
    return;
  }

  const addRules = blocker.sites.map((domain, index) => {
    const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    return {
      id: index + 1,
      priority: 1,
      action: {
        type: 'redirect',
        redirect: {
          url: chrome.runtime.getURL('popup/blocked.html')
        }
      },
      condition: {
        urlFilter: `*://${cleanDomain}/*`,
        resourceTypes: ['main_frame']
      }
    };
  });

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: removeRuleIds,
    addRules: addRules
  });
}

// Runtime Message Handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message.action === 'START_TIMER') {
        const { timer, blocker } = await chrome.storage.local.get(['timer', 'blocker']);
        timer.state = 'running';
        timer.targetEndTime = Date.now() + timer.remaining * 1000;
        await chrome.storage.local.set({ timer });
        
        await chrome.alarms.create('sb_pomodoro_tick', { periodInMinutes: 1 / 60 });
        await updateBadgeState(timer);

        if (timer.mode === 'work' && blocker?.enabled) {
          await updateBlockerRules(true);
        }

        sendResponse({ success: true, timer });
      } else if (message.action === 'PAUSE_TIMER') {
        const { timer } = await chrome.storage.local.get('timer');
        timer.state = 'paused';
        timer.targetEndTime = null;
        await chrome.storage.local.set({ timer });

        await chrome.alarms.clear('sb_pomodoro_tick');
        await updateBlockerRules(false);
        await updateBadgeState(timer);

        sendResponse({ success: true, timer });
      } else if (message.action === 'RESET_TIMER') {
        const { timer } = await chrome.storage.local.get('timer');
        timer.state = 'idle';
        timer.targetEndTime = null;
        if (timer.mode === 'work') timer.remaining = timer.workDuration || 25 * 60;
        else if (timer.mode === 'shortBreak') timer.remaining = timer.shortBreakDuration || 5 * 60;
        else timer.remaining = timer.longBreakDuration || 15 * 60;

        await chrome.storage.local.set({ timer });
        await chrome.alarms.clear('sb_pomodoro_tick');
        await updateBlockerRules(false);
        await updateBadgeState(timer);

        sendResponse({ success: true, timer });
      } else if (message.action === 'SET_TIMER_MODE') {
        const { timer } = await chrome.storage.local.get('timer');
        timer.mode = message.mode;
        timer.state = 'idle';
        timer.targetEndTime = null;
        if (message.mode === 'work') timer.remaining = timer.workDuration || 25 * 60;
        else if (message.mode === 'shortBreak') timer.remaining = timer.shortBreakDuration || 5 * 60;
        else timer.remaining = timer.longBreakDuration || 15 * 60;

        await chrome.storage.local.set({ timer });
        await chrome.alarms.clear('sb_pomodoro_tick');
        await updateBlockerRules(false);
        await updateBadgeState(timer);

        sendResponse({ success: true, timer });
      } else if (message.action === 'SAVE_NOTE') {
        const savedNote = await saveQuickNote(message.note);
        sendResponse({ success: true, note: savedNote });
      } else if (message.action === 'TOGGLE_BLOCKER') {
        const { blocker } = await chrome.storage.local.get('blocker');
        blocker.enabled = message.enabled;
        await chrome.storage.local.set({ blocker });
        
        const { timer } = await chrome.storage.local.get('timer');
        if (timer?.state === 'running' && timer?.mode === 'work') {
          await updateBlockerRules(blocker.enabled);
        } else {
          await updateBlockerRules(false);
        }

        sendResponse({ success: true, blocker });
      } else if (message.action === 'OPEN_SIDE_PANEL') {
        if (sender.tab?.windowId) {
          await chrome.sidePanel.open({ windowId: sender.tab.windowId });
        } else {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab?.windowId) {
            await chrome.sidePanel.open({ windowId: activeTab.windowId });
          }
        }
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false, reason: 'Unknown action' });
      }
    } catch (err) {
      console.error('[Student Buddy SW Error]', err);
      sendResponse({ success: false, error: err.message });
    }
  })();
  return true; // Keep message channel open for async response
});
