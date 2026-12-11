const Api = {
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




let myOperator = null;
let myActiveTicket = null;

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await Api.request('/api/auth/logout', { method: 'POST' }).catch(() => { });
  Api.clearSession();
  window.location.href = '/index.html';
});

async function loadOperatorProfile() {
  const { operator } = await Api.request('/api/operators/me');
  myOperator = operator;
  document.getElementById('deskInput').value = operator.counterName || '';
  document.getElementById('operatorHeaderInfo').textContent =
    `• ${operator.name} (${operator.jobTitle})`;
}

document.getElementById('deskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  try {
    const desk = document.getElementById('deskInput').value.trim();
    const { operator } = await Api.request('/api/operators/me/desk', {
      method: 'PATCH',
      body: JSON.stringify({ desk }),
    });
    myOperator = operator;
    showAlert(`Guichê atualizado para "${operator.counterName}".`, 'success');
    await loadSnapshot();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

async function loadSnapshot() {
  const data = await Api.request('/api/queue/snapshot');

  if (data.company?.slug) {
    document.getElementById('openTotemBtn').href = `/totem.html?slug=${data.company.slug}`;
    document.getElementById('openMonitorBtn').href = `/monitor.html?slug=${data.company.slug}`;
  }

  myActiveTicket = data.inProgress.find((t) => t.operatorId === user.sub) || null;

  const noActiveEl = document.getElementById('noActiveService');
  const hasActiveEl = document.getElementById('hasActiveService');

  if (myActiveTicket) {
    noActiveEl.classList.add('hidden');
    hasActiveEl.classList.remove('hidden');
    document.getElementById('activeCustomerName').textContent =
      `${myActiveTicket.customerName}`;
    document.getElementById('activeTicketBadge').textContent = myActiveTicket.isPreferential
      ? 'PREFERENCIAL'
      : 'NORMAL';
    document.getElementById('activeTicketMeta').textContent =
      `Guichê: ${myActiveTicket.counterName || myOperator?.counterName || '-'}`;
  } else {
    hasActiveEl.classList.add('hidden');
    noActiveEl.classList.remove('hidden');
  }

  // Fila de espera
  document.getElementById('waitingCount').textContent = data.waiting.length;
  const waitEl = document.getElementById('waitingList');
  waitEl.innerHTML =
    data.waiting.length === 0
      ? '<p style="color: var(--muted);">Nenhum cliente aguardando na fila.</p>'
      : data.waiting
        .map(
          (t, idx) => `
        <div class="queue-item ${t.isPreferential ? 'priority' : ''}">
          <div>
            <strong>${idx + 1}º • ${escapeHtml(t.customerName)}</strong>
          </div>
          <span class="badge ${t.isPreferential ? 'badge-priority' : 'badge-normal'}">
            ${t.isPreferential ? 'Preferencial' : 'Normal'}
          </span>
        </div>
      `
        )
        .join('');

  // Quem está sendo atendido na loja (e por quem)
  const inProgEl = document.getElementById('inProgressList');
  inProgEl.innerHTML =
    data.inProgress.length === 0
      ? '<p style="color: var(--muted);">Ninguém sendo atendido no momento.</p>'
      : data.inProgress
        .map(
          (t) => `
        <div class="queue-item active-call">
          <div>
            <strong>${escapeHtml(t.customerName)}</strong>
            <div style="font-size: 0.85rem; color: var(--muted);">
              Atendido por: <strong>${escapeHtml(t.operator?.name || '-')}</strong> (${escapeHtml(t.counterName || t.operator?.counterName || '-')})
            </div>
          </div>
          <span class="badge ${t.isPreferential ? 'badge-priority' : 'badge-normal'}">
            ${t.isPreferential ? 'Preferencial' : 'Normal'}
          </span>
        </div>
      `
        )
        .join('');
}

document.getElementById('callNextBtn').addEventListener('click', async () => {
  hideAlert();
  try {
    await Api.request('/api/queue/call-next', { method: 'POST' });
    await loadSnapshot();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

document.getElementById('completeBtn').addEventListener('click', async () => {
  if (!myActiveTicket) return;
  hideAlert();
  try {
    await Api.request(`/api/queue/${myActiveTicket.id}/complete`, { method: 'POST' });
    showAlert('Atendimento concluído com sucesso!', 'success');
    await loadSnapshot();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

document.getElementById('noShowBtn').addEventListener('click', async () => {
  if (!myActiveTicket) return;
  hideAlert();
  try {
    await Api.request(`/api/queue/${myActiveTicket.id}/no-show`, { method: 'POST' });
    showAlert('Atendimento marcado como desistência.', 'success');
    await loadSnapshot();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

(async () => {
  await loadOperatorProfile();
  await loadSnapshot();
  connectSse(`/api/queue/stream?token=${encodeURIComponent(Api.getToken())}`, loadSnapshot);
})();

const btnRecall = document.getElementById('btn-recall');

if (btnRecall) {
  btnRecall.addEventListener('click', async () => {
    btnRecall.disabled = true;
    try {
      const response = await fetch('/api/queue/recall', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Caso use Bearer token além de cookie:
          // 'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
      });

      if (!response.ok) {
        const data = await response.json();
        alert(data.message || 'Não foi possível chamar novamente.');
      }
    } catch (error) {
      console.error('Erro ao rechamar senha:', error);
    } finally {
      btnRecall.disabled = false;
    }
  });
}
