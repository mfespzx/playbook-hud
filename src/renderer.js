const CATEGORIES = ['タスク', '報告系', '日報', 'その他'];

const state = {
  data: { version: 1, entries: [] },
  selectedEntryId: null,
  editingEntryId: null,
};

let scrollFrameId = null;
let scrollVelocity = 0;
let listHovering = false;

const els = {};

window.addEventListener('DOMContentLoaded', async () => {
  cacheElements();
  setupCategorySelect();
  setupButtons();
  setupAutoScroll();

  await reloadFromDisk();
});
function isFormOpen() {
  return !els.formShell.classList.contains('is-hidden');
}

function syncWindowMode() {
  const mode = state.selectedEntryId || isFormOpen() ? 'expanded' : 'compact';
  window.playbookAPI.setWindowMode(mode);
}

function cacheElements() {
  els.newEntryButton = document.getElementById('new-entry-button');
  els.entryList = document.getElementById('entry-list');
  els.detailView = document.getElementById('detail-view');
  els.detailPanel = document.getElementById('detail-panel');
  els.formShell = document.getElementById('form-shell');
  els.formBackdrop = document.getElementById('form-backdrop');
  els.closeForm = document.getElementById('close-form');
  els.drawerKicker = document.getElementById('drawer-kicker');
  els.drawerTitle = document.getElementById('drawer-title');
  els.category = document.getElementById('category');
  els.title = document.getElementById('title');
  els.blocks = document.getElementById('blocks');
  els.addTextBlock = document.getElementById('add-text-block');
  els.addCommandBlock = document.getElementById('add-command-block');
  els.saveEntry = document.getElementById('save-entry');
  els.cancelEdit = document.getElementById('cancel-edit');
  els.errorMessage = document.getElementById('error-message');
  els.closeWindow = document.getElementById('close-window');
  els.minimizeWindow = document.getElementById('minimize-window');
}

function setupCategorySelect() {
  els.category.innerHTML = '';

  for (const category of CATEGORIES) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    els.category.appendChild(option);
  }
}

function setupButtons() {
  els.newEntryButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    enterCreateMode();
  });

  els.closeForm.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeForm();
  });

  els.formBackdrop.addEventListener('click', () => {
    closeForm();
  });

  els.addTextBlock.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    addBlockEditor('text');
  });

  els.addCommandBlock.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    addBlockEditor('command');
  });

  els.saveEntry.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    clearError();

    try {
      const entry = buildEntryFromForm();

      if (state.editingEntryId) {
        const index = state.data.entries.findIndex((item) => item.id === state.editingEntryId);
        if (index === -1) {
          throw new Error('更新対象が見つかりません。');
        }
        state.data.entries[index] = entry;
        state.selectedEntryId = entry.id;
      } else {
        state.data.entries.push(entry);
        state.selectedEntryId = entry.id;
      }

      state.data = await window.playbookAPI.saveData(state.data);
      state.data = await window.playbookAPI.loadData();
      exitEditMode();
      closeForm();
      render();
    } catch (error) {
      showError(error.message || '保存に失敗しました。');
    }
  });

  els.cancelEdit.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    exitEditMode();
    closeForm();
  });

  els.closeWindow.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    window.playbookAPI.closeWindow();
  });

  els.minimizeWindow.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    window.playbookAPI.minimizeWindow();
  });
}

function setupAutoScroll() {
  const zone = els.entryList;

  zone.addEventListener('mouseenter', () => {
    listHovering = true;
  });

  zone.addEventListener('mouseleave', () => {
    listHovering = false;
    scrollVelocity = 0;
  });

  zone.addEventListener('mousemove', (event) => {
    const rect = zone.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const ratio = y / rect.height;
    const deadZoneTop = 0.32;
    const deadZoneBottom = 0.68;
    const maxSpeed = 11;

    if (ratio >= deadZoneTop && ratio <= deadZoneBottom) {
      scrollVelocity = 0;
      return;
    }

    if (ratio < deadZoneTop) {
      const strength = (deadZoneTop - ratio) / deadZoneTop;
      scrollVelocity = -maxSpeed * easeInQuad(strength);
      return;
    }

    const strength = (ratio - deadZoneBottom) / (1 - deadZoneBottom);
    scrollVelocity = maxSpeed * easeInQuad(strength);
  });

  const tick = () => {
    if (listHovering && Math.abs(scrollVelocity) > 0.05) {
      zone.scrollTop += scrollVelocity;
    }
    scrollFrameId = window.requestAnimationFrame(tick);
  };

  scrollFrameId = window.requestAnimationFrame(tick);

  window.addEventListener('beforeunload', () => {
    if (scrollFrameId) {
      window.cancelAnimationFrame(scrollFrameId);
    }
  });
}

function easeInQuad(value) {
  return value * value;
}

function addBlockEditor(type, value = '') {
  const wrapper = document.createElement('div');
  wrapper.className = 'block-editor';
  wrapper.dataset.type = type;

  const header = document.createElement('div');
  header.className = 'block-editor-header';

  const label = document.createElement('div');
  label.className = 'block-editor-label';
  label.textContent = type === 'command' ? 'コマンド' : 'テキスト';

  const removeButton = document.createElement('button');
  removeButton.type = 'button';
  removeButton.className = 'soft-button';
  removeButton.textContent = '削除';
  removeButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    wrapper.remove();
  });

  header.append(label, removeButton);

  const textarea = document.createElement('textarea');
  textarea.className = type === 'command' ? 'command-textarea' : 'text-textarea';
  textarea.value = value;
  textarea.placeholder = type === 'command' ? 'コマンドを複数行で貼り付け' : '手順や補足を書く';

  wrapper.append(header, textarea);
  els.blocks.appendChild(wrapper);
}

function enterCreateMode() {
  state.editingEntryId = null;
  els.drawerKicker.textContent = 'New';
  els.drawerTitle.textContent = '新規登録';
  els.saveEntry.textContent = '保存';
  els.cancelEdit.classList.add('is-hidden');
  resetForm();
  openForm();
}

function enterEditMode(entry) {
  state.editingEntryId = entry.id;
  els.drawerKicker.textContent = 'Edit';
  els.drawerTitle.textContent = '編集';
  els.saveEntry.textContent = '更新';
  els.cancelEdit.classList.remove('is-hidden');

  els.category.value = entry.category;
  els.title.value = entry.title;
  els.blocks.innerHTML = '';

  const blocks = [...entry.blocks].sort((a, b) => a.order - b.order);
  for (const block of blocks) {
    addBlockEditor(block.type, block.content);
  }

  openForm();
}

function exitEditMode() {
  state.editingEntryId = null;
  els.drawerKicker.textContent = 'New';
  els.drawerTitle.textContent = '新規登録';
  els.saveEntry.textContent = '保存';
  els.cancelEdit.classList.add('is-hidden');
  resetForm();
}

function openForm() {
  clearError();
  els.formShell.classList.remove('is-hidden');
  syncWindowMode();
}

function closeForm() {
  els.formShell.classList.add('is-hidden');
  clearError();
  syncWindowMode();
}

function buildEntryFromForm() {
  const category = els.category.value;
  const title = els.title.value.trim();

  if (!title) {
    throw new Error('タイトルを入れてください。');
  }

  const blockEditors = [...els.blocks.querySelectorAll('.block-editor')];
  const blocks = blockEditors
    .map((editor, index) => {
      const type = editor.dataset.type === 'command' ? 'command' : 'text';
      const textarea = editor.querySelector('textarea');
      const content = textarea.value.trim();

      if (!content) {
        return null;
      }

      return {
        id: createId(),
        type,
        content,
        order: index,
      };
    })
    .filter(Boolean);

  if (blocks.length === 0) {
    throw new Error('ブロックを1つ以上入れてください。');
  }

  const now = new Date().toISOString();
  const original = state.editingEntryId
    ? state.data.entries.find((entry) => entry.id === state.editingEntryId)
    : null;

  return {
    id: state.editingEntryId || createId(),
    category,
    title,
    createdAt: original?.createdAt || now,
    updatedAt: now,
    blocks,
  };
}

function resetForm() {
  els.category.value = CATEGORIES[0];
  els.title.value = '';
  els.blocks.innerHTML = '';
  addBlockEditor('text');
}

async function reloadFromDisk() {
  clearError();

  try {
    state.data = await window.playbookAPI.loadData();
    render();
  } catch (error) {
    showError(error.message || '読み込みに失敗しました。');
  }
}

function render() {
  renderList();
  renderDetail();
  syncWindowMode();
}

function renderList() {
  els.entryList.innerHTML = '';

  for (const category of CATEGORIES) {
    const entries = state.data.entries.filter((entry) => entry.category === category);

    if (entries.length === 0) {
      continue;
    }

    const section = document.createElement('section');
    section.className = 'rail-section';

    const label = document.createElement('div');
    label.className = 'rail-section-label';
    label.textContent = category;

    const group = document.createElement('div');
    group.className = 'rail-group';

    for (const entry of entries) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rail-item';
      button.textContent = entry.title;

      if (entry.id === state.selectedEntryId) {
        button.classList.add('is-active');
      }

      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        state.selectedEntryId = state.selectedEntryId === entry.id ? null : entry.id;
        render();
      });

      group.appendChild(button);
    }

    section.append(label, group);
    els.entryList.appendChild(section);
  }
}

function renderDetail() {
  els.detailPanel.innerHTML = '';

  const entry = state.data.entries.find((item) => item.id === state.selectedEntryId);

  if (!entry) {
    els.detailView.classList.add('is-empty');
    return;
  }

  els.detailView.classList.remove('is-empty');

  const category = document.createElement('div');
  category.className = 'detail-category';
  category.textContent = entry.category;

  const header = document.createElement('div');
  header.className = 'detail-header';

  const title = document.createElement('h1');
  title.className = 'detail-title';
  title.textContent = entry.title;

  const headerActions = document.createElement('div');
  headerActions.className = 'detail-actions';

  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'soft-button';
  editButton.textContent = '編集';
  editButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    enterEditMode(entry);
  });

  headerActions.appendChild(editButton);
  header.append(title, headerActions);

  els.detailPanel.append(category, header);

  const blocks = [...entry.blocks].sort((a, b) => a.order - b.order);
  for (const block of blocks) {
    if (block.type === 'command') {
      els.detailPanel.appendChild(renderCommandBlock(block));
    } else {
      els.detailPanel.appendChild(renderTextBlock(block));
    }
  }

  const copyAllButton = document.createElement('button');
  copyAllButton.type = 'button';
  copyAllButton.className = 'primary-button detail-copy-all';
  copyAllButton.textContent = 'タイトル内容を全部コピー';
  copyAllButton.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    await window.playbookAPI.copyText(buildFullCopyText(entry));
  });

  els.detailPanel.appendChild(copyAllButton);
}

const URL_PATTERN = /(https?:\/\/[^\s]+)/g;

function lineHasUrl(text) {
  return /(https?:\/\/[^\s]+)/.test(text);
}

function appendLinkedText(container, text) {
  const matches = [...text.matchAll(URL_PATTERN)];
  let lastIndex = 0;

  for (const match of matches) {
    const url = match[0];
    const index = match.index ?? 0;

    if (index > lastIndex) {
      container.appendChild(document.createTextNode(text.slice(lastIndex, index)));
    }

    const link = document.createElement('a');
    link.href = url;
    link.textContent = url;
    link.target = '_blank';
    link.rel = 'noreferrer noopener';
    link.className = 'inline-text-link';

    container.appendChild(link);
    lastIndex = index + url.length;
  }

  if (lastIndex < text.length) {
    container.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function renderTextBlock(block) {
  const wrapper = document.createElement('section');
  wrapper.className = 'detail-block';

  const lines = block.content
    .split('\n')
    .map((line) => line.trimEnd());

  for (const line of lines) {
    if (line.trim() === '') {
      const blank = document.createElement('pre');
      blank.className = 'detail-text-content';
      blank.textContent = '';
      wrapper.appendChild(blank);
      continue;
    }

    if (lineHasUrl(line)) {
      const row = document.createElement('div');
      row.className = 'command-row';

      const content = document.createElement('div');
      content.className = 'command-code';
      appendLinkedText(content, line);

      const copyButton = document.createElement('button');
      copyButton.type = 'button';
      copyButton.className = 'line-copy-button';
      copyButton.textContent = 'コピー';
      copyButton.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        await window.playbookAPI.copyText(line);
      });

      row.append(content, copyButton);
      wrapper.appendChild(row);
      continue;
    }

    const content = document.createElement('pre');
    content.className = 'detail-text-content';
    content.textContent = line;
    wrapper.appendChild(content);
  }

  return wrapper;
}

function renderCommandBlock(block) {
  const wrapper = document.createElement('section');
  wrapper.className = 'detail-block';

  const lines = block.content
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== '');

  for (const line of lines) {
    const row = document.createElement('div');
    row.className = 'command-row';

    const code = document.createElement('code');
    code.className = 'command-code';
    code.textContent = line;

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'line-copy-button';
    copyButton.textContent = 'コピー';
    copyButton.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await window.playbookAPI.copyText(line);
    });

    row.append(code, copyButton);
    wrapper.appendChild(row);
  }

  return wrapper;
}

function buildFullCopyText(entry) {
  const parts = [entry.title];
  const blocks = [...entry.blocks].sort((a, b) => a.order - b.order);

  for (const block of blocks) {
    parts.push(block.content);
  }

  return parts.join('\n\n');
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }

  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showError(message) {
  els.errorMessage.textContent = message;
}

function clearError() {
  els.errorMessage.textContent = '';
}
