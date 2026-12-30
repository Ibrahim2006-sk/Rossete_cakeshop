// Original cake illustrations, drawn in SVG so they stay sharp and can change colour live.
(() => {
  let uid = 0;
  const shade = (hex, amt) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + amt)).toString(16).padStart(2, '0')).join('');
  const grad = (id, c) => `<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${shade(c, -38)}"/><stop offset=".3" stop-color="${shade(c, 14)}"/><stop offset=".65" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -52)}"/></linearGradient>`;

  const berry = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 14C-14 6-15-8-7-12-3-14 0-11 0-11S3-14 7-12C15-8 14 6 0 14Z" fill="#dc2f4c"/><path d="M-9-7q3-4 7-3" stroke="#fff" stroke-width="2.5" fill="none" opacity=".55" stroke-linecap="round"/><g fill="#ffd27a"><circle cx="-5" r="1"/><circle cx="3" cy="-3" r="1"/><circle cx="5" cy="4" r="1"/><circle cx="-2" cy="7" r="1"/></g><path d="M0-10l-8-5 6 0 2-6 2 6 6 0Z" fill="#5c8a45"/></g>`;
  const blue = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#47477f"/><circle cx="${x - 2.5}" cy="${y - 2.5}" r="2.4" fill="#fff" opacity=".45"/><circle cx="${x + 1}" cy="${y - 5}" r="1.8" fill="#23234a"/>`;
  const curl = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-4" y="-18" width="9" height="30" rx="4" fill="#4a2717"/><rect x="-2" y="-16" width="2.5" height="24" rx="1" fill="#8b5a3c"/></g>`;
  const macaron = (x, y, c, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse cy="5" rx="15" ry="7" fill="${shade(c, -25)}"/><rect x="-13" y="-1" width="26" height="4" rx="2" fill="#fff6ec"/><ellipse cy="-4" rx="15" ry="8" fill="${c}"/><ellipse cx="-4" cy="-7" rx="6" ry="2.5" fill="#fff" opacity=".4"/></g>`;
  const flower = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-12" cy="6" rx="9" ry="4.5" fill="#8aa86a" transform="rotate(-20 -12 6)"/><circle r="12" fill="${c}"/><circle r="8.5" fill="${shade(c, 18)}"/><path d="M-6 0a6 6 0 0 1 11-3M5 1a5 5 0 0 1-9 3M-2 0a2.5 2.5 0 0 1 4-1" stroke="${shade(c, -45)}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;

  function toppings(kinds, cx, y, w) {
    return kinds.map((k, layer) => {
      const n = Math.max(3, Math.round(w / 34));
      return Array.from({ length: n }, (_, i) => {
        const t = n === 1 ? .5 : i / (n - 1), x = cx - w * .38 + t * w * .76 + layer * 9 - (kinds.length - 1) * 4.5;
        const yy = y - 8 - Math.sin(t * Math.PI) * 6 + layer * 4 + (i % 2) * 4;
        if (k === 'berries') return berry(x, yy - 3, i % 2 ? .9 : 1.1);
        if (k === 'blueberry') return blue(x, yy) + blue(x + 9, yy + 5);
        if (k === 'curls') return curl(x, yy - 5, (i % 2 ? 28 : -22));
        if (k === 'macarons') return macaron(x, yy - 3, ['#f7a1b8', '#f6d28b', '#cdb4ea'][i % 3], (i - 1) * 9);
        return flower(x, yy - 2, ['#f27d9d', '#fbc3cf', '#fff1e6'][i % 3], i % 2 ? .85 : 1.1);
      }).join('');
    }).join('');
  }

  // One round tier. y = top surface, w = width, h = height
  function tier(id, cx, y, w, h, drip) {
    const l = cx - w / 2, r = cx + w / 2, ry = w * .09;
    let d = `M${l} ${y}`;
    const n = Math.round(w / 22), step = w / n;
    for (let i = 0; i < n; i++) {
      const x = l + i * step, len = [26, 13, 36, 18, 30, 10, 22][i % 7] * (h / 90);
      const base = y + Math.sin(Math.PI * (i + .5) / n) * ry;
      d += ` L${x} ${base} C${x + step * .2} ${base} ${x + step * .15} ${base + len} ${x + step / 2} ${base + len} S${x + step * .8} ${base} ${x + step} ${base}`;
    }
    d += ` L${r} ${y} A${w / 2} ${ry} 0 0 0 ${l} ${y}Z`;
    return `<path d="M${l} ${y}V${y + h}A${w / 2} ${ry} 0 0 0 ${r} ${y + h}V${y}Z" fill="url(#${id}i)"/>
      <path d="M${l} ${y + h - 6}A${w / 2} ${ry} 0 0 0 ${r} ${y + h - 6}" fill="none" stroke="url(#${id}s)" stroke-width="9" stroke-dasharray=".1 11" stroke-linecap="round"/>
      <path d="${d}" fill="url(#${id}d)"/><ellipse cx="${cx}" cy="${y}" rx="${w / 2}" ry="${ry}" fill="url(#${id}d)"/>
      <ellipse cx="${cx - w * .12}" cy="${y - ry * .25}" rx="${w * .22}" ry="${ry * .3}" fill="#fff" opacity=".22"/>`;
  }

  const stand = `<ellipse cx="160" cy="292" rx="96" ry="9" fill="#7d3550" opacity=".14"/><path d="M140 262q14 16-16 28h72q-30-12-16-28Z" fill="#f4e3dd"/><ellipse cx="160" cy="261" rx="128" ry="17" fill="#e8d0c9"/><ellipse cx="160" cy="256" rx="128" ry="16" fill="#fffaf7"/><ellipse cx="160" cy="256" rx="128" ry="16" fill="none" stroke="#d9ae6a" stroke-width="1.5"/>`;

  window.cakeArt = (art = {}, label = 'Cake illustration') => {
    const a = { shape: 'cake', sponge: '#f3d9a4', icing: '#ffe9ee', drip: '#e8456f', top: 'berries', tiers: 1, ...art };
    const id = 'g' + (++uid);
    const tops = [].concat(a.top || []).filter(Boolean);
    let body;
    if (a.shape === 'slice') {
      body = `<path d="M62 150L250 118V222L62 254Z" fill="url(#${id}s)"/>
        ${[30, 66].map(o => `<path d="M62 ${150 + o}L250 ${118 + o}v13L62 ${163 + o}Z" fill="${a.icing}"/><path d="M62 ${163 + o}L250 ${131 + o}v5L62 ${168 + o}Z" fill="${a.drip}" opacity=".8"/>`).join('')}
        <path d="M250 118L282 150V232L250 222Z" fill="url(#${id}i)"/>
        <path d="M62 150L250 118l32 32q-7 30-14 2t-16 14q-8 14-12-12L94 178q-9 22-16-1t-16-27Z" fill="url(#${id}d)"/>
        ${toppings(tops, 175, 134, 150)}`;
    } else if (a.shape === 'cupcake') {
      body = `<path d="M92 178h136l-18 76q-50 12-100 0Z" fill="url(#${id}s)"/>
        ${Array.from({ length: 9 }, (_, i) => `<path d="M${103 + i * 14} 184l${(4 - i) * -1.6} 72" stroke="#000" opacity=".13" stroke-width="4"/>`).join('')}
        ${[[160, 180, 84, 30], [160, 150, 68, 28], [160, 122, 48, 24], [160, 98, 28, 18]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id}i)"/><path d="M${x - rx * .8} ${y}q${rx * .8} ${ry} ${rx * 1.6} ${-ry * .25}" stroke="${shade(a.icing, -30)}" fill="none" stroke-width="3" opacity=".55"/>`).join('')}
        ${toppings(tops.slice(0, 1), 160, 90, 44)}`;
    } else {
      const sizes = { 1: [[200, 118, 138]], 2: [[212, 82, 174], [142, 70, 104]], 3: [[222, 66, 190], [164, 58, 132], [108, 52, 80]] }[a.tiers];
      body = sizes.map(([w, h, y]) => tier(id, 160, y, w, h, a.drip)).join('') + toppings(tops, 160, sizes.at(-1)[2], sizes.at(-1)[0]);
      if (a.message) body += `<text x="160" y="${sizes[0][2] + sizes[0][1] * .72}" text-anchor="middle" font-family="Dancing Script, cursive" font-size="21" fill="${shade(a.drip, -40)}" stroke="#fff" stroke-width="3" paint-order="stroke">${String(a.message).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)}</text>`;
    }
    return `<svg class="cake" viewBox="0 20 320 290" role="img" aria-label="${String(label).replace(/[&<>"]/g, '')}"><defs>${grad(id + 'i', a.icing)}${grad(id + 'd', a.drip)}${grad(id + 's', a.sponge)}</defs>${stand}${body}</svg>`;
  };
})();
