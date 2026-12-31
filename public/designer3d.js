// Live 3D preview for the cake designer — photorealistic PBR materials, studio softbox HDRI, SSS berries, fluted Lambeth piping, gold cake board, DoF & Exploded View.
import * as THREE from './vendor/three.module.min.js';

export function createStudio(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.AgXToneMapping || THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Rotatable 3D preview of your cake');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);

  // Custom commercial bakery photo-studio HDRI environment (softboxes, negative fill, warm blush bounce)
  const studioEnv = new THREE.Scene();
  const envBox = new THREE.BoxGeometry(1, 1, 1);
  const addPanel = (color, intensity, pos, scale, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(envBox, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot); studioEnv.add(m);
  };
  // Blush studio cyclorama enclosure
  addPanel('#f2c8d0', 0.48, [0, 4, 0], [34, 24, 34]);
  // Large overhead warm octabox key
  addPanel('#fff5e6', 4.6, [-4.5, 11.5, 5.5], [7.5, 0.2, 6.5], [0.22, 0.35, -0.18]);
  // Front-left cool-rose soft strip
  addPanel('#ffedf2', 3.2, [-10.5, 5.2, 6.2], [0.2, 6.5, 5.2], [0, 0.4, 0]);
  // Right subtle fill reflector
  addPanel('#ffe2ea', 1.85, [10.5, 4.4, 4.5], [0.2, 5.5, 6.0], [0, -0.3, 0]);
  // Back-right gold-warm rim strip for glossy drips & strawberry highlights
  addPanel('#ffd7be', 4.2, [6.2, 6.5, -9.5], [4.5, 5.2, 0.2], [0.15, -0.45, 0]);
  // Soft tabletop bounce
  addPanel('#f5cdd5', 0.85, [0, -4.5, 0], [18, 0.2, 18]);
  // Negative-fill dark flags for realistic specular contrast on gold & glaze
  addPanel('#2d161c', 0.25, [-9.5, 1.5, -5.5], [0.2, 7.0, 5.0]);
  addPanel('#2d161c', 0.22, [9.5, 1.5, -4.0], [0.2, 7.0, 5.0]);

  scene.environment = pmrem.fromScene(studioEnv, 0.035).texture;
  scene.environmentIntensity = 0.72;
  envBox.dispose();
  studioEnv.traverse(o => { if (o.material) o.material.dispose(); });

  const camera = new THREE.PerspectiveCamera(26, 1, .1, 60);

  // Cinematic Post-Processing Pass: Depth of Field Bokeh + Soft Specular Bloom + Studio Cyclorama + Filmic Grading
  const canUsePost = renderer.capabilities.isWebGL2 || renderer.extensions.has('WEBGL_depth_texture');
  let dofTarget = null, dofScene = null, dofCamera = null, dofMat = null, dofQuad = null;
  if (canUsePost) {
    const rtW = Math.max(2, Math.floor((host.clientWidth || 512) * Math.min(devicePixelRatio, 2)));
    const depthTex = new THREE.DepthTexture(rtW, rtW);
    depthTex.type = THREE.UnsignedIntType;
    depthTex.format = THREE.DepthFormat;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;
    dofTarget = new THREE.WebGLRenderTarget(rtW, rtW, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthTexture: depthTex,
      depthBuffer: true,
      stencilBuffer: false,
    });
    dofScene = new THREE.Scene();
    dofCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    dofMat = new THREE.ShaderMaterial({
      transparent: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: dofTarget.texture },
        tDepth: { value: depthTex },
        uResolution: { value: new THREE.Vector2(rtW, rtW) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uFocusDist: { value: 7.5 },
        uAperture: { value: 0.45 },
        uMaxBlur: { value: 7.0 },
        uDofActive: { value: 1.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        #include <common>
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform vec2 uResolution;
        uniform float uNear;
        uniform float uFar;
        uniform float uFocusDist;
        uniform float uAperture;
        uniform float uMaxBlur;
        uniform float uDofActive;
        varying vec2 vUv;

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
        }

        float getCoC(float rawDepth, float alpha) {
          if (uDofActive < 0.01) return 0.0;
          if (alpha < 0.004 || rawDepth >= 0.9999) return uMaxBlur * 0.55;
          float lin = linearizeDepth(rawDepth);
          float dist = lin - uFocusDist;
          float deadZone = 0.46;
          float signedDist = sign(dist) * max(0.0, abs(dist) - deadZone);
          return clamp(abs(signedDist) * uAperture, 0.0, uMaxBlur);
        }

        vec3 studioCyclorama(vec2 uv) {
          // Photographic blush-rose studio cyclorama with upper-left softbox key glow & natural vignette
          float keyGlow = smoothstep(0.95, 0.0, length((uv - vec2(0.32, 0.72)) * vec2(1.0, 1.15)));
          float vig = smoothstep(0.92, 0.12, length((uv - vec2(0.5, 0.48)) * vec2(1.05, 1.0)));
          vec3 edgeCol = vec3(0.855, 0.625, 0.675);
          vec3 midCol  = vec3(0.972, 0.875, 0.892);
          vec3 hotCol  = vec3(0.998, 0.976, 0.968);
          vec3 col = mix(edgeCol, midCol, vig);
          col = mix(col, hotCol, keyGlow * 0.65);
          // Micro film grain prevents gradient banding
          float n = fract(sin(dot(uv * 800.0, vec2(12.9898, 78.233))) * 43758.5453);
          return col + (n - 0.5) * 0.008;
        }

        void main() {
          vec4 center = texture2D(tColor, vUv);
          float centerDepth = texture2D(tDepth, vUv).r;
          float centerCoC = getCoC(centerDepth, center.a);
          vec2 texel = 1.0 / uResolution;

          // NOTE: tColor uses LinearFilter on straight-RGB texture cleared to (0,0,0,0),
          // so bilinear edge taps already contain rgb*alpha! Never multiply s.rgb by s.a again.
          vec3 rgbSum = center.rgb;
          float aSum = center.a;
          float wSum = 1.0;

          if (centerCoC >= 0.25) {
            const int SAMPLES = 28;
            const float GOLDEN = 2.39996323;
            float centerLin = linearizeDepth(centerDepth);

            for (int i = 1; i <= SAMPLES; i++) {
              float fi = float(i);
              float r = sqrt(fi / float(SAMPLES)) * centerCoC;
              float a = fi * GOLDEN;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
              vec4 s = texture2D(tColor, uv);
              float sd = texture2D(tDepth, uv).r;
              float sCoC = getCoC(sd, s.a);
              float sLin = linearizeDepth(sd);

              float w = 1.0;
              if (sLin > centerLin + 0.35 && centerCoC < 1.2) {
                w = smoothstep(0.0, centerCoC, sCoC) * 0.42;
              }
              float lum = dot(s.rgb, vec3(0.2126, 0.7152, 0.0722));
              w *= 1.0 + smoothstep(0.95, 2.2, lum) * 0.65;

              rgbSum += s.rgb * w;
              aSum += s.a * w;
              wSum += w;
            }
          } else {
            // Subtle 4-tap edge anti-aliasing when crisp/DoF-off
            for (int j = 0; j < 4; j++) {
              float ang = float(j) * 1.5707963 + 0.7854;
              vec4 s = texture2D(tColor, vUv + vec2(cos(ang), sin(ang)) * texel * 0.65);
              rgbSum += s.rgb * 0.35;
              aSum += s.a * 0.35;
              wSum += 0.35;
            }
          }

          float outA = clamp(aSum / wSum, 0.0, 1.0);
          vec3 outRgb = outA > 0.002 ? (rgbSum / max(aSum, 0.002)) : vec3(0.0);

          // Soft specular bloom in linear HDR space
          vec3 bloom = vec3(0.0);
          for (int k = 0; k < 6; k++) {
            float ang = float(k) * 1.0471975;
            vec4 bs = texture2D(tColor, vUv + vec2(cos(ang), sin(ang)) * texel * 5.0);
            float bl = max(0.0, dot(bs.rgb, vec3(0.2126, 0.7152, 0.0722)) - 0.96);
            bloom += bs.rgb * bl;
          }
          outRgb += (bloom / 6.0) * 0.14;
          outRgb = max(vec3(0.0), outRgb * 1.02 - vec3(0.0015));

          gl_FragColor = vec4(outRgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>

          vec3 bg = studioCyclorama(vUv);
          gl_FragColor = vec4(mix(bg, gl_FragColor.rgb, outA), 1.0);
        }
      `,
    });
    dofQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dofMat);
    dofScene.add(dofQuad);
  }

  // Commercial product photography 3-point + bounce lighting rig
  const sun = new THREE.DirectionalLight('#fff1df', 2.4);
  sun.position.set(-3.4, 6.4, 4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3.5;
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = .014;
  Object.assign(sun.shadow.camera, { left: -2.9, right: 2.9, top: 4.8, bottom: -1.8, near: 1.5, far: 18 });
  scene.add(sun);

  const fillLight = new THREE.DirectionalLight('#ffe6ee', .75);
  fillLight.position.set(4.2, 2.2, 3.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#ffd0db', 1.22);
  rimLight.position.set(3.2, 3.4, -4.0);
  scene.add(rimLight);
  scene.add(new THREE.HemisphereLight('#fff8f4', '#db9ca9', .52));

  const makeCanvas = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  };
  const canvasTex = (c, srgb = false, repeat = [1, 1]) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const makeTex = (w, h, draw, srgb = false, repeat = [1, 1]) => canvasTex(makeCanvas(w, h, draw), srgb, repeat);

  // Convert grayscale height canvas into a true Tangent-Space RGB Normal Map via Sobel operator
  const heightToNormalMap = (srcCanvas, strength = 2.6, repeat = [1, 1]) => {
    const w = srcCanvas.width, h = srcCanvas.height;
    const src = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const octx = out.getContext('2d');
    const img = octx.createImageData(w, h), d = img.data;
    const lum = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = lum(x - 1, y - 1), t = lum(x, y - 1), tr = lum(x + 1, y - 1);
        const l = lum(x - 1, y), r = lum(x + 1, y);
        const bl = lum(x - 1, y + 1), b = lum(x, y + 1), br = lum(x + 1, y + 1);
        const dx = (tr + 2 * r + br - tl - 2 * l - bl) * strength;
        const dy = (bl + 2 * b + br - tl - 2 * t - tr) * strength;
        const nz = 1.0;
        const len = Math.hypot(dx, dy, nz) || 1;
        const idx = (y * w + x) * 4;
        d[idx] = ((-dx / len) * 0.5 + 0.5) * 255;
        d[idx + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
        d[idx + 2] = ((nz / len) * 0.5 + 0.5) * 255;
        d[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return canvasTex(out, false, repeat);
  };

  // High-res whipped buttercream PBR suite (albedo marbling + normal map + moisture roughness map)
  const buttercreamHeight = makeCanvas(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#828282'; ctx.fillRect(0, 0, w, h);
    // Turntable palette-knife horizontal bands
    for (let y = 0; y < h; y += 2) {
      const band = Math.sin(y * 0.16) * 14 + Math.sin(y * 0.48) * 7 + (Math.random() - 0.5) * 8;
      const v = Math.max(40, Math.min(220, 128 + band));
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, w, 2);
    }
    // Overlapping hand-swept spatula arcs & ridges
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * w, y = Math.random() * h, len = 70 + Math.random() * 190, arc = (Math.random() - .5) * 26;
      const g = ctx.createLinearGradient(x, y, x + len, y + arc);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(.42, 'rgba(255,255,255,.34)');
      g.addColorStop(.52, 'rgba(38,38,38,.28)');
      g.addColorStop(1, 'rgba(38,38,38,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 8 + Math.random() * 18; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len * .5, y - arc, x + len, y + arc * .5); ctx.stroke();
    }
    // Micro aerated buttercream pores & peaks
    for (let i = 0; i < 14000; i++) {
      const dark = Math.random() > 0.35;
      const v = dark ? 48 + Math.random() * 30 : 196 + Math.random() * 45;
      ctx.fillStyle = `rgba(${v},${v},${v},${dark ? .22 : .14})`;
      ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, .45 + Math.random() * 1.45, 0, Math.PI * 2); ctx.fill();
    }
  });
  const buttercreamNormal = heightToNormalMap(buttercreamHeight, 3.0, [2.4, 1.3]);
  const buttercreamRough = makeTex(512, 256, (ctx, w, h) => {
    ctx.drawImage(buttercreamHeight, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const hVal = d[i] / 255;
      // Peaks slightly smoother/moister (0.36), recessed pores more matte (0.68)
      const r = Math.round((0.68 - hVal * 0.32) * 255);
      d[i] = d[i + 1] = d[i + 2] = r;
    }
    ctx.putImageData(id, 0, 0);
  }, false, [2.4, 1.3]);

  // Subtle dairy buttercream albedo variation + optional vanilla bean specks
  const creamColorMap = (specks) => makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 75; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,252,246,.32)' : 'rgba(232,220,208,.22)';
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, 24 + Math.random() * 44, 8 + Math.random() * 16, Math.random() * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    if (specks) {
      for (let i = 0; i < 700; i++) {
        ctx.fillStyle = `rgba(62,36,20,${.35 + Math.random() * .35})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
      }
    }
  }, true);
  const creamPlainTex = creamColorMap(false);
  const creamVanillaTex = creamColorMap(true);

  const macaronHeight = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i++) {
      const v = 82 + Math.random() * 92;
      ctx.fillStyle = `rgba(${v},${v},${v},.34)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2.2, 2.2);
    }
  });
  const macaronNormal = heightToNormalMap(macaronHeight, 1.9);

  // Photorealistic Strawberry PBR Suite (Albedo + Recessed Achene Normal Map + Wet Gloss Roughness Map)
  const berrySeedCoords = [];
  for (let row = 0; row < 15; row++) {
    const v = (row + 0.9) / 16.5;
    const cols = Math.max(10, Math.round(20 * Math.sin(Math.min(0.95, Math.max(0.18, v)) * Math.PI)));
    for (let col = 0; col < cols; col++) {
      const u = (col + (row % 2) * 0.5) / cols;
      berrySeedCoords.push([u, v]);
    }
  }
  const berryMap = makeTex(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#c2182d'); g.addColorStop(.18, '#d41b34'); g.addColorStop(.62, '#a80c21'); g.addColorStop(.88, '#960e1f'); g.addColorStop(1, '#e89088');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Subtle organic vascular mottling
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,110,120,.08)' : 'rgba(70,2,10,.1)';
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 10 + Math.random() * 20, Math.random(), 0, Math.PI * 2); ctx.fill();
    }
    // Recessed dark-crimson achene pockets
    for (const [u, v] of berrySeedCoords) {
      const x = u * w, y = v * h;
      const rg = ctx.createRadialGradient(x, y, 0.5, x, y, 5.5);
      rg.addColorStop(0, 'rgba(54,3,10,.62)');
      rg.addColorStop(0.65, 'rgba(90,6,16,.28)');
      rg.addColorStop(1, 'rgba(160,18,34,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(x, y, 4.2, 5.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }, true);
  const berryHeight = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c8c8c8'; ctx.fillRect(0, 0, w, h);
    // Convex berry flesh pillows around each seed pit
    for (const [u, v] of berrySeedCoords) {
      const x = u * w, y = v * h;
      const rg = ctx.createRadialGradient(x, y, 1, x, y, 7.2);
      rg.addColorStop(0, 'rgba(30,30,30,.92)');
      rg.addColorStop(0.55, 'rgba(120,120,120,.55)');
      rg.addColorStop(1, 'rgba(220,220,220,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(x, y, 5.6, 7.2, 0, 0, Math.PI * 2); ctx.fill();
    }
  });
  const berryNormal = heightToNormalMap(berryHeight, 3.8);
  const berryRough = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1f1f1f'; ctx.fillRect(0, 0, w, h); // wet glossy skin ~0.12
    for (const [u, v] of berrySeedCoords) {
      const x = u * w, y = v * h;
      ctx.fillStyle = '#757575';
      ctx.beginPath(); ctx.ellipse(x, y, 3.0, 4.0, 0, 0, Math.PI * 2); ctx.fill();
    }
  });

  // Leaf vein albedo + normal map for strawberry calyx & rose leaves
  const leafHeight = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c8c8c8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      const x = (i / 8) * w;
      ctx.beginPath(); ctx.moveTo(x, h / 2); ctx.quadraticCurveTo(x + 18, h * 0.25, x + 36, h * 0.12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, h / 2); ctx.quadraticCurveTo(x + 18, h * 0.75, x + 36, h * 0.88); ctx.stroke();
    }
  });
  const leafNormal = heightToNormalMap(leafHeight, 2.2);

  // Brushed metallic gold cake board normal & roughness maps
  const goldHeight = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let r = 8; r < w * 0.55; r += 2) {
      const v = 114 + Math.random() * 28;
      ctx.strokeStyle = `rgba(${v},${v},${v},.36)`; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(60,60,60,.12)';
      ctx.lineWidth = 0.8;
      const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI * 2, len = 14 + Math.random() * 40;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
    }
  });
  const goldNormal = heightToNormalMap(goldHeight, 1.4);
  const goldRough = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#383838'; ctx.fillRect(0, 0, w, h);
    for (let r = 4; r < w * 0.55; r += 3) {
      const v = 42 + Math.random() * 34;
      ctx.strokeStyle = `rgb(${v},${v},${v})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.stroke();
    }
  });

  // Veined Carrara marble countertop texture + subtle stone roughness
  const marbleMap = makeTex(1024, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#fcf7f5'); g.addColorStop(.5, '#f6eeed'); g.addColorStop(1, '#faf3f1');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let v = 0; v < 26; v++) {
      ctx.strokeStyle = `rgba(176,140,145,${.06 + Math.random() * .13})`;
      ctx.lineWidth = .7 + Math.random() * 2.8;
      ctx.beginPath();
      let x = Math.random() * w, y = 0;
      ctx.moveTo(x, y);
      while (y < h) { y += 16; x += (Math.random() - .45) * 34; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, true);

  const chocoMap = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#32160b'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(84,42,24,.35)' : 'rgba(24,9,4,.35)';
      ctx.lineWidth = 2 + Math.random() * 6;
      ctx.beginPath(); ctx.moveTo(0, Math.random() * h); ctx.bezierCurveTo(w * .3, Math.random() * h, w * .7, Math.random() * h, w, Math.random() * h); ctx.stroke();
    }
  }, true);

  // Soft radial studio contact AO shadow texture
  const contactAoTex = makeTex(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, 'rgba(62,22,32,0.48)');
    g.addColorStop(0.58, 'rgba(62,22,32,0.22)');
    g.addColorStop(0.84, 'rgba(62,22,32,0.06)');
    g.addColorStop(1, 'rgba(62,22,32,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });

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
  const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
  const sphere = new THREE.SphereGeometry(1, 24, 18);

  // High-resolution star-tip piped cream rosette swirl (9 crisp flutes + natural tip fold)
  const swirl = (() => {
    const pos = [], idx = [], S = 124, R = 36;
    for (let i = 0; i <= S; i++) {
      const t = i / S, a = t * 2.85 * Math.PI * 2, rad = .6 * (1 - t) ** .88;
      const tube = .4 * (1 - t * .74) * (t < .92 ? 1 : Math.max(.04, (1 - t) / .08));
      for (let j = 0; j < R; j++) {
        const b = j / R * Math.PI * 2, k = tube * (1 + .25 * Math.cos(9 * (b + t * 5)));
        pos.push(Math.cos(a) * (rad + Math.cos(b) * k), .88 * t + tube * .48 + Math.sin(b) * k, Math.sin(a) * (rad + Math.cos(b) * k));
      }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) {
      const a = i * R + j, b = a + R, c = i * R + (j + 1) % R, d = c + R;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();

  // Fluted star-tip Lambeth swag tube geometry (gives authentic piped ribbon ridges)
  const pipedSwagGeo = (curve, baseR = 0.025, segs = 24, radialSegs = 18) => {
    const frames = curve.computeFrenetFrames(segs, false);
    const pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const N = frames.normals[i], B = frames.binormals[i];
      // Taper slightly at ends where swag meets crest bow
      const taper = 0.72 + 0.32 * Math.sin(t * Math.PI);
      for (let j = 0; j < radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2;
        const flute = 1 + 0.22 * Math.cos(7 * (a + t * 3.0));
        const r = baseR * taper * flute;
        const cx = Math.cos(a) * r, cy = Math.sin(a) * r;
        pos.push(p.x + cx * N.x + cy * B.x, p.y + cx * N.y + cy * B.y, p.z + cx * N.z + cy * B.z);
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < radialSegs; j++) {
      const a = i * radialSegs + j, b = a + radialSegs, c = i * radialSegs + (j + 1) % radialSegs, d = c + radialSegs;
      idx.push(a, b, c, c, b, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // Organic strawberry geometry with gentle shoulder lobes + merged 3D golden achenes (seeds)
  const berryProfile = [[0, 0], [.36, .06], [.70, .28], [.95, .62], [1.03, 1.04], [.95, 1.44], [.68, 1.72], [.32, 1.84], [0, 1.79]];
  const berryGeo = lathe(berryProfile, 40);
  {
    const p = berryGeo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const a = Math.atan2(z, x);
      const lobe = 1 + 0.045 * Math.sin(a * 3 + y * 1.4) + 0.025 * Math.cos(a * 5);
      p.setX(k, x * lobe);
      p.setZ(k, z * lobe);
    }
    berryGeo.computeVertexNormals();
  }
  // Build single merged geometry of tiny 3D golden seeds sitting inside the berry dimples
  const berrySeedsGeo = (() => {
    const baseSeed = new THREE.SphereGeometry(0.036, 6, 5);
    baseSeed.scale(0.68, 1.25, 0.55);
    const sp = baseSeed.attributes.position, si = baseSeed.index;
    const pos = [], idx = [];
    let vOff = 0;
    const sampleR = (v) => {
      // Approximate radius along berry profile for v in [0, 1] (top->bottom)
      const h = (1 - v) * 1.82;
      if (h < 0.3) return 0.72 * (h / 0.3) + 0.25;
      if (h < 1.05) return 0.72 + ((h - 0.3) / 0.75) * 0.31;
      return Math.max(0.15, 1.03 - ((h - 1.05) / 0.79) * 0.85);
    };
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
    for (const [u, v] of berrySeedCoords) {
      if (v < 0.11 || v > 0.91) continue;
      const a = u * Math.PI * 2;
      const h = (1 - v) * 1.82;
      const lobe = 1 + 0.045 * Math.sin(a * 3 + h * 1.4) + 0.025 * Math.cos(a * 5);
      const r = sampleR(v) * lobe * 0.992;
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
      dir.set(cx, 0, cz).normalize();
      q.setFromUnitVectors(up, dir);
      for (let i = 0; i < sp.count; i++) {
        tmp.set(sp.getX(i), sp.getY(i), sp.getZ(i)).applyQuaternion(q);
        pos.push(cx + tmp.x, h + tmp.y, cz + tmp.z);
      }
      for (let i = 0; i < si.count; i++) idx.push(si.getX(i) + vOff);
      vOff += sp.count;
    }
    baseSeed.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();

  // Sculpted cupped calyx sepal leaf geometry
  const sepalGeo = (() => {
    const g = new THREE.PlaneGeometry(0.068, 0.028, 8, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 0.034; // 0..0.068 from center outward
      const z = p.getY(i); // width
      const t = x / 0.068;
      const taper = Math.sin(t * Math.PI) * (1 - t * 0.25);
      const arch = Math.sin(t * Math.PI * 0.85) * 0.014 - t * t * 0.016;
      const cup = (z * z) * 18.0;
      p.setXYZ(i, x, arch + cup, z * taper);
    }
    g.computeVertexNormals();
    return g;
  })();

  const curlGeo = new THREE.CylinderGeometry(.09, .09, .24, 24, 1, true, 0, Math.PI * 1.15);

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
    const petalMat = mat(c, .48, { side: THREE.DoubleSide, sheen: .6, sheenColor: '#fff8f8', transmission: .08, thickness: .15, tag: 'petal' });
    const fLeafMat = mat('#547a42', .38, { normalMap: leafNormal, normalScale: new THREE.Vector2(.7, .7), sheen: .35, sheenColor: '#a6cc7a', side: THREE.DoubleSide, tag: 'leaf' });
    for (let l = 0; l < 2; l++) {
      const leaf = mesh(sepalGeo, fLeafMat, l ? .04 * scale : -.04 * scale, .016 * scale, .015 * scale, g);
      leaf.scale.setScalar(1.35 * scale); leaf.rotation.y = l ? -.5 : Math.PI + .5;
    }
    for (let k = 0; k < 16; k++) {
      const t = k / 15, a = k * 2.399, p = mesh(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI), petalMat, 0, (.095 - t * .032) * scale, 0, g);
      p.scale.set((.048 + t * .065) * scale, (.06 + t * .036) * scale, .024 * scale);
      p.rotation.order = 'YXZ'; p.rotation.y = a; p.rotation.x = -t * 1.15; p.translateZ(t * .072 * scale);
    }
  };

  const toppers = {
    berries(g, i) {
      if (i % 4 === 3) {
        const blueMat = mat('#2a2d52', .44, { sheen: .88, sheenRoughness: .58, sheenColor: '#b7c5ed', normalMap: macaronNormal, normalScale: new THREE.Vector2(.18, .18), tag: 'blue' });
        for (const [bx, bz, s] of [[0, 0, .062], [.065, .035, .052], [-.045, .06, .048]]) {
          mesh(sphere, blueMat, bx, s * .85, bz, g).scale.set(s, s * .86, s);
        }
        return;
      }
      const berryMat = mat('#ffffff', .14, {
        map: berryMap,
        normalMap: berryNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: berryRough,
        clearcoat: .95,
        clearcoatRoughness: .06,
        transmission: .12,
        thickness: .55,
        attenuationColor: new THREE.Color('#a60a22'),
        attenuationDistance: .42,
        sheen: .2,
        sheenColor: '#ff96a4',
        tag: 'berrySSS',
      });
      const seedMat = mat('#e7bd58', .32, { clearcoat: .6, clearcoatRoughness: .22, tag: 'berrySeed' });
      const calyxMat = mat('#3e6b2a', .38, { normalMap: leafNormal, normalScale: new THREE.Vector2(.85, .85), sheen: .35, sheenColor: '#9ec472', side: THREE.DoubleSide, tag: 'calyx' });

      const berryGrp = new THREE.Group();
      berryGrp.rotation.set((i % 3 - 1) * .18, i * 1.1, (i % 2 ? .15 : -.15));
      g.add(berryGrp);

      const b = mesh(berryGeo, berryMat, 0, 0, 0, berryGrp);
      b.scale.setScalar(.105);
      const seeds = mesh(berrySeedsGeo, seedMat, 0, 0, 0, berryGrp);
      seeds.scale.setScalar(.105);
      seeds.castShadow = false;

      // Sculpted curled calyx leaves + tiny stem
      for (let l = 0; l < 6; l++) {
        const a = l * (Math.PI / 3) + (l % 2) * 0.14;
        const leaf = mesh(sepalGeo, calyxMat, Math.cos(a) * .008, .184, Math.sin(a) * .008, berryGrp);
        leaf.scale.setScalar(0.95 + (l % 2) * 0.18);
        leaf.rotation.set((l % 2 ? .12 : -.08), -a, .08);
      }
      mesh(new THREE.CylinderGeometry(.0045, .0065, .035, 8), calyxMat, 0, .198, 0, berryGrp);
    },
    macarons(g, i) {
      const c = ['#f39fb7', '#f4d392', '#cbb2e5', '#f8dfd4'][i % 4];
      const shellMat = mat(c, .48, { normalMap: macaronNormal, normalScale: new THREE.Vector2(.45, .45), sheen: .25, clearcoat: .12, clearcoatRoughness: .45, tag: 'mac' });
      for (const y of [.055, .155]) mesh(sphere, shellMat, 0, y, 0, g).scale.set(.152, .052, .152);
      const foot = mesh(new THREE.TorusGeometry(.138, .016, 10, 32), mat(c, .72, { normalMap: macaronNormal, normalScale: new THREE.Vector2(1.1, 1.1), tag: 'foot' }), 0, .085, 0, g);
      foot.rotation.x = Math.PI / 2;
      const foot2 = foot.clone(); foot2.position.y = .128; g.add(foot2);
      mesh(new THREE.CylinderGeometry(.132, .132, .044, 32), mat('#fff5ea', .38, { sheen: .35, tag: 'fill' }), 0, .106, 0, g);
      g.rotation.z = .38;
    },
    curls(g, i) {
      const chocoMat = mat('#ffffff', .22, { map: chocoMap, normalMap: buttercreamNormal, normalScale: new THREE.Vector2(.15, .15), clearcoat: .62, clearcoatRoughness: .2, side: THREE.DoubleSide, tag: 'choco' });
      if (i % 3 === 0) {
        const s = mesh(curlGeo, chocoMat, 0, .12, 0, g); s.rotation.set((i % 3 - 1) * .35, i * .9, .35);
      } else if (i % 3 === 1) {
        const shard = mesh(new THREE.BoxGeometry(.16, .28, .018), chocoMat, 0, .13, 0, g); shard.rotation.set((i % 3 - 1) * .25, i * 1.2, -.28);
      } else {
        mesh(sphere, mat('#4b2414', .66, { normalMap: macaronNormal, normalScale: new THREE.Vector2(.55, .55), tag: 'truffle' }), 0, .07, 0, g).scale.setScalar(.078);
      }
    },
    flowers(g, i) {
      addFlower(g, ['#ea7596', '#f7bac8', '#fff2ee'][i % 3], 1);
    },
    candles(g, i) {
      const c = ['#f7b8c9', '#f6e19e', '#b9d8ce', '#d5c1e8'][i % 4];
      mesh(new THREE.CylinderGeometry(.024, .026, .46, 16), mat(c, .38, { transmission: .12, thickness: .2, sheen: .2, tag: 'candle' }), 0, .23, 0, g);
      mesh(new THREE.CylinderGeometry(.004, .004, .04, 8), mat('#2c1d18', .9, { tag: 'wick' }), 0, .48, 0, g);
      const flame = mesh(sphere, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdf78').multiplyScalar(1.85) }), 0, .52, 0, g);
      flame.scale.set(.018, .042, .018); flame.castShadow = false;
    },
    sails(g, i) {
      const c = ['#df9fa5', '#ecc7c4', '#582c1d'][i % 3];
      const sailMat = mat(c, .3, { clearcoat: .48, clearcoatRoughness: .18, side: THREE.DoubleSide, sheen: .35, tag: 'sail' });
      const wave = new THREE.PlaneGeometry(.24, .44, 14, 18);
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

  // Porcelain cake pedestal + circular brushed metallic gold cake board + veined marble plinth + studio contact AO
  const stand = new THREE.Group(); scene.add(stand);
  mesh(lathe([[0, -.55], [.84, -.55], [.85, -.49], [.42, -.44], [.21, -.3], [.19, -.2], [.46, -.1], [1.5, -.09], [1.54, -.045], [1.5, 0], [0, 0]]),
    mat('#fcf5f0', .11, { clearcoat: .9, clearcoatRoughness: .07, tag: 'stand' }), 0, 0, 0, stand);
  const rim = mesh(new THREE.TorusGeometry(1.53, .014, 12, 120), mat('#cfa052', .22, { metalness: .96, normalMap: goldNormal, normalScale: new THREE.Vector2(.35, .35), tag: 'gold' }), 0, -.045, 0, stand);
  rim.rotation.x = Math.PI / 2;

  const goldBoardMat = mat('#dfaf56', .24, {
    metalness: .96,
    normalMap: goldNormal,
    normalScale: new THREE.Vector2(.45, .45),
    roughnessMap: goldRough,
    clearcoat: .28,
    clearcoatRoughness: .18,
    tag: 'goldBoard',
  });
  const goldBoard = new THREE.Group(); scene.add(goldBoard);
  mesh(lathe([[0, -.002], [1.38, -.002], [1.41, .009], [1.39, .022], [1.35, .024], [0, .024]], 96), goldBoardMat, 0, 0, 0, goldBoard);
  const boardBead = mesh(new THREE.TorusGeometry(1.395, .008, 10, 120), goldBoardMat, 0, .011, 0, goldBoard);
  boardBead.rotation.x = Math.PI / 2;

  const plinth = mesh(new THREE.CylinderGeometry(2.6, 2.65, .08, 96), mat('#ffffff', .26, { map: marbleMap, clearcoat: .48, clearcoatRoughness: .16, tag: 'marble' }), 0, -.59, 0, scene);
  plinth.receiveShadow = true;

  // Soft studio contact AO under stand & marble plinth
  const standAoMat = new THREE.MeshBasicMaterial({ map: contactAoTex, transparent: true, opacity: 0.72, depthWrite: false });
  const standAo = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), standAoMat);
  standAo.rotation.x = -Math.PI / 2; standAo.position.y = -0.548; scene.add(standAo);
  const plinthAo = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshBasicMaterial({ map: contactAoTex, transparent: true, opacity: 0.58, depthWrite: false }));
  plinthAo.rotation.x = -Math.PI / 2; plinthAo.position.y = -0.631; scene.add(plinthAo);

  const floor = mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: .18 }), 0, -.63, 0, scene);
  floor.rotation.x = -Math.PI / 2;

  let cake, born = 0, key = '', height = 1, textures = [];
  let explodeTarget = 0, explode = 0, dofAmount = 0.45;
  let explodeItems = [], guideMat = null, aoMats = [], guideGroup = null, explodedExtraHeight = 0;

  // Helper to register any object for smooth exploded-view offset
  const regExplode = (obj, dy = 0, radial = 0) => {
    const bx = obj.position.x, by = obj.position.y, bz = obj.position.z;
    const len = Math.hypot(bx, bz) || 1;
    explodeItems.push({
      obj, bx, by, bz,
      dx: len > 0.001 ? (bx / len) * radial : 0,
      dy,
      dz: len > 0.001 ? (bz / len) * radial : 0,
    });
    return obj;
  };

  function update(s) {
    const next = JSON.stringify(s);
    if (next === key) return;
    const typingOnly = key && JSON.stringify({ ...JSON.parse(key), message: '' }) === JSON.stringify({ ...s, message: '' });
    key = next;
    if (cake) {
      scene.remove(cake);
      cake.traverse(o => {
        if (o.geometry && o.geometry !== sphere && o.geometry !== swirl && o.geometry !== berryGeo && o.geometry !== berrySeedsGeo && o.geometry !== sepalGeo && o.geometry !== curlGeo) {
          o.geometry.dispose();
        }
      });
    }
    textures.forEach(t => { t.map?.dispose(); t.dispose(); }); textures = [];
    aoMats.forEach(m => m.dispose()); aoMats = [];
    guideMat?.dispose();
    explodeItems = [];
    cake = new THREE.Group(); scene.add(cake);

    const grow = .86 + Math.min(3, s.kg) * .07;
    const tiers = { 1: [[1.15, 1.05]], 2: [[1.18, .8], [.78, .72]], 3: [[1.22, .68], [.9, .62], [.6, .56]] }[s.tiers];
    const finish = s.finish || 'Whipped cream';
    const hasDrip = s.hasDrip !== false;

    // Subtle gold guide axis & floating tier halo rings (visible only when exploded)
    guideMat = new THREE.MeshBasicMaterial({ color: '#d4a353', transparent: true, opacity: 0, depthWrite: false });
    guideGroup = new THREE.Group();
    cake.add(guideGroup);

    // Real whipped buttercream PBR material (albedo marbling + Sobel normal map + moisture roughness map + dairy sheen)
    const normalStr = finish === 'Whipped cream' ? 0.92 : 0.62;
    const icingMat = mat(s.icing, .52, {
      map: s.vanillaSpecks ? creamVanillaTex : creamPlainTex,
      normalMap: buttercreamNormal,
      normalScale: new THREE.Vector2(normalStr, normalStr),
      roughnessMap: buttercreamRough,
      sheen: .62,
      sheenRoughness: .46,
      sheenColor: '#fff9f5',
      clearcoat: .18,
      clearcoatRoughness: .42,
      iridescence: .03,
      tag: (s.vanillaSpecks ? 'icingV' : 'icing') + normalStr,
    });
    const pipeMat = mat('#fff7ee', .46, {
      normalMap: buttercreamNormal,
      normalScale: new THREE.Vector2(.45, .45),
      roughnessMap: buttercreamRough,
      sheen: .65,
      sheenRoughness: .42,
      sheenColor: '#ffffff',
      clearcoat: .22,
      clearcoatRoughness: .38,
      tag: 'pipe',
    });
    const accentPipeMat = mat(s.drip, .44, {
      normalMap: buttercreamNormal,
      normalScale: new THREE.Vector2(.48, .48),
      roughnessMap: buttercreamRough,
      sheen: .55,
      sheenRoughness: .46,
      clearcoat: .2,
      clearcoatRoughness: .4,
      tag: 'accentPipe',
    });
    const dripMat = mat(s.drip, .11, {
      clearcoat: .96,
      clearcoatRoughness: .06,
      normalMap: buttercreamNormal,
      normalScale: new THREE.Vector2(.14, .14),
      tag: 'drip',
    });
    const goldPearlMat = mat('#dfb158', .2, { metalness: .94, normalMap: goldNormal, normalScale: new THREE.Vector2(.3, .3), clearcoat: .3, tag: 'goldp' });
    const ivoryPearlMat = mat('#fff7ef', .19, { clearcoat: .82, clearcoatRoughness: .12, iridescence: .12, tag: 'ivoryp' });

    const tierGap = 0.64;
    let y = 0.022; // sit cleanly on top of the circular gold cake board
    tiers.forEach(([r, h], n) => {
      const tierLift = n * tierGap + 0.42;
      const tierGroup = new THREE.Group();
      cake.add(tierGroup);
      regExplode(tierGroup, tierLift, 0);

      // Architectural seam guide ring at tier bottom
      const guideRing = new THREE.Mesh(new THREE.TorusGeometry(r + 0.04, 0.0055, 6, 72), guideMat);
      guideRing.rotation.x = Math.PI / 2;
      guideRing.position.y = y;
      guideGroup.add(guideRing);
      regExplode(guideRing, tierLift - 0.14, 0);

      // Ambient occlusion contact shadow disc beneath each tier (grounds tiers onto board & lower tiers)
      const aoMat = new THREE.MeshBasicMaterial({ map: contactAoTex, transparent: true, opacity: n === 0 ? 0.45 : 0.36, depthWrite: false });
      aoMats.push(aoMat);
      const aoDisc = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.38, r * 2.38), aoMat);
      aoDisc.rotation.x = -Math.PI / 2;
      aoDisc.position.y = y + 0.002;
      tierGroup.add(aoDisc);

      // 1. Main sponge & hand-iced buttercream tier body (subtle organic spatula contour)
      const bodyGeo = lathe([[0, 0], [r - .038, 0], [r - .004, .035], [r + .004, h * .28], [r - .002, h * .65], [r + .003, h - .055], [r - .042, h], [0, h]], 96);
      {
        const p = bodyGeo.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const vx = p.getX(k), vy = p.getY(k), vz = p.getZ(k);
          const rad = Math.hypot(vx, vz);
          if (rad > r * 0.65) {
            const ang = Math.atan2(vz, vx);
            const hand = (Math.sin(ang * 5 + vy * 8) * 0.0035 + Math.cos(ang * 11 - vy * 5) * 0.002);
            p.setX(k, vx + (vx / rad) * hand);
            p.setZ(k, vz + (vz / rad) * hand);
          }
        }
        bodyGeo.computeVertexNormals();
      }
      mesh(bodyGeo, icingMat, 0, y, 0, tierGroup);

      // 2. Glossy drip / glaze crown layer (lifts cleanly above its tier body)
      if (hasDrip) {
        const dripGroup = new THREE.Group();
        tierGroup.add(dripGroup);
        regExplode(dripGroup, 0.28, 0);
        mesh(lathe([[0, h + .032], [r - .04, h + .03], [r + .018, h + .004], [r + .02, h - .058], [r + .004, h - .065], [r - .008, h - .02]], 96), dripMat, 0, y, 0, dripGroup);
        for (let a = 0, i = 0; a < Math.PI * 2 - .12; i++) {
          const len = [.34, .14, .44, .21, .38, .11, .27, .18][i % 8] * h, w = .034 + (i % 3) * .009;
          const d = mesh(new THREE.CapsuleGeometry(w, len, 6, 14), dripMat, Math.cos(a) * (r - .004), y + h - .06 - len / 2, Math.sin(a) * (r - .004), dripGroup);
          d.rotation.y = -a; d.scale.x = .48;
          if (len > .2 * h) {
            const tip = mesh(sphere, dripMat, Math.cos(a) * (r + .004), y + h - .075 - len, Math.sin(a) * (r + .004), dripGroup);
            tip.scale.set(w * .75, w * 1.15, w * 1.15);
          }
          a += .18 + (i % 4) * .042;
        }
      }

      // 3. Finish-specific 3D real-cream piping & surface details (flare outward radially)
      if (finish === 'Lambeth swags') {
        const swags = Math.max(6, Math.round(r * 7));
        for (let i = 0; i < swags; i++) {
          const a0 = i / swags * Math.PI * 2, a1 = (i + 1) / swags * Math.PI * 2;
          const am = (a0 + a1) / 2;
          const swagSeg = new THREE.Group();
          tierGroup.add(swagSeg);
          const pts = [];
          for (let k = 0; k <= 14; k++) {
            const t = k / 14, a = a0 + (a1 - a0) * t, sag = Math.sin(t * Math.PI) * (h * .28);
            pts.push(new THREE.Vector3(Math.cos(a) * (r + .022), y + h * .76 - sag, Math.sin(a) * (r + .022)));
          }
          // Star-tip fluted swag arch + secondary delicate white piped accent garland
          mesh(pipedSwagGeo(new THREE.CatmullRomCurve3(pts), .025, 24, 18), accentPipeMat, 0, 0, 0, swagSeg);
          const innerPts = pts.map((pt, k) => new THREE.Vector3(pt.x * 1.002, pt.y + 0.042 - Math.sin((k / 14) * Math.PI) * 0.025, pt.z * 1.002));
          mesh(pipedSwagGeo(new THREE.CatmullRomCurve3(innerPts), .012, 18, 12), pipeMat, 0, 0, 0, swagSeg);

          // Ruffled cream rosette bow at swag junction + hanging decorative teardrop & pearl festoon
          const crest = mesh(swirl, pipeMat, Math.cos(a0) * (r + .02), y + h * .76, Math.sin(a0) * (r + .02), swagSeg);
          crest.scale.setScalar(.078); crest.rotation.set(Math.PI / 2, -a0 + Math.PI / 2, 0);

          // Hanging decorative element below each junction & center swag
          const drop = mesh(swirl, accentPipeMat, Math.cos(a0) * (r + .018), y + h * .64, Math.sin(a0) * (r + .018), swagSeg);
          drop.scale.set(.038, .062, .038); drop.rotation.set(Math.PI, -a0 + Math.PI / 2, 0);
          mesh(sphere, ivoryPearlMat, Math.cos(a0) * (r + .021), y + h * .55, Math.sin(a0) * (r + .021), swagSeg).scale.setScalar(.016);
          mesh(sphere, goldPearlMat, Math.cos(am) * (r + .022), y + h * .45, Math.sin(am) * (r + .022), swagSeg).scale.setScalar(.024);

          explodeItems.push({ obj: swagSeg, bx: 0, by: 0, bz: 0, dx: Math.cos(am) * 0.18, dy: 0, dz: Math.sin(am) * 0.18 });
        }
      } else if (finish === 'Rosette swirls') {
        const rows = Math.max(2, Math.round(h * 3.4));
        for (let row = 0; row < rows; row++) {
          const ry = y + (row + .55) * (h / rows);
          const cols = Math.round(r * 9.5);
          for (let i = 0; i < cols; i++) {
            const a = (i + (row % 2) * .5) / cols * Math.PI * 2;
            const ros = mesh(swirl, icingMat, Math.cos(a) * (r - .01), ry, Math.sin(a) * (r - .01), tierGroup);
            ros.scale.setScalar(.135);
            ros.rotation.order = 'YXZ'; ros.rotation.y = -a + Math.PI / 2; ros.rotation.x = Math.PI / 2;
            regExplode(ros, 0, 0.26);
          }
        }
      } else if (finish === 'Pearl & gold') {
        const total = Math.round(r * 42);
        for (let i = 0; i < total; i++) {
          const a = i * 2.39996, py = y + .09 + ((i * 19) % 100) / 100 * (h - .18);
          const ps = .014 + (i % 3) * .009;
          const pearl = mesh(sphere, i % 3 === 0 ? goldPearlMat : ivoryPearlMat, Math.cos(a) * (r + .004), py, Math.sin(a) * (r + .004), tierGroup);
          pearl.scale.setScalar(ps);
          regExplode(pearl, 0, 0.22 + (i % 3) * 0.08);
        }
      }

      // 4. Piped buttercream shell border along base (drops slightly & fans out)
      const count = Math.floor(Math.PI * 2 * r / .095);
      for (let i = 0; i < count; i++) {
        const a = i / count * Math.PI * 2;
        const sh = mesh(swirl, finish === 'Lambeth swags' ? pipeMat : icingMat, Math.cos(a) * (r + .012), y + .018, Math.sin(a) * (r + .012), tierGroup);
        sh.scale.set(.078, .068, .078); sh.rotation.set(.45, -a + Math.PI / 2, 0);
        regExplode(sh, -0.09, 0.14);
      }

      // Fresh flowers tucked around lower tier ledges when Flowers is enabled
      if (s.top.includes('flowers') && n < tiers.length - 1) {
        const g = new THREE.Group();
        g.position.set(Math.cos(.55) * (r - .06), y + h + .01, Math.sin(.55) * (r - .06));
        addFlower(g, '#f7bac8', .9);
        tierGroup.add(g);
        regExplode(g, 0.22, 0.22);
      }

      y += h;

      // 5. Top rim piped rosettes (lifts above tier/drip & fans softly out)
      const swirls = Math.round(r * 9);
      for (let i = 0; i < swirls; i++) {
        const a = i / swirls * Math.PI * 2;
        const c = mesh(swirl, finish === 'Lambeth swags' ? pipeMat : icingMat, Math.cos(a) * (r - .16), y + .015, Math.sin(a) * (r - .16), tierGroup);
        c.scale.setScalar(.155); c.rotation.y = i * 2.1;
        regExplode(c, hasDrip ? 0.44 : 0.24, 0.12);
      }
    });

    const topTierLift = (tiers.length - 1) * tierGap + 0.42;

    // Toppings & decor on top crown (lift cleanly & fan out radially with stagger)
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
        regExplode(g, topTierLift + 0.72 + (i % 4) * 0.12, 0.24);
      }
    }

    // Round acrylic/fondant Topper plaque or side message banner
    if (s.top.includes('topper')) {
      const tTex = topperTexture(s.message || 'Happy Birthday');
      const tMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: .35, transparent: true });
      textures.push(Object.assign(tMat, { map: tTex }));
      const plaqueGroup = new THREE.Group();
      cake.add(plaqueGroup);
      mesh(new THREE.CylinderGeometry(.012, .012, .38, 12), goldPearlMat, .14, y + .19, -.08, plaqueGroup);
      const disc = mesh(new THREE.CylinderGeometry(.32, .32, .022, 48), mat('#f8c4d2', .32, { tag: 'disc' }), .14, y + .56, -.08, plaqueGroup);
      disc.rotation.x = Math.PI / 2;
      const face = mesh(new THREE.CircleGeometry(.315, 48), tMat, .14, y + .56, -.067, plaqueGroup);
      face.castShadow = false;
      regExplode(plaqueGroup, topTierLift + 1.12, 0);
    } else if (s.message) {
      const [r, h] = tiers[0], tex = messageTexture(s.message, '#8c1f45');
      const material = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .42 });
      textures.push(Object.assign(material, { map: tex }));
      const arc = 2.3;
      const banner = mesh(new THREE.CylinderGeometry(r + .065, r + .065, arc * r / 4, 48, 1, true, -arc / 2, arc), material, 0, h * .42 + 0.022, 0, cake);
      banner.castShadow = false;
      explodeItems.push({ obj: banner, bx: 0, by: h * .42 + 0.022, bz: 0, dx: 0, dy: 0.28, dz: 0.36 });
    }

    // Center vertical gold exploded-axis stem
    explodedExtraHeight = topTierLift + (activeTops.length ? 0.95 : 0.45) + (s.top.includes('topper') ? 0.55 : 0);
    const axisLen = y + explodedExtraHeight + 0.3;
    const axisStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, axisLen, 8), guideMat);
    axisStem.position.y = axisLen * 0.5 - 0.1;
    guideGroup.add(axisStem);

    cake.scale.setScalar(grow);
    stand.scale.set(grow, 1, grow);
    goldBoard.scale.set(grow, 1, grow);
    standAo.scale.set(grow, grow, 1);
    height = y * grow;
    if (!typingOnly) born = performance.now();
    spin = s.message || s.top.includes('topper') ? 0 : spin;
  }

  let spin = 0, velocity = 0, dragging = false, last = 0, idleSince = 0;
  const el = renderer.domElement;
  el.onpointerdown = e => { dragging = true; last = e.clientX; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (!dragging) return; velocity = (e.clientX - last) * .011; spin += velocity; last = e.clientX; };
  el.onpointerup = el.onpointercancel = () => { dragging = false; idleSince = performance.now(); };

  const resize = new ResizeObserver(() => {
    const w = host.clientWidth;
    if (!w) return;
    const dpr = Math.min(devicePixelRatio, 2);
    renderer.setSize(w, w, false);
    if (dofTarget && dofMat) {
      const rtW = Math.max(2, Math.floor(w * dpr));
      dofTarget.setSize(rtW, rtW);
      dofMat.uniforms.uResolution.value.set(rtW, rtW);
    }
  });
  resize.observe(host);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let camY = 1, dist = 7;
  renderer.setAnimationLoop(now => {
    if (!host.isConnected) return api.destroy();
    if (!cake) return;
    if (!dragging) { spin += velocity; velocity *= .92; }
    const sway = still || dragging || now - idleSince < 2500 ? 0 : Math.sin(now / 1900) * .28;
    cake.rotation.y = spin + sway;
    goldBoard.rotation.y = spin + sway;
    const t = still ? 1 : Math.min(1, (now - born) / 650);
    cake.position.y = (1 - t) ** 3 * .7;
    const pop = 1 + Math.sin(t * Math.PI) * .045;
    cake.scale.y = cake.scale.x * pop;

    // Smoothly animate Exploded View layer separation & contact AO fade
    const lerpRate = still ? 1 : 0.1;
    explode += (explodeTarget - explode) * lerpRate;
    if (Math.abs(explodeTarget - explode) < 0.0005) explode = explodeTarget;
    for (let i = 0; i < explodeItems.length; i++) {
      const it = explodeItems[i];
      it.obj.position.set(it.bx + it.dx * explode, it.by + it.dy * explode, it.bz + it.dz * explode);
    }
    goldBoard.position.y = 0.08 * explode;
    stand.position.y = -0.15 * explode;
    plinth.position.y = -0.59 - 0.19 * explode;
    standAo.position.y = -0.548 - 0.19 * explode;
    standAoMat.opacity = 0.72 * (1 - explode * 0.65);
    plinthAo.position.y = -0.631 - 0.19 * explode;
    floor.position.y = -0.63 - 0.19 * explode;
    for (let i = 0; i < aoMats.length; i++) aoMats[i].opacity = (i === 0 ? 0.45 : 0.36) * (1 - explode);
    if (guideMat) guideMat.opacity = explode * 0.45;

    // Frame camera dynamically for both assembled and exploded views
    const expH = height + explodedExtraHeight * explode * cake.scale.x;
    const targetCamY = expH / 2 - .12 - 0.06 * explode;
    const targetDist = Math.max(8, expH * 2.55 + 3.4) + explode * 1.45;
    camY += (targetCamY - camY) * .08;
    dist += (targetDist - dist) * .08;
    camera.position.set(0, camY + dist * (.34 + explode * .03), dist);
    camera.lookAt(0, camY, 0);

    // Always route through cinematic finishing pass (DoF bokeh + soft bloom + filmic grading)
    if (dofTarget && dofMat) {
      const focusDist = dist - 0.52;
      dofMat.uniforms.uFocusDist.value = focusDist;
      dofMat.uniforms.uDofActive.value = dofAmount > 0.01 ? 1.0 : 0.0;
      dofMat.uniforms.uAperture.value = 0.42 + dofAmount * 1.45;
      dofMat.uniforms.uMaxBlur.value = 2.8 + dofAmount * 7.5;
      dofMat.uniforms.uNear.value = camera.near;
      dofMat.uniforms.uFar.value = camera.far;

      renderer.setRenderTarget(dofTarget);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(dofScene, dofCamera);
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  });

  const api = {
    update,
    setExplode(v) { explodeTarget = Math.max(0, Math.min(1, Number(v) || 0)); },
    setDof(v) { dofAmount = Math.max(0, Math.min(1, Number(v) || 0)); },
    destroy() {
      renderer.setAnimationLoop(null);
      resize.disconnect();
      aoMats.forEach(m => m.dispose());
      if (dofTarget) { dofTarget.depthTexture?.dispose(); dofTarget.dispose(); }
      if (dofQuad) { dofQuad.geometry.dispose(); dofMat.dispose(); }
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  return api;
}
