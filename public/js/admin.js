const user = Api.getUser();
if (!user || user.role !== 'ADMIN') {
  window.location.href = '/index.html';
}

// Navegação entre abas
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');

    const target = btn.dataset.tab;
    ['overviewTab', 'operatorsTab', 'reportsTab'].forEach((id) => {
      document.getElementById(id).classList.toggle('hidden', id !== target);
    });

    if (target === 'reportsTab') {
      loadReport();
    }
  });
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await Api.request('/api/auth/logout', { method: 'POST' }).catch(() => { });
  Api.clearSession();
  window.location.href = '/index.html';
});

function formatDuration(seconds) {
  if (!seconds) return '0s';
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return min > 0 ? `${min}m ${sec}s` : `${sec}s`;
}

async function initCompany() {
  const { company } = await Api.request('/api/companies/me');
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText('companyNameBadge', `• ${company.name}`);
  setText('companyDomainHint', company.email);

  document.getElementById('openTotemBtn').href = `/totem.html?slug=${company.slug}`;
  document.getElementById('openMonitorBtn').href = `/monitor.html?slug=${company.slug}`;
}

async function loadSnapshot() {
  const data = await Api.request('/api/queue/snapshot');

  const onlineOps = data.operators.filter((o) => o.isOnline);
  document.getElementById('kpiOnline').textContent = onlineOps.length;
  document.getElementById('kpiInProgress').textContent = data.stats.inProgressTotal;
  document.getElementById('kpiWaiting').textContent = data.stats.waitingTotal;
  document.getElementById('kpiCompleted').textContent = data.stats.completedTodayTotal;

  // Em atendimento
  const inProgEl = document.getElementById('inProgressList');
  inProgEl.innerHTML =
    data.inProgress.length === 0
      ? '<p style="color: var(--muted);">Ninguém sendo atendido agora.</p>'
      : data.inProgress
        .map(
          (t) => `
        <div class="queue-item active-call">
          <div>
            <strong>${escapeHtml(t.customerName)}</strong>
            <div style="font-size: 0.85rem; color: var(--muted);">
              Operador: <strong>${escapeHtml(t.operator?.name || '-')}</strong> • Guichê: <strong>${escapeHtml(t.counterName || t.operator?.counterName || '-')}</strong>
            </div>
          </div>
          <span class="badge ${t.isPreferential ? 'badge-priority' : 'badge-normal'}">
            ${t.isPreferential ? 'Preferencial' : 'Normal'}
          </span>
        </div>
      `
        )
        .join('');

  // Fila de espera
  const waitEl = document.getElementById('waitingList');
  waitEl.innerHTML =
    data.waiting.length === 0
      ? '<p style="color: var(--muted);">Fila vazia.</p>'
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

  // Operadores online
  const opsEl = document.getElementById('onlineOperatorsList');
  opsEl.innerHTML =
    data.operators.length === 0
      ? '<p style="color: var(--muted);">Nenhum operador cadastrado.</p>'
      : data.operators
        .map(
          (op) => `
        <div class="queue-item">
          <div>
            <strong>${escapeHtml(op.name)}</strong> <span style="color: var(--muted); font-size: 0.85rem;">(${escapeHtml(op.jobTitle)})</span>
            <div style="font-size: 0.83rem; color: var(--muted);">Guichê: ${escapeHtml(op.counterName || 'Não definido')}</div>
          </div>
          <span class="badge ${op.isOnline ? 'badge-online' : 'badge-offline'}">
            ${op.isOnline ? 'Logado' : 'Offline'}
          </span>
        </div>
      `
        )
        .join('');

  // Últimos atendidos hoje
  const finEl = document.getElementById('finishedList');
  finEl.innerHTML =
    data.finishedToday.length === 0
      ? '<p style="color: var(--muted);">Nenhum atendimento finalizado hoje.</p>'
      : data.finishedToday
        .slice(0, 10)
        .map(
          (t) => `
        <div class="queue-item">
          <div>
            <strong>${escapeHtml(t.customerName)}</strong>
            <div style="font-size: 0.82rem; color: var(--muted);">Por: ${escapeHtml(t.operator?.name || '-')}</div>
          </div>
          <span class="badge ${t.status === 'COMPLETED' ? 'badge-online' : 'badge-offline'}">
            ${t.status === 'COMPLETED' ? 'Concluído' : 'Desistiu'}
          </span>
        </div>
      `
        )
        .join('');
}

async function loadOperators() {
  const { operators } = await Api.request('/api/operators');
  const tbody = document.getElementById('operatorsTableBody');
  const select = document.getElementById('reportOperator');

  select.innerHTML =
    '<option value="">Todos os Operadores (Geral)</option>' +
    operators
      .map((op) => `<option value="${op.id}">${escapeHtml(op.name)} (${escapeHtml(op.jobTitle)})</option>`)
      .join('');

  tbody.innerHTML = operators
    .map(
      (op) => `
      <tr>
        <td>
          <strong>${escapeHtml(op.name)}</strong><br/>
          <span style="font-size: 0.8rem; color: var(--muted);">${escapeHtml(op.email)}</span>
        </td>
        <td>${escapeHtml(op.jobTitle)}</td>
        <td>${escapeHtml(op.counterName || '-')}</td>
        <td>
          <span class="badge ${op.isActive ? 'badge-online' : 'badge-offline'}">
            ${op.isActive ? 'Ativo' : 'Desativado'}
          </span>
        </td>
        <td>
          <button class="btn btn-outline" onclick="toggleOperator('${op.id}', ${!op.isActive})">
            ${op.isActive ? 'Desativar' : 'Ativar'}
          </button>
        </td>
      </tr>
    `
    )
    .join('');
}

window.toggleOperator = async function (id, isActive) {
  try {
    await Api.request(`/api/operators/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    await loadOperators();
    await loadSnapshot();
  } catch (err) {
    showAlert(err.message, 'error');
  }
};

document.getElementById('createOperatorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const password = document.getElementById('opPassword').value;
  if (!Validators.isStrongPassword(password)) {
    showAlert('Senha fraca: use 8+ caracteres com maiúscula, minúscula, número e símbolo.', 'error');
    return;
  }

  try {
    await Api.request('/api/operators', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('opName').value.trim(),
        email: document.getElementById('opEmail').value.trim(),
        jobTitle: document.getElementById('opRole').value.trim(),
        password,
      }),
    });

    e.target.reset();
    showAlert('Operador cadastrado com sucesso!', 'success');
    await loadOperators();
    await loadSnapshot();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

async function loadReport() {
  const period = document.getElementById('reportPeriod').value;
  const operatorId = document.getElementById('reportOperator').value;
  const params = new URLSearchParams({ period });
  if (operatorId) params.set('operatorId', operatorId);

  const report = await Api.request(`/api/reports?${params.toString()}`);

  document.getElementById('repCompleted').textContent = report.summary.completedCount;
  document.getElementById('repPriority').textContent = report.summary.priorityCompletedCount;
  document.getElementById('repNormal').textContent = report.summary.normalCompletedCount;
  document.getElementById('repCancelled').textContent = report.summary.cancelledCount;
  document.getElementById('repAvgTime').textContent = formatDuration(report.summary.avgServiceSeconds);

  const tbody = document.getElementById('reportOperatorsBody');
  tbody.innerHTML =
    report.byOperator.length === 0
      ? '<tr><td colspan="7" style="text-align: center; color: var(--muted);">Sem dados para este período.</td></tr>'
      : report.byOperator
        .map(
          (op) => `
          <tr>
            <td><strong>${escapeHtml(op.operatorName)}</strong></td>
            <td>${escapeHtml(op.jobTitle)}</td>
            <td>${op.completed}</td>
            <td>${op.priorityCount}</td>
            <td>${op.normalCount}</td>
            <td>${op.cancelled}</td>
            <td>${formatDuration(op.avgServiceSeconds)}</td>
          </tr>
        `
        )
        .join('');
}

document.getElementById('generateReportBtn').addEventListener('click', loadReport);

(async () => {
  await initCompany();
  await loadOperators();
  await loadSnapshot();
  connectSse(`/api/queue/stream?token=${encodeURIComponent(Api.getToken())}`, loadSnapshot);
})();
