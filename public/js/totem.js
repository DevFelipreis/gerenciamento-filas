const params = new URLSearchParams(window.location.search);
const slug = params.get('slug');

let isPriority = false;

const normalBtn = document.getElementById('normalChoiceBtn');
const priorityBtn = document.getElementById('priorityChoiceBtn');

normalBtn.addEventListener('click', () => {
  isPriority = false;
  normalBtn.classList.add('selected-normal');
  priorityBtn.classList.remove('selected-priority');
});

priorityBtn.addEventListener('click', () => {
  isPriority = true;
  priorityBtn.classList.add('selected-priority');
  normalBtn.classList.remove('selected-normal');
});

async function loadCompanyInfo() {
  if (!slug) {
    showAlert('Link do totem inválido: parâmetro ?slug= da empresa ausente.', 'error');
    document.getElementById('submitCheckinBtn').disabled = true;
    return;
  }

  try {
    const data = await Api.request(`/api/public/${encodeURIComponent(slug)}/state`);
    document.getElementById('companyTitle').textContent = data.company.name;
    document.getElementById('companyIndustry').textContent = data.company.industry ?? '';
  } catch (err) {
    showAlert(err.message, 'error');
    document.getElementById('submitCheckinBtn').disabled = true;
  }
}

document.getElementById('checkinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const btn = document.getElementById('submitCheckinBtn');
  btn.disabled = true;

  try {
    const customerName = document.getElementById('customerName').value.trim();
    const res = await Api.request(`/api/public/${encodeURIComponent(slug)}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ customerName, isPreferential: isPriority }),
    });

    document.getElementById('receiptNumber').textContent =
      '✔';
    document.getElementById('receiptName').textContent = res.ticket.customerName;
    document.getElementById('receiptType').textContent = res.ticket.isPreferential
      ? 'Atendimento Preferencial'
      : 'Atendimento Normal';

    document.getElementById('receiptBox').classList.remove('hidden');
    document.getElementById('customerName').value = '';

    // Reset para Normal após emitir senha
    isPriority = false;
    normalBtn.classList.add('selected-normal');
    priorityBtn.classList.remove('selected-priority');
  } catch (err) {
    showAlert(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

loadCompanyInfo();
