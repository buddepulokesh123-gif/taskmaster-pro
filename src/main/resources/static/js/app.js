/* ===========================================================
   TaskMaster Pro — frontend application logic
   Vanilla JS, no build step. Talks to the Spring Boot REST API
   and subscribes to a STOMP/WebSocket topic for live updates.
   =========================================================== */

(function () {
  'use strict';

  const API_BASE = '/api';
  const STORAGE_KEY = 'taskmaster.session';

  // ---------------------------------------------------------
  // State
  // ---------------------------------------------------------
  let session = null;       // { token, userId, username, displayName, email }
  let tasks = [];           // current task list
  let stompClient = null;
  let searchQuery = '';
  let priorityFilter = '';
  let editingTaskId = null;
  let draggedTaskId = null;

  // ---------------------------------------------------------
  // DOM refs
  // ---------------------------------------------------------
  const authScreen = document.getElementById('auth-screen');
  const appShell = document.getElementById('app-shell');

  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const loginError = document.getElementById('login-error');
  const registerError = document.getElementById('register-error');

  const taskModal = document.getElementById('task-modal');
  const taskForm = document.getElementById('task-form');
  const taskFormError = document.getElementById('task-form-error');
  const modalTitle = document.getElementById('modal-title');
  const deleteTaskBtn = document.getElementById('delete-task-btn');

  const searchInput = document.getElementById('search-input');
  const priorityFilterSelect = document.getElementById('priority-filter');

  const connDot = document.getElementById('conn-dot');
  const connText = document.getElementById('conn-text');

  // ---------------------------------------------------------
  // Boot
  // ---------------------------------------------------------
  function init() {
    bindAuthEvents();
    bindAppEvents();

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        session = JSON.parse(saved);
        enterApp();
      } catch (e) {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  // ===========================================================
  // AUTH
  // ===========================================================
  function bindAuthEvents() {
    document.querySelectorAll('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
    });
    document.querySelectorAll('[data-switch]').forEach(btn => {
      btn.addEventListener('click', () => switchAuthTab(btn.dataset.switch));
    });

    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);
  }

  function switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    loginForm.classList.toggle('active', tab === 'login');
    registerForm.classList.toggle('active', tab === 'register');
    loginError.textContent = '';
    registerError.textContent = '';
  }

  async function handleLogin(e) {
    e.preventDefault();
    loginError.textContent = '';
    const form = new FormData(loginForm);
    const body = { username: form.get('username').trim(), password: form.get('password') };

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Sign-in failed');

      saveSession(data);
      enterApp();
    } catch (err) {
      loginError.textContent = err.message;
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    registerError.textContent = '';
    const form = new FormData(registerForm);
    const body = {
      displayName: form.get('displayName').trim(),
      username: form.get('username').trim(),
      email: form.get('email').trim(),
      password: form.get('password')
    };

    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not create account');

      saveSession(data);
      enterApp();
    } catch (err) {
      registerError.textContent = err.message;
    }
  }

  function saveSession(data) {
    session = {
      token: data.token,
      userId: data.userId,
      username: data.username,
      displayName: data.displayName,
      email: data.email
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  function logout() {
    if (stompClient) {
      try { stompClient.disconnect(); } catch (e) { /* noop */ }
      stompClient = null;
    }
    localStorage.removeItem(STORAGE_KEY);
    session = null;
    tasks = [];
    appShell.classList.add('hidden');
    authScreen.classList.remove('hidden');
    loginForm.reset();
    registerForm.reset();
  }

  // ===========================================================
  // APP SHELL
  // ===========================================================
  function bindAppEvents() {
    document.getElementById('logout-btn').addEventListener('click', logout);

    document.getElementById('new-task-btn').addEventListener('click', () => openTaskModal());

    document.querySelectorAll('[data-close-modal]').forEach(el => {
      el.addEventListener('click', closeTaskModal);
    });

    taskForm.addEventListener('submit', handleTaskSubmit);
    deleteTaskBtn.addEventListener('click', handleTaskDelete);

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      renderBoard();
    });

    priorityFilterSelect.addEventListener('change', () => {
      priorityFilter = priorityFilterSelect.value;
      renderBoard();
    });

    document.querySelectorAll('.stat-card').forEach(card => {
      card.addEventListener('click', () => {
        // quick-filter: clicking a stat card toggles its status as the only visible column emphasis
        document.querySelectorAll('.stat-card').forEach(c => c.style.outline = '');
        card.style.outline = `2px solid var(--amber)`;
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !taskModal.classList.contains('hidden')) closeTaskModal();
    });

    setupDragAndDrop();
  }

  function enterApp() {
    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');

    document.getElementById('user-name').textContent = session.displayName;
    document.getElementById('user-handle').textContent = '@' + session.username;
    document.getElementById('user-avatar').textContent = (session.displayName || session.username).charAt(0).toUpperCase();

    loadTasks();
    connectWebSocket();
  }

  // ===========================================================
  // API HELPERS
  // ===========================================================
  async function apiFetch(path, options = {}) {
    const headers = Object.assign(
      { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.token },
      options.headers || {}
    );
    const res = await fetch(`${API_BASE}${path}`, Object.assign({}, options, { headers }));

    if (res.status === 401 || res.status === 403) {
      if (path !== '/auth/login') {
        showToast('Your session expired. Please sign in again.', true);
        logout();
        throw new Error('Unauthorized');
      }
    }

    if (res.status === 204) return null;

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  }

  async function loadTasks() {
    try {
      tasks = await apiFetch('/tasks');
      renderBoard();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ===========================================================
  // WEBSOCKET (real-time updates)
  // ===========================================================
  function connectWebSocket() {
    setConnStatus('connecting');
    try {
      const socket = new SockJS('/ws');
      stompClient = Stomp.over(socket);
      stompClient.debug = null;

      stompClient.connect(
        {},
        () => {
          setConnStatus('online');
          stompClient.subscribe('/topic/tasks/' + session.userId, (message) => {
            handleRealtimeMessage(JSON.parse(message.body));
          });
        },
        () => {
          setConnStatus('offline');
          setTimeout(connectWebSocket, 4000);
        }
      );

      socket.onclose = () => setConnStatus('offline');
    } catch (e) {
      setConnStatus('offline');
    }
  }

  function setConnStatus(state) {
    connDot.classList.remove('online', 'offline');
    if (state === 'online') {
      connDot.classList.add('online');
      connText.textContent = 'Live sync active';
    } else if (state === 'offline') {
      connDot.classList.add('offline');
      connText.textContent = 'Reconnecting…';
    } else {
      connText.textContent = 'Connecting…';
    }
  }

  function handleRealtimeMessage(msg) {
    const { action, data } = msg;

    if (action === 'CREATED') {
      if (!tasks.some(t => t.id === data.id)) tasks.unshift(data);
    } else if (action === 'UPDATED') {
      const idx = tasks.findIndex(t => t.id === data.id);
      if (idx >= 0) tasks[idx] = data; else tasks.unshift(data);
    } else if (action === 'DELETED') {
      tasks = tasks.filter(t => t.id !== data.id);
    }
    renderBoard();
  }

  // ===========================================================
  // TASK MODAL
  // ===========================================================
  function openTaskModal(task) {
    taskFormError.textContent = '';
    taskForm.reset();
    editingTaskId = task ? task.id : null;

    modalTitle.textContent = task ? 'Edit task' : 'New task';
    deleteTaskBtn.classList.toggle('hidden', !task);

    if (task) {
      taskForm.elements.id.value = task.id;
      taskForm.elements.title.value = task.title;
      taskForm.elements.description.value = task.description || '';
      taskForm.elements.priority.value = task.priority;
      taskForm.elements.status.value = task.status;
      taskForm.elements.dueDate.value = task.dueDate || '';
    }

    taskModal.classList.remove('hidden');
    setTimeout(() => taskForm.elements.title.focus(), 50);
  }

  function closeTaskModal() {
    taskModal.classList.add('hidden');
    editingTaskId = null;
  }

  async function handleTaskSubmit(e) {
    e.preventDefault();
    taskFormError.textContent = '';

    const form = new FormData(taskForm);
    const payload = {
      title: form.get('title').trim(),
      description: form.get('description').trim(),
      priority: form.get('priority'),
      status: form.get('status'),
      dueDate: form.get('dueDate') || null
    };

    if (!payload.title) {
      taskFormError.textContent = 'Title is required';
      return;
    }

    try {
      if (editingTaskId) {
        const updated = await apiFetch(`/tasks/${editingTaskId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        upsertLocalTask(updated);
        showToast('Task updated');
      } else {
        const created = await apiFetch('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        upsertLocalTask(created);
        showToast('Task created');
      }
      closeTaskModal();
      renderBoard();
    } catch (err) {
      taskFormError.textContent = err.message;
    }
  }

  async function handleTaskDelete() {
    if (!editingTaskId) return;
    if (!confirm('Delete this task? This cannot be undone.')) return;

    try {
      await apiFetch(`/tasks/${editingTaskId}`, { method: 'DELETE' });
      tasks = tasks.filter(t => t.id !== editingTaskId);
      closeTaskModal();
      renderBoard();
      showToast('Task deleted');
    } catch (err) {
      taskFormError.textContent = err.message;
    }
  }

  function upsertLocalTask(task) {
    const idx = tasks.findIndex(t => t.id === task.id);
    if (idx >= 0) tasks[idx] = task; else tasks.unshift(task);
  }

  // ===========================================================
  // DRAG & DROP between columns
  // ===========================================================
  function setupDragAndDrop() {
    document.querySelectorAll('.column__list').forEach(list => {
      list.addEventListener('dragover', (e) => {
        e.preventDefault();
        list.classList.add('drag-over');
      });
      list.addEventListener('dragleave', () => list.classList.remove('drag-over'));
      list.addEventListener('drop', async (e) => {
        e.preventDefault();
        list.classList.remove('drag-over');
        const newStatus = list.closest('.column').dataset.status;
        if (draggedTaskId == null) return;

        const task = tasks.find(t => t.id === draggedTaskId);
        if (!task || task.status === newStatus) return;

        try {
          const updated = await apiFetch(`/tasks/${draggedTaskId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: newStatus })
          });
          upsertLocalTask(updated);
          renderBoard();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  // ===========================================================
  // RENDERING
  // ===========================================================
  function filteredTasks() {
    return tasks.filter(t => {
      const matchesSearch = !searchQuery ||
        t.title.toLowerCase().includes(searchQuery) ||
        (t.description || '').toLowerCase().includes(searchQuery);
      const matchesPriority = !priorityFilter || t.priority === priorityFilter;
      return matchesSearch && matchesPriority;
    });
  }

  function renderBoard() {
    const visible = filteredTasks();
    const groups = { TODO: [], IN_PROGRESS: [], DONE: [] };
    visible.forEach(t => { if (groups[t.status]) groups[t.status].push(t); });

    renderColumn('list-todo', groups.TODO, 'No tasks here. Add one to get moving.');
    renderColumn('list-progress', groups.IN_PROGRESS, 'Nothing in progress right now.');
    renderColumn('list-done', groups.DONE, 'Nothing finished yet — keep going.');

    document.getElementById('count-todo').textContent = groups.TODO.length;
    document.getElementById('count-progress').textContent = groups.IN_PROGRESS.length;
    document.getElementById('count-done').textContent = groups.DONE.length;

    document.getElementById('stat-total').textContent = tasks.length;
    document.getElementById('stat-todo').textContent = tasks.filter(t => t.status === 'TODO').length;
    document.getElementById('stat-progress').textContent = tasks.filter(t => t.status === 'IN_PROGRESS').length;
    document.getElementById('stat-done').textContent = tasks.filter(t => t.status === 'DONE').length;
  }

  function renderColumn(listId, items, emptyText) {
    const list = document.getElementById(listId);
    list.innerHTML = '';

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'column-empty';
      empty.textContent = emptyText;
      list.appendChild(empty);
      return;
    }

    items.forEach(task => list.appendChild(renderTaskCard(task)));
  }

  function renderTaskCard(task) {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.draggable = true;
    card.dataset.priority = task.priority;
    card.dataset.id = task.id;

    const priorityLabel = task.priority.charAt(0) + task.priority.slice(1).toLowerCase();
    const tagClass = 'tag--' + task.priority.toLowerCase();

    let dueHtml = '';
    if (task.dueDate) {
      const isOverdue = task.status !== 'DONE' && new Date(task.dueDate) < new Date(new Date().toDateString());
      dueHtml = `<span class="task-card__due${isOverdue ? ' overdue' : ''}">${isOverdue ? '⚠ ' : ''}${formatDate(task.dueDate)}</span>`;
    } else {
      dueHtml = `<span class="task-card__due">No due date</span>`;
    }

    card.innerHTML = `
      <h4 class="task-card__title"></h4>
      ${task.description ? '<p class="task-card__desc"></p>' : ''}
      <div class="task-card__footer">
        <span class="task-card__tag ${tagClass}">${priorityLabel}</span>
        ${dueHtml}
      </div>
    `;
    card.querySelector('.task-card__title').textContent = task.title;
    if (task.description) card.querySelector('.task-card__desc').textContent = task.description;

    card.addEventListener('click', () => openTaskModal(task));

    card.addEventListener('dragstart', () => {
      draggedTaskId = task.id;
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      draggedTaskId = null;
    });

    return card;
  }

  function formatDate(isoDate) {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // ===========================================================
  // TOASTS
  // ===========================================================
  function showToast(message, isError) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast' + (isError ? ' toast--error' : '');
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  // ---------------------------------------------------------
  document.addEventListener('DOMContentLoaded', init);
})();
