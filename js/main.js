/* ==========================================================================
   SMART PATERNOSTER — INTERACTIVE ENGINE
   Lenis Smooth Scroll + GSAP ScrollTrigger + Live Loop Simulator + UI Controls
   ========================================================================== */

(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis = null;

  // Ensure loading curtain never blocks view even if external scripts lag
  const releaseCurtain = () => {
    document.body.classList.remove('is-loading');
  };

  /* ------------------------------------------------------------------------
     1. TEXT SPLITTING UTILITY (Character & Word Reveal)
  ------------------------------------------------------------------------ */
  function splitTextElements() {
    document.querySelectorAll('[data-split]').forEach((el) => {
      const mode = el.dataset.split;
      const rawText = el.textContent.trim();
      if (!rawText) return;

      el.setAttribute('aria-label', rawText);
      el.textContent = '';

      const words = rawText.split(/\s+/);
      words.forEach((word, wIdx) => {
        const wordWrap = document.createElement('span');
        wordWrap.className = 'split-word';
        wordWrap.setAttribute('aria-hidden', 'true');

        if (mode === 'chars') {
          Array.from(word).forEach((ch) => {
            const charSpan = document.createElement('span');
            charSpan.className = 'split-char';
            charSpan.textContent = ch;
            wordWrap.appendChild(charSpan);
          });
        } else {
          const wordInner = document.createElement('span');
          wordInner.className = 'split-word-inner';
          wordInner.textContent = word;
          wordWrap.appendChild(wordInner);
        }

        el.appendChild(wordWrap);
        if (wIdx < words.length - 1) {
          el.appendChild(document.createTextNode(' '));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. CONTINUOUS LOOP KINEMATICS (Hero SVG & Interactive Simulator SVG)
  ------------------------------------------------------------------------ */
  function getStadiumPoint(t, cx, cy, halfW, straightHalfH) {
    // t in [0, 1): clockwise loop starting bottom-left ascending
    const r = halfW;
    const straightLen = straightHalfH * 2;
    const arcLen = Math.PI * r;
    const totalLen = 2 * straightLen + 2 * arcLen;
    let d = ((t % 1) + 1) % 1 * totalLen;

    // 1. Left straight (ascending: y from cy + straightHalfH to cy - straightHalfH)
    if (d < straightLen) {
      return { x: cx - halfW, y: cy + straightHalfH - d };
    }
    d -= straightLen;

    // 2. Top semicircle (left to right: angle PI -> 2*PI)
    if (d < arcLen) {
      const theta = Math.PI + (d / arcLen) * Math.PI;
      return {
        x: cx + r * Math.cos(theta),
        y: (cy - straightHalfH) + r * Math.sin(theta)
      };
    }
    d -= arcLen;

    // 3. Right straight (descending: y from cy - straightHalfH to cy + straightHalfH)
    if (d < straightLen) {
      return { x: cx + halfW, y: (cy - straightHalfH) + d };
    }
    d -= straightLen;

    // 4. Bottom semicircle (right to left: angle 0 -> PI)
    const theta = (d / arcLen) * Math.PI;
    return {
      x: cx + r * Math.cos(theta),
      y: (cy + straightHalfH) + r * Math.sin(theta)
    };
  }

  function initHeroLoopAnimation() {
    const group = document.getElementById('heroLoopCabins');
    if (!group) return;
    const cabins = Array.from(group.querySelectorAll('.loop-cabin'));
    let phase = 0;

    function tick() {
      if (!prefersReducedMotion) {
        phase = (phase + 0.0012) % 1;
      }
      cabins.forEach((cabin) => {
        const offset = parseFloat(cabin.dataset.offset || '0');
        const pt = getStadiumPoint(phase + offset, 140, 190, 52, 95);
        cabin.setAttribute('transform', `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`);
      });
      if (!prefersReducedMotion) {
        requestAnimationFrame(tick);
      }
    }
    tick();
  }

  /* ------------------------------------------------------------------------
     3. INTERACTIVE SAFETY & TRAY RETRIEVAL SIMULATOR
  ------------------------------------------------------------------------ */
  const simState = {
    mode: 'safe',
    phase: 0,
    speed: 0.0014,
    targetTray: null,
    manualLockUntil: 0
  };

  function initSimulator() {
    const group = document.getElementById('simCabinsGroup');
    const lcd = document.getElementById('simLcd');
    const lcdText = document.getElementById('simLcdText');
    const entryZone = document.getElementById('simEntryZone');
    const obstacleIcon = document.getElementById('simObstacleIcon');
    const lightCurtain = document.getElementById('simLightCurtain');
    const ledGreen = document.getElementById('simLedGreen');
    const ledRed = document.getElementById('simLedRed');
    const modeBtns = document.querySelectorAll('.sim-mode-btn');
    const traySelect = document.getElementById('traySelect');
    const gotoBtn = document.getElementById('gotoTrayBtn');
    const resumeBtn = document.getElementById('resumeLoopBtn');
    const encoderReadout = document.getElementById('simEncoderReadout');
    const pwmReadout = document.getElementById('simPwmReadout');
    const paceReadout = document.getElementById('simPaceReadout');

    if (!group) return;

    const totalTrays = 6;
    const trayEls = [];
    for (let i = 0; i < totalTrays; i++) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = `
        <rect x="-24" y="-15" width="48" height="30" rx="5" fill="#0f172a" stroke="#00e5ff" stroke-width="1.8" />
        <text x="0" y="4" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono" font-size="10">T-0${i + 1}</text>
      `;
      group.appendChild(g);
      trayEls.push({
        el: g,
        rect: g.querySelector('rect'),
        offset: i / totalTrays,
        id: i + 1
      });
    }

    function applyMode(mode, fromUser = false) {
      if (fromUser) {
        simState.manualLockUntil = Date.now() + 7000;
      }
      simState.mode = mode;
      simState.targetTray = null;

      modeBtns.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.mode === mode);
      });

      lcd.className = 'sim-lcd';
      const curtainLines = lightCurtain ? lightCurtain.querySelectorAll('line') : [];

      if (mode === 'safe') {
        simState.speed = 0.0014;
        lcdText.textContent = 'SAFE // 0.3 m/s';
        if (pwmReadout) pwmReadout.textContent = '75%';
        if (paceReadout) paceReadout.textContent = '0.30 m/s';
        entryZone.setAttribute('fill', 'rgba(16,185,129,0.22)');
        entryZone.setAttribute('stroke', '#10b981');
        obstacleIcon.setAttribute('opacity', '0');
        ledGreen.setAttribute('fill', '#10b981');
        ledRed.setAttribute('fill', 'rgba(239,68,68,0.22)');
        curtainLines.forEach((l) => l.setAttribute('stroke', '#10b981'));
      } else if (mode === 'wait') {
        simState.speed = 0.0014;
        lcd.classList.add('state-wait');
        lcdText.textContent = 'WAIT // UNSAFE ENTRY';
        if (pwmReadout) pwmReadout.textContent = '75%';
        if (paceReadout) paceReadout.textContent = '0.30 m/s';
        entryZone.setAttribute('fill', 'rgba(245,158,11,0.22)');
        entryZone.setAttribute('stroke', '#f59e0b');
        obstacleIcon.setAttribute('opacity', '0');
        ledGreen.setAttribute('fill', 'rgba(16,185,129,0.22)');
        ledRed.setAttribute('fill', '#f59e0b');
        curtainLines.forEach((l) => l.setAttribute('stroke', '#f59e0b'));
      } else if (mode === 'obstacle') {
        simState.speed = 0;
        lcd.classList.add('state-obstacle');
        lcdText.textContent = 'EMERGENCY STOP // OBSTACLE';
        if (pwmReadout) pwmReadout.textContent = '0%';
        if (paceReadout) paceReadout.textContent = '0.00 m/s';
        entryZone.setAttribute('fill', 'rgba(239,68,68,0.26)');
        entryZone.setAttribute('stroke', '#ef4444');
        obstacleIcon.setAttribute('opacity', '1');
        ledGreen.setAttribute('fill', 'rgba(16,185,129,0.22)');
        ledRed.setAttribute('fill', '#ef4444');
        curtainLines.forEach((l) => l.setAttribute('stroke', '#ef4444'));
      } else if (mode === 'access') {
        simState.speed = 0.00065;
        lcd.classList.add('state-access');
        lcdText.textContent = 'ACCESS MODE // 0.15 m/s';
        if (pwmReadout) pwmReadout.textContent = '42%';
        if (paceReadout) paceReadout.textContent = '0.15 m/s';
        entryZone.setAttribute('fill', 'rgba(0,229,255,0.22)');
        entryZone.setAttribute('stroke', '#00e5ff');
        obstacleIcon.setAttribute('opacity', '0');
        ledGreen.setAttribute('fill', '#10b981');
        ledRed.setAttribute('fill', 'rgba(239,68,68,0.22)');
        curtainLines.forEach((l) => l.setAttribute('stroke', '#00e5ff'));
      }
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => applyMode(btn.dataset.mode, true));
    });

    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => applyMode('safe', true));
    }

    if (gotoBtn && traySelect) {
      gotoBtn.addEventListener('click', () => {
        const targetId = parseInt(traySelect.value, 10);
        if (simState.mode === 'obstacle') {
          applyMode('safe', true);
        }
        simState.manualLockUntil = Date.now() + 9000;
        simState.targetTray = targetId;
        simState.speed = 0.0032;
        lcd.className = 'sim-lcd state-access';
        lcdText.textContent = `INDEXING // GOTO T-0${targetId}`;
        if (pwmReadout) pwmReadout.textContent = '95%';
        if (paceReadout) paceReadout.textContent = '0.45 m/s';
      });
    }

    function simTick() {
      if (simState.targetTray !== null) {
        const targetOffset = (simState.targetTray - 1) / totalTrays;
        // Entry window sits around t = 0.12 (middle of left ascending shaft)
        const targetPhase = (1.12 - targetOffset) % 1;
        let diff = (targetPhase - simState.phase + 1) % 1;
        if (diff < 0.004 || diff > 0.996) {
          simState.phase = targetPhase;
          simState.speed = 0;
          lcd.className = 'sim-lcd';
          lcdText.textContent = `LOCKED // TRAY 0${simState.targetTray} READY`;
          if (pwmReadout) pwmReadout.textContent = '0%';
          if (paceReadout) paceReadout.textContent = '0.00 m/s';
          simState.targetTray = null;
        } else {
          simState.phase = (simState.phase + simState.speed) % 1;
        }
      } else {
        simState.phase = (simState.phase + simState.speed) % 1;
      }

      if (encoderReadout) {
        const deg = Math.round(simState.phase * 360) % 360;
        encoderReadout.textContent = `${String(deg).padStart(3, '0')}°`;
      }

      trayEls.forEach((tray) => {
        const t = (simState.phase + tray.offset) % 1;
        const pt = getStadiumPoint(t, 180, 160, 80, 68);
        tray.el.setAttribute('transform', `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`);
        const isSelected = parseInt(traySelect?.value || '0', 10) === tray.id;
        tray.rect.setAttribute('stroke', isSelected ? '#10b981' : '#00e5ff');
        tray.rect.setAttribute('stroke-width', isSelected ? '2.4' : '1.6');
      });

      if (!prefersReducedMotion) {
        requestAnimationFrame(simTick);
      }
    }

    simTick();
    window.__setSimMode = (mode) => {
      if (Date.now() > simState.manualLockUntil) {
        applyMode(mode, false);
      }
    };
  }

  /* ------------------------------------------------------------------------
     4. SMOOTH SCROLLING (LENIS) & GSAP SCROLLTRIGGER ANIMATIONS
  ------------------------------------------------------------------------ */
  function initScrollAndAnimations() {
    const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
    const hasLenis = typeof window.Lenis !== 'undefined';

    if (hasLenis && !prefersReducedMotion) {
      lenis = new window.Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5
      });

      if (hasGSAP) {
        lenis.on('scroll', window.ScrollTrigger.update);
        window.gsap.ticker.add((time) => {
          lenis.raf(time * 1000);
        });
        window.gsap.ticker.lagSmoothing(0);
      } else {
        const raf = (time) => {
          lenis.raf(time);
          requestAnimationFrame(raf);
        };
        requestAnimationFrame(raf);
      }
    }

    if (!hasGSAP) {
      initFallbackObservers();
      return;
    }

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.defaults({ fastScrollEnd: true });

    // Top Scroll Progress Bar
    gsap.to('#scrollProgressBar', {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true
      }
    });

    // Side Paternoster Scroll-Rail Cabin
    if (document.getElementById('railCabin')) {
      gsap.to('#railCabin', {
        top: '100%',
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true
        }
      });
    }

    window.addEventListener('load', () => {
      ScrollTrigger.refresh();
    });

    if (prefersReducedMotion) {
      initFallbackObservers();
      return;
    }

    // Hero Entrance Timeline
    const heroTl = gsap.timeline({ delay: 0.15 });
    heroTl
      .from('.hero-title .split-char', {
        y: 42,
        opacity: 0,
        duration: 0.72,
        stagger: 0.025,
        ease: 'power3.out'
      })
      .from(
        '.hero-subtitle .split-word-inner',
        {
          y: 24,
          opacity: 0,
          duration: 0.55,
          stagger: 0.02,
          ease: 'power2.out'
        },
        '-=0.45'
      )
      .from(
        '.hero-fade',
        {
          y: 26,
          opacity: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: 'power3.out'
        },
        '-=0.45'
      );

    // Hero Background Parallax + Multi-Layer Orb Parallax + Subtle Scroll Fade
    gsap.to('.hero-bg-img', {
      yPercent: 20,
      scale: 1.18,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true
      }
    });

    gsap.to('.hero-orb-1', {
      y: -90,
      x: 40,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true
      }
    });

    gsap.to('.hero-orb-2', {
      y: -50,
      x: -35,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true
      }
    });

    document.querySelectorAll('.section-parallax-glow').forEach((glow) => {
      gsap.fromTo(
        glow,
        { y: -60 },
        {
          y: 80,
          ease: 'none',
          scrollTrigger: {
            trigger: glow.closest('section'),
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        }
      );
    });

    gsap.to('.hero-container', {
      y: -36,
      opacity: 0.25,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: '35% top',
        end: 'bottom top',
        scrub: true
      }
    });

    // Section Title Word-by-Word Reveal
    document.querySelectorAll('.section-title').forEach((title) => {
      const words = title.querySelectorAll('.split-word-inner');
      if (!words.length) return;
      gsap.from(words, {
        y: '110%',
        opacity: 0,
        duration: 0.7,
        stagger: 0.035,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: title,
          start: 'top 88%',
          end: 'bottom 10%',
          toggleActions: 'play reverse play reverse'
        }
      });
    });

    // Generic Viewport Fade-In & Fade-Out Reveals
    document.querySelectorAll('.reveal-up').forEach((el) => {
      gsap.from(el, {
        y: 34,
        opacity: 0,
        duration: 0.72,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          end: 'bottom 8%',
          toggleActions: 'play reverse play reverse'
        }
      });
    });

    // Staggered Card Reveals
    ['.features-grid', '.gallery-grid', '.stats-grid'].forEach((gridSel) => {
      const cards = document.querySelectorAll(`${gridSel} .reveal-card`);
      if (!cards.length) return;
      gsap.from(cards, {
        y: 38,
        opacity: 0,
        duration: 0.7,
        stagger: 0.09,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: gridSel,
          start: 'top 86%',
          once: true
        }
      });
    });

    // Responsive Left / Right Slide Animations (Fade In + Out)
    const mm = gsap.matchMedia();
    mm.add('(min-width: 769px)', () => {
      document.querySelectorAll('.slide-from-left').forEach((el) => {
        gsap.from(el, {
          x: -56,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            end: 'bottom 8%',
            toggleActions: 'play reverse play reverse'
          }
        });
      });

      document.querySelectorAll('.slide-from-right').forEach((el) => {
        gsap.from(el, {
          x: 56,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            end: 'bottom 8%',
            toggleActions: 'play reverse play reverse'
          }
        });
      });
    });

    mm.add('(max-width: 768px)', () => {
      document.querySelectorAll('.slide-from-left, .slide-from-right').forEach((el) => {
        gsap.from(el, {
          y: 36,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        });
      });
    });

    // Scroll-Linked Image Zoom In & Out During Scrolling
    document.querySelectorAll('.zoom-on-scroll').forEach((img) => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: img.closest('.zoom-on-scroll-wrap') || img,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true
        }
      });
      tl.fromTo(img, { scale: 0.96 }, { scale: 1.08, ease: 'none', duration: 0.5 })
        .to(img, { scale: 0.96, ease: 'none', duration: 0.5 });
    });

    // Sticky Walkthrough Step Sync with Live Simulator
    document.querySelectorAll('.walkthrough-step').forEach((step) => {
      const mode = step.dataset.simStep;
      ScrollTrigger.create({
        trigger: step,
        start: 'top 58%',
        end: 'bottom 42%',
        onEnter: () => activateWalkthroughStep(step, mode),
        onEnterBack: () => activateWalkthroughStep(step, mode)
      });
    });

    // Animated Counters & Progress Bars
    document.querySelectorAll('.stat-card').forEach((card) => {
      const counter = card.querySelector('.counter');
      const bar = card.querySelector('.stat-bar span');
      if (!counter) return;

      const target = parseFloat(counter.dataset.target || '0');
      const decimals = parseInt(counter.dataset.decimals || '0', 10);
      const obj = { val: 0 };

      ScrollTrigger.create({
        trigger: card,
        start: 'top 86%',
        once: true,
        onEnter: () => {
          gsap.to(obj, {
            val: target,
            duration: 1.4,
            ease: 'power2.out',
            onUpdate: () => {
              counter.textContent = decimals > 0 ? obj.val.toFixed(decimals) : Math.round(obj.val).toLocaleString('en-IN');
            }
          });
          if (bar) {
            gsap.to(bar, {
              width: `${bar.dataset.progress || 100}%`,
              duration: 1.2,
              ease: 'power2.out'
            });
          }
        }
      });
    });
  }

  function activateWalkthroughStep(activeStep, mode) {
    document.querySelectorAll('.walkthrough-step').forEach((s) => s.classList.remove('is-active-step'));
    activeStep.classList.add('is-active-step');
    if (window.__setSimMode && mode) {
      window.__setSimMode(mode);
    }
  }

  function initFallbackObservers() {
    // Graceful fallback if GSAP CDN is unreachable or reduced-motion is enabled
    document.querySelectorAll('.counter').forEach((counter) => {
      const target = parseFloat(counter.dataset.target || '0');
      const decimals = parseInt(counter.dataset.decimals || '0', 10);
      counter.textContent = decimals > 0 ? target.toFixed(decimals) : target.toLocaleString('en-IN');
    });
    document.querySelectorAll('.stat-bar span').forEach((bar) => {
      bar.style.width = `${bar.dataset.progress || 100}%`;
    });
    window.addEventListener('scroll', () => {
      const bar = document.getElementById('scrollProgressBar');
      if (!bar) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? window.scrollY / max : 0;
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, pct))})`;
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     5. NAVIGATION, ACTIVE SECTION TRACKING & MOBILE DRAWER
  ------------------------------------------------------------------------ */
  function initNavigation() {
    const header = document.getElementById('siteHeader');
    const menuToggle = document.getElementById('menuToggle');
    const mobileDrawer = document.getElementById('mobileDrawer');
    const drawerBackdrop = document.getElementById('drawerBackdrop');
    const drawerClose = document.getElementById('drawerClose');
    const navLinks = document.querySelectorAll('.nav-link, .mobile-link, .rail-dot');
    const sections = document.querySelectorAll('main section[data-section]');

    const scrollToTarget = (selector) => {
      const target = document.querySelector(selector);
      if (!target) return;
      if (lenis) {
        lenis.scrollTo(target, { offset: -70, duration: 1.1 });
      } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const setDrawer = (open) => {
      if (!mobileDrawer || !menuToggle) return;
      mobileDrawer.classList.toggle('is-open', open);
      mobileDrawer.setAttribute('aria-hidden', String(!open));
      menuToggle.classList.toggle('is-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('drawer-open', open);
    };

    menuToggle?.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.contains('is-open');
      setDrawer(!isOpen);
    });
    drawerClose?.addEventListener('click', () => setDrawer(false));
    drawerBackdrop?.addEventListener('click', () => setDrawer(false));

    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const href = anchor.getAttribute('href');
        if (!href || href === '#') return;
        const targetEl = document.querySelector(href);
        if (!targetEl) return;
        e.preventDefault();
        setDrawer(false);
        scrollToTarget(href);
      });
    });

    document.getElementById('backToTop')?.addEventListener('click', () => {
      if (lenis) {
        lenis.scrollTo(0, { duration: 1.1 });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    const scrollPctPill = document.getElementById('scrollPctPill');
    const railCabin = document.getElementById('railCabin');
    const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

    const updateActiveNav = () => {
      const scrollY = window.scrollY;
      header?.classList.toggle('is-scrolled', scrollY > 30);

      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;

      if (scrollPctPill) {
        scrollPctPill.textContent = `${String(Math.round(ratio * 100)).padStart(2, '0')}%`;
      }

      if (railCabin && !hasGSAP) {
        railCabin.style.top = `${(ratio * 100).toFixed(2)}%`;
      }

      let currentId = 'home';
      const probe = scrollY + window.innerHeight * 0.35;
      sections.forEach((sec) => {
        if (probe >= sec.offsetTop) {
          currentId = sec.dataset.section;
        }
      });

      navLinks.forEach((link) => {
        link.classList.toggle('active', link.dataset.section === currentId);
      });
    };

    window.addEventListener('scroll', updateActiveNav, { passive: true });
    updateActiveNav();
  }

  /* ------------------------------------------------------------------------
     6. GALLERY FILTERS & LIGHTBOX
  ------------------------------------------------------------------------ */
  function initTabsAndGallery() {
    // Gallery Filters
    const filterBtns = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        const visibleItems = [];
        galleryItems.forEach((item) => {
          const show = filter === 'all' || item.dataset.category === filter;
          item.classList.toggle('is-hidden', !show);
          if (show) visibleItems.push(item);
        });
        if (window.gsap && visibleItems.length && !prefersReducedMotion) {
          window.gsap.fromTo(
            visibleItems,
            { opacity: 0, y: 18, scale: 0.98 },
            { opacity: 1, y: 0, scale: 1, duration: 0.42, stagger: 0.05, ease: 'power2.out' }
          );
        }
        if (window.ScrollTrigger) {
          window.ScrollTrigger.refresh();
        }
      });
    });

    // Lightbox Modal
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxTitle = document.getElementById('lightboxTitle');
    const lightboxDesc = document.getElementById('lightboxDesc');
    const closeBtn = document.getElementById('lightboxClose');
    const backdrop = document.getElementById('lightboxBackdrop');

    const closeLightbox = () => {
      lightbox?.classList.remove('is-open');
      lightbox?.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('lightbox-open');
    };

    galleryItems.forEach((item) => {
      item.addEventListener('click', () => {
        const img = item.querySelector('img');
        const title = item.querySelector('h3')?.textContent || '';
        const desc = item.querySelector('p')?.textContent || '';
        if (!img || !lightbox) return;
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightboxTitle.textContent = title;
        lightboxDesc.textContent = desc;
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.classList.add('lightbox-open');
      });
    });

    closeBtn?.addEventListener('click', closeLightbox);
    backdrop?.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLightbox();
    });
  }

  /* ------------------------------------------------------------------------
     7. CONTACT FORM & QUICK-COPY SPECS
  ------------------------------------------------------------------------ */
  function initContact() {
    const form = document.getElementById('contactForm');
    const feedback = document.getElementById('formFeedback');
    const copyBtn = document.getElementById('copySpecsBtn');
    const yearNow = document.getElementById('yearNow');

    if (yearNow) {
      yearNow.textContent = String(new Date().getFullYear());
    }

    copyBtn?.addEventListener('click', async () => {
      const specs = [
        'SMART PATERNOSTER — TECHNICAL SPECIFICATION',
        'Loop Velocity: 0.3 m/s (0.15 m/s Accessibility Mode)',
        'Controller: Arduino Uno / PLC with LCD (SAFE / WAIT / EMERGENCY)',
        'Sensors: IR Entry + Ultrasonic Obstacle + Safety Light Curtain',
        'Actuation: Geared DC/Stepper Motor + Rotary Encoder + L298N PWM Driver',
        'Prototype Cost: ~₹1,000 – ₹1,500',
        'Team: Nikhil, Paran, Kishore, Kausthub, Prabhanjan, Lekhan'
      ].join('\n');

      try {
        await navigator.clipboard.writeText(specs);
        const label = copyBtn.querySelector('span') || copyBtn;
        label.textContent = 'Copied to Clipboard ✓';
        setTimeout(() => {
          label.textContent = 'Copy Technical Spec Sheet';
        }, 2500);
      } catch {
        const label = copyBtn.querySelector('span') || copyBtn;
        label.textContent = 'Specs Ready Above';
      }
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const message = form.message.value.trim();

      if (name.length < 2) {
        feedback.textContent = 'Please enter your name (at least 2 characters).';
        feedback.className = 'form-feedback is-error';
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        feedback.textContent = 'Please enter a valid email address.';
        feedback.className = 'form-feedback is-error';
        return;
      }
      if (message.length < 10) {
        feedback.textContent = 'Please share at least a brief project message (10+ characters).';
        feedback.className = 'form-feedback is-error';
        return;
      }

      feedback.textContent = `Thank you, ${name}! Your Smart Paternoster inquiry has been recorded locally.`;
      feedback.className = 'form-feedback is-success';
      form.reset();
    });
  }

  /* ------------------------------------------------------------------------
     BOOT SEQUENCE
  ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    splitTextElements();
    initHeroLoopAnimation();
    initSimulator();
    initNavigation();
    initTabsAndGallery();
    initContact();
    initScrollAndAnimations();
    requestAnimationFrame(() => {
      setTimeout(releaseCurtain, 180);
    });
  });

  // Safety net if DOMContentLoaded already fired or external CDN stalls
  window.addEventListener('load', releaseCurtain);
})();
