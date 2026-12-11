const params = new URLSearchParams(window.location.search);
const slugParam = params.get('slug');
const slug = slugParam && slugParam !== 'undefined' && slugParam !== 'null' ? slugParam : null;

function updateClock() {
  const now = new Date();
  document.getElementById('clockDisplay').textContent = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

setInterval(updateClock, 1000);
updateClock();

async function loadMonitorState() {
  if (!slug) {
    document.getElementById('companyTitle').textContent =
      'Link do monitor inválido (?slug= ausente)';
    return;
  }

  try {
    const data = await Api.request(`/api/public/${encodeURIComponent(slug)}/state`);

    document.getElementById('companyTitle').textContent = data.company.name;
    document.getElementById('companySegment').textContent = data.company.industry ?? '';
    document.getElementById('waitingTotalMonitor').textContent = data.waiting.length;

    const inProgEl = document.getElementById('inProgressMonitor');
    inProgEl.innerHTML =
      data.inProgress.length === 0
        ? '<p style="color: #94a3b8; font-size: 1.1rem;">Aguardando próxima chamada...</p>'
        : data.inProgress
          .map(
            (t, index) => `
          <div class="now-serving-card">
            <div>
              <div style="font-size: 0.9rem; opacity: 0.85; font-weight: 700;">
                ${t.isPreferential ? 'PREFERENCIAL' : 'NORMAL'}
              </div>
              <div class="now-serving-name">${escapeHtml(t.customerName)}</div>
              <div style="font-size: 0.95rem; opacity: 0.9; margin-top: 4px;">
                Atendente: <strong>${escapeHtml(t.operatorName ?? 'Operador')}</strong>
              </div>
            </div>
            <div class="now-serving-desk">
              ${escapeHtml(t.counterName ?? 'Guichê')}
            </div>
          </div>
        `
          )
          .join('');

    const waitEl = document.getElementById('waitingMonitor');
    waitEl.innerHTML =
      data.waiting.length === 0
        ? '<p style="color: #94a3b8;">Nenhum cliente na fila de espera.</p>'
        : data.waiting
          .map(
            (t, index) => `
          <div class="waiting-row">
            <div>
              <strong>${index + 1}º</strong> — <strong>${escapeHtml(t.customerName)}</strong>
            </div>
            <span class="badge ${t.isPreferential ? 'badge-priority' : 'badge-normal'}">
              ${t.isPreferential ? 'PREFERENCIAL' : 'NORMAL'}
            </span>
          </div>
        `
          )
          .join('');
  } catch (err) {
    document.getElementById('companyTitle').textContent = err.message;
  }
}

if (slug) {
  loadMonitorState();
  connectSse(`/api/public/${encodeURIComponent(slug)}/stream`, loadMonitorState);
} else {
  document.getElementById('companyTitle').textContent =
    'Link do monitor inválido (?slug= ausente)';
}