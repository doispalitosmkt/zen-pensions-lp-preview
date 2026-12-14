/* Zen Pensions LP — motion + interactions. Lenis is the only dependency (vendored). */
(() => {
  window.__zen = true;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => mqReduce.matches;
  const easeOut = t => 1 - Math.pow(1 - t, 4);

  const moving = () => !reduce();

  /* ---------- smooth scroll (Lenis) ---------- */
  let lenis = null;
  const initLenis = () => {
    if (lenis || !moving() || !window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    const raf = t => { if (!lenis) return; lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  };
  const killLenis = () => { if (lenis) { lenis.destroy(); lenis = null; } };
  const scrollToEl = el => {
    const offset = el.id === 'top' ? 0 : -84;
    if (lenis) lenis.scrollTo(el, { offset, duration: 1.4 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: moving() ? 'smooth' : 'auto' });
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('skip')) return;
    const id = a.getAttribute('href');
    const t = id.length > 1 && document.querySelector(id);
    if (!t) return;
    e.preventDefault();
    if (t.tagName === 'DETAILS') t.open = true;
    scrollToEl(t);
  });

  /* ---------- kinetic titles: characters rise in ---------- */
  const splitTitle = (el, base = 0) => {
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    const total = el.textContent.replace(/\s/g, '').length;
    const step = Math.max(9, Math.min(22, 640 / total));
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 1) { walk(n); return; }
        if (n.nodeType !== 3) return;
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span');
          w.className = 'kw'; w.setAttribute('aria-hidden', 'true');
          for (const ch of part) {
            const c = document.createElement('span');
            c.className = 'kc'; c.textContent = ch;
            c.style.setProperty('--kd', `${Math.round(base + i * step)}ms`);
            w.append(c); i++;
          }
          frag.append(w);
        });
        n.replaceWith(frag);
      });
    };
    walk(el);
    el.classList.add('kt');
  };
  const h1 = $('.hero h1');
  if (h1) splitTitle(h1, 160);
  const titles = $$('main h2[data-kt]');
  titles.forEach(t => splitTitle(t));
  const titleIO = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('k-in'); titleIO.unobserve(e.target); } });
  }, { threshold: 0.3, rootMargin: '0px 0px -6% 0px' });

  /* ---------- stagger children of [data-stagger] ---------- */
  $$('[data-stagger]').forEach(g => {
    [...g.children].forEach((c, i) => {
      if (!c.hasAttribute('data-r')) c.setAttribute('data-r', '');
      c.style.setProperty('--d', `${i * 80}ms`);
    });
  });

  /* ---------- counters ---------- */
  const runCount = el => {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    if (!moving()) { el.textContent = to.toFixed(dec); return; }
    const t0 = performance.now(), dur = 1600;
    const step = now => {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = (to * easeOut(p)).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    el.textContent = (0).toFixed(dec);
    requestAnimationFrame(step);
  };

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('in');
      if (el.hasAttribute('data-draw')) el.classList.add('drawn');
      $$('[data-count]', el).forEach(runCount);
      io.unobserve(el);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });

  const start = () => {
    document.body.classList.add('ready');
    h1?.classList.add('k-in');
    titles.forEach(t => titleIO.observe(t));
    $$('[data-r], [data-draw], .ftr-mark').forEach(el => io.observe(el));
    setTimeout(() => $('#stage')?.classList.add('drawn'), 700);
    heroLoop();
  };
  let started = false;
  const go = () => { if (!started) { started = true; requestAnimationFrame(() => requestAnimationFrame(start)); } };
  (document.fonts?.ready || Promise.resolve()).then(go);
  setTimeout(go, 900);

  /* ---------- header: blur, hide on scroll down, progress line, chapter label ---------- */
  const hdr = $('#hdr'), prog = $('#hdr-prog');
  let lastY = scrollY, ticking = false;
  const onScroll = () => {
    const y = scrollY;
    hdr.classList.toggle('scrolled', y > 8);
    const goingDown = y > lastY + 4, goingUp = y < lastY - 4;
    if (goingDown && y > 560 && !hdr.contains(document.activeElement)) hdr.classList.add('hide');
    else if (goingUp || y < 560) hdr.classList.remove('hide');
    if (Math.abs(y - lastY) > 4) lastY = y;
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.setProperty('--p', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- floating CTA: on once the hero is behind you, off over the form and the footer ---------- */
  const fab = $('#fab');
  if (fab) {
    let heroIn = true, endIn = false;
    const setFab = () => fab.classList.toggle('on', !heroIn && !endIn);
    const ends = new Set();
    new IntersectionObserver(([e]) => { heroIn = e.isIntersecting; setFab(); }, { rootMargin: '0px 0px -50% 0px' }).observe($('.hero'));
    const endIO = new IntersectionObserver(entries => {
      entries.forEach(e => e.isIntersecting ? ends.add(e.target) : ends.delete(e.target));
      endIn = ends.size > 0; setFab();
    }, { rootMargin: '0px 0px -12% 0px' });
    [$('#demo'), $('.ftr')].forEach(el => el && endIO.observe(el));
  }

  const chapN = $('#chap-n'), chapT = $('#chap-t');
  let chap = null;
  const setChap = sec => {
    if (!sec) { hdr.classList.remove('chap-on'); chap = null; return; }
    hdr.classList.add('chap-on');
    if (chap === sec) return;
    chap = sec;
    chapN.textContent = sec.dataset.chap;
    chapT.textContent = sec.dataset.chapTitle;
    if (moving()) { chapT.classList.remove('roll'); void chapT.offsetWidth; chapT.classList.add('roll'); }
  };
  const chapIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      setChap(e.target.hasAttribute('data-chap') ? e.target : null);
    });
  }, { rootMargin: '-42% 0px -57% 0px' });
  $$('[data-chap], .hero').forEach(s => chapIO.observe(s));

  /* ---------- hero: pointer parallax (fine pointers only) ---------- */
  const stage = $('#stage');
  const layers = stage ? $$('.ly', stage) : [];
  if (stage && matchMedia('(pointer:fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, inView = true;
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; }).observe(stage);
    const hero = $('.hero');
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    hero.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 1.2)));
      ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 1.2)));
      kick();
    });
    hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
    document.addEventListener('zen:motion', () => { if (!moving()) { tx = ty = cx = cy = 0; layers.forEach(l => { l.style.translate = ''; }); } });
    function loop() {
      if (!moving()) { raf = 0; return; }
      cx += (tx - cx) * 0.07; cy += (ty - cy) * 0.07;
      if (inView) layers.forEach(l => {
        const d = +l.dataset.depth || 0;
        l.style.translate = `${(-cx * d).toFixed(2)}px ${(-cy * d).toFixed(2)}px`;
      });
      raf = (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) ? requestAnimationFrame(loop) : 0;
    }
  }

  /* ---------- hero toast: payroll file processing loop ---------- */
  const toast = $('#toast'), bar = $('#toast-bar'), msg = $('#toast-msg'), rowSt = $('#row-st');
  const rowState = busy => { if (!rowSt) return; rowSt.classList.toggle('pend', busy); rowSt.textContent = busy ? 'Uploading' : 'Processed'; };
  let heroVisible = true;
  if (stage) new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(stage);
  const toastDone = () => { toast.classList.add('done'); msg.textContent = 'Contributions calculated for 50 people'; bar.style.width = '100%'; rowState(false); };
  function heroLoop() {
    if (!toast) return;
    const cycle = () => {
      if (!moving()) { toastDone(); setTimeout(cycle, 1500); return; }
      if (!heroVisible || document.hidden) { setTimeout(cycle, 1200); return; }
      toast.classList.remove('done');
      msg.textContent = 'Uploading contribution file…';
      rowState(true);
      bar.style.width = '';
      const a = bar.animate([{ width: '0%' }, { width: '100%' }], { duration: 2200, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
      a.onfinish = () => { toastDone(); a.cancel(); setTimeout(cycle, 4200); };
    };
    setTimeout(cycle, 1500);
  }

  /* ---------- how it works: auto-advancing stepper ---------- */
  const steps = $$('#steps .step'), panes = $$('.how-vis .pane'), visCap = $('#vis-cap');
  if (steps.length) {
    const DUR = 7600;
    let cur = 0, elapsed = 0, last = performance.now(), auto = true, hover = false, visible = false;
    /* phones: every step stays open with its own screen right below it, animated as it scrolls in */
    const stackMQ = matchMedia('(max-width: 960px)');
    let stacked = stackMQ.matches;
    const paneIO = new IntersectionObserver(es => es.forEach(e => { if (stacked && e.isIntersecting) e.target.classList.add('on'); }), { threshold: 0.3 });
    const set = i => {
      cur = i; elapsed = 0;
      steps.forEach((s, k) => {
        s.classList.toggle('on', k === i);
        $('button', s).setAttribute('aria-expanded', k === i);
        $('.prog', s).style.width = '0%';
      });
      panes.forEach((p, k) => p.classList.toggle('on', k === i));
      if (visCap) visCap.textContent = `Step 0${i + 1} / 0${steps.length}`;
    };
    const mode = () => {
      stacked = stackMQ.matches;
      if (stacked) {
        steps.forEach(s => { s.classList.add('on'); $('button', s).setAttribute('aria-expanded', 'true'); $('.prog', s).style.width = '0%'; });
        panes.forEach(p => { p.classList.remove('on'); paneIO.unobserve(p); paneIO.observe(p); });
      } else set(cur);
    };
    stackMQ.addEventListener('change', mode);
    steps.forEach((s, i) => $('button', s).addEventListener('click', () => { if (stacked) return; auto = false; set(i); }));
    const how = $('.how');
    how.addEventListener('pointerenter', () => hover = true);
    how.addEventListener('pointerleave', () => hover = false);
    how.addEventListener('focusin', () => hover = true);
    how.addEventListener('focusout', () => hover = false);
    new IntersectionObserver(([e]) => {
      const was = visible; visible = e.isIntersecting;
      if (visible && !was && auto && moving() && !stacked) set(cur);
    }, { threshold: 0.35 }).observe($('.how-grid'));
    const tick = now => {
      const dt = now - last; last = now;
      if (!stacked && auto && moving() && visible && !hover && !document.hidden) {
        elapsed += dt;
        const p = Math.min(elapsed / DUR, 1);
        $('.prog', steps[cur]).style.width = `${p * 100}%`;
        if (p >= 1) set((cur + 1) % steps.length);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    mode();
    document.addEventListener('zen:motion', () => { if (!moving()) $('.prog', steps[cur]).style.width = '0%'; });
  }

  /* ---------- testimonials carousel ---------- */
  const quotes = $$('#q-track .quote');
  if (quotes.length > 1) {
    let qi = 0;
    const qIdx = $('#q-i');
    const showQ = i => {
      qi = (i + quotes.length) % quotes.length;
      quotes.forEach((q, k) => { q.classList.toggle('on', k === qi); q.setAttribute('aria-hidden', String(k !== qi)); });
      qIdx.textContent = String(qi + 1).padStart(2, '0');
    };
    $('#q-prev').addEventListener('click', () => showQ(qi - 1));
    $('#q-next').addEventListener('click', () => showQ(qi + 1));
    $('.quotes').addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') showQ(qi - 1);
      if (e.key === 'ArrowRight') showQ(qi + 1);
    });
  }

  /* ---------- FAQ: animated accordion ---------- */
  $$('.acc details').forEach(d => {
    const sum = $('summary', d), ans = $('.ans', d);
    sum.addEventListener('click', e => {
      if (!moving()) return;
      e.preventDefault();
      if (d.dataset.anim) return;
      d.dataset.anim = '1';
      if (d.open) {
        d.classList.add('closing');
        const h = ans.offsetHeight;
        const a = ans.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
        a.onfinish = () => { d.open = false; d.classList.remove('closing'); a.cancel(); delete d.dataset.anim; };
      } else {
        d.open = true;
        const h = ans.offsetHeight;
        const a = ans.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)' });
        a.onfinish = () => { delete d.dataset.anim; };
      }
    });
  });

  /* ---------- follow the system's reduced-motion setting ---------- */
  const applyMotion = () => {
    if (moving()) initLenis(); else killLenis();
    document.dispatchEvent(new Event('zen:motion'));
  };
  mqReduce.addEventListener?.('change', applyMotion);
  applyMotion();

  /* ---------- forms ---------- */
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const capture = $('#capture'), capEmail = $('#cap-email'), capErr = $('#cap-err');
  capture?.addEventListener('submit', e => {
    e.preventDefault();
    const v = capEmail.value.trim();
    if (!emailOk(v)) {
      capEmail.setAttribute('aria-invalid', 'true');
      capErr.textContent = 'Enter a work email, like name@company.ie';
      capEmail.focus();
      return;
    }
    capEmail.removeAttribute('aria-invalid'); capErr.textContent = '';
    $('#f-email').value = v;
    scrollToEl($('#demo'));
    setTimeout(() => $('#f-first').focus({ preventScroll: true }), moving() ? 1300 : 0);
  });
  capEmail?.addEventListener('input', () => { capEmail.removeAttribute('aria-invalid'); capErr.textContent = ''; });

  const form = $('#demo-form');
  const step1 = $('#step-1'), step2 = $('#step-2');
  const rules = {
    'f-first': v => v ? '' : 'Enter your first name',
    'f-email': v => !v ? 'Enter your work email' : emailOk(v) ? '' : 'That email doesn\'t look right',
    'f-company': v => v ? '' : 'Enter your company name',
    'f-size': v => v ? '' : 'Choose your team size',
  };
  const check = id => {
    const el = $('#' + id), msg = rules[id](el.value.trim()), err = $('#e-' + id.slice(2));
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    err.textContent = msg;
    return !msg;
  };
  const swap = (from, to, focusEl) => {
    from.hidden = true; to.hidden = false;
    if (moving()) to.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' });
    focusEl?.focus({ preventScroll: true });
  };

  // smaller teams get pointed to an individual PRSA
  const size = $('#f-size'), sizeHint = $('#h-size');
  size?.addEventListener('change', () => { sizeHint.hidden = size.value !== '1-4'; });

  // next five working days, skipping weekends, Christmas, New Year and St Patrick's Day
  const closed = ['12-24', '12-25', '12-26', '12-31', '01-01', '03-17'];
  const pad = n => String(n).padStart(2, '0');
  const workDays = (() => {
    const out = [], d = new Date(); d.setHours(12, 0, 0, 0);
    while (out.length < 5) {
      d.setDate(d.getDate() + 1);
      const wd = d.getDay(), md = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      if (wd && wd < 6 && !closed.includes(md)) out.push(new Date(d));
    }
    return out;
  })();
  const fmt = (d, o) => d.toLocaleDateString('en-IE', o);
  const longDate = d => `${fmt(d, { weekday: 'long' })} ${d.getDate()} ${fmt(d, { month: 'long' })}`;
  const times = ['09:30', '10:30', '11:30', '14:00', '15:00', '16:30'];
  const daysEl = $('#days'), slotsEl = $('#slots'), slotErr = $('#e-slot');
  if (daysEl) {
    daysEl.innerHTML = workDays.map((d, i) =>
      `<label><input type="radio" name="day" value="${i}"${i ? '' : ' checked'} aria-label="${longDate(d)}"><span><small>${fmt(d, { weekday: 'short' })}</small><b>${d.getDate()}</b><small>${fmt(d, { month: 'short' })}</small></span></label>`).join('');
    slotsEl.innerHTML = times.map(t => `<label><input type="radio" name="slot" value="${t}"><span>${t}</span></label>`).join('');
    slotsEl.addEventListener('change', () => { slotErr.textContent = ''; });
  }

  const finish = (title, msg) => {
    $('#done-title').textContent = title;
    $('#done-msg').textContent = msg;
    form.classList.add('sent');
    if (moving()) form.animate([{ opacity: 0, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' });
  };
  const first = () => $('#f-first').value.trim();

  form?.addEventListener('submit', e => {
    e.preventDefault();
    if (!step1.hidden) {
      const bad = Object.keys(rules).filter(id => !check(id));
      if (bad.length) { $('#' + bad[0]).focus(); return; }
      swap(step1, step2, $('#days input:checked'));
    }
  });
  $('#f-back')?.addEventListener('click', () => swap(step2, step1, $('#f-first')));
  $('#f-confirm')?.addEventListener('click', () => {
    const day = $('#days input:checked'), slot = $('#slots input:checked');
    if (!slot) { slotErr.textContent = 'Choose a time that suits you'; $('#slots input').focus(); return; }
    const d = workDays[+day.value];
    finish(`You're booked, ${first()}.`,
      `${longDate(d)} at ${slot.value}, Irish time. A calendar invite with the call details is on its way to ${$('#f-email').value.trim()}.`);
  });
  $('#f-later')?.addEventListener('click', () => {
    finish(`Thanks, ${first()}. We'll be in touch.`, 'Killian will email you within 2 working hours to find a time that suits.');
  });

  Object.keys(rules).forEach(id => {
    const el = $('#' + id);
    el?.addEventListener('blur', () => { if (el.value.trim() || el.hasAttribute('aria-invalid')) check(id); });
    el?.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { if (el.hasAttribute('aria-invalid')) check(id); });
  });
})();
