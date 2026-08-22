// Side Panel JS - Student Buddy Extension

document.addEventListener('DOMContentLoaded', async () => {
  // DOM Elements
  const navBtns = document.querySelectorAll('.sp-nav-btn');
  const panes = document.querySelectorAll('.sp-pane');
  const spStreak = document.getElementById('spStreak');

  // Notes
  const notesContainer = document.getElementById('notesContainer');
  const notesSearchInput = document.getElementById('notesSearchInput');
  const addNoteForm = document.getElementById('addNoteForm');
  const noteTitleInput = document.getElementById('noteTitleInput');
  const noteContentInput = document.getElementById('noteContentInput');
  const noteTagsInput = document.getElementById('noteTagsInput');
  const exportNotesBtn = document.getElementById('exportNotesBtn');

  // Flashcards
  const flashcardsList = document.getElementById('flashcardsList');
  const fcTotalCount = document.getElementById('fcTotalCount');
  const startDeckQuizBtn = document.getElementById('startDeckQuizBtn');
  const quizArea = document.getElementById('quizArea');
  const quizCard = document.getElementById('quizCard');
  const quizFront = document.getElementById('quizFront');
  const quizBack = document.getElementById('quizBack');
  const flipCardBtn = document.getElementById('flipCardBtn');
  const quizEvalBtns = document.getElementById('quizEvalBtns');
  const quizProgress = document.getElementById('quizProgress');

  // Tasks / Kanban
  const spAddTaskForm = document.getElementById('spAddTaskForm');
  const spTaskTitle = document.getElementById('spTaskTitle');
  const spTaskDueDate = document.getElementById('spTaskDueDate');
  const spTaskPriority = document.getElementById('spTaskPriority');
  const colTodo = document.getElementById('colTodo');
  const colInProg = document.getElementById('colInProg');
  const colDone = document.getElementById('colDone');
  const todoCount = document.getElementById('todoCount');
  const inProgCount = document.getElementById('inProgCount');
  const doneCount = document.getElementById('doneCount');

  // Blocker
  const spBlockerToggle = document.getElementById('spBlockerToggle');
  const addSiteForm = document.getElementById('addSiteForm');
  const siteInput = document.getElementById('siteInput');
  const blockedSitesList = document.getElementById('blockedSitesList');

  // Analytics
  const metricTotalMinutes = document.getElementById('metricTotalMinutes');
  const metricStreak = document.getElementById('metricStreak');
  const metricTasksDone = document.getElementById('metricTasksDone');
  const analyticsBarChart = document.getElementById('analyticsBarChart');

  // State
  let currentQuizIndex = 0;
  let quizCardsList = [];

  // Initial Load
  await refreshAllPanes();

  // Storage Listener for live updates
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area === 'local') {
      await refreshAllPanes();
    }
  });

  // Nav Pane Switching
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      navBtns.forEach(b => b.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.pane).classList.add('active');
    });
  });

  async function refreshAllPanes() {
    const data = await chrome.storage.local.get(['notes', 'flashcards', 'tasks', 'blocker', 'stats']);
    
    if (data.stats) {
      spStreak.textContent = `🔥 ${data.stats.streakDays || 1} Day Streak`;
    }

    renderNotes(data.notes || []);
    renderFlashcards(data.flashcards || []);
    renderKanban(data.tasks || []);
    renderBlocker(data.blocker || { enabled: false, sites: [] });
    renderAnalytics(data.stats || {});
  }

  /* ------------------- 1. NOTES HUB ------------------- */
  addNoteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = noteTitleInput.value.trim();
    const content = noteContentInput.value.trim();
    const tagsStr = noteTagsInput.value.trim();
    if (!title || !content) return;

    const tags = tagsStr ? tagsStr.split(',').map(t => t.trim().toLowerCase()) : ['general'];
    const { notes = [] } = await chrome.storage.local.get('notes');
    
    notes.unshift({
      id: 'note_' + Date.now(),
      title,
      content,
      tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    await chrome.storage.local.set({ notes });
    noteTitleInput.value = '';
    noteContentInput.value = '';
    noteTagsInput.value = '';
  });

  notesSearchInput.addEventListener('input', async () => {
    const { notes = [] } = await chrome.storage.local.get('notes');
    renderNotes(notes, notesSearchInput.value.trim().toLowerCase());
  });

  exportNotesBtn.addEventListener('click', async () => {
    const { notes = [] } = await chrome.storage.local.get('notes');
    if (notes.length === 0) {
      alert('No notes to export.');
      return;
    }

    let markdown = `# Student Buddy - Study Notes Export\n\nExported on: ${new Date().toLocaleString()}\n\n---\n\n`;
    notes.forEach(note => {
      markdown += `## ${note.title}\n`;
      markdown += `*Date:* ${new Date(note.createdAt).toLocaleDateString()} | *Tags:* ${note.tags.join(', ')}\n`;
      if (note.url) markdown += `*Source:* [${note.url}](${note.url})\n`;
      markdown += `\n${note.content}\n\n---\n\n`;
    });

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student_buddy_notes_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  });

  function renderNotes(notes, query = '') {
    notesContainer.innerHTML = '';

    const filtered = notes.filter(n => {
      if (!query) return true;
      return n.title.toLowerCase().includes(query) ||
             n.content.toLowerCase().includes(query) ||
             n.tags.some(t => t.includes(query));
    });

    if (filtered.length === 0) {
      notesContainer.innerHTML = `<div style="text-align:center; padding:20px; color:#94a3b8; font-size:12px;">No notes found. Create a note above or highlight text on any web page!</div>`;
      return;
    }

    filtered.forEach(note => {
      const card = document.createElement('div');
      card.className = 'note-card';

      const titleEl = document.createElement('div');
      titleEl.className = 'note-title';
      titleEl.textContent = note.title;

      const contentEl = document.createElement('div');
      contentEl.className = 'note-content';
      contentEl.textContent = note.content;

      const meta = document.createElement('div');
      meta.className = 'note-meta';

      const tagsContainer = document.createElement('div');
      tagsContainer.className = 'note-tags';
      (note.tags || []).forEach(t => {
        const tag = document.createElement('span');
        tag.className = 'tag-badge';
        tag.textContent = `#${t}`;
        tagsContainer.appendChild(tag);
      });

      const actions = document.createElement('div');
      actions.className = 'note-actions';

      const delBtn = document.createElement('button');
      delBtn.className = 'note-btn';
      delBtn.innerHTML = '🗑️';
      delBtn.title = 'Delete Note';
      delBtn.addEventListener('click', async () => {
        const { notes: currentNotes } = await chrome.storage.local.get('notes');
        const updated = currentNotes.filter(n => n.id !== note.id);
        await chrome.storage.local.set({ notes: updated });
      });

      actions.appendChild(delBtn);
      meta.appendChild(tagsContainer);
      meta.appendChild(actions);

      card.appendChild(titleEl);
      card.appendChild(contentEl);
      card.appendChild(meta);
      notesContainer.appendChild(card);
    });
  }

  /* ------------------- 2. FLASHCARD STUDIO ------------------- */
  function renderFlashcards(cards) {
    flashcardsList.innerHTML = '';
    fcTotalCount.textContent = cards.length;

    if (cards.length === 0) {
      flashcardsList.innerHTML = `<div style="text-align:center; padding:20px; color:#94a3b8; font-size:12px;">No flashcards yet. Add flashcards from the Popup Tools tab!</div>`;
      return;
    }

    cards.forEach(card => {
      const item = document.createElement('div');
      item.className = 'flashcard-item';

      const text = document.createElement('div');
      text.innerHTML = `<strong>Q:</strong> ${card.front}<br><small style="color:#94a3b8"><strong>A:</strong> ${card.back}</small>`;

      const delBtn = document.createElement('button');
      delBtn.className = 'note-btn';
      delBtn.innerHTML = '🗑️';
      delBtn.addEventListener('click', async () => {
        const { flashcards: currentCards } = await chrome.storage.local.get('flashcards');
        const updated = currentCards.filter(c => c.id !== card.id);
        await chrome.storage.local.set({ flashcards: updated });
      });

      item.appendChild(text);
      item.appendChild(delBtn);
      flashcardsList.appendChild(item);
    });
  }

  startDeckQuizBtn.addEventListener('click', async () => {
    const { flashcards = [] } = await chrome.storage.local.get('flashcards');
    if (flashcards.length === 0) {
      alert('Add some flashcards before starting a quiz!');
      return;
    }
    quizCardsList = flashcards;
    currentQuizIndex = 0;
    quizArea.classList.remove('hidden');
    showQuizCard();
  });

  flipCardBtn.addEventListener('click', () => {
    quizCard.classList.toggle('flipped');
    if (quizCard.classList.contains('flipped')) {
      quizEvalBtns.classList.remove('hidden');
      flipCardBtn.classList.add('hidden');
    }
  });

  document.querySelectorAll('.btn-eval').forEach(btn => {
    btn.addEventListener('click', () => {
      currentQuizIndex++;
      if (currentQuizIndex >= quizCardsList.length) {
        alert('🎉 Deck Completed! Great active recall session.');
        quizArea.classList.add('hidden');
      } else {
        showQuizCard();
      }
    });
  });

  function showQuizCard() {
    quizCard.classList.remove('flipped');
    quizEvalBtns.classList.add('hidden');
    flipCardBtn.classList.remove('hidden');

    const card = quizCardsList[currentQuizIndex];
    quizFront.textContent = card.front;
    quizBack.textContent = card.back;
    quizProgress.textContent = `Card ${currentQuizIndex + 1} of ${quizCardsList.length}`;
  }

  /* ------------------- 3. PLANNER & KANBAN ------------------- */
  spAddTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = spTaskTitle.value.trim();
    if (!title) return;

    const { tasks = [] } = await chrome.storage.local.get('tasks');
    tasks.unshift({
      id: 'task_' + Date.now(),
      title,
      dueDate: spTaskDueDate.value || null,
      priority: spTaskPriority.value,
      status: 'todo', // 'todo' | 'inProg' | 'done'
      createdAt: new Date().toISOString()
    });

    await chrome.storage.local.set({ tasks });
    spTaskTitle.value = '';
    spTaskDueDate.value = '';
  });

  function renderKanban(tasks) {
    colTodo.innerHTML = '';
    colInProg.innerHTML = '';
    colDone.innerHTML = '';

    const todos = tasks.filter(t => t.status === 'todo' || (!t.status && !t.done));
    const inProgs = tasks.filter(t => t.status === 'inProg');
    const dones = tasks.filter(t => t.status === 'done' || (!t.status && t.done));

    todoCount.textContent = todos.length;
    inProgCount.textContent = inProgs.length;
    doneCount.textContent = dones.length;

    renderKanbanColumn(colTodo, todos, 'todo');
    renderKanbanColumn(colInProg, inProgs, 'inProg');
    renderKanbanColumn(colDone, dones, 'done');
  }

  function renderKanbanColumn(container, list, colStatus) {
    if (list.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:10px; color:#94a3b8; font-size:11px;">Empty</div>`;
      return;
    }

    list.forEach(task => {
      const card = document.createElement('div');
      card.className = 'kanban-card';

      const title = document.createElement('div');
      title.className = 'kanban-card-title';
      title.textContent = task.title;

      const meta = document.createElement('div');
      meta.className = 'kanban-card-meta';
      meta.innerHTML = `<span>${task.priority === 'high' ? '🔴 High' : '🟢 Normal'}</span> <span>${task.dueDate ? '📅 ' + task.dueDate : ''}</span>`;

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '4px';
      actions.style.marginTop = '4px';

      if (colStatus === 'todo') {
        const moveBtn = document.createElement('button');
        moveBtn.className = 'btn btn-secondary btn-sm';
        moveBtn.textContent = '🚀 Start';
        moveBtn.onclick = () => updateTaskStatus(task.id, 'inProg');
        actions.appendChild(moveBtn);
      } else if (colStatus === 'inProg') {
        const doneBtn = document.createElement('button');
        doneBtn.className = 'btn btn-primary btn-sm';
        doneBtn.textContent = '✅ Finish';
        doneBtn.onclick = () => updateTaskStatus(task.id, 'done');
        actions.appendChild(doneBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.className = 'note-btn';
      delBtn.innerHTML = '🗑️';
      delBtn.onclick = () => deleteTask(task.id);
      actions.appendChild(delBtn);

      card.appendChild(title);
      card.appendChild(meta);
      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  async function updateTaskStatus(taskId, status) {
    const { tasks = [], stats } = await chrome.storage.local.get(['tasks', 'stats']);
    const idx = tasks.findIndex(t => t.id === taskId);
    if (idx >= 0) {
      tasks[idx].status = status;
      if (status === 'done') {
        tasks[idx].done = true;
        if (stats) stats.completedTasks = (stats.completedTasks || 0) + 1;
      }
      await chrome.storage.local.set({ tasks, stats });
    }
  }

  async function deleteTask(taskId) {
    const { tasks = [] } = await chrome.storage.local.get('tasks');
    const updated = tasks.filter(t => t.id !== taskId);
    await chrome.storage.local.set({ tasks: updated });
  }

  /* ------------------- 4. BLOCKER MANAGER ------------------- */
  function renderBlocker(blocker) {
    spBlockerToggle.checked = blocker.enabled;
    blockedSitesList.innerHTML = '';

    (blocker.sites || []).forEach(site => {
      const chip = document.createElement('div');
      chip.className = 'blocked-site-chip';
      chip.innerHTML = `<span>${site}</span>`;

      const delBtn = document.createElement('button');
      delBtn.className = 'chip-del-btn';
      delBtn.textContent = '✕';
      delBtn.onclick = async () => {
        const { blocker: currentBlocker } = await chrome.storage.local.get('blocker');
        currentBlocker.sites = currentBlocker.sites.filter(s => s !== site);
        await chrome.storage.local.set({ blocker: currentBlocker });
      };

      chip.appendChild(delBtn);
      blockedSitesList.appendChild(chip);
    });
  }

  spBlockerToggle.addEventListener('change', async () => {
    await chrome.runtime.sendMessage({
      action: 'TOGGLE_BLOCKER',
      enabled: spBlockerToggle.checked
    });
  });

  addSiteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const site = siteInput.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!site) return;

    const { blocker } = await chrome.storage.local.get('blocker');
    if (!blocker.sites.includes(site)) {
      blocker.sites.push(site);
      await chrome.storage.local.set({ blocker });
    }
    siteInput.value = '';
  });

  /* ------------------- 5. ANALYTICS ------------------- */
  function renderAnalytics(stats) {
    metricTotalMinutes.textContent = `${stats.todayMinutes || 0}m`;
    metricStreak.textContent = `${stats.streakDays || 1} Day${(stats.streakDays || 1) > 1 ? 's' : ''}`;
    metricTasksDone.textContent = `${stats.completedTasks || 0}`;

    // Render Bar Chart (Last 7 Days)
    analyticsBarChart.innerHTML = '';
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const maxVal = Math.max(60, ...(stats.history || []).map(h => h.minutes));

    days.forEach((day, idx) => {
      const histItem = (stats.history || [])[idx] || { minutes: Math.floor(Math.random() * 20) };
      const minutes = histItem.minutes || 0;
      const heightPercent = Math.min(100, Math.max(6, (minutes / maxVal) * 100));

      const col = document.createElement('div');
      col.className = 'bar-col';

      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.height = `${heightPercent}%`;
      fill.title = `${day}: ${minutes} focus mins`;

      const lbl = document.createElement('div');
      lbl.className = 'bar-lbl';
      lbl.textContent = day;

      col.appendChild(fill);
      col.appendChild(lbl);
      analyticsBarChart.appendChild(col);
    });
  }

});
