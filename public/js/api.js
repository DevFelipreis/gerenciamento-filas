window.Api = {
  baseUrl:
    window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
      ? '' // ou 'http://localhost:3000' se o front rodar separado do back no PC
      : 'https://gerenciamento-filas.onrender.com',

  getToken() {
    return localStorage.getItem('fila_token');
  },

  setSession(token, user) {
    localStorage.setItem('fila_token', token);
    localStorage.setItem('fila_user', JSON.stringify(user));
  },

  getUser() {
    const raw = localStorage.getItem('fila_user');
    return raw ? JSON.parse(raw) : null;
  },

  clearSession() {
    localStorage.removeItem('fila_token');
    localStorage.removeItem('fila_user');
  },

  async request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${this.baseUrl}${path}`;

    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401 && !path.startsWith('/api/auth/login')) {
        this.clearSession();
        window.location.href = '/index.html';
      }
      const err = new Error(data.error || 'Erro na requisição.');
      err.details = data.details || null;
      throw err;
    }

    return data;
  },
};

function showAlert(message, type = 'error', boxId = 'alertBox') {
  const box = document.getElementById(boxId);
  if (!box) return;
  box.textContent = message;
  box.className = `alert show ${type === 'success' ? 'alert-success' : 'alert-error'}`;
}

function hideAlert(boxId = 'alertBox') {
  const box = document.getElementById(boxId);
  if (!box) return;
  box.className = 'alert';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}