/* =====================================================
   SYN STAR SHARED UI & ANIMATION SCRIPT (Phase 1)
   ===================================================== */
(function () {
  // 1. Scroll Reveal Observer
  const reveals = document.querySelectorAll('.ds-reveal');
  if (reveals.length && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('ds-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach((el) => obs.observe(el));
  }

  // 2. Global Toast Helper
  window.dsToast = function (msg) {
    let toast = document.getElementById('dsGlobalToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'dsGlobalToast';
      toast.className = 'ds-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3200);
  };

  // 3. Back to Top Button
  const backBtn = document.createElement('button');
  backBtn.className = 'ds-back-top';
  backBtn.setAttribute('aria-label', 'Back to top');
  backBtn.innerHTML = '&#8593;';
  document.body.appendChild(backBtn);

  window.addEventListener('scroll', () => {
    if (window.scrollY > 360) backBtn.classList.add('visible');
    else backBtn.classList.remove('visible');
  }, { passive: true });

  backBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();

/* Scroll-reveal for photos & content */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const targets = document.querySelectorAll('main img, section img, section h1, section h2, section h3, section p, .ds-card, .service-card, .net-card, .jd-card, .reg-form-card, .contact-card, .about-card, .job-ob-wrap, .expertise-card, .bento-card, .svc-card');
  if (!targets.length || !('IntersectionObserver' in window)) return;
  targets.forEach((el, idx) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(32px) scale(0.95)';
    el.style.transition = `opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${(idx % 4) * 70}ms, transform 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${(idx % 4) * 70}ms`;
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0) scale(1)';
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.06 });
  targets.forEach(el => io.observe(el));
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();

// Global Navbar Search Jobs Modal
(function () {
    function initJobSearchModal() {
        const searchBtns = document.querySelectorAll('.nav-search-btn, [aria-label*="Search" i], .search-btn');
        if (!searchBtns.length) return;

        let modal = document.getElementById('global-job-search-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'global-job-search-modal';
            modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.55);backdrop-filter:blur(6px);display:none;align-items:flex-start;justify-content:center;padding-top:80px;padding-left:16px;padding-right:16px;';
            modal.innerHTML = `
                <div style="background:#ffffff;width:100%;max-width:620px;border-radius:16px;box-shadow:0 24px 60px rgba(15,23,42,0.25);overflow:hidden;border:1px solid #e2e8f0;animation:fadeInDown 0.25s ease;">
                    <div style="display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
                        <input id="global-job-search-input" type="text" placeholder="Search jobs by title, company, or location..." style="flex:1;border:none;outline:none;background:transparent;font-size:15px;color:#0f172a;font-family:inherit;" />
                        <button id="global-job-search-close" type="button" style="border:none;background:#e2e8f0;color:#334155;width:28px;height:28px;border-radius:8px;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;">&times;</button>
                    </div>
                    <div id="global-job-search-results" style="max-height:380px;overflow-y:auto;padding:12px 16px;">
                        <div style="text-align:center;padding:24px;color:#64748b;font-size:14px;">Loading jobs...</div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        const input = document.getElementById('global-job-search-input');
        const resultsEl = document.getElementById('global-job-search-results');
        const closeBtn = document.getElementById('global-job-search-close');
        let cachedJobs = null;

        function escapeHtml(str) {
            return String(str || '').replace(/[&<>"']/g, function (m) {
                return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
            });
        }

        function renderResults(query) {
            if (!cachedJobs) return;
            const q = (query || '').trim().toLowerCase();
            const active = cachedJobs.filter(j => j.status !== 'Closed' && j.status !== 'Cancelled');
            const matches = q
                ? active.filter(j =>
                    (j.title || '').toLowerCase().includes(q) ||
                    (j.company || '').toLowerCase().includes(q) ||
                    (j.location || '').toLowerCase().includes(q) ||
                    (j.jobType || '').toLowerCase().includes(q)
                )
                : active.slice(0, 8);

            if (!matches.length) {
                resultsEl.innerHTML = `<div style="text-align:center;padding:28px;color:#64748b;font-size:14px;">No matching jobs found${q ? ' for "' + escapeHtml(query) + '"' : ''}.</div>`;
                return;
            }

            resultsEl.innerHTML = matches.map(job => `
                <div class="global-search-job-item" data-id="${escapeHtml(job._id)}" style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:10px;cursor:pointer;transition:background 0.15s ease;border-bottom:1px solid #f1f5f9;">
                    <div>
                        <div style="font-weight:600;color:#0f172a;font-size:15px;margin-bottom:3px;">${escapeHtml(job.title)}</div>
                        <div style="font-size:13px;color:#64748b;">
                            ${escapeHtml(job.company || 'Synstar Partner')} &bull; ${escapeHtml(job.location || 'Remote / On-site')}
                        </div>
                    </div>
                    <span style="font-size:12px;font-weight:600;color:#4f46e5;background:#eef2ff;padding:4px 10px;border-radius:999px;white-space:nowrap;">View Job &rarr;</span>
                </div>
            `).join('');

            resultsEl.querySelectorAll('.global-search-job-item').forEach(item => {
                item.addEventListener('mouseenter', () => { item.style.background = '#f8fafc'; });
                item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
                item.addEventListener('click', () => {
                    const id = item.getAttribute('data-id');
                    window.location.href = `job-detail.html?id=${encodeURIComponent(id)}`;
                });
            });
        }

        async function openModal() {
            modal.style.display = 'flex';
            input.value = '';
            setTimeout(() => input.focus(), 50);
            if (!cachedJobs) {
                try {
                    const res = await fetch('https://synstar-backend.onrender.com/api/jobs');
                    const data = await res.json();
                    cachedJobs = Array.isArray(data) ? data : (data.jobs || []);
                } catch (err) {
                    resultsEl.innerHTML = `<div style="text-align:center;padding:24px;color:#ef4444;font-size:14px;">Unable to load jobs. Make sure the server is running.</div>`;
                    return;
                }
            }
            renderResults('');
        }

        function closeModal() {
            modal.style.display = 'none';
        }

        searchBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openModal();
            });
        });

        input.addEventListener('input', () => renderResults(input.value));
        closeBtn.addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.style.display === 'flex') closeModal();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initJobSearchModal);
    } else {
        initJobSearchModal();
    }
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();

// Reusable CompanyMascot Component (Page-Specific Placement, Brand Colors & Animations)
(function (global) {
    class CompanyMascot {
        constructor(options = {}) {
            this.imageSrc = options.imageSrc || '';
            this.pageConfigs = options.pageConfigs || [
                { match: 'index.html', title: 'Welcome to Syn Star!', text: 'Empowering careers & building custom software solutions.', position: 'left', size: 'lg' },
                { match: 'about.html', title: 'About Syn Star', text: 'Welcome! Discover our mission, team & decade of expertise.', position: 'left', size: 'md' },
                { match: 'services.html', title: 'Our Services', text: 'Explore Staffing, 3PL Operations & Custom Software!', position: 'left', size: 'md' },
                { match: 'jobs.html', title: 'Explore Jobs', text: 'Browse verified openings & apply in seconds!', position: 'left', size: 'md' },
                { match: 'job-detail.html', title: 'Job Details', text: 'Review the role requirements & submit your application!', position: 'left', size: 'sm' },
                { match: 'company-registration.html', title: 'Partner With Us', text: 'Register your company to hire top verified talent fast!', position: 'left', size: 'md' },
                { match: 'contact.html', title: 'Need Help?', text: 'Need Help? Contact Us! Our team is ready to assist you.', position: 'left', size: 'md' },
                { match: 'profile.html', title: 'Your Profile', text: 'Keep your resume & skills updated for top recruiters!', position: 'left', size: 'sm' },
                { match: 'login.html', title: 'Welcome Back', text: 'Sign in to apply for jobs & track your applications.', position: 'left', size: 'sm' },
                { match: 'register.html', title: 'Join Syn Star', text: 'Create your free account in under a minute!', position: 'left', size: 'sm' },
                { match: 'products', title: 'Our Products', text: 'Smart enterprise tools built for modern workflows!', position: 'left', size: 'md' },
                { match: 'courses', title: 'Learn & Grow', text: 'Upgrade your skills with industry-ready courses!', position: 'left', size: 'md' },
                { match: 'portfolio', title: 'Our Portfolio', text: 'See how we deliver measurable results for clients!', position: 'left', size: 'md' }
            ];
        }

        getConfigForCurrentPage() {
            const path = (window.location.pathname || '').toLowerCase();
            if (path.includes('admin')) return null;
            return this.pageConfigs.find(p => path.endsWith(p.match) || path.includes('/' + p.match) || path.includes(p.match)) || {
                title: 'Welcome to Syn Star!',
                text: 'Explore jobs, software solutions & staffing!',
                position: 'left',
                size: 'lg'
            };
        }

        injectStyles() {
            if (document.getElementById('company-mascot-styles')) return;
            const style = document.createElement('style');
            style.id = 'company-mascot-styles';
            style.textContent = `
                @keyframes mascotEntrance {
                    0% { opacity: 0; transform: translateY(24px) scale(0.92); }
                    100% { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes mascotFloat {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-6px); }
                }
                @keyframes bubblePop {
                    0% { opacity: 0; transform: translateY(10px) scale(0.94); }
                    100% { opacity: 1; transform: translateY(0) scale(1); }
                }
                #synstar-mascot-widget {
                    position: fixed;
                    bottom: 20px;
                    left: 20px;
                    z-index: 9998;
                    display: flex;
                    align-items: flex-end;
                    gap: 12px;
                    pointer-events: none;
                    animation: mascotEntrance 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }
                #synstar-mascot-widget * { pointer-events: auto; }
                .mascot-avatar-wrap {
                    position: relative;
                    border-radius: 16px;
                    overflow: hidden;
                    background: #ffffff;
                    border: 2px solid transparent;
                    background-image: linear-gradient(#ffffff, #ffffff), linear-gradient(135deg, #2563EB, #F97316, #EF4444);
                    background-origin: border-box;
                    background-clip: content-box, border-box;
                    box-shadow: 0 12px 30px rgba(37, 99, 235, 0.18);
                    animation: mascotFloat 3.4s ease-in-out infinite;
                    cursor: pointer;
                    flex-shrink: 0;
                    transition: transform 0.2s ease;
                }
                .mascot-avatar-wrap:hover { transform: scale(1.04); }
                .mascot-size-lg { width: 90px; height: 114px; }
                .mascot-size-md { width: 80px; height: 102px; }
                .mascot-size-sm { width: 68px; height: 86px; }
                .mascot-avatar-wrap img {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    object-position: top center;
                    display: block;
                }
                .mascot-bubble {
                    position: relative;
                    background: #ffffff;
                    color: #0f172a;
                    border: 1.5px solid #e2e8f0;
                    border-top: 3px solid #2563EB;
                    border-radius: 14px;
                    padding: 10px 14px;
                    max-width: 240px;
                    box-shadow: 0 14px 32px rgba(15, 23, 42, 0.14);
                    animation: bubblePop 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                    margin-bottom: 18px;
                }
                .mascot-bubble::before {
                    content: '';
                    position: absolute;
                    left: -7px;
                    bottom: 16px;
                    width: 12px;
                    height: 12px;
                    background: #ffffff;
                    border-left: 1.5px solid #e2e8f0;
                    border-bottom: 1.5px solid #e2e8f0;
                    transform: rotate(45deg);
                }
                .mascot-bubble-title {
                    font-size: 12px;
                    font-weight: 700;
                    background: linear-gradient(90deg, #2563EB, #F97316, #EF4444);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    margin-bottom: 3px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                }
                .mascot-bubble-text {
                    font-size: 12.5px;
                    line-height: 1.45;
                    color: #334155;
                    margin: 0;
                }
                .mascot-close-btn {
                    border: none;
                    background: #f1f5f9;
                    color: #64748b;
                    width: 18px;
                    height: 18px;
                    border-radius: 50%;
                    font-size: 12px;
                    line-height: 1;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    -webkit-text-fill-color: #64748b;
                }
                .mascot-close-btn:hover { background: #fee2e2; color: #EF4444; -webkit-text-fill-color: #EF4444; }
                @media (max-width: 768px) {
                    #synstar-mascot-widget { bottom: 12px; left: 12px; gap: 8px; }
                    .mascot-size-lg, .mascot-size-md, .mascot-size-sm { width: 64px; height: 82px; }
                    .mascot-bubble { max-width: 190px; padding: 8px 11px; margin-bottom: 10px; }
                }
            `;
            document.head.appendChild(style);
        }

        mount() {
            const config = this.getConfigForCurrentPage();
            if (!config) return;
            this.injectStyles();

            const existing = document.getElementById('synstar-mascot-widget');
            if (existing) existing.remove();

            const widget = document.createElement('div');
            widget.id = 'synstar-mascot-widget';
            widget.innerHTML = `
                <div class="mascot-avatar-wrap mascot-size-${config.size}" title="Syn Star Guide">
                    <img src="${this.imageSrc}" alt="Syn Star Mascot" loading="lazy" decoding="async" />
                </div>
                <div class="mascot-bubble" id="synstar-mascot-bubble">
                    <div class="mascot-bubble-title">
                        <span>${config.title}</span>
                        <button type="button" class="mascot-close-btn" id="synstar-mascot-close" aria-label="Hide guide">&times;</button>
                    </div>
                    <p class="mascot-bubble-text">${config.text}</p>
                </div>
            `;
            document.body.appendChild(widget);

            const bubble = document.getElementById('synstar-mascot-bubble');
            const closeBtn = document.getElementById('synstar-mascot-close');
            const avatar = widget.querySelector('.mascot-avatar-wrap');

            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                bubble.style.display = 'none';
            });
            avatar.addEventListener('click', () => {
                bubble.style.display = bubble.style.display === 'none' ? 'block' : 'none';
            });
        }
    }

    global.CompanyMascot = CompanyMascot;

    const init = () => new CompanyMascot().mount();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(window);

// Reusable Page-Wise 3D Mascot Showcase Styles
(function () {
    if (document.getElementById('synstar-page-mascot-styles')) return;
    const style = document.createElement('style');
    style.id = 'synstar-page-mascot-styles';
    style.textContent = `
        @keyframes pmSlideRight {
            0% { opacity: 0; transform: translateX(60px) scale(0.94); }
            100% { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes pmSlideLeft {
            0% { opacity: 0; transform: translateX(-60px) scale(0.94); }
            100% { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes pmFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-9px); }
        }
        @keyframes pmBadgeFloat {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            50% { transform: translateY(-6px) rotate(2deg); }
        }
        .pm-showcase {
            display: grid;
            grid-template-columns: 1.1fr 0.9fr;
            align-items: center;
            gap: 36px;
            padding: 36px 28px;
            border-radius: 20px;
            background: linear-gradient(135deg, rgba(37,99,235,0.06) 0%, rgba(249,115,22,0.06) 55%, rgba(239,68,68,0.05) 100%);
            border: 1px solid rgba(37,99,235,0.14);
            margin-bottom: 32px;
            overflow: hidden;
        }
        .pm-showcase.pm-reverse {
            grid-template-columns: 0.9fr 1.1fr;
        }
        .pm-stage {
            position: relative;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 300px;
        }
        .pm-enter-right { animation: pmSlideRight 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .pm-enter-left { animation: pmSlideLeft 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .pm-mascot-img {
            width: 100%;
            max-width: 310px;
            max-height: 360px;
            object-fit: contain;
            mix-blend-mode: multiply;
            filter: drop-shadow(0 16px 28px rgba(37, 99, 235, 0.16));
            animation: pmFloat 3.6s ease-in-out infinite;
        }
        .pm-floating-badges {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            justify-content: center;
            margin-top: 12px;
        }
        .pm-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 12px;
            border-radius: 999px;
            background: #ffffff;
            color: #0f172a;
            font-size: 12px;
            font-weight: 600;
            border: 1px solid #e2e8f0;
            box-shadow: 0 6px 16px rgba(15, 23, 42, 0.08);
            animation: pmBadgeFloat 4s ease-in-out infinite;
        }
        .pm-badge:nth-child(2n) { animation-delay: 0.6s; border-color: rgba(249,115,22,0.35); }
        .pm-badge:nth-child(3n) { animation-delay: 1.2s; border-color: rgba(239,68,68,0.35); }
        .pm-title {
            font-size: 28px;
            font-weight: 800;
            color: #0f172a;
            margin-bottom: 10px;
        }
        .pm-desc {
            font-size: 15px;
            line-height: 1.65;
            color: #334155;
            margin-bottom: 16px;
        }
        @media (max-width: 900px) {
            .pm-showcase, .pm-showcase.pm-reverse {
                grid-template-columns: 1fr;
                text-align: center;
                padding: 24px 18px;
            }
            .pm-mascot-img { max-width: 240px; max-height: 280px; }
        }
    `;
    document.head.appendChild(style);
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();

// Global Navbar Account Dropdown (Hi <Name>, Login / Logout)
(function () {
    function initAccountDropdown() {
        const accountBtns = document.querySelectorAll('[aria-label="Account"], .nav-account-btn');
        if (!accountBtns.length) return;

        let menu = document.getElementById('global-account-dropdown');
        if (!menu) {
            menu = document.createElement('div');
            menu.id = 'global-account-dropdown';
            menu.style.cssText = 'position:fixed;z-index:99999;min-width:200px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;box-shadow:0 14px 36px rgba(15,23,42,0.16);padding:8px;display:none;font-family:inherit;';
            document.body.appendChild(menu);
        }

        function getUserInfo() {
            const token = localStorage.getItem('synstar_token') || localStorage.getItem('synstar_user_token') || localStorage.getItem('token');
            let name = localStorage.getItem('synstar_user_name') || '';
            if (!name) {
                try {
                    const u = JSON.parse(localStorage.getItem('synstar_user') || localStorage.getItem('user') || '{}');
                    name = u.name || u.firstName || u.email || '';
                } catch (_) {}
            }
            return { loggedIn: !!token, name: name || 'User' };
        }

        function renderMenu() {
            const { loggedIn, name } = getUserInfo();
            if (loggedIn) {
                menu.innerHTML = `
                    <div style="padding:8px 12px;border-bottom:1px solid #f1f5f9;margin-bottom:4px;">
                        <div style="font-size:13px;font-weight:700;color:#0f172a;">Hi, ${name.replace(/[<>&"']/g, '')}</div>
                        <div style="font-size:11px;color:#16a34a;font-weight:600;">&#9679; Signed in</div>
                    </div>
                    <a href="user-dashboard.html" style="display:block;padding:8px 12px;border-radius:8px;color:#334155;text-decoration:none;font-size:13.5px;font-weight:600;">My Dashboard</a>
                    <button type="button" id="global-acc-logout" style="width:100%;text-align:left;background:transparent;border:none;padding:8px 12px;border-radius:8px;color:#dc2626;font-size:13.5px;font-weight:600;cursor:pointer;">Logout</button>
                `;
                document.getElementById('global-acc-logout').addEventListener('click', () => {
                    localStorage.removeItem('synstar_token');
                    localStorage.removeItem('synstar_user_token');
                    localStorage.removeItem('synstar_user');
                    localStorage.removeItem('synstar_user_name');
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    window.location.href = 'login.html';
                });
            } else {
                menu.innerHTML = `
                    <div style="padding:8px 12px;border-bottom:1px solid #f1f5f9;margin-bottom:4px;">
                        <div style="font-size:13px;font-weight:700;color:#0f172a;">Hi, Guest</div>
                        <div style="font-size:11px;color:#64748b;">Sign in to access your account</div>
                    </div>
                    <a href="login.html" style="display:block;padding:8px 12px;border-radius:8px;color:#4f46e5;text-decoration:none;font-size:13.5px;font-weight:700;">Login</a>
                    <a href="login.html?mode=register" style="display:block;padding:8px 12px;border-radius:8px;color:#334155;text-decoration:none;font-size:13.5px;font-weight:600;">Create Account</a>
                `;
            }
        }

        accountBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (menu.style.display === 'block') {
                    menu.style.display = 'none';
                    return;
                }
                renderMenu();
                const rect = btn.getBoundingClientRect();
                menu.style.top = (rect.bottom + 8) + 'px';
                menu.style.right = Math.max(12, window.innerWidth - rect.right) + 'px';
                menu.style.display = 'block';
            });
        });

        document.addEventListener('click', (e) => {
            if (!menu.contains(e.target)) menu.style.display = 'none';
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAccountDropdown);
    } else {
        initAccountDropdown();
    }
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// Split-Logo Page Transition (Dark Red & Black + Blue/Orange Split Logo)
(function () {
  if (typeof document === 'undefined') return;
  if (document.querySelector('.syn-split-transition')) return;

  const overlay = document.createElement('div');
  overlay.className = 'syn-split-transition';
  overlay.innerHTML = `
    <div class="syn-split-left">
      <div class="syn-split-logo-half">
        <svg viewBox="0 0 240 140" width="240" height="140" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="48" cy="62" r="22" fill="#38bdf8"/>
          <path d="M48 30 C76 18, 106 32, 118 58" stroke="#2563eb" stroke-width="14" stroke-linecap="round"/>
          <path d="M48 94 C76 106, 104 92, 118 66" stroke="#38bdf8" stroke-width="14" stroke-linecap="round"/>
          <text x="58" y="130" fill="#38bdf8" font-family="Sora, sans-serif" font-size="22" font-weight="700" letter-spacing="4">SYN</text>
        </svg>
      </div>
    </div>
    <div class="syn-split-right">
      <div class="syn-split-logo-half">
        <svg viewBox="0 0 240 140" width="240" height="140" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="192" cy="62" r="22" fill="#ff6b4a"/>
          <path d="M192 30 C164 18, 134 32, 122 58" stroke="#ff6b4a" stroke-width="14" stroke-linecap="round"/>
          <path d="M192 94 C164 106, 136 92, 122 66" stroke="#f97316" stroke-width="14" stroke-linecap="round"/>
          <text x="128" y="130" fill="#ff6b4a" font-family="Sora, sans-serif" font-size="22" font-weight="700" letter-spacing="4">STAR</text>
        </svg>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  if (sessionStorage.getItem('synSplitTransition') === '1') {
    sessionStorage.removeItem('synSplitTransition');
    overlay.classList.add('closed');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.classList.remove('closed');
      });
    });
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (
      !href ||
      href.startsWith('#') ||
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('javascript:') ||
      link.target === '_blank'
    ) return;
    if (!href.includes('.html') && !href.startsWith('/')) return;

    e.preventDefault();
    sessionStorage.setItem('synSplitTransition', '1');
    overlay.classList.add('closed');
    setTimeout(() => {
      window.location.href = href;
    }, 460);
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();





// Scroll-Triggered Section Reveal (Only Animates When Scrolled Into View)
(function () {
  if (typeof document === 'undefined' || !('IntersectionObserver' in window)) return;
  const sections = document.querySelectorAll('section');
  sections.forEach((sec, idx) => {
    if (idx === 0) return; // Keep hero visible immediately
    sec.classList.add('syn-scroll-hidden');
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('syn-scroll-visible', 'revealed');
        } else {
          entry.target.classList.remove('syn-scroll-visible', 'revealed');
        }
      });
    },
    { threshold: 0.02 }
  );

  sections.forEach((sec, idx) => {
    if (idx > 0) observer.observe(sec);
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// Remove downward arrow from Services nav link
(function () {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('.nav-links a').forEach((a) => {
    if (a.textContent.includes('Services')) {
      a.innerHTML = 'Services';
    }
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();
(function () {
  if (typeof document === 'undefined') return;
  const el = document.querySelector('.why-type-title');
  if (!el) return;
  const parts = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = parts
    .map((line, li) =>
      line
        .trim()
        .split('')
        .map((ch, ci) => {
          const delay = (li * 24 + ci) * 0.035;
          return ch === ' '
            ? ' '
            : `<span style="display:inline-block;opacity:0;transform:translateY(8px);animation:whyLetterIn 0.45s cubic-bezier(0.22,1,0.36,1) ${delay}s forwards;">${ch}</span>`;
        })
        .join('')
    )
    .join('<br />');
  const style = document.createElement('style');
  style.textContent = '@keyframes whyLetterIn { to { opacity: 1; transform: translateY(0); } }';
  document.head.appendChild(style);
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// Giant Full-Width Footer Brand Wordmark (Before Footer on All Public Pages)
(function () {
  if (typeof document === 'undefined') return;
  const footer = document.querySelector('footer');
  if (!footer || document.querySelector('.syn-giant-footer-brand')) return;
  const brand = document.createElement('div');
  brand.className = 'syn-giant-footer-brand';
  brand.innerHTML = 'SYN STAR<sup>&reg;</sup>';
  footer.parentNode.insertBefore(brand, footer);
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// Vintage Book FAQ Modal (Click Book -> Black Screen + Slow Opening Two-Page Book)
(function () {
  if (typeof document === 'undefined') return;
  const items = document.querySelectorAll('.faq-item');
  if (!items.length) return;

  const modal = document.createElement('div');
  modal.className = 'syn-book-modal';
  modal.innerHTML = `
    <div class="syn-open-book">
      <div class="syn-book-cover-flap"></div>
      <button type="button" class="syn-book-close" aria-label="Close book">&times;</button>
      <div class="syn-book-page left"><h3 id="synBookQ"></h3></div>
      <div class="syn-book-page right"><p id="synBookA"></p></div>
    </div>
  `;
  document.body.appendChild(modal);

  const qEl = modal.querySelector('#synBookQ');
  const aEl = modal.querySelector('#synBookA');
  const closeBtn = modal.querySelector('.syn-book-close');

  const track = document.querySelector('.faq-list, .faq-accordion');
  if (track && !track.dataset.cloned) {
    track.dataset.cloned = '1';
    Array.from(track.children).forEach((child) => {
      track.appendChild(child.cloneNode(true));
    });
  }

  const allItems = document.querySelectorAll('.faq-item');
  allItems.forEach((item) => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const q = item.querySelector('.faq-question');
      const a = item.querySelector('.faq-answer p');
      qEl.textContent = q ? q.textContent.replace(/[+\-]/g, '').trim() : '';
      aEl.textContent = a ? a.textContent.trim() : '';
      modal.classList.remove('open');
      modal.classList.add('show');
      setTimeout(() => modal.classList.add('open'), 220);
    });
  });

  closeBtn.addEventListener('click', () => modal.classList.remove('open', 'show'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open', 'show');
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// Login Guard for My Dashboard & Jobs
(function () {
  if (typeof document === 'undefined') return;

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.includes('user-dashboard.html') || href.includes('jobs.html')) {
      if (!localStorage.getItem('synstar_token')) {
        e.preventDefault();
        localStorage.setItem('synstar_redirect', href.includes('jobs.html') ? 'jobs.html' : 'user-dashboard.html');
        window.location.href = 'login.html';
      }
    }
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// Reusable OrbitingLogos Component for "Our Valued Partners & Clients"
(function () {
  if (typeof document === 'undefined') return;
  const partnersSection = document.querySelector('.partners-section');
  if (!partnersSection || partnersSection.querySelector('.orbit-stage')) return;

  const oldMarquee = partnersSection.querySelector('.marquee-wrapper');
  if (oldMarquee) oldMarquee.style.display = 'none';

  const logos = [
    { name: 'Swiggy', src: 'images/partners/swiggy.png' },
    { name: 'TCS', src: 'images/partners/tcs.webp' },
    { name: 'Zepto', src: 'images/partners/zepto.png' },
    { name: 'Spark Minda Foundation', src: 'images/partners/spark-minda.jpg' },
    { name: 'Airtel', src: 'images/partners/airtel.png' },
    { name: 'Amazon', src: 'images/partners/amazon.jpg' },
    { name: 'ICICI Bank', src: 'images/partners/icici.png' },
    { name: 'IDFC First Bank', src: 'images/partners/idfc.png' },
    { name: 'Lynk', src: 'images/partners/lynk.avif' },
    { name: 'Media Masons', src: 'images/partners/media-masons.jpg' },
    { name: 'Tanishq', src: 'images/partner-tanishq.jpg' },
    { name: 'Pro Elite Management Consultants', src: 'images/partner-pro-elite.png' },
    { name: 'Sowbaghya', src: 'images/partner-sowbaghya.png' },
    { name: 'TVS', src: 'images/partner-tvs.png' },
    { name: 'Client Partner', src: 'images/partner-client-5.jpg' },
    { name: 'CSD Facade Systems', src: 'images/partner-csd.png' },
    { name: 'Prowess Selling Skills', src: 'images/partner-prowess.png' },
    { name: 'FX', src: 'images/partner-fx.png' },
    { name: 'Shaadi.com', src: 'images/partner-shaadi.jpg' },
    { name: 'Titan Eye+', src: 'images/partner-titan-eye.png' },
    { name: 'IRTH', src: 'images/partner-irth.png' },
  ];

  function createTrainMarquee(list) {
    const wrap = document.createElement('div');
    wrap.className = 'orbit-stage';
    wrap.style.cssText = 'width:100%;overflow:hidden;padding:24px 0;background:transparent;';

    const track = document.createElement('div');
    track.className = 'marquee-track';
    track.style.cssText = 'display:flex;align-items:center;gap:48px;width:max-content;animation:marqueeTrain 38s linear infinite;';

    const allItems = [...list, ...list];
    allItems.forEach((logo) => {
      const card = document.createElement('div');
      card.style.cssText = 'min-width:150px;height:80px;display:flex;align-items:center;justify-content:center;background:transparent;border:none;box-shadow:none;padding:0 12px;';
      card.innerHTML = `<img src="${logo.src}" alt="${logo.name}" loading="lazy" style="max-height:46px;max-width:130px;object-fit:contain;mix-blend-mode:multiply;background:transparent;filter:grayscale(100%) opacity(0.65);transition:filter 0.25s ease,opacity 0.25s ease;" />`;
      track.appendChild(card);
    });

    wrap.appendChild(track);
    return wrap;
  }

  partnersSection.appendChild(createTrainMarquee(logos));
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();


// "My Applications" Nav Button (Next to Contact Us) + Login Guard
(function () {
  if (typeof document === 'undefined') return;
  const contactLink = document.querySelector('.nav-links a[href="contact.html"], .nav-links a[href="/contact.html"]');
  if (contactLink && !document.querySelector('.nav-my-apps-btn')) {
    const appBtn = document.createElement('a');
    appBtn.href = 'my-applications.html';
    appBtn.className = 'nav-my-apps-btn';
    appBtn.textContent = 'My Applications';
    contactLink.insertAdjacentElement('afterend', appBtn);
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.includes('my-applications.html')) {
      if (!localStorage.getItem('synstar_token')) {
        e.preventDefault();
        localStorage.setItem('synstar_redirect', 'my-applications.html');
        window.location.href = 'login.html';
      }
    }
  });
  window.addEventListener('pageshow', () => {
    document.body.classList.remove('is-leaving', 'page-leaving');
    document.querySelectorAll('.page-transition-overlay, .page-transition, .split-transition').forEach((el) => {
      el.classList.remove('active', 'is-active', 'show');
      el.style.display = 'none';
    });
  });
})();
