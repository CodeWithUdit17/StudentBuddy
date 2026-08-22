// Popup JS - Student Buddy Extension

document.addEventListener('DOMContentLoaded', async () => {
  // DOM Elements
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const modeBtns = document.querySelectorAll('.mode-btn');
  
  const timerClock = document.getElementById('timerClock');
  const timerLabel = document.getElementById('timerLabel');
  const progressRing = document.getElementById('progressRing');
  const startPauseBtn = document.getElementById('startPauseBtn');
  const startPauseIcon = document.getElementById('startPauseIcon');
  const startPauseText = document.getElementById('startPauseText');
  const resetTimerBtn = document.getElementById('resetTimerBtn');
  const blockerToggle = document.getElementById('blockerToggle');
  const streakBadge = document.getElementById('streakBadge');
  const openSidePanelBtn = document.getElementById('openSidePanelBtn');

  const todayMinStat = document.getElementById('todayMinStat');
  const todayTaskStat = document.getElementById('todayTaskStat');

  const addTaskForm = document.getElementById('addTaskForm');
  const taskInput = document.getElementById('taskInput');
  const prioritySelect = document.getElementById('prioritySelect');
  const taskList = document.getElementById('taskList');
  const taskCount = document.getElementById('taskCount');
  const clearTasksBtn = document.getElementById('clearTasksBtn');

  const toggleBionicBtn = document.getElementById('toggleBionicBtn');
  const citePageBtn = document.getElementById('citePageBtn');
  const saveFcBtn = document.getElementById('saveFcBtn');
  const fcFront = document.getElementById('fcFront');
  const fcBack = document.getElementById('fcBack');

  const CIRCLE_CIRCUMFERENCE = 515;

  // Initialize UI State from Local Storage
  await loadState();

  // Polling / Storage Change Listener for Timer Sync
  setInterval(syncTimerUI, 500);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
      if (changes.timer || changes.stats) syncTimerUI();
      if (changes.tasks) renderTasks();
    }
  });

  // Tab Navigation
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Open Side Panel Trigger
  openSidePanelBtn.addEventListener('click', async () => {
    const window = await chrome.windows.getCurrent();
    if (window?.id) {
      await chrome.sidePanel.open({ windowId: window.id });
      window.close(); // Close popup after launching side panel
    }
  });

  // Mode Selection
  modeBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      await chrome.runtime.sendMessage({ action: 'SET_TIMER_MODE', mode });
      await syncTimerUI();
    });
  });

  // Start / Pause Timer Button
  startPauseBtn.addEventListener('click', async () => {
    const { timer } = await chrome.storage.local.get('timer');
    if (timer.state === 'running') {
      await chrome.runtime.sendMessage({ action: 'PAUSE_TIMER' });
    } else {
      await chrome.runtime.sendMessage({ action: 'START_TIMER' });
    }
    await syncTimerUI();
  });

  // Reset Timer Button
  resetTimerBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ action: 'RESET_TIMER' });
    await syncTimerUI();
  });

  // Distraction Blocker Toggle
  blockerToggle.addEventListener('change', async () => {
    await chrome.runtime.sendMessage({
      action: 'TOGGLE_BLOCKER',
      enabled: blockerToggle.checked
    });
  });

  // Load Initial State
  async function loadState() {
    const { timer, blocker, stats, tasks = [] } = await chrome.storage.local.get(['timer', 'blocker', 'stats', 'tasks']);

    if (blocker) blockerToggle.checked = blocker.enabled;
    if (stats) {
      streakBadge.textContent = `🔥 ${stats.streakDays || 1} Day${(stats.streakDays || 1) > 1 ? 's' : ''}`;
      todayMinStat.textContent = `${stats.todayMinutes || 0}m`;
      todayTaskStat.textContent = `${stats.completedTasks || 0}`;
    }

    renderTasks(tasks);
    await syncTimerUI();
  }

  // Synchronize Timer UI
  async function syncTimerUI() {
    const { timer, stats } = await chrome.storage.local.get(['timer', 'stats']);
    if (!timer) return;

    if (stats) {
      todayMinStat.textContent = `${stats.todayMinutes || 0}m`;
      todayTaskStat.textContent = `${stats.completedTasks || 0}`;
    }

    let remaining = timer.remaining;
    if (timer.state === 'running' && timer.targetEndTime) {
      remaining = Math.max(0, Math.round((timer.targetEndTime - Date.now()) / 1000));
    }

    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    timerClock.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    // Total duration for mode
    let totalDuration = timer.workDuration || 25 * 60;
    if (timer.mode === 'shortBreak') totalDuration = timer.shortBreakDuration || 5 * 60;
    if (timer.mode === 'longBreak') totalDuration = timer.longBreakDuration || 15 * 60;

    // Mode Label
    if (timer.mode === 'work') timerLabel.textContent = 'Focus Session';
    else if (timer.mode === 'shortBreak') timerLabel.textContent = 'Short Break';
    else timerLabel.textContent = 'Long Break';

    // Update Mode Buttons Active State
    modeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === timer.mode);
    });

    // Progress Ring offset
    const progress = remaining / totalDuration;
    const offset = CIRCLE_CIRCUMFERENCE * (1 - progress);
    progressRing.style.strokeDashoffset = offset;
    progressRing.style.stroke = timer.mode === 'work' ? '#6366f1' : '#10b981';

    // Start/Pause Button State
    if (timer.state === 'running') {
      startPauseIcon.textContent = '⏸';
      startPauseText.textContent = 'Pause';
      startPauseBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
    } else {
      startPauseIcon.textContent = '▶';
      startPauseText.textContent = timer.remaining < totalDuration ? 'Resume' : 'Start Focus';
      startPauseBtn.style.background = 'linear-gradient(135deg, #6366f1, #4f46e5)';
    }
  }

  // Tasks Management
  addTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = taskInput.value.trim();
    if (!title) return;

    const { tasks = [] } = await chrome.storage.local.get('tasks');
    const newTask = {
      id: 'task_' + Date.now(),
      title,
      priority: prioritySelect.value,
      done: false,
      createdAt: new Date().toISOString()
    };
    tasks.unshift(newTask);
    await chrome.storage.local.set({ tasks });
    taskInput.value = '';
    renderTasks(tasks);
  });

  clearTasksBtn.addEventListener('click', async () => {
    const { tasks = [] } = await chrome.storage.local.get('tasks');
    const activeTasks = tasks.filter(t => !t.done);
    await chrome.storage.local.set({ tasks: activeTasks });
    renderTasks(activeTasks);
  });

  async function renderTasks(passedTasks) {
    const tasks = passedTasks || (await chrome.storage.local.get('tasks')).tasks || [];
    taskList.innerHTML = '';
    taskCount.textContent = tasks.length;

    if (tasks.length === 0) {
      taskList.innerHTML = `<div style="text-align:center; padding:15px; color:#94a3b8; font-size:11px;">No tasks yet. Add homework or study goals above!</div>`;
      return;
    }

    tasks.forEach(task => {
      const item = document.createElement('div');
      item.className = `task-item ${task.done ? 'done' : ''}`;
      
      const left = document.createElement('div');
      left.className = 'task-left';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = task.done;
      checkbox.addEventListener('change', async () => {
        task.done = checkbox.checked;
        const { tasks: currentTasks, stats } = await chrome.storage.local.get(['tasks', 'stats']);
        const idx = currentTasks.findIndex(t => t.id === task.id);
        if (idx >= 0) currentTasks[idx].done = task.done;
        
        if (task.done && stats) {
          stats.completedTasks = (stats.completedTasks || 0) + 1;
          await chrome.storage.local.set({ stats });
        }
        
        await chrome.storage.local.set({ tasks: currentTasks });
        renderTasks(currentTasks);
      });

      const titleSpan = document.createElement('span');
      titleSpan.textContent = task.title;

      left.appendChild(checkbox);
      left.appendChild(titleSpan);

      const delBtn = document.createElement('button');
      delBtn.className = 'task-del-btn';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', async () => {
        const { tasks: currentTasks } = await chrome.storage.local.get('tasks');
        const updated = currentTasks.filter(t => t.id !== task.id);
        await chrome.storage.local.set({ tasks: updated });
        renderTasks(updated);
      });

      item.appendChild(left);
      item.appendChild(delBtn);
      taskList.appendChild(item);
    });
  }

  // Tools Interactions
  toggleBionicBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_BIONIC_READING' });
    }
  });

  citePageBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      const year = new Date().getFullYear();
      const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      let siteName = 'Website';
      try { siteName = new URL(tab.url).hostname.replace('www.', ''); } catch (e) {}
      
      const citation = `"${tab.title}." ${siteName}, ${year}, ${tab.url}. Accessed ${dateStr}.`;
      await chrome.runtime.sendMessage({
        action: 'SAVE_NOTE',
        note: {
          text: `APA Citation:\n${citation}`,
          sourceTitle: tab.title,
          sourceUrl: tab.url,
          tags: ['citation']
        }
      });
      alert('APA Citation saved to Student Buddy Notes!');
    }
  });

  saveFcBtn.addEventListener('click', async () => {
    const front = fcFront.value.trim();
    const back = fcBack.value.trim();
    if (!front || !back) {
      alert('Please fill out both Front and Back of the flashcard.');
      return;
    }

    const { flashcards = [] } = await chrome.storage.local.get('flashcards');
    flashcards.push({
      id: 'fc_' + Date.now(),
      front,
      back,
      createdAt: new Date().toISOString()
    });
    await chrome.storage.local.set({ flashcards });
    fcFront.value = '';
    fcBack.value = '';
    alert('Flashcard saved! View & quiz in Side Panel.');
  });

  // Web Audio API Ambient Sound Synthesizer
  let audioCtx = null;
  let currentSoundNode = null;
  let masterGain = null;
  let activeSound = null;

  const ambientCards = document.querySelectorAll('.ambient-card');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeVal = document.getElementById('volumeVal');

  volumeSlider.addEventListener('input', () => {
    volumeVal.textContent = `${volumeSlider.value}%`;
    if (masterGain) {
      masterGain.gain.setValueAtTime(volumeSlider.value / 100, audioCtx.currentTime);
    }
  });

  ambientCards.forEach(card => {
    const btn = card.querySelector('.ambient-play-btn');
    btn.addEventListener('click', () => {
      const sound = card.dataset.sound;
      if (activeSound === sound) {
        stopAudio();
        ambientCards.forEach(c => c.classList.remove('active'));
        btn.textContent = 'Play';
        activeSound = null;
      } else {
        stopAudio();
        ambientCards.forEach(c => {
          c.classList.remove('active');
          c.querySelector('.ambient-play-btn').textContent = 'Play';
        });
        card.classList.add('active');
        btn.textContent = 'Stop';
        playSynthesizedSound(sound);
        activeSound = sound;
      }
    });
  });

  function initAudioContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(volumeSlider.value / 100, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function stopAudio() {
    if (currentSoundNode) {
      try {
        if (currentSoundNode.stop) currentSoundNode.stop();
        currentSoundNode.disconnect();
      } catch (e) {}
      currentSoundNode = null;
    }
  }

  function playSynthesizedSound(type) {
    initAudioContext();

    const bufferSize = 2 * audioCtx.sampleRate;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);

    if (type === 'rain') {
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * 0.2;
      }
      const whiteNoise = audioCtx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1000, audioCtx.currentTime);

      whiteNoise.connect(filter);
      filter.connect(masterGain);
      whiteNoise.start();
      currentSoundNode = whiteNoise;
    } else if (type === 'waves') {
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * 0.15;
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, audioCtx.currentTime);

      const lfo = audioCtx.createOscillator();
      lfo.frequency.setValueAtTime(0.15, audioCtx.currentTime); // Wave swell frequency
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.setValueAtTime(300, audioCtx.currentTime);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      noise.connect(filter);
      filter.connect(masterGain);
      lfo.start();
      noise.start();
      currentSoundNode = noise;
    } else if (type === 'lofi') {
      // Vinyl crackle simulation
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() < 0.002 ? (Math.random() * 2 - 1) * 0.8 : (Math.random() * 2 - 1) * 0.02;
      }
      const vinyl = audioCtx.createBufferSource();
      vinyl.buffer = noiseBuffer;
      vinyl.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1500, audioCtx.currentTime);

      vinyl.connect(filter);
      filter.connect(masterGain);
      vinyl.start();
      currentSoundNode = vinyl;
    } else if (type === 'noise') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
        b6 = white * 0.115926;
      }
      const pink = audioCtx.createBufferSource();
      pink.buffer = noiseBuffer;
      pink.loop = true;
      pink.connect(masterGain);
      pink.start();
      currentSoundNode = pink;
    }
  }

});
