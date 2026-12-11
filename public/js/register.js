const cnpjInput = document.getElementById('cnpj');
const phoneInput = document.getElementById('phone');
const registerForm = document.getElementById('registerForm');
const verifyForm = document.getElementById('verifyForm');

cnpjInput.addEventListener('input', () => {
  cnpjInput.value = Validators.formatCnpj(cnpjInput.value);
});

phoneInput.addEventListener('input', () => {
  phoneInput.value = Validators.formatPhone(phoneInput.value);
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  if (!Validators.isValidCnpj(cnpjInput.value)) {
    showAlert('CNPJ inválido. Verifique os números digitados.', 'error');
    return;
  }

  const password = document.getElementById('password').value;
  if (!Validators.isStrongPassword(password)) {
    showAlert(
      'Senha fraca: use no mínimo 8 caracteres com letra maiúscula, minúscula, número e símbolo.',
      'error'
    );
    return;
  }

  const btn = document.getElementById('registerBtn');
  btn.disabled = true;

  try {
    const payload = {
      name: document.getElementById('name').value.trim(),
      cnpj: cnpjInput.value,
      email: document.getElementById('email').value.trim(),
      phone: phoneInput.value,
      industry: document.getElementById('industry').value.trim(),
      responsible: document.getElementById('responsible').value.trim(),
      city: document.getElementById('city').value.trim(),
      state: document.getElementById('state').value.trim().toUpperCase(),
      password,
    };

    const res = await Api.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    showAlert(res.message, 'success');
    registerForm.classList.add('hidden');
    verifyForm.classList.remove('hidden');
    document.getElementById('verifyEmail').value = res.email;
  } catch (err) {
    showAlert(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

verifyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const btn = document.getElementById('verifyBtn');
  btn.disabled = true;

  try {
    const res = await Api.request('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('verifyEmail').value,
        code: document.getElementById('code').value.trim(),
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

document.getElementById('resendBtn').addEventListener('click', async () => {
  hideAlert();
  try {
    const res = await Api.request('/api/auth/resend-code', {
      method: 'POST',
      body: JSON.stringify({ email: document.getElementById('verifyEmail').value }),
    });
    showAlert(res.message, 'success');
  } catch (err) {
    showAlert(err.message, 'error');
  }
});
