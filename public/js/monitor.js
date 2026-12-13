const params = new URLSearchParams(window.location.search);
const slugParam = params.get('slug');
const slug = slugParam && slugParam !== 'undefined' && slugParam !== 'null' ? slugParam : null;

let audioCtx = null;
let soundEnabled = false;
let hasInitializedCalls = false;
let knownCallSignatures = new Set();
let highlightedSignatures = new Map(); // assinatura -> timestamp de expiração do destaque

const HIGHLIGHT_DURATION_MS = 5000;

function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  soundEnabled = true;

  const btn = document.getElementById('btn-enable-sound');
  if (btn) {
    btn.textContent = '🔊 Som Ativado';
  }

  return audioCtx;
}

function playCallChime() {
  const ctx = ensureAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  const playTone = (freq, startTime, duration, peakGain = 0.45, type = 'triangle') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  };

  // 1º aviso (Dó5 -> Sol5)
  playTone(523.25, now, 0.22, 0.45, 'triangle');
  playTone(783.99, now + 0.16, 0.35, 0.45, 'triangle');

  // 2º aviso logo em seguida para chamar atenção na sala
  playTone(523.25, now + 0.52, 0.22, 0.45, 'triangle');
  playTone(783.99, now + 0.68, 0.45, 0.48, 'triangle');

  // 3º aviso logo em seguida para chamar atenção na sala
  playTone(523.25, now + 0.52, 0.22, 0.45, 'triangle');
  playTone(783.99, now + 0.68, 0.45, 0.48, 'triangle');

  // 4º aviso logo em seguida para chamar atenção na sala
  playTone(523.25, now + 0.52, 0.22, 0.45, 'triangle');
  playTone(783.99, now + 0.68, 0.45, 0.48, 'triangle');

}

const btnEnableSound = document.getElementById('btn-enable-sound');
if (btnEnableSound) {
  btnEnableSound.addEventListener('click', (e) => {
    e.stopPropagation();
    ensureAudioContext();
    playCallChime();
  });
}

function getTicketCallSignature(ticket) {
  const stamp = ticket.calledAt ?? ticket.updatedAt ?? '';
  return `${ticket.id}_${stamp}`;
}

function updateHighlightedSignatures(inProgressList) {
  const currentList = Array.isArray(inProgressList) ? inProgressList : [];
  const currentSignatures = new Set(currentList.map(getTicketCallSignature));
  const now = Date.now();

  // Remove destaques vencidos ou de senhas que não estão mais em atendimento
  for (const [sig, expiresAt] of highlightedSignatures.entries()) {
    if (!currentSignatures.has(sig) || expiresAt <= now) {
      highlightedSignatures.delete(sig);
    }
  }

  // Na primeira carga ao abrir o monitor, apenas registra o estado atual sem tocar/piscar
  if (!hasInitializedCalls) {
    knownCallSignatures = currentSignatures;
    hasInitializedCalls = true;
    return;
  }

  let shouldRing = false;

  for (const sig of currentSignatures) {
    if (!knownCallSignatures.has(sig)) {
      shouldRing = true;
      highlightedSignatures.set(sig, now + HIGHLIGHT_DURATION_MS);
    }
  }

  knownCallSignatures = currentSignatures;

  if (shouldRing) {
    playCallChime();
  }
}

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

    updateHighlightedSignatures(data.inProgress);

    const now = Date.now();
    const inProgEl = document.getElementById('inProgressMonitor');
    inProgEl.innerHTML =
      data.inProgress.length === 0
        ? '<p style="color: #94a3b8; font-size: 1.1rem;">Aguardando próxima chamada...</p>'
        : data.inProgress
          .map((t) => {
            const sig = getTicketCallSignature(t);
            const isHighlighted = (highlightedSignatures.get(sig) ?? 0) > now;
            return `
          <div class="now-serving-card ${isHighlighted ? 'now-serving-card--alert' : ''}">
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
        `;
          })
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

// Verifica a cada 1s se algum destaque venceu para voltar o card à cor padrão
setInterval(() => {
  if (highlightedSignatures.size === 0) return;
  const now = Date.now();
  let hasExpired = false;

  for (const [, expiresAt] of highlightedSignatures.entries()) {
    if (expiresAt <= now) {
      hasExpired = true;
      break;
    }
  }

  if (hasExpired && slug) {
    loadMonitorState();
  }
}, 1000);

if (slug) {
  loadMonitorState();
  connectSse(`/api/public/${encodeURIComponent(slug)}/stream`, loadMonitorState);
} else {
  document.getElementById('companyTitle').textContent =
    'Link do monitor inválido (?slug= ausente)';
}