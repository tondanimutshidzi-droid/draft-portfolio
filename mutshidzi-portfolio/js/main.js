/* =============================================================
   Mutshidzi Nemavhulani — portfolio interactions
   No dependencies. Everything degrades gracefully.

   1. theme toggle (dark / light, remembered)
   2. starfield background
   3. split-word heading reveals
   4. scroll reveals, progress bar, active nav
   5. mobile menu
   6. parallax, card glow, custom cursor
   7. contact form validation
   ============================================================= */
(function () {
  'use strict';

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = motionQuery.matches;
  var finePointer = window.matchMedia('(pointer:fine)').matches;

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var root = document.documentElement;

  /* current year */
  var year = $('#year');
  if (year) year.textContent = new Date().getFullYear();


  /* =========================================================
     1. THEME
     ========================================================= */
  var THEME_KEY = 'mn-theme';
  var themeBtn = $('#themeToggle');
  var themeMeta = $('#themeColorMeta');
  var themeListeners = [];

  function currentTheme() {
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* private mode */ }

    if (themeBtn) {
      themeBtn.setAttribute('aria-label',
        theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    }
    if (themeMeta) themeMeta.setAttribute('content', theme === 'light' ? '#EEF2F9' : '#05080F');

    themeListeners.forEach(function (fn) { fn(theme); });
  }

  /* sync the button label with whatever the inline <head> script picked */
  applyTheme(currentTheme());

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      applyTheme(currentTheme() === 'light' ? 'dark' : 'light');
    });
  }

  /* follow the OS if the visitor has never chosen manually */
  var osTheme = window.matchMedia('(prefers-color-scheme: light)');
  var onOsChange = function (e) {
    var stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (err) { /* ignore */ }
    if (!stored) applyTheme(e.matches ? 'light' : 'dark');
  };
  if (osTheme.addEventListener) osTheme.addEventListener('change', onOsChange);
  else if (osTheme.addListener) osTheme.addListener(onOsChange);


  /* =========================================================
     2. STARFIELD
     ========================================================= */
  (function starfield() {
    var canvas = $('#stars');
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext('2d');
    var stars = [];
    var shooting = null;
    var w = 0, h = 0, dpr = 1;
    var pointerX = 0, pointerY = 0;   // parallax target
    var offX = 0, offY = 0;           // eased parallax
    var scrollShift = 0;
    var rafId = null;
    var lastTime = 0;
    var nextShot = 0;

    var colour = { rgb: '190,215,255', alpha: 1 };

    function readColour() {
      var cs = getComputedStyle(root);
      var rgb = cs.getPropertyValue('--star-rgb').trim();
      var alpha = parseFloat(cs.getPropertyValue('--star-alpha'));
      colour.rgb = rgb || '190,215,255';
      colour.alpha = isNaN(alpha) ? 1 : alpha;
    }

    function build() {
      var area = window.innerWidth * window.innerHeight;
      // ~1 star per 9,000px², capped so phones and 5K displays both stay smooth
      var count = Math.round(Math.min(260, Math.max(60, area / 9000)));
      stars = [];
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random(),                          // normalised 0–1
          y: Math.random(),
          r: Math.random() * 1.25 + 0.35,            // radius in css px
          depth: Math.random() * 0.8 + 0.2,          // parallax + drift factor
          base: Math.random() * 0.55 + 0.25,         // base opacity
          phase: Math.random() * Math.PI * 2,
          speed: Math.random() * 0.9 + 0.35          // twinkle speed
        });
      }
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
      if (reduced) draw(0);
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var twinkle = reduced ? 1 : 0.55 + 0.45 * Math.sin(t * 0.0012 * s.speed + s.phase);
        var a = s.base * twinkle * colour.alpha;

        var x = s.x * w + offX * s.depth;
        var y = s.y * h + offY * s.depth - scrollShift * s.depth * 0.06;

        // wrap so parallax never leaves empty bands at the edges
        x = ((x % w) + w) % w;
        y = ((y % h) + h) % h;

        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + colour.rgb + ',' + a.toFixed(3) + ')';
        ctx.fill();

        // a soft halo on the largest stars
        if (s.r > 1.3) {
          ctx.beginPath();
          ctx.arc(x, y, s.r * 3.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + colour.rgb + ',' + (a * 0.12).toFixed(3) + ')';
          ctx.fill();
        }
      }

      if (shooting) drawShootingStar();
    }

    function drawShootingStar() {
      var s = shooting;
      var tailX = s.x - Math.cos(s.angle) * s.len;
      var tailY = s.y - Math.sin(s.angle) * s.len;
      var grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
      grad.addColorStop(0, 'rgba(' + colour.rgb + ',' + (0.85 * s.life * colour.alpha).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(' + colour.rgb + ',0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }

    function spawnShootingStar() {
      var angle = Math.PI * (0.12 + Math.random() * 0.14); // shallow, downward-right
      shooting = {
        x: Math.random() * w * 0.7 - w * 0.1,
        y: Math.random() * h * 0.45,
        angle: angle,
        speed: 9 + Math.random() * 6,
        len: 90 + Math.random() * 120,
        life: 1
      };
    }

    function step(t) {
      if (!lastTime) lastTime = t;
      var dt = Math.min(t - lastTime, 50);
      lastTime = t;

      // ease parallax toward the pointer
      offX += (pointerX - offX) * 0.045;
      offY += (pointerY - offY) * 0.045;

      // slow constant drift
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        s.y -= (0.000004 * dt) * s.depth;
        if (s.y < -0.02) { s.y = 1.02; s.x = Math.random(); }
      }

      // occasional shooting star
      if (!shooting && t > nextShot) {
        spawnShootingStar();
      }
      if (shooting) {
        shooting.x += Math.cos(shooting.angle) * shooting.speed;
        shooting.y += Math.sin(shooting.angle) * shooting.speed;
        shooting.life -= 0.012;
        if (shooting.life <= 0 || shooting.x > w + 200 || shooting.y > h + 200) {
          shooting = null;
          nextShot = t + 9000 + Math.random() * 12000;
        }
      }

      draw(t);
      rafId = requestAnimationFrame(step);
    }

    function start() {
      if (reduced || rafId !== null) return;
      lastTime = 0;
      nextShot = performance.now() + 4000 + Math.random() * 6000;
      rafId = requestAnimationFrame(step);
    }
    function stop() {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    }

    readColour();
    resize();
    start();

    themeListeners.push(function () {
      readColour();
      if (reduced) draw(0);
    });

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 180);
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(resize, 260);
    });

    if (finePointer && !reduced) {
      window.addEventListener('mousemove', function (e) {
        pointerX = (e.clientX / w - 0.5) * 34;
        pointerY = (e.clientY / h - 0.5) * 34;
      }, { passive: true });
    }

    window.addEventListener('scroll', function () {
      scrollShift = window.scrollY;
    }, { passive: true });

    // don't burn battery in a background tab
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });

    // if the visitor turns reduced-motion on mid-session, respect it
    var onMotionChange = function (e) {
      reduced = e.matches;
      if (reduced) { stop(); draw(0); } else { start(); }
    };
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
    else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
  })();


  /* =========================================================
     3. SPLIT HEADINGS
     ========================================================= */
  $$('[data-split]').forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach(function (word, i) {
      var outer = document.createElement('span');
      outer.className = 'word';
      var inner = document.createElement('span');
      inner.className = 'word__in';
      inner.style.setProperty('--i', i);
      inner.textContent = word;
      outer.appendChild(inner);
      el.appendChild(outer);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });


  /* =========================================================
     4. SCROLL REVEALS / PROGRESS / ACTIVE NAV
     ========================================================= */
  $$('[data-reveal]').forEach(function (el) {
    if (el.dataset.delay) el.style.setProperty('--d', el.dataset.delay);
  });

  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in', 'is-split-in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    $$('[data-reveal], [data-split]').forEach(function (el) { io.observe(el); });
  } else {
    $$('[data-reveal], [data-split]').forEach(function (el) {
      el.classList.add('is-in', 'is-split-in');
    });
  }

  /* the hero is above the fold — fire it straight away */
  requestAnimationFrame(function () {
    setTimeout(function () {
      $$('.hero [data-split], .hero [data-reveal]').forEach(function (el) {
        el.classList.add('is-in', 'is-split-in');
      });
    }, 120);
  });

  var header = $('#header');
  var bar = $('#progressBar');
  var steps = $('#steps');
  var stepsFill = $('#stepsFill');
  var navLinks = $$('.nav__link');
  var sections = navLinks.map(function (a) { return $(a.getAttribute('href')); }).filter(Boolean);

  var lastY = window.scrollY;
  var ticking = false;
  var menuOpen = false;

  function onScroll() {
    var y = window.scrollY;

    if (header) {
      var goingDown = y > lastY && y > 420;
      header.classList.toggle('is-hidden', goingDown && !menuOpen);
    }
    lastY = y;

    if (bar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    }

    if (steps && stepsFill) {
      var r = steps.getBoundingClientRect();
      var p = (window.innerHeight * 0.65 - r.top) / r.height;
      stepsFill.style.height = Math.max(0, Math.min(1, p)) * 100 + '%';
    }

    var activeId = '';
    sections.forEach(function (s) {
      if (s.getBoundingClientRect().top <= window.innerHeight * 0.4) activeId = '#' + s.id;
    });
    navLinks.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('href') === activeId);
    });

    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();


  /* =========================================================
     5. MOBILE MENU
     ========================================================= */
  var burger = $('#burger');
  var menu = $('#mobileMenu');

  function setMenu(open) {
    menuOpen = open;
    if (!menu || !burger) return;
    menu.classList.toggle('is-open', open);
    burger.classList.toggle('is-open', open);
    // the close button lives in the header — never let it stay hidden
    if (open && header) header.classList.remove('is-hidden');
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) menu.removeAttribute('inert');
    else menu.setAttribute('inert', '');
  }

  if (burger) burger.addEventListener('click', function () { setMenu(!menuOpen); });
  if (menu) $$('a', menu).forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menuOpen) { setMenu(false); if (burger) burger.focus(); }
  });
  // close the menu if the viewport grows past the mobile breakpoint
  var wideQuery = window.matchMedia('(min-width: 921px)');
  var onWide = function (e) { if (e.matches && menuOpen) setMenu(false); };
  if (wideQuery.addEventListener) wideQuery.addEventListener('change', onWide);
  else if (wideQuery.addListener) wideQuery.addListener(onWide);


  /* =========================================================
     6. PARALLAX / CARD GLOW / CURSOR
     ========================================================= */
  var parallax = $$('[data-parallax]');
  if (parallax.length && !reduced && finePointer) {
    window.addEventListener('mousemove', function (e) {
      var cx = e.clientX - window.innerWidth / 2;
      var cy = e.clientY - window.innerHeight / 2;
      parallax.forEach(function (el) {
        var k = parseFloat(el.dataset.parallax) || 0.03;
        el.style.transform = 'translate3d(' + cx * k + 'px,' + cy * k + 'px,0)';
      });
    }, { passive: true });
  }

  $$('.card').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
    });
  });

  var ring = $('#cursor');
  var dot = $('#cursorDot');
  if (ring && dot && !reduced && finePointer) {
    var mx = window.innerWidth / 2, my = window.innerHeight / 2;
    var rx = mx, ry = my;

    window.addEventListener('mousemove', function (e) {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
    }, { passive: true });

    (function loop() {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      requestAnimationFrame(loop);
    })();

    $$('[data-cursor]').forEach(function (el) {
      var mode = el.dataset.cursor;
      el.addEventListener('mouseenter', function () { ring.classList.add('is-' + mode); });
      el.addEventListener('mouseleave', function () { ring.classList.remove('is-' + mode); });
    });
  }


  /* =========================================================
     7. CONTACT FORM  —  ⚙ SETUP GOES HERE

     Fill in ONE of the two keys below and enquiries get emailed
     to you. Leave both blank and the form falls back to opening
     the visitor's own mail app with everything pre-filled.

     ── Option A: Web3Forms (easiest — no account) ──────────
     Go to web3forms.com, type in mutshidzinemavhulani@gmail.com,
     and they email you an Access Key. Paste it below. Done.

     ── Option B: Formspree (needs a free account) ──────────
     Sign up at formspree.io, create a form, and copy the code
     from the end of the endpoint they give you — so
     https://formspree.io/f/xdkozbql  becomes  'xdkozbql'.

     Only fill in one. If both are set, Web3Forms wins.
     ========================================================= */
  var WEB3FORMS_KEY = '';
  var FORMSPREE_ID  = '';

  var CONTACT_EMAIL = 'mutshidzinemavhulani@gmail.com';

  var form = $('#contactForm');
  var status = $('#formStatus');
  var submitBtn = $('#formSubmit');
  var submitLabel = submitBtn ? $('.btn__label', submitBtn) : null;

  function setStatus(text, kind) {
    if (!status) return;
    status.className = 'form__status' + (kind ? ' is-' + kind : '');
    status.textContent = text;
  }

  function setBusy(busy) {
    if (!submitBtn) return;
    submitBtn.disabled = busy;
    submitBtn.classList.toggle('is-busy', busy);
    if (submitLabel) submitLabel.textContent = busy ? 'Sending…' : 'Send enquiry';
  }

  function validate() {
    var ok = true;

    $$('input, textarea', form).forEach(function (input) {
      if (input.type === 'hidden' || input.name === '_gotcha') return;

      var wrap = input.closest('.field');
      if (!wrap) return;

      var old = $('.err', wrap);
      if (old) old.remove();
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');

      var empty = input.hasAttribute('required') && !input.value.trim();
      var badMail = input.type === 'email' && input.value &&
                    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value);

      if (empty || badMail) {
        ok = false;
        input.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        var msg = document.createElement('p');
        msg.className = 'err';
        msg.textContent = badMail ? 'That email address doesn’t look right.' : 'This field is required.';
        wrap.appendChild(msg);
      }
    });

    return ok;
  }

  /* fallback: hand the enquiry to the visitor's mail app, pre-filled */
  function openMailClient(data) {
    var lines = [
      'Name: ' + (data.get('name') || ''),
      'Email: ' + (data.get('email') || ''),
      'Company: ' + (data.get('company') || '—'),
      'Budget: ' + (data.get('budget') || 'Not specified'),
      '',
      'Project details:',
      (data.get('message') || '')
    ];
    var href = 'mailto:' + CONTACT_EMAIL +
               '?subject=' + encodeURIComponent('New enquiry from your portfolio site') +
               '&body=' + encodeURIComponent(lines.join('\n'));
    window.location.href = href;
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!validate()) {
        setStatus('Please fix the highlighted fields.');
        var firstBad = $('.is-invalid', form);
        if (firstBad) firstBad.focus();
        return;
      }

      var data = new FormData(form);

      // silently drop anything that tripped the spam trap
      if (data.get('_gotcha')) {
        setStatus('Thanks — your enquiry is on its way.', 'ok');
        form.reset();
        return;
      }

      /* no key set yet — hand off to the visitor's mail app */
      if (!WEB3FORMS_KEY && !FORMSPREE_ID) {
        setStatus('Opening your email app with the details filled in — just hit send. ' +
                  'If nothing opens, email ' + CONTACT_EMAIL + ' directly.', 'ok');
        openMailClient(data);
        return;
      }

      var endpoint;
      if (WEB3FORMS_KEY) {
        endpoint = 'https://api.web3forms.com/submit';
        data.append('access_key', WEB3FORMS_KEY);
        data.append('subject', 'New enquiry from your portfolio site');
        data.append('from_name', 'Portfolio website');
      } else {
        endpoint = 'https://formspree.io/f/' + FORMSPREE_ID;
      }

      setBusy(true);
      setStatus('Sending…');

      fetch(endpoint, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' }
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; })
            .then(function (body) { return { ok: res.ok, body: body }; });
        })
        .then(function (r) {
          // Web3Forms reports failure in the body even on a 200
          var failed = !r.ok || r.body.success === false;
          if (!failed) {
            form.reset();
            setStatus('Thanks — your enquiry is in. I’ll reply within two working days.', 'ok');
            return;
          }
          var detail = r.body.message ||
            (r.body.errors && r.body.errors.length
              ? r.body.errors.map(function (x) { return x.message; }).join(', ')
              : 'something went wrong at the other end');
          throw new Error(detail);
        })
        .catch(function (err) {
          setStatus('Couldn’t send that — ' + (err.message || 'check your connection') +
                    '. You can email ' + CONTACT_EMAIL + ' instead.', 'err');
        })
        .then(function () { setBusy(false); });
    });
  }
})();
