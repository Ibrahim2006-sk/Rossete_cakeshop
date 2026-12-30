// Motion system: text reveals, scroll effects, tilt, magnetic buttons, cursor, flying cart.
const Motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const all = (s, el = document) => [...el.querySelectorAll(s)];

  // Split headings into letters so they can un-blur one after another.
  function split(el) {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    let i = 0;
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 1) return walk(child);
      if (child.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      // The script font joins its letters, so it animates word by word.
      const byWord = node.classList.contains('script');
      child.textContent.split(/(\s+)/).forEach(word => {
        if (!word.trim()) return frag.append(word ? ' ' : '');
        const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
        for (const ch of byWord ? [word] : word) {
          const c = document.createElement('span'); c.className = 'c'; c.textContent = ch;
          c.style.transitionDelay = `${i * 28}ms`; i += byWord ? 7 : 1; w.append(c);
        }
        frag.append(w);
      });
      child.replaceWith(frag);
    });
    walk(el);
  }

  function count(el) {
    const end = Number(el.dataset.count), start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / 1600);
      el.textContent = (el.dataset.pre || '') + Math.round(end * (1 - (1 - t) ** 3)).toLocaleString('en-IN') + (el.dataset.post || '');
      if (t < 1) requestAnimationFrame(step);
    };
    reduce ? el.textContent = (el.dataset.pre || '') + end.toLocaleString('en-IN') + (el.dataset.post || '') : requestAnimationFrame(step);
  }

  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    all('[data-count]', e.target).forEach(count);
  }), { threshold: .12, rootMargin: '0px 0px -4% 0px' });

  function scan() {
    all('[data-split]').forEach(split);
    all('[data-stagger]').forEach(g => [...g.children].forEach((c, i) => { c.classList.add('reveal'); c.style.setProperty('--d', `${(i % 4) * 110}ms`); }));
    all('.reveal:not(.in),[data-split]:not(.in),.draw:not(.in)').forEach(el => io.observe(el));
    if (fine && !reduce) {
      all('.tilt:not([data-tilt])').forEach(card => {
        card.dataset.tilt = 1;
        card.addEventListener('pointermove', e => {
          const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          card.style.transform = `perspective(900px) rotateX(${(.5 - y) * 7}deg) rotateY(${(x - .5) * 9}deg) translateY(-6px)`;
          card.style.setProperty('--x', `${x * 100}%`); card.style.setProperty('--y', `${y * 100}%`);
        });
        card.addEventListener('pointerleave', () => card.style.transform = '');
      });
      all('.btn:not([data-mag])').forEach(b => {
        b.dataset.mag = 1;
        b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.translate = `${(e.clientX - r.left - r.width / 2) * .18}px ${(e.clientY - r.top - r.height / 2) * .3}px`; });
        b.addEventListener('pointerleave', () => b.style.translate = '');
      });
    }
  }

  // Scroll: progress bar, parallax, and the stacking showcase cards.
  let ticking = false;
  function onScroll() {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    document.getElementById('progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    document.querySelector('.nav').classList.toggle('small', scrollY > 60);
    document.getElementById('top').classList.toggle('on', scrollY > 700);
    if (reduce) return;
    all('[data-speed]').forEach(el => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) el.style.translate = `0 ${(r.top + r.height / 2 - innerHeight / 2) * Number(el.dataset.speed)}px`;
    });
    const cards = all('.show');
    cards.forEach((c, i) => {
      const next = cards[i + 1];
      const p = next ? Math.max(0, Math.min(1, 1 - (next.getBoundingClientRect().top - c.getBoundingClientRect().top) / c.offsetHeight)) : 0;
      c.style.scale = 1 - p * .06; c.style.filter = p ? `brightness(${1 - p * .06})` : '';
    });
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

  // Mouse parallax for anything with data-depth
  if (fine && !reduce) addEventListener('pointermove', e => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    all('[data-depth]').forEach(el => el.style.transform = `translate3d(${x * el.dataset.depth}px,${y * el.dataset.depth * .5}px,0)`);
  }, { passive: true });

  if (fine && !reduce) {
    const cur = document.getElementById('cursor');
    let x = -99, y = -99, cx = -99, cy = -99;
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; cur.classList.toggle('big', !!e.target.closest('a,button,summary,label,input,select,textarea,.pic')); }, { passive: true });
    (function loop() { cx += (x - cx) * .22; cy += (y - cy) * .22; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
  }

  function fly(from) {
    const target = document.getElementById('count');
    if (!from || reduce) return;
    const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
    const ghost = from.cloneNode(true);
    ghost.className = 'ghost-fly';
    Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.append(ghost);
    const dx = b.left - a.left - a.width / 2, dy = b.top - a.top - a.height / 2;
    ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .4}px,${dy * .4 - 140}px) scale(.55) rotate(-12deg)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.06) rotate(20deg)`, opacity: .4 }],
      { duration: 850, easing: 'cubic-bezier(.4,0,.3,1)' }).onfinish = () => ghost.remove();
  }

  function confetti(host = document.body) {
    if (reduce) return;
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i'); p.className = 'confetti';
      p.style.background = ['#e8407a', '#f7a8bd', '#d8a552', '#b79ae0', '#fff'][i % 5];
      host.append(p);
      const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 240;
      p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 260}px) rotate(${Math.random() * 900}deg)`, opacity: 0 }],
        { duration: 1300 + Math.random() * 900, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => p.remove();
    }
  }
  return { scan, onScroll, fly, confetti, reduce };
})();
