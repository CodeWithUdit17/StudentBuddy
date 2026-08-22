// Content Script - Student Buddy Extension

(function () {
  let toolbarEl = null;
  let bionicEnabled = false;

  // Listen for Mouse Up (Selection End)
  document.addEventListener('mouseup', handleMouseUp);
  document.addEventListener('mousedown', handleMouseDown);

  function handleMouseDown(e) {
    if (toolbarEl && !toolbarEl.contains(e.target)) {
      removeToolbar();
    }
  }

  function handleMouseUp(e) {
    // Delay slightly to let browser complete selection logic
    setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        removeToolbar();
        return;
      }

      const text = selection.toString().trim();
      if (text.length < 3) {
        removeToolbar();
        return;
      }

      // Show floating selection toolbar
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      createToolbar(rect.left + window.scrollX + rect.width / 2, rect.top + window.scrollY - 10, text);
    }, 10);
  }

  function createToolbar(x, y, text) {
    removeToolbar();

    toolbarEl = document.createElement('div');
    toolbarEl.className = 'sb-floating-toolbar';
    toolbarEl.style.left = `${Math.max(10, x - 120)}px`;
    toolbarEl.style.top = `${Math.max(10, y - 45)}px`;

    const saveBtn = document.createElement('button');
    saveBtn.className = 'sb-toolbar-btn';
    saveBtn.innerHTML = '📌 Save Note';
    saveBtn.onclick = (e) => {
      e.stopPropagation();
      saveNoteToBuddy(text);
      removeToolbar();
    };

    const citeBtn = document.createElement('button');
    citeBtn.className = 'sb-toolbar-btn';
    citeBtn.innerHTML = '📑 Cite';
    citeBtn.onclick = (e) => {
      e.stopPropagation();
      saveCitationToBuddy(text);
      removeToolbar();
    };

    const sidePanelBtn = document.createElement('button');
    sidePanelBtn.className = 'sb-toolbar-btn';
    sidePanelBtn.innerHTML = '🚀 Side Panel';
    sidePanelBtn.onclick = (e) => {
      e.stopPropagation();
      chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' });
      removeToolbar();
    };

    toolbarEl.appendChild(saveBtn);
    toolbarEl.appendChild(citeBtn);
    toolbarEl.appendChild(document.createElement('div')).className = 'sb-toolbar-divider';
    toolbarEl.appendChild(sidePanelBtn);

    document.body.appendChild(toolbarEl);
  }

  function removeToolbar() {
    if (toolbarEl) {
      toolbarEl.remove();
      toolbarEl = null;
    }
  }

  // Save Note via Background Service Worker
  async function saveNoteToBuddy(text) {
    const response = await chrome.runtime.sendMessage({
      action: 'SAVE_NOTE',
      note: {
        text: text,
        sourceTitle: document.title || 'Web Selection',
        sourceUrl: window.location.href,
        tags: ['highlight']
      }
    });

    if (response?.success) {
      showToast('📌 Highlight saved to Student Buddy Notes!');
    }
  }

  // Generate Citation for Page
  async function saveCitationToBuddy(selectedText) {
    const metaAuthor = document.querySelector('meta[name="author"]')?.content ||
                       document.querySelector('meta[property="og:article:author"]')?.content || 'Unknown Author';
    const siteName = document.querySelector('meta[property="og:site_name"]')?.content || window.location.hostname.replace('www.', '');
    const publishDate = document.querySelector('meta[name="article:published_time"]')?.content ||
                        document.querySelector('meta[name="date"]')?.content || 'n.d.';
    const year = publishDate !== 'n.d.' ? new Date(publishDate).getFullYear() : new Date().getFullYear();
    const accessedDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    const citationAPA = `${metaAuthor}. (${year}). ${document.title}. ${siteName}. ${window.location.href}. (Accessed ${accessedDate})`;
    const noteText = selectedText ? `Quote:\n"${selectedText}"\n\nAPA Citation:\n${citationAPA}` : `APA Citation:\n${citationAPA}`;

    const response = await chrome.runtime.sendMessage({
      action: 'SAVE_NOTE',
      note: {
        text: noteText,
        sourceTitle: document.title || 'Page Citation',
        sourceUrl: window.location.href,
        tags: ['citation']
      }
    });

    if (response?.success) {
      showToast('📑 Citation saved to Student Buddy!');
    }
  }

  // Show Toast Notification Overlay
  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'sb-toast-overlay';
    toast.innerHTML = `<span>🎓</span> <span>${message}</span>`;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // Listen for Messages from Extension Popup or Side Panel
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'TOGGLE_BIONIC_READING') {
      bionicEnabled = !bionicEnabled;
      toggleBionicReading(bionicEnabled);
      sendResponse({ success: true, enabled: bionicEnabled });
    } else if (message.action === 'SCRAPE_PAGE_INFO') {
      sendResponse({
        success: true,
        title: document.title,
        url: window.location.href,
        selection: window.getSelection()?.toString() || ''
      });
    }
    return true;
  });

  // Bionic Reading Converter
  function toggleBionicReading(enable) {
    if (!enable) {
      document.querySelectorAll('.sb-bionic-word').forEach(node => {
        node.replaceWith(document.createTextNode(node.textContent));
      });
      return;
    }

    const paragraphs = document.querySelectorAll('p, article, section');
    paragraphs.forEach(p => {
      if (p.closest('.sb-floating-toolbar') || p.closest('.sb-toast-overlay')) return;
      
      const textNodes = [];
      const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null, false);
      let node;
      while (node = walk.nextNode()) {
        if (node.parentElement.tagName !== 'SCRIPT' && node.parentElement.tagName !== 'STYLE') {
          textNodes.push(node);
        }
      }

      textNodes.forEach(textNode => {
        const text = textNode.nodeValue;
        if (!text.trim()) return;

        const words = text.split(/(\s+)/);
        const fragment = document.createDocumentFragment();

        words.forEach(word => {
          if (/\s+/.test(word) || word.length === 0) {
            fragment.appendChild(document.createTextNode(word));
          } else {
            const mid = Math.ceil(word.length / 2);
            const bionicSpan = document.createElement('span');
            bionicSpan.className = 'sb-bionic-word';
            bionicSpan.innerHTML = `<b>${word.slice(0, mid)}</b>${word.slice(mid)}`;
            fragment.appendChild(bionicSpan);
          }
        });

        textNode.replaceWith(fragment);
      });
    });
  }

})();
