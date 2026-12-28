(function () {
  if (document.getElementById('aiChatbot')) return;

  const widgetHTML = `
  <div class="ai-chatbot-widget" id="aiChatbot">
    <div class="ai-greeting-bubble" id="aiGreetingBubble">Hi! &#128075;</div>

    <div class="ai-chat-window" id="aiChatWindow" aria-hidden="true">
      <div class="ai-chat-header">
        <div class="ai-chat-avatar-sm">
          <img src="images/ai-robot.png" alt="Syn Star AI" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />
        </div>
        <div class="ai-chat-title">
          <strong>Syn Star AI</strong>
          <span>Online &bull; Ask anything</span>
        </div>
        <button type="button" class="ai-chat-close" id="aiChatClose" aria-label="Close chat">&times;</button>
      </div>

      <div class="ai-chat-messages" id="aiChatMessages">
        <div class="ai-msg bot">
          Hi! How can I help you today? Ask me anything about <strong>Syn Star Staffing &amp; Software Solutions</strong>!
        </div>
      </div>

      <div class="ai-quick-chips">
        <button type="button" class="ai-chip" data-q="What services do you offer?">Services</button>
        <button type="button" class="ai-chip" data-q="Tell me about Syn Star 360 and Academy">360 &amp; Academy</button>
        <button type="button" class="ai-chip" data-q="Which industries do you serve?">Industries</button>
        <button type="button" class="ai-chip" data-q="What is your contact number and address?">Contact</button>
      </div>

      <form class="ai-chat-input-bar" id="aiChatForm">
        <input type="text" id="aiChatInput" placeholder="Type your question..." autocomplete="off" required />
        <button type="submit" aria-label="Send">&#10148;</button>
      </form>
    </div>

    <button type="button" class="ai-chat-launcher" id="aiChatLauncher" aria-label="Open AI Assistant">
      <img src="images/ai-robot.png" alt="AI Assistant" class="ai-doll-svg" style="object-fit:cover;" />
    </button>
  </div>`;

  document.body.insertAdjacentHTML('beforeend', widgetHTML);

  const launcher = document.getElementById('aiChatLauncher');
  const widget = document.getElementById('aiChatbot');
  const chatWin = document.getElementById('aiChatWindow');
  const closeBtn = document.getElementById('aiChatClose');
  const chatForm = document.getElementById('aiChatForm');
  const chatInput = document.getElementById('aiChatInput');
  const chatMsgs = document.getElementById('aiChatMessages');
  const greetBubble = document.getElementById('aiGreetingBubble');

  const isHomePage = window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/');
  if (widget && isHomePage) {
    widget.classList.add('roaming');
    setTimeout(() => widget.classList.remove('roaming'), 18000);
  }

  function getBotReply(q) {
    const text = q.toLowerCase();
    if (text.includes('name') || text.includes('company') || text.includes('syn star') || text.includes('about') || text.includes('who are you')) {
      return 'We are Syn Star Staffing and Software Solutions Pvt Ltd, based in Guindy, Chennai, with 10+ years of corporate experience bridging top-tier talent and advanced technology.';
    }
    if (text.includes('service') || text.includes('offer') || text.includes('what do you do')) {
      return 'We offer 4 core service pillars: Recruitment (HR Consultancy, Global Recruitment, 3PL & Warehouse), Syn Star 360 Business Solution (Startup Development & Hiring), System Career Academy, and Custom Software Development.';
    }
    if (text.includes('360') || text.includes('startup')) {
      return 'Syn Star 360 Business Solution helps businesses scale from idea to market leadership, including Startup Development & Hiring (fractional C-suite, lean dev teams, and GTM hires).';
    }
    if (text.includes('academy') || text.includes('training') || text.includes('course')) {
      return 'System Career Academy provides full-stack & IT bootcamps, corporate readiness coaching, and 100% placement assistance with 500+ partner companies.';
    }
    if (text.includes('recruit') || text.includes('hr') || text.includes('global') || text.includes('3pl') || text.includes('warehouse') || text.includes('staff')) {
      return 'Under Recruitment, we provide Permanent & Contract Staffing, Executive Search, HR Consultancy, Global Recruitment (20+ countries with visa support), and 3PL & Warehouse Operations.';
    }
    if (text.includes('software') || text.includes('app') || text.includes('web') || text.includes('rbi') || text.includes('secur') || text.includes('tech')) {
      return 'We build custom web, mobile, and enterprise software (React, Angular, Vue, Node.js, Python, .NET, Java, Flutter, AWS/Azure) with RBI-compliant security, encryption, and post-launch support.';
    }
    if (text.includes('industr') || text.includes('sector') || text.includes('retail') || text.includes('hospitality') || text.includes('manufactur')) {
      return 'We serve Manufacturing (1,039 Placements), Retail (1,740 Placements), Hospitality (2,256 Placements), IT, BFSI, Healthcare, and 3PL Logistics.';
    }
    if (text.includes('partner') || text.includes('register') || text.includes('client') || text.includes('amazon') || text.includes('tcs') || text.includes('icici')) {
      return 'Our valued partners include Amazon, ICICI Bank, IDFC First Bank, LYNK, Swiggy, TCS, Zepto, and Airtel. You can register your company via our "Partner With Us" page!';
    }
    if (text.includes('fast') || text.includes('time') || text.includes('how quickly') || text.includes('72')) {
      return 'Our average time to hire is 72 hours for rapid roles, and 5–10 business days for specialized staffing requests.';
    }
    if (text.includes('contact') || text.includes('phone') || text.includes('call') || text.includes('address') || text.includes('email') || text.includes('hour') || text.includes('location')) {
      return 'Call us at +91 9150881630 or email info@synstarstaffing.com (Mon–Fri, 9:30 AM to 6:30 PM). Office: 30/1, Five Furlong Road, Manthoppu 1st Street, Maduvankarai, Guindy, Chennai – 600032.';
    }
    if (text.includes('achiev') || text.includes('stat') || text.includes('countr') || text.includes('rate')) {
      return 'We have a 95% placement success rate, 72Hrs average time to hire, 1,000+ placements, 500+ client companies, and serve 18+ countries!';
    }
    return 'I am not sure about that. Please ask our HR team at +91 9150881630 or email info@synstarstaffing.com.';
  }

  function appendMsg(text, who) {
    const div = document.createElement('div');
    div.className = 'ai-msg ' + who;
    div.textContent = text;
    chatMsgs.appendChild(div);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
  }

  launcher.addEventListener('click', () => {
    if (widget) widget.classList.remove('roaming');
    chatWin.classList.toggle('open');
    if (greetBubble) greetBubble.style.display = 'none';
  });

  closeBtn.addEventListener('click', () => chatWin.classList.remove('open'));

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = chatInput.value.trim();
    if (!q) return;
    appendMsg(q, 'user');
    chatInput.value = '';
    setTimeout(() => appendMsg(getBotReply(q), 'bot'), 350);
  });

  document.querySelectorAll('.ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.dataset.q;
      appendMsg(q, 'user');
      setTimeout(() => appendMsg(getBotReply(q), 'bot'), 300);
    });
  });
})();


// Split-Logo Page Transition (Dark Red & Black + Blue/Orange Split Logo)
(function () {
  if (typeof document === 'undefined') return;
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
    overlay.classList.add('closed', 'closing');
    setTimeout(() => {
      window.location.href = href;
    }, 600);
  });
})();
