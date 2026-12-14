function getSafeRedirectUrl(user) {
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get('redirect');
  if (redirect && /^[a-zA-Z0-9_-]+\.html$/.test(redirect)) {
    return redirect;
  }
  return user && user.role === 'admin' ? 'admin.html' : 'index.html';
}

document.addEventListener('DOMContentLoaded', () => {
  initLayout('auth');

  const errorBox = document.getElementById('auth-error');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  if (getToken() && getStoredUser()) {
    window.location.href = getSafeRedirectUrl(getStoredUser());
    return;
  }

  function showAuthError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = 'block';
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.style.display = 'none';

      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      const submitBtn = document.getElementById('login-submit-btn');

      if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        showAuthError('Please enter a valid email address.');
        return;
      }
      if (!password) {
        showAuthError('Please enter your password.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing In...';

      try {
        const data = await AuthAPI.login({ email, password });
        saveAuthSession(data.token, data.user);
        showToast(`Welcome back, ${data.user.name}!`, 'success');
        setTimeout(() => {
          window.location.href = getSafeRedirectUrl(data.user);
        }, 350);
      } catch (err) {
        showAuthError(err.message);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.style.display = 'none';

      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const password = document.getElementById('reg-password').value;
      const confirmPassword = document.getElementById('reg-confirm').value;
      const submitBtn = document.getElementById('register-submit-btn');

      if (name.length < 2) {
        showAuthError('Full name must be at least 2 characters.');
        return;
      }
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        showAuthError('Please enter a valid email address.');
        return;
      }
      if (password.length < 6) {
        showAuthError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        showAuthError('Passwords do not match.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating Account...';

      try {
        const data = await AuthAPI.register({ name, email, password });
        saveAuthSession(data.token, data.user);
        showToast('Account created successfully!', 'success');
        setTimeout(() => {
          window.location.href = getSafeRedirectUrl(data.user);
        }, 350);
      } catch (err) {
        showAuthError(err.message);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
      }
    });
  }
});
