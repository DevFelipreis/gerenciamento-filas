const hasDomainCheckbox = document.getElementById('hasDomain');
const domainGroup = document.getElementById('domainGroup');
const domainEmailInput = document.getElementById('domainEmail');
const emailLabel = document.getElementById('emailLabel');
const emailInput = document.getElementById('email');

hasDomainCheckbox.addEventListener('change', () => {
  const checked = hasDomainCheckbox.checked;
  domainGroup.classList.toggle('hidden', !checked);
  domainEmailInput.required = checked;
  emailLabel.textContent = checked ? 'Seu E-mail Pessoal Cadastrado' : 'E-mail da Empresa';
  emailInput.placeholder = checked ? 'operador@email.com' : 'empresa@exemplo.com';
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;

  try {
    const payload = {
      hasDomain: hasDomainCheckbox.checked,
      email: emailInput.value.trim(),
      domainEmail: hasDomainCheckbox.checked ? domainEmailInput.value.trim() : undefined,
      password: document.getElementById('password').value,
    };

    const res = await Api.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    Api.setSession(res.token, res.user);

    if (res.user.role === 'ADMIN') {
      window.location.href = '/admin.html';
    } else {
      window.location.href = '/operator.html';
    }
  } catch (err) {
    showAlert(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});
