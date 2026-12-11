const hasDomain = document.getElementById('hasDomain');
const domainGroup = document.getElementById('domainGroup');
const domainEmail = document.getElementById('domainEmail');
const emailLabel = document.getElementById('emailLabel');
const emailInput = document.getElementById('email');

hasDomain.addEventListener('change', () => {
  const checked = hasDomain.checked;
  domainGroup.classList.toggle('hidden', !checked);
  domainEmail.required = checked;
  emailLabel.textContent = checked ? 'Seu E-mail Pessoal' : 'E-mail da Empresa';
});

document.getElementById('requestCodeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const btn = document.getElementById('sendCodeBtn');
  btn.disabled = true;

  try {
    const res = await Api.request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({
        hasDomain: hasDomain.checked,
        email: emailInput.value.trim(),
        domainEmail: hasDomain.checked ? domainEmail.value.trim() : undefined,
      }),
    });

    showAlert(res.message, 'success');
    document.getElementById('requestCodeForm').classList.add('hidden');
    document.getElementById('resetForm').classList.remove('hidden');
  } catch (err) {
    showAlert(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('resetForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const newPassword = document.getElementById('newPassword').value;
  if (!Validators.isStrongPassword(newPassword)) {
    showAlert('A nova senha deve ter 8+ caracteres, maiúscula, minúscula, número e símbolo.', 'error');
    return;
  }

  const btn = document.getElementById('resetBtn');
  btn.disabled = true;

  try {
    const res = await Api.request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        hasDomain: hasDomain.checked,
        email: emailInput.value.trim(),
        domainEmail: hasDomain.checked ? domainEmail.value.trim() : undefined,
        code: document.getElementById('code').value.trim(),
        newPassword,
      }),
    });

    showAlert(res.message, 'success');
    setTimeout(() => {
      window.location.href = '/index.html';
    }, 1500);
  } catch (err) {
    showAlert(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});
