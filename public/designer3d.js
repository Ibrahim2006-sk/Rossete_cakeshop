// Live 3D preview for the cake designer — real whipped buttercream texture, Lambeth swags, rosettes, pearls, candles & sails.
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

export function createStudio(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Rotatable 3D preview of your cake');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .46;
  const camera = new THREE.PerspectiveCamera(27, 1, .1, 60);

  const sun = new THREE.DirectionalLight('#ffecd9', 2.05);
  sun.position.set(-3.2, 6.2, 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = .028;
  Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 4.5, bottom: -2.2 });
  scene.add(sun);

  const rimLight = new THREE.DirectionalLight('#ffd4df', .78);
  rimLight.position.set(3.5, 2.8, -3.5);
  scene.add(rimLight);
  scene.add(new THREE.HemisphereLight('#fff5ee', '#e9b8c2', .46));

  const makeTex = (w, h, draw, srgb = false) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // Rich whipped real-cream texture: overlapping palette-knife ridges, soft peaks, & aerated micro-pores
  const buttercreamBump = makeTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const v = 122 + Math.sin(y * .32) * 16 + (Math.random() - .5) * 10;
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 65; i++) {
      const x = Math.random() * w, y = Math.random() * h, len = 48 + Math.random() * 110, arc = (Math.random() - .5) * 18;
      const g = ctx.createLinearGradient(x, y, x + len, y + arc);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(.45, 'rgba(255,255,255,.32)');
      g.addColorStop(.52, 'rgba(40,40,40,.24)');
      g.addColorStop(1, 'rgba(40,40,40,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 7 + Math.random() * 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len * .5, y - arc, x + len, y + arc * .5); ctx.stroke();
    }
    for (let i = 0; i < 5500; i++) {
      const v = Math.random() > .45 ? 190 : 75;
      ctx.fillStyle = `rgba(${v},${v},${v},.16)`;
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, .5 + Math.random() * 1.4, 0, Math.PI * 2); ctx.fill();
    }
  });
  buttercreamBump.repeat.set(2.4, 1.3);

  // Subtle cream albedo variation + vanilla bean specks texture
  const creamColorMap = (specks) => makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,252,246,.35)' : 'rgba(236,225,214,.28)';
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, 18 + Math.random() * 26, 6 + Math.random() * 10, Math.random(), 0, Math.PI * 2); ctx.fill();
    }
    if (specks) {
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = 'rgba(72,44,28,.45)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
      }
    }
  }, true);
  const creamPlainTex = creamColorMap(false);
  const creamVanillaTex = creamColorMap(true);

  const macaronBump = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) {
      const v = 90 + Math.random() * 85;
      ctx.fillStyle = `rgba(${v},${v},${v},.36)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });

  const berryMap = makeTex(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#dc2b43'); g.addColorStop(.55, '#b61028'); g.addColorStop(1, '#7a0a1a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 14; row++) {
      for (let col = 0; col < 18; col++) {
        const x = (col + (row % 2) * .5) * (w / 18), y = 18 + row * (h / 15);
        ctx.fillStyle = 'rgba(60,4,12,.38)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 2.2, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8c468'; ctx.beginPath(); ctx.ellipse(x, y, 1.1, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }, true);

  const marbleMap = makeTex(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#fbf6f4'); g.addColorStop(.5, '#f5eceb'); g.addColorStop(1, '#f9f2f0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let v = 0; v < 16; v++) {
      ctx.strokeStyle = `rgba(178,144,148,${.08 + Math.random() * .12})`;
      ctx.lineWidth = .7 + Math.random() * 2.2;
      ctx.beginPath();
      let x = Math.random() * w, y = 0;
      ctx.moveTo(x, y);
      while (y < h) { y += 18; x += (Math.random() - .45) * 32; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, true);

  const chocoMap = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#36190d'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(84,42,24,.35)' : 'rgba(28,11,5,.35)';
      ctx.lineWidth = 2 + Math.random() * 5;
      ctx.beginPath(); ctx.moveTo(0, Math.random() * h); ctx.bezierCurveTo(w * .3, Math.random() * h, w * .7, Math.random() * h, w, Math.random() * h); ctx.stroke();
    }
  }, true);

  const mats = new Map();
  const mat = (color, roughness = .55, extra = {}) => {
    const key = color + roughness + (extra.tag || '');
    if (!mats.has(key)) {
      const { tag, ...rest } = extra;
      mats.set(key, new THREE.MeshPhysicalMaterial({ color, roughness, ...rest }));
    }
    return mats.get(key);
  };
  const mesh = (geo, material, x = 0, y = 0, z = 0, parent) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const lathe = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
  const sphere = new THREE.SphereGeometry(1, 20, 14);

  // Star-tip piped cream rosette swirl (9 crisp flutes)
  const swirl = (() => {
    const pos = [], idx = [], S = 96, R = 28;
    for (let i = 0; i <= S; i++) {
      const t = i / S, a = t * 2.8 * Math.PI * 2, rad = .6 * (1 - t) ** .88;
      const tube = .4 * (1 - t * .74) * (t < .92 ? 1 : Math.max(.04, (1 - t) / .08));
      for (let j = 0; j < R; j++) {
        const b = j / R * Math.PI * 2, k = tube * (1 + .24 * Math.cos(9 * (b + t * 5)));
        pos.push(Math.cos(a) * (rad + Math.cos(b) * k), .88 * t + tube * .48 + Math.sin(b) * k, Math.sin(a) * (rad + Math.cos(b) * k));
      }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
      const a = i * R + j, b = a + R, c = i * R + (j + 1) % R, d = c + R;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();

  const berryGeo = lathe([[0, 0], [.34, .05], [.66, .26], [.92, .6], [1.02, 1.02], [.94, 1.42], [.68, 1.7], [.32, 1.82], [0, 1.78]], 26);
  const curlGeo = new THREE.CylinderGeometry(.09, .09, .24, 18, 1, true, 0, Math.PI * 1.15);

  const topperTexture = (text) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(200, 180, 30, 256, 256, 256);
    g.addColorStop(0, '#ffe3ea'); g.addColorStop(1, '#f4b8c7');
    x.fillStyle = g; x.beginPath(); x.arc(256, 256, 248, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#d4a353'; x.lineWidth = 8; x.stroke();
    x.fillStyle = '#6f2338'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const words = (text || 'Happy Birthday').split(/\s+/);
    const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [words[0]];
    let size = 76;
    do { x.font = `500 ${size}px 'Dancing Script', cursive`; size -= 4; } while (Math.max(...lines.map(l => x.measureText(l).width)) > 390 && size > 28);
    lines.forEach((l, idx) => x.fillText(l, 256, lines.length === 1 ? 256 : 212 + idx * 88));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };

  const addFlower = (g, c, scale = 1) => {
    const petalMat = mat(c, .54, { side: THREE.DoubleSide, sheen: .45, sheenColor: '#fff', tag: 'petal' });
    for (let l = 0; l < 2; l++) {
      const leaf = mesh(sphere, mat('#5f834c', .52, { tag: 'leaf' }), l ? .09 * scale : -.09 * scale, .02 * scale, .02 * scale, g);
      leaf.scale.set(.07 * scale, .012 * scale, .035 * scale); leaf.rotation.y = l ? -.5 : .5;
    }
    for (let k = 0; k < 16; k++) {
      const t = k / 15, a = k * 2.399, p = mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI), petalMat, 0, (.095 - t * .032) * scale, 0, g);
      p.scale.set((.048 + t * .065) * scale, (.06 + t * .036) * scale, .024 * scale);
      p.rotation.order = 'YXZ'; p.rotation.y = a; p.rotation.x = -t * 1.15; p.translateZ(t * .072 * scale);
    }
  };

  const toppers = {
    berries(g, i) {
      if (i % 4 === 3) {
        for (const [bx, bz, s] of [[0, 0, .062], [.065, .035, .052], [-.045, .06, .048]]) {
          mesh(sphere, mat('#2d3056', .42, { sheen: .5, sheenColor: '#8d96c8', tag: 'blue' }), bx, s * .85, bz, g).scale.set(s, s * .86, s);
        }
        return;
      }
      const b = mesh(berryGeo, mat('#ffffff', .24, { map: berryMap, bumpMap: berryMap, bumpScale: .008, clearcoat: .72, clearcoatRoughness: .18, tag: 'berry' }), 0, 0, 0, g);
      b.scale.setScalar(.105); b.rotation.set((i % 3 - 1) * .18, i * 1.1, (i % 2 ? .15 : -.15));
      for (let l = 0; l < 6; l++) {
        const a = l * (Math.PI / 3);
        const leaf = mesh(sphere, mat('#3b6a27', .48, { tag: 'leaf' }), Math.cos(a) * .042, .185, Math.sin(a) * .042, g);
        leaf.scale.set(.062, .009, .024); leaf.rotation.set(0, -a, .22);
      }
    },
    macarons(g, i) {
      const c = ['#f39fb7', '#f4d392', '#cbb2e5', '#f8dfd4'][i % 4];
      const shellMat = mat(c, .56, { bumpMap: macaronBump, bumpScale: .009, sheen: .2, tag: 'mac' });
      for (const y of [.055, .155]) mesh(sphere, shellMat, 0, y, 0, g).scale.set(.152, .052, .152);
      const foot = mesh(new THREE.TorusGeometry(.138, .016, 8, 28), mat(c, .7, { bumpMap: macaronBump, bumpScale: .018, tag: 'foot' }), 0, .085, 0, g);
      foot.rotation.x = Math.PI / 2;
      const foot2 = foot.clone(); foot2.position.y = .128; g.add(foot2);
      mesh(new THREE.CylinderGeometry(.132, .132, .044, 28), mat('#fff5ea', .42, { tag: 'fill' }), 0, .106, 0, g);
      g.rotation.z = .38;
    },
    curls(g, i) {
      const chocoMat = mat('#ffffff', .26, { map: chocoMap, clearcoat: .55, clearcoatRoughness: .22, side: THREE.DoubleSide, tag: 'choco' });
      if (i % 3 === 0) {
        const s = mesh(curlGeo, chocoMat, 0, .12, 0, g); s.rotation.set((i % 3 - 1) * .35, i * .9, .35);
      } else if (i % 3 === 1) {
        const shard = mesh(new THREE.BoxGeometry(.16, .28, .018), chocoMat, 0, .13, 0, g); shard.rotation.set((i % 3 - 1) * .25, i * 1.2, -.28);
      } else {
        mesh(sphere, mat('#4b2414', .68, { bumpMap: macaronBump, bumpScale: .012, tag: 'truffle' }), 0, .07, 0, g).scale.setScalar(.078);
      }
    },
    flowers(g, i) {
      addFlower(g, ['#ea7596', '#f7bac8', '#fff2ee'][i % 3], 1);
    },
    candles(g, i) {
      const c = ['#f7b8c9', '#f6e19e', '#b9d8ce', '#d5c1e8'][i % 4];
      mesh(new THREE.CylinderGeometry(.024, .026, .46, 14), mat(c, .4, { tag: 'candle' }), 0, .23, 0, g);
      mesh(new THREE.CylinderGeometry(.004, .004, .04, 6), mat('#2c1d18', .9, { tag: 'wick' }), 0, .48, 0, g);
      const flame = mesh(sphere, new THREE.MeshBasicMaterial({ color: '#ffdf78' }), 0, .52, 0, g);
      flame.scale.set(.018, .042, .018); flame.castShadow = false;
    },
    sails(g, i) {
      const c = ['#df9fa5', '#ecc7c4', '#582c1d'][i % 3];
      const sailMat = mat(c, .38, { clearcoat: .35, side: THREE.DoubleSide, sheen: .35, tag: 'sail' });
      const wave = new THREE.PlaneGeometry(.24, .44, 12, 16);
      const p = wave.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const vx = p.getX(k), vy = p.getY(k);
        p.setZ(k, Math.sin(vx * 16 + vy * 6) * .045 + (vy * vy) * .12);
      }
      wave.computeVertexNormals();
      const m = mesh(wave, sailMat, 0, .22, 0, g);
      m.rotation.set(-.15, i * 1.1, (i % 2 ? .25 : -.25));
    },
  };

  const messageTexture = (text, color) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const x = c.getContext('2d');
    let size = 106; do { x.font = `${size}px 'Dancing Script', cursive`; size -= 4; } while (x.measureText(text).width > 940);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.shadowColor = 'rgba(70,25,35,.22)'; x.shadowBlur = 10; x.shadowOffsetY = 4;
    x.lineWidth = 15; x.strokeStyle = '#fff9f5'; x.strokeText(text, 512, 128);
    x.shadowColor = 'transparent';
    x.fillStyle = color; x.fillText(text, 512, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };

  const stand = new THREE.Group(); scene.add(stand);
  mesh(lathe([[0, -.55], [.84, -.55], [.85, -.49], [.42, -.44], [.21, -.3], [.19, -.2], [.46, -.1], [1.5, -.09], [1.54, -.045], [1.5, 0], [0, 0]]),
    mat('#fcf5f0', .14, { clearcoat: .85, clearcoatRoughness: .1, tag: 'stand' }), 0, 0, 0, stand);
  const rim = mesh(new THREE.TorusGeometry(1.53, .014, 10, 100), mat('#cfa052', .24, { metalness: .95, tag: 'gold' }), 0, -.045, 0, stand);
  rim.rotation.x = Math.PI / 2;
  const plinth = mesh(new THREE.CylinderGeometry(2.6, 2.65, .08, 64), mat('#ffffff', .36, { map: marbleMap, clearcoat: .35, tag: 'marble' }), 0, -.59, 0, scene);
  plinth.receiveShadow = true;
  const floor = mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: .16 }), 0, -.63, 0, scene);
  floor.rotation.x = -Math.PI / 2;

  let cake, born = 0, key = '', height = 1, textures = [];
  function update(s) {
    const next = JSON.stringify(s);
    if (next === key) return;
    const typingOnly = key && JSON.stringify({ ...JSON.parse(key), message: '' }) === JSON.stringify({ ...s, message: '' });
    key = next;
    if (cake) {
      scene.remove(cake);
      cake.traverse(o => { if (o.geometry && o.geometry !== sphere && o.geometry !== swirl && o.geometry !== berryGeo && o.geometry !== curlGeo) o.geometry.dispose(); });
    }
    textures.forEach(t => { t.map?.dispose(); t.dispose(); }); textures = [];
    cake = new THREE.Group(); scene.add(cake);

    const grow = .86 + Math.min(3, s.kg) * .07;
    const tiers = { 1: [[1.15, 1.05]], 2: [[1.18, .8], [.78, .72]], 3: [[1.22, .68], [.9, .62], [.6, .56]] }[s.tiers];
    const finish = s.finish || 'Whipped cream';
    const hasDrip = s.hasDrip !== false;

    // Rich real-cream physical material
    const icingMat = mat(s.icing, .56, {
      map: s.vanillaSpecks ? creamVanillaTex : creamPlainTex,
      bumpMap: buttercreamBump,
      bumpScale: finish === 'Whipped cream' ? .038 : .024,
      sheen: .45,
      sheenRoughness: .55,
      sheenColor: '#fff9f5',
      clearcoat: .15,
      clearcoatRoughness: .48,
      tag: s.vanillaSpecks ? 'icingV' : 'icing',
    });
    const pipeMat = mat('#fff6ec', .5, { bumpMap: buttercreamBump, bumpScale: .015, sheen: .4, clearcoat: .18, clearcoatRoughness: .42, tag: 'pipe' });
    const accentPipeMat = mat(s.drip, .48, { bumpMap: buttercreamBump, bumpScale: .015, sheen: .35, tag: 'accentPipe' });
    const dripMat = mat(s.drip, .13, { clearcoat: .94, clearcoatRoughness: .07, bumpMap: buttercreamBump, bumpScale: .004, tag: 'drip' });
    const goldPearlMat = mat('#d9aa56', .22, { metalness: .9, tag: 'goldp' });
    const ivoryPearlMat = mat('#fff6ee', .22, { clearcoat: .7, tag: 'ivoryp' });

    let y = 0;
    tiers.forEach(([r, h], n) => {
      mesh(lathe([[0, 0], [r - .04, 0], [r, .04], [r, h - .05], [r - .045, h], [0, h]]), icingMat, 0, y, 0, cake);

      if (hasDrip) {
        mesh(lathe([[0, h + .032], [r - .04, h + .03], [r + .018, h + .004], [r + .02, h - .058], [r + .004, h - .065], [r - .008, h - .02]]), dripMat, 0, y, 0, cake);
        for (let a = 0, i = 0; a < Math.PI * 2 - .12; i++) {
          const len = [.34, .14, .44, .21, .38, .11, .27, .18][i % 8] * h, w = .034 + (i % 3) * .009;
          const d = mesh(new THREE.CapsuleGeometry(w, len, 4, 10), dripMat, Math.cos(a) * (r - .004), y + h - .06 - len / 2, Math.sin(a) * (r - .004), cake);
          d.rotation.y = -a; d.scale.x = .48;
          if (len > .2 * h) {
            const tip = mesh(sphere, dripMat, Math.cos(a) * (r + .004), y + h - .075 - len, Math.sin(a) * (r + .004), cake);
            tip.scale.set(w * .75, w * 1.15, w * 1.15);
          }
          a += .18 + (i % 4) * .042;
        }
      }

      // Finish-specific 3D real-cream piping & surface details
      if (finish === 'Lambeth swags') {
        const swags = Math.max(6, Math.round(r * 7));
        for (let i = 0; i < swags; i++) {
          const a0 = i / swags * Math.PI * 2, a1 = (i + 1) / swags * Math.PI * 2;
          const pts = [];
          for (let k = 0; k <= 10; k++) {
            const t = k / 10, a = a0 + (a1 - a0) * t, sag = Math.sin(t * Math.PI) * (h * .28);
            pts.push(new THREE.Vector3(Math.cos(a) * (r + .022), y + h * .76 - sag, Math.sin(a) * (r + .022)));
          }
          mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .024, 8, false), accentPipeMat, 0, 0, 0, cake);
          // Ruffled cream bow & tiny flower bud at swag junction
          const crest = mesh(swirl, pipeMat, Math.cos(a0) * (r + .018), y + h * .76, Math.sin(a0) * (r + .018), cake);
          crest.scale.setScalar(.075); crest.rotation.set(Math.PI / 2, -a0 + Math.PI / 2, 0);
          mesh(sphere, goldPearlMat, Math.cos((a0 + a1) / 2) * (r + .02), y + h * .46, Math.sin((a0 + a1) / 2) * (r + .02), cake).scale.setScalar(.022);
        }
      } else if (finish === 'Rosette swirls') {
        const rows = Math.max(2, Math.round(h * 3.4));
        for (let row = 0; row < rows; row++) {
          const ry = y + (row + .55) * (h / rows);
          const cols = Math.round(r * 9.5);
          for (let i = 0; i < cols; i++) {
            const a = (i + (row % 2) * .5) / cols * Math.PI * 2;
            const ros = mesh(swirl, icingMat, Math.cos(a) * (r - .01), ry, Math.sin(a) * (r - .01), cake);
            ros.scale.setScalar(.135);
            ros.rotation.order = 'YXZ'; ros.rotation.y = -a + Math.PI / 2; ros.rotation.x = Math.PI / 2;
          }
        }
      } else if (finish === 'Pearl & gold') {
        const total = Math.round(r * 42);
        for (let i = 0; i < total; i++) {
          const a = i * 2.39996, py = y + .09 + ((i * 19) % 100) / 100 * (h - .18);
          const ps = .014 + (i % 3) * .009;
          mesh(sphere, i % 3 === 0 ? goldPearlMat : ivoryPearlMat, Math.cos(a) * (r + .004), py, Math.sin(a) * (r + .004), cake).scale.setScalar(ps);
        }
      }

      // Piped buttercream shell border along base
      const count = Math.floor(Math.PI * 2 * r / .095);
      for (let i = 0; i < count; i++) {
        const a = i / count * Math.PI * 2;
        const sh = mesh(swirl, finish === 'Lambeth swags' ? pipeMat : icingMat, Math.cos(a) * (r + .012), y + .018, Math.sin(a) * (r + .012), cake);
        sh.scale.set(.078, .068, .078); sh.rotation.set(.45, -a + Math.PI / 2, 0);
      }

      // Fresh flowers tucked around lower tier ledges when Flowers is enabled
      if (s.top.includes('flowers') && n < tiers.length - 1) {
        const g = new THREE.Group();
        g.position.set(Math.cos(.55) * (r - .06), y + h + .01, Math.sin(.55) * (r - .06));
        addFlower(g, '#f7bac8', .9);
        cake.add(g);
      }

      y += h;

      // Top rim piped rosettes
      const swirls = Math.round(r * 9);
      for (let i = 0; i < swirls; i++) {
        const a = i / swirls * Math.PI * 2;
        const c = mesh(swirl, finish === 'Lambeth swags' ? pipeMat : icingMat, Math.cos(a) * (r - .16), y + .015, Math.sin(a) * (r - .16), cake);
        c.scale.setScalar(.155); c.rotation.y = i * 2.1;
      }
    });

    // Toppings & decor on top crown
    const topR = tiers.at(-1)[0] - .16;
    const activeTops = s.top.filter(t => t !== 'topper');
    if (activeTops.length) {
      const total = Math.round(10 + topR * 6);
      for (let i = 0; i < total; i++) {
        const kind = activeTops[i % activeTops.length];
        const a = i * 2.39996, d = (kind === 'candles' ? .76 : .72) * topR * Math.sqrt((i + .4) / total);
        const g = new THREE.Group(); g.position.set(Math.cos(a) * d, y + .028, Math.sin(a) * d); cake.add(g);
        toppers[kind](g, i);
        g.scale.setScalar(kind === 'candles' ? 1.15 : 1.25);
        if (kind !== 'macarons') g.rotation.y = a;
      }
    }

    // Round acrylic/fondant Topper plaque
    if (s.top.includes('topper')) {
      const tTex = topperTexture(s.message || 'Happy Birthday');
      const tMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: .35, transparent: true });
      textures.push(Object.assign(tMat, { map: tTex }));
      mesh(new THREE.CylinderGeometry(.012, .012, .38, 10), goldPearlMat, .14, y + .19, -.08, cake);
      const disc = mesh(new THREE.CylinderGeometry(.32, .32, .022, 40), mat('#f8c4d2', .32, { tag: 'disc' }), .14, y + .56, -.08, cake);
      disc.rotation.x = Math.PI / 2;
      const face = mesh(new THREE.CircleGeometry(.315, 40), tMat, .14, y + .56, -.067, cake);
      face.castShadow = false;
    } else if (s.message) {
      const [r, h] = tiers[0], tex = messageTexture(s.message, '#8c1f45');
      const material = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .42 });
      textures.push(Object.assign(material, { map: tex }));
      const arc = 2.3;
      mesh(new THREE.CylinderGeometry(r + .065, r + .065, arc * r / 4, 48, 1, true, -arc / 2, arc), material, 0, h * .42, 0, cake).castShadow = false;
    }

    cake.scale.setScalar(grow); stand.scale.set(grow, 1, grow);
    height = y * grow;
    if (!typingOnly) born = performance.now();
    spin = s.message || s.top.includes('topper') ? 0 : spin;
  }

  let spin = 0, velocity = 0, dragging = false, last = 0, idleSince = 0;
  const el = renderer.domElement;
  el.onpointerdown = e => { dragging = true; last = e.clientX; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (!dragging) return; velocity = (e.clientX - last) * .011; spin += velocity; last = e.clientX; };
  el.onpointerup = el.onpointercancel = () => { dragging = false; idleSince = performance.now(); };

  const resize = new ResizeObserver(() => { const w = host.clientWidth; renderer.setSize(w, w, false); });
  resize.observe(host);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let camY = 1, dist = 7;
  renderer.setAnimationLoop(now => {
    if (!host.isConnected) return api.destroy();
    if (!cake) return;
    if (!dragging) { spin += velocity; velocity *= .92; }
    const sway = still || dragging || now - idleSince < 2500 ? 0 : Math.sin(now / 1900) * .28;
    cake.rotation.y = spin + sway;
    const t = still ? 1 : Math.min(1, (now - born) / 650);
    cake.position.y = (1 - t) ** 3 * .7;
    const pop = 1 + Math.sin(t * Math.PI) * .045;
    cake.scale.y = cake.scale.x * pop;
    camY += (height / 2 - .12 - camY) * .08; dist += (Math.max(8, height * 2.6 + 3.4) - dist) * .08;
    camera.position.set(0, camY + dist * .34, dist); camera.lookAt(0, camY, 0);
    renderer.render(scene, camera);
  });

  const api = { update, destroy() { renderer.setAnimationLoop(null); resize.disconnect(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); } };
  return api;
}
