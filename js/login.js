(function () {
  const API_BASE = 'https://synstar-backend.onrender.com/api/auth';

  const loginForm = document.getElementById('loginFormPanel');
  const registerForm = document.getElementById('registerFormPanel');
  const authTitle = document.getElementById('authTitle');
  const authSubtitle = document.getElementById('authSubtitle');
  const togglePrompt = document.getElementById('togglePrompt');
  const authAlert = document.getElementById('authAlert');

  let currentMode = 'register';

  function showAlert(msg, isSuccess = false) {
    if (!authAlert) return;
    authAlert.textContent = msg;
    authAlert.className = isSuccess ? 'auth-alert success' : 'auth-alert';
    authAlert.hidden = false;
  }

  function hideAlert() {
    if (authAlert) authAlert.hidden = true;
  }

  function setMode(mode) {
    currentMode = mode;
    hideAlert();
    if (mode === 'login') {
      registerForm.hidden = true;
      loginForm.hidden = false;
      authTitle.textContent = 'Welcome back';
      authSubtitle.textContent = 'Sign in to continue to your dashboard';
      togglePrompt.innerHTML = 'Don\'t have an account? <button type="button" class="inline-toggle" id="switchModeBtn">Create account</button>';
    } else {
      loginForm.hidden = true;
      registerForm.hidden = false;
      authTitle.textContent = 'Create an account';
      authSubtitle.textContent = 'Sign up and explore dream opportunities';
      togglePrompt.innerHTML = 'Have any account? <button type="button" class="inline-toggle" id="switchModeBtn">Sign in</button>';
    }
    document.getElementById('switchModeBtn')?.addEventListener('click', () => {
      setMode(currentMode === 'register' ? 'login' : 'register');
    });
  }

  document.getElementById('switchModeBtn')?.addEventListener('click', () => {
    setMode(currentMode === 'register' ? 'login' : 'register');
  });

  // Eye toggles
  document.querySelectorAll('.eye-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (!target) return;
      const isPass = target.type === 'password';
      target.type = isPass ? 'text' : 'password';
      const openIcon = btn.querySelector('.eye-open');
      const closedIcon = btn.querySelector('.eye-closed');
      if (openIcon && closedIcon) {
        openIcon.hidden = isPass;
        closedIcon.hidden = !isPass;
      }
    });
  });

  // Password strength
  function getPasswordScore(val) {
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Za-z]/.test(val)) score++;
    if (/\d/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    return score;
  }

  const regPass = document.getElementById('regPassword');
  const segs = Array.from(document.querySelectorAll('#strengthWrap .strength-seg'));
  const strengthText = document.getElementById('strengthLabel');

  regPass?.addEventListener('input', () => {
    const val = regPass.value;
    const score = getPasswordScore(val);
    const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e'];
    const labels = ['WEAK', 'FAIR', 'GOOD', 'STRONG'];
    segs.forEach((s, i) => {
      s.style.background = i < score ? colors[Math.max(0, score - 1)] : 'rgba(15,23,42,0.12)';
    });
    if (strengthText) {
      strengthText.textContent = val ? labels[Math.max(0, score - 1)] : 'STRENGTH';
      strengthText.style.color = val ? colors[Math.max(0, score - 1)] : '';
    }
  });

  // Login submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginSubmitBtn');

    if (!email || !password) {
      showAlert('Email and password are required.');
      return;
    }

    btn.disabled = true;
    btn.querySelector('.btn-spinner').hidden = false;
    btn.querySelector('.btn-text').textContent = 'Signing in...';
    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      localStorage.setItem('synstar_user_token', data.token);
      localStorage.setItem('synstar_login_time', String(Date.now()));
      if (data.user) {
        localStorage.setItem('synstar_user', JSON.stringify(data.user));
        localStorage.setItem('synstar_user_name', data.user.name || data.user.firstName || data.user.email);
      }
      const target = localStorage.getItem('synstar_redirect') || 'user-dashboard.html';
      localStorage.removeItem('synstar_redirect');
      window.location.href = target;
    } catch (err) {
      showAlert(err.message);
    } finally {
      btn.disabled = false;
      btn.querySelector('.btn-spinner').hidden = true;
      btn.querySelector('.btn-text').textContent = 'Sign in';
    }
  });

  // Register submit
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    const firstName = document.getElementById('regFirstName').value.trim();
    const lastName = document.getElementById('regLastName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regConfirmPassword').value;
    const agreed = document.getElementById('agreeTerms').checked;
    const btn = document.getElementById('registerSubmitBtn');

    if (!firstName || !lastName || !email || !password) {
      showAlert('All fields are required.');
      return;
    }
    if (getPasswordScore(password) < 4) {
      showAlert('Password must be 8+ characters with at least 1 letter, 1 number, and 1 special character.');
      return;
    }
    if (password !== confirm) {
      showAlert('Passwords do not match.');
      return;
    }
    if (!agreed) {
      showAlert('Please agree to the Terms & Conditions.');
      return;
    }

    btn.disabled = true;
    btn.querySelector('.btn-spinner').hidden = false;
    btn.querySelector('.btn-text').textContent = 'Creating Account...';
    try {
      const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, name: `${firstName} ${lastName}`, email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Registration failed');
      if (data.token) {
        localStorage.setItem('synstar_user_token', data.token);
        localStorage.setItem('synstar_login_time', String(Date.now()));
        const target = localStorage.getItem('synstar_redirect') || 'user-dashboard.html';
      localStorage.removeItem('synstar_redirect');
      window.location.href = target;
      } else {
        setMode('login');
      }
    } catch (err) {
      showAlert(err.message);
    } finally {
      btn.disabled = false;
      btn.querySelector('.btn-spinner').hidden = true;
      btn.querySelector('.btn-text').textContent = 'Submit';
    }
  });

  document.getElementById('googleAuthBtn')?.addEventListener('click', () => {
    window.location.href = '/api/auth/google';
  });

  document.getElementById('appleAuthBtn')?.addEventListener('click', () => {
    showAlert('Apple Sign-In is not configured yet.');
  });
})();
