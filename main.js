/* Portafolio Elias Guajardo — interacciones mínimas, sin dependencias. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Aparición al hacer scroll: una sola vez por elemento, escalonada
     según el orden en que entran juntos a la pantalla. */
  const targets = document.querySelectorAll('[data-reveal]');
  const settle = (el) => {
    el.removeAttribute('data-reveal');
    el.classList.remove('is-visible');
    el.style.transitionDelay = '';
  };

  if (!('IntersectionObserver' in window)) {
    targets.forEach(settle);
  } else {
    const io = new IntersectionObserver((entries) => {
      entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) =>
          a.boundingClientRect.top - b.boundingClientRect.top ||
          a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((e, i) => {
          const el = e.target;
          io.unobserve(el);
          const delay = reduce ? 0 : Math.round(70 * Math.pow(i, 0.85));
          el.style.transitionDelay = delay + 'ms';
          el.classList.add('is-visible');
          // Al terminar se quita el atributo para que el hover de las
          // tarjetas no herede el retardo ni la duración de la entrada.
          setTimeout(() => settle(el), delay + 800);
        });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
    targets.forEach((el) => io.observe(el));
  }

  /* Animaciones en loop (escena del semáforo y diagrama "Cómo funciona"):
     corren solo mientras están a la vista, para no gastar batería. */
  const loops = [...document.querySelectorAll('[data-anim]')].filter((el) => !el.closest('.deck'));   // las del mazo las controla el mazo
  if ('IntersectionObserver' in window) {
    const loopIo = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle('is-running', e.isIntersecting));
    }, { threshold: 0.25 });
    loops.forEach((el) => loopIo.observe(el));
  } else {
    loops.forEach((el) => el.classList.add('is-running'));
  }

  /* KPI: "data-count-since" calcula los meses desde una fecha (AAAA-MM) hasta hoy,
     así el número crece solo; luego todos los KPI cuentan desde 0 al aparecer. */
  const monthsSince = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    const now = new Date();
    return Math.max(0, (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m));
  };
  const counters = [...document.querySelectorAll('[data-count], [data-count-since]')];
  counters.forEach((el) => {
    if (el.dataset.countSince) el.dataset.count = monthsSince(el.dataset.countSince);
    el.textContent = el.dataset.count;
  });
  /* Confeti: piezas lanzadas desde el número con velocidad inicial, gravedad y giro.
     Usa los colores de los #tags. Una sola ráfaga por KPI. */
  const confettiColors = ['--tag-1', '--tag-2', '--tag-3', '--tag-4', '--tag-7', '--tag-8', '--tag-10', '--signal-amber']
    .map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim());
  const confetti = (card, origin) => {
    if (reduce || !card.animate) return;
    const box = card.getBoundingClientRect();
    const o = origin.getBoundingClientRect();
    const x0 = o.left - box.left + o.width * 0.5;
    const y0 = o.top - box.top + o.height * 0.4;
    for (let i = 0; i < 22; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti';
      piece.style.left = x0 + 'px';
      piece.style.top = y0 + 'px';
      piece.style.background = confettiColors[i % confettiColors.length];
      card.appendChild(piece);
      const angle = (-90 + (Math.random() * 130 - 65)) * Math.PI / 180;   // hacia arriba, abierto en abanico
      const speed = 160 + Math.random() * 140;                            // px/s
      const vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
      const g = 520;                                                      // gravedad px/s²
      const T = 1.1 + Math.random() * 0.4;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540);
      const frames = [];
      for (let k = 0; k <= 10; k++) {                                     // trayectoria parabólica muestreada
        const t = (k / 10) * T;
        frames.push({
          transform: `translate(${vx * t}px, ${vy * t + 0.5 * g * t * t}px) rotate(${spin * t / T}deg) scaleY(${0.6 + 0.4 * Math.abs(Math.cos(k))})`,
          opacity: k < 7 ? 1 : 1 - (k - 6) / 4,
        });
      }
      piece.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'forwards' })
        .finished.then(() => piece.remove());
    }
  };

  const countUp = (el) => {
    const target = Number(el.dataset.count);
    const card = el.closest('.kpi');
    if (card) card.classList.add('is-counting');                       // la barra se llena en paralelo
    if (reduce || !target) { el.textContent = target; return; }
    const duration = 1400;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);            // ease-out: rápido al inicio, frena al llegar
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(step);
      else if (card) confetti(card, el);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const countIo = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        countIo.unobserve(e.target);
        countUp(e.target);
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => countIo.observe(el));
  }

  /* Proyectos: mazo de tarjetas.
     - Rueda del mouse: la maneja el scroll por pasos; con el mazo en pantalla cambia de proyecto
       y en el último (o el primero, subiendo) sigue con la página.
     - Flechas del teclado con el mazo enfocado, guiones laterales como botones, y en pantallas táctiles
       deslizar hacia el lado (el scroll vertical queda libre).
     - Solo la escena de la tarjeta activa se anima, y solo mientras el mazo está a la vista. */
  const deck = document.querySelector('.deck');
  let deckCtl = null;
  if (deck) {
    const cards = [...deck.querySelectorAll('.deck-card')];
    const ticks = [...document.querySelectorAll('.deck-tick')];
    const counter = document.querySelector('.deck-current');
    const n = cards.length;
    let active = 0, deckVisible = false;

    // Cada tarjeta tiene frente y reverso; la escena es una sola y se mueve entre ambas caras.
    const parts = cards.map((c) => ({
      front: c.querySelector('.dc-front'), back: c.querySelector('.dc-back'),
      frontMedia: c.querySelector('.dc-front .dc-media'), backMedia: c.querySelector('.dc-back-media'),
      scene: c.querySelector('.dc-front .dc-media svg, .dc-back-media svg'),
      buttons: [...c.querySelectorAll('.dc-flip')],
    }));
    const measureFace = (face) => {                        // alto natural de una cara
      const st = face.style; st.position = 'relative'; st.inset = 'auto'; st.height = 'auto';
      const h = face.offsetHeight; st.position = st.inset = st.height = ''; return h;
    };
    const backShows = (pt) => getComputedStyle(pt.backMedia).display !== 'none';   // en celular el reverso va sin escena
    const fit = () => {                                    // todas las tarjetas del alto de la cara más alta
      deck.style.removeProperty('--card-h');
      cards.forEach((c) => { c.style.height = 'auto'; });
      let h = 0;
      parts.forEach((pt, i) => {
        const inBack = cards[i].classList.contains('is-flipped');
        pt.frontMedia.appendChild(pt.scene); h = Math.max(h, measureFace(pt.front));
        if (backShows(pt)) pt.backMedia.appendChild(pt.scene);
        h = Math.max(h, measureFace(pt.back));
        (inBack && backShows(pt) ? pt.backMedia : pt.frontMedia).appendChild(pt.scene);
      });
      cards.forEach((c) => { c.style.height = ''; });
      deck.style.setProperty('--card-h', h + 'px');
    };
    const flip = (i, on) => {
      const c = cards[i], pt = parts[i];
      if (c.classList.contains('is-flipped') === on) return;
      c.classList.toggle('is-flipped', on);
      pt.front.inert = on; pt.back.inert = !on;
      pt.front.setAttribute('aria-hidden', on ? 'true' : 'false');
      pt.back.setAttribute('aria-hidden', on ? 'false' : 'true');
      pt.buttons[0].setAttribute('aria-expanded', on ? 'true' : 'false');
      // la escena cambia de cara justo cuando la tarjeta queda de canto (mitad del giro)
      setTimeout(() => (on && backShows(pt) ? pt.backMedia : pt.frontMedia).appendChild(pt.scene), reduce ? 0 : 380);
      if (on) setTimeout(() => pt.buttons[1].focus({ preventScroll: true }), reduce ? 0 : 760);
    };
    const runScenes = () => cards.forEach((c, i) =>
      c.querySelectorAll('[data-anim]').forEach((s) => s.classList.toggle('is-running', deckVisible && i === active)));
    const render = () => {
      cards.forEach((c, i) => {
        c.dataset.pos = i - active;
        c.classList.toggle('is-past', i < active);
        c.setAttribute('aria-hidden', i === active ? 'false' : 'true');
        c.inert = i !== active;
      });
      ticks.forEach((t, i) => t.setAttribute('aria-current', i === active ? 'true' : 'false'));
      if (counter) counter.textContent = active + 1;
      runScenes();
    };
    const go = (i) => {
      const next = Math.max(0, Math.min(n - 1, i));
      if (next === active) return false;
      flip(active, false);                                 // la tarjeta que se va vuelve a su frente
      active = next; render(); return true;
    };
    cards.forEach((c, i) => c.addEventListener('click', (e) => {
      if (i !== active || e.target.closest('a')) return;
      flip(i, !c.classList.contains('is-flipped'));
    }));
    const centered = () => {
      const r = deck.getBoundingClientRect(), mid = innerHeight / 2;
      return r.top <= mid && r.bottom >= mid;
    };

    // La rueda la maneja el scroll por pasos (más abajo): primero recorre el mazo y luego sigue la página.
    deckCtl = {
      centered,
      canGo: (dir) => (dir > 0 ? active < n - 1 : active > 0),
      step: (dir) => go(active + dir),
    };

    deck.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === deck) {
        e.preventDefault(); flip(active, !cards[active].classList.contains('is-flipped')); return;
      }
      const map = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };
      if (!(e.key in map)) return;
      if (go(active + map[e.key])) e.preventDefault();
    });

    let tx = 0, ty = 0;                                   // deslizar hacia el lado en pantallas táctiles
    deck.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    deck.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(active + (dx < 0 ? 1 : -1));
    }, { passive: true });

    ticks.forEach((t) => t.addEventListener('click', () => go(Number(t.dataset.go))));

    if ('IntersectionObserver' in window) {
      let nudged = false;
      const deckIo = new IntersectionObserver(([e]) => {
        deckVisible = e.isIntersecting; runScenes();
        // En pantallas táctiles, la primera vez que aparece el mazo la tarjeta se asoma hacia el lado:
        // muestra que se puede deslizar sin tener que leer la indicación.
        if (e.isIntersecting && !nudged && !reduce && matchMedia('(hover: none)').matches && cards[active].animate) {
          nudged = true;
          setTimeout(() => cards[active].animate(
            [{ transform: 'none' }, { transform: 'translateX(-26px) rotate(-1.5deg)', offset: 0.35 }, { transform: 'translateX(6px)', offset: 0.7 }, { transform: 'none' }],
            { duration: 900, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }), 650);
        }
      }, { threshold: 0.6 });
      deckIo.observe(deck);
    } else { deckVisible = true; }

    fit(); render();
    addEventListener('resize', () => { fit(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }

  /* Titular: palabra rotativa que se escribe y se borra, con el color de su #tag. */
  const rotator = document.querySelector('.rotator');
  if (rotator && !reduce) {
    const word = rotator.querySelector('.rot-word');
    const words = JSON.parse(rotator.dataset.words);
    let w = 0, i = words[0][0].length, deleting = true;
    const setColor = (v) => {
      word.style.setProperty('--rc', `var(${v})`);
      rotator.style.setProperty('--rc', `var(${v})`);
    };
    const tick = () => {
      const [text] = words[w];
      if (deleting) {
        i -= 1;
        word.textContent = text.slice(0, i);
        if (i === 0) { deleting = false; w = (w + 1) % words.length; setColor(words[w][1]); return setTimeout(tick, 220); }
        return setTimeout(tick, 45);
      }
      const next = words[w][0];
      i += 1;
      word.textContent = next.slice(0, i);
      if (i === next.length) { deleting = true; return setTimeout(tick, 2200); }   // la deja visible
      return setTimeout(tick, 75);
    };
    setTimeout(tick, 2600);   // primero se lee la palabra inicial completa
  }

  /* Copiar el correo al portapapeles, con aviso "¡Copiado!". */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const toast = btn.parentElement.querySelector('.copy-toast');
    const label = btn.textContent;
    let timer;
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Respaldo para navegadores sin API de portapapeles
        const area = document.createElement('textarea');
        area.value = text; area.setAttribute('readonly', '');
        area.style.position = 'absolute'; area.style.left = '-9999px';
        document.body.appendChild(area); area.select();
        document.execCommand('copy'); area.remove();
      }
      btn.textContent = '¡Copiado!';
      btn.classList.add('is-copied');
      if (toast) { toast.textContent = 'Correo copiado al portapapeles'; toast.classList.add('is-on'); }
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.textContent = label;
        btn.classList.remove('is-copied');
        if (toast) toast.classList.remove('is-on');
      }, 2200);
    });
  });

  /* Menú flotante que no tapa el contenido: se esconde al bajar y reaparece al subir,
     al acercar el mouse al borde inferior o al llegar al final de la página. */
  const dock = document.querySelector('.dock');
  if (dock) {
    let lastY = scrollY, ticking = false;
    const show = () => dock.classList.remove('is-hidden');
    const hide = () => { if (!dock.matches(':focus-within')) dock.classList.add('is-hidden'); };
    const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 80;
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = scrollY, dy = y - lastY;
        if (y < 160 || atBottom()) show();
        else if (dy > 6) hide();          // bajando: se aparta
        else if (dy < -6) show();         // subiendo: vuelve
        lastY = y; ticking = false;
      });
    }, { passive: true });
    // Con mouse: aparece al acercarse al borde inferior de la ventana
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      addEventListener('mousemove', (e) => { if (innerHeight - e.clientY < 90) show(); }, { passive: true });
    }
  }

  /* Indicador de sección activa en el menú flotante. */
  const links = [...document.querySelectorAll('.dock a')];
  const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.removeAttribute('aria-current'));
      const link = byId.get(e.target.id);
      if (link) link.setAttribute('aria-current', 'location');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['inicio', ...byId.keys()].forEach((id) => {
    const section = document.getElementById(id);
    if (section) spy.observe(section);
  });
  /* Scroll por pasos con histéresis (solo mouse o trackpad; en pantallas táctiles el scroll es nativo).
     - Cada gesto de rueda avanza UN paso: la sección siguiente, o el siguiente proyecto si el mazo está en pantalla.
     - Histéresis: tras un paso, la rueda queda "desarmada" hasta que el gesto termina (180 ms sin eventos)
       y el desplazamiento acaba; así la inercia del trackpad o varios golpes seguidos no saltan secciones.
     - Las secciones más altas que la pantalla se recorren en tramos de ~80 % de la altura, sin saltarse contenido. */
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const segments = [...document.querySelectorAll('main > section[id], body > footer[id]')];
  if (segments.length && fine.matches) {
    const root = document.documentElement;
    const stops = () => {
      const max = root.scrollHeight - innerHeight, vh = innerHeight;
      const base = segments.map((el) => {
        const top = el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
        return Math.max(0, Math.min(max, Math.round(top)));
      });
      base.push(max);
      const out = [];
      base.forEach((a, i) => {
        if (out.length && a - out[out.length - 1] < vh * 0.2) out.pop();   // tramo mínimo: se queda con el más bajo
        out.push(a);
        const b = base[i + 1];
        if (b === undefined || b - a <= vh * 1.2) return;                 // apenas más alta que la pantalla: un solo paso
        const parts = Math.ceil((b - a) / (vh * 0.8));
        for (let k = 1; k < parts; k++) out.push(Math.round(a + ((b - a) * k) / parts));
      });
      return out;
    };

    let moving = false, armed = true, acc = 0, idle, raf;
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const scrollToY = (y) => {
      cancelAnimationFrame(raf);
      const from = scrollY, dist = y - from;
      if (reduce || Math.abs(dist) < 2) { scrollTo({ top: y, behavior: 'instant' }); moving = false; return; }
      const dur = Math.min(900, 520 + Math.abs(dist) * 0.35);
      const t0 = performance.now();
      moving = true;
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        scrollTo({ top: from + dist * easeInOut(t), behavior: 'instant' });
        if (t < 1) raf = requestAnimationFrame(frame); else moving = false;
      };
      raf = requestAnimationFrame(frame);
    };
    const step = (dir) => {
      if (deckCtl && deckCtl.centered() && deckCtl.canGo(dir)) { deckCtl.step(dir); return; }
      const list = stops(), y = scrollY;
      const next = dir > 0 ? list.find((s) => s > y + 4) : [...list].reverse().find((s) => s < y - 4);
      if (next !== undefined) scrollToY(next);
    };

    addEventListener('wheel', (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;   // zoom o desplazamiento lateral
      e.preventDefault();
      clearTimeout(idle);
      idle = setTimeout(() => { armed = true; acc = 0; }, 180);         // el gesto terminó: se vuelve a armar
      if (!armed || moving) return;
      acc += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      if (Math.abs(acc) < 50) return;                                     // umbral: un roce del trackpad no cuenta
      armed = false; step(acc > 0 ? 1 : -1); acc = 0;
    }, { passive: false });
    // Si el usuario toma la barra de scroll o usa el teclado, se cancela el desplazamiento en curso.
    ['mousedown', 'keydown'].forEach((t) => addEventListener(t, () => { if (moving) { cancelAnimationFrame(raf); moving = false; } }, { passive: true }));
  }

  /* Cursor propio con inercia (solo mouse): un punto que sigue de cerca y un anillo con masa
     (resorte amortiguado) que acelera, se estira en la dirección del movimiento y se agranda
     sobre lo que se puede clicar. Con movimiento reducido se mantiene el cursor del sistema. */
  if (fine.matches && !reduce) {
    const root = document.documentElement;
    const dot = document.createElement('span'), ring = document.createElement('span');
    dot.className = 'cursor-dot'; ring.className = 'cursor-ring';
    dot.setAttribute('aria-hidden', 'true'); ring.setAttribute('aria-hidden', 'true');
    document.body.append(ring, dot);
    const HOT = 'a, button, [role="button"], .deck-card[data-pos="0"], .deck-tick, .focus li, .hashtags li, label, summary';
    const mk = (k, c) => ({ x: -100, y: -100, vx: 0, vy: 0, k, c });
    const d = mk(900, 52), r = mk(150, 17);       // punto: rígido; anillo: pesado, con leve rebote
    let tx = -100, ty = -100, scale = 1, sTarget = 1, last = 0, run = 0, shown = false;
    const springTo = (p, dt) => {
      p.vx += (p.k * (tx - p.x) - p.c * p.vx) * dt; p.vy += (p.k * (ty - p.y) - p.c * p.vy) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    };
    const frame = (now) => {
      const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
      springTo(d, dt); springTo(r, dt);
      scale += (sTarget - scale) * Math.min(1, dt * 14);
      const speed = Math.hypot(r.vx, r.vy), stretch = Math.min(speed / 3000, 0.4);
      const ang = Math.atan2(r.vy, r.vx) * 180 / Math.PI;
      dot.style.transform = `translate3d(${d.x}px, ${d.y}px, 0) scale(${sTarget > 1.2 ? 0 : 1})`;
      ring.style.transform = `translate3d(${r.x}px, ${r.y}px, 0) rotate(${ang}deg) scale(${scale * (1 + stretch)}, ${scale * (1 - stretch * 0.55)})`;
      const still = Math.abs(tx - r.x) + Math.abs(ty - r.y) < 0.2 && speed < 2 && Math.abs(sTarget - scale) < 0.005;
      run = still ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => { if (!run) { last = performance.now(); run = requestAnimationFrame(frame); } };
    addEventListener('mousemove', (e) => {
      tx = e.clientX; ty = e.clientY;
      if (!shown) {                                // primera vez: aparece donde está el mouse, sin volar desde la esquina
        shown = true; d.x = r.x = tx; d.y = r.y = ty;
        root.classList.add('has-cursor');
      }
      root.classList.remove('cursor-out');
      sTarget = e.target.closest && e.target.closest(HOT) ? 1.75 : (sTarget < 1 ? sTarget : 1);
      wake();
    }, { passive: true });
    addEventListener('mousedown', () => { sTarget = 0.75; wake(); });
    addEventListener('mouseup', (e) => { sTarget = e.target.closest && e.target.closest(HOT) ? 1.75 : 1; wake(); });
    document.addEventListener('mouseleave', () => root.classList.add('cursor-out'));
  }
})();
